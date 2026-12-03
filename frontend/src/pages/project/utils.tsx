export function formatDateValue(value?: string | null) {
  if (!value) return ''
  return String(value).slice(0, 10)
}

export function toApiId(value: unknown): number | null {
  if (value === '' || value === null || value === undefined) return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

export function toFormId(value: unknown): string {
  if (value === null || value === undefined) return ''
  return String(value)
}

export function mapIdsToApi(
  values: Record<string, unknown>,
  idFields: string[],
  requiredIdFields: string[] = [],
) {
  const next: Record<string, unknown> = { ...values }
  for (const key of idFields) {
    if (!(key in next)) continue
    if (requiredIdFields.includes(key)) {
      next[key] = Number(next[key])
    } else {
      next[key] = toApiId(next[key])
    }
  }
  return next
}

export function mapIdsToForm(data: Record<string, unknown>, idFields: string[]) {
  const next: Record<string, unknown> = { ...data }
  for (const key of idFields) {
    if (key in next) next[key] = toFormId(next[key])
  }
  return next
}


export function omitEmptyQuery(values: Record<string, unknown>, idFields: string[] = []) {
  const next = mapEntityToApi(values, idFields, [])
  for (const key of Object.keys(next)) {
    if (next[key] === '' || next[key] == null) delete next[key]
  }
  return next
}

export function projectCountQuery(projectId?: string | number | null) {
  const id = Number(projectId)
  return Number.isFinite(id) && id > 0 ? { project_id: id } : {}
}

export function mapEntityToApi(
  values: Record<string, unknown>,
  idFields: string[],
  requiredIdFields: string[] = [],
  numberFields: string[] = [],
) {
  let next = mapIdsToApi(mapDatesToApi(values), idFields, requiredIdFields)
  if (numberFields.length) {
    next = coerceNumberFields(next, numberFields)
  }
  return next
}

function coerceNumberFields(values: Record<string, unknown>, fields: string[], fallback = 0) {
  const next = { ...values }
  for (const key of fields) {
    if (key in next) {
      const raw = next[key]
      if (raw === '' || raw === null || raw === undefined) {
        next[key] = fallback
      } else {
        const n = Number(raw)
        next[key] = Number.isFinite(n) ? n : fallback
      }
    }
  }
  return next
}

export function mapEntityToForm(data: Record<string, unknown>, idFields: string[]) {
  return mapIdsToForm(mapDatesToForm(data), idFields)
}

export function mapDatesToApi(values: Record<string, unknown>) {
  const next: Record<string, unknown> = { ...values }
  if ('start_date' in next) next.start_date = formatDateValue(next.start_date as string) || null
  if ('end_date' in next) next.end_date = formatDateValue(next.end_date as string) || null
  if ('due_date' in next) next.due_date = formatDateValue(next.due_date as string) || null
  if ('release_date' in next) next.release_date = formatDateValue(next.release_date as string) || null
  return next
}

export function mapDatesToForm(data: Record<string, unknown>) {
  const next: Record<string, unknown> = { ...data }
  if ('start_date' in next) next.start_date = formatDateValue(next.start_date as string)
  if ('end_date' in next) next.end_date = formatDateValue(next.end_date as string)
  if ('due_date' in next) next.due_date = formatDateValue(next.due_date as string)
  if ('release_date' in next) next.release_date = formatDateValue(next.release_date as string)
  return next
}

export function DetailField({ label, value, span = 1 }: { label: string; value?: React.ReactNode; span?: number }) {
  return (
    <div className={span > 1 ? 'sm:col-span-2' : undefined}>
      <div className="text-description mb-1 text-xs">{label}</div>
      <div className="text-sm">{value ?? '-'}</div>
    </div>
  )
}
