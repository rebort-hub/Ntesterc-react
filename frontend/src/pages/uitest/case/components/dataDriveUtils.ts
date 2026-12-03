export type DataDriveSource = 'table' | 'range' | 'csv'

export interface DataDriveRangeConfig {
  start: number
  end: number
  step: number
  fieldName: string
}

export function parseCsvText(text: string): { fields: string[]; rows: Record<string, string>[] } {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  if (!lines.length) return { fields: [], rows: [] }

  const splitLine = (line: string) => {
    const cells: string[] = []
    let current = ''
    let quoted = false
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i]
      if (ch === '"') {
        quoted = !quoted
        continue
      }
      if (ch === ',' && !quoted) {
        cells.push(current.trim())
        current = ''
        continue
      }
      current += ch
    }
    cells.push(current.trim())
    return cells
  }

  const fields = splitLine(lines[0]).map((f, idx) => f || `col_${idx + 1}`)
  const rows = lines.slice(1).map((line) => {
    const values = splitLine(line)
    const row: Record<string, string> = {}
    fields.forEach((field, idx) => {
      row[field] = values[idx] ?? ''
    })
    return row
  })
  return { fields, rows }
}

export function buildRangeRows(config: DataDriveRangeConfig): Record<string, string>[] {
  const { start, end, step, fieldName } = config
  if (!fieldName.trim() || step === 0) return []
  const rows: Record<string, string>[] = []
  const ascending = step > 0
  if (ascending) {
    for (let v = start; v <= end; v += step) rows.push({ [fieldName]: String(v) })
  } else {
    for (let v = start; v >= end; v += step) rows.push({ [fieldName]: String(v) })
  }
  return rows
}

export function buildVariableHint(fields: string[], rowVar?: string) {
  if (!fields.length) return '在用例步骤中使用 {{字段名}} 引用当前行数据'
  if (rowVar?.trim()) {
    return fields.map((f) => `{{${rowVar}.${f}}}`).join('、')
  }
  return fields.map((f) => `{{${f}}}`).join('、')
}
