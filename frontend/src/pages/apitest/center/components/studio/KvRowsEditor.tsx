import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import { Checkbox } from '@ntestercui/Checkbox'
import { IconTrash } from '@tabler/icons-react'

export interface KvRow {
  _id: string
  key: string
  value: string
  enabled: boolean
  description: string
  type: string
}

interface TypeOption {
  label: string
  value: string
}

interface KvRowsEditorProps {
  value: string
  onChange: (value: string) => void
  showEnabled?: boolean
  showType?: boolean
  typeOptions?: TypeOption[]
  keyLabel?: string
  valueLabel?: string
  typeLabel?: string
  descLabel?: string
  keyPh?: string
  valuePh?: string
  descPh?: string
  filePh?: string
}

let _seq = 0

function rid() {
  return `r-${++_seq}-${Date.now()}`
}

function defaultRow(typeOptions: TypeOption[]): KvRow {
  return {
    _id: rid(),
    key: '',
    value: '',
    enabled: true,
    description: '',
    type: typeOptions[0]?.value || 'string',
  }
}

function parseRows(raw: string, typeOptions: TypeOption[]): KvRow[] {
  try {
    const a = JSON.parse(raw || '[]')
    if (!Array.isArray(a) || !a.length) return [defaultRow(typeOptions)]
    return a.map((x: Record<string, unknown>) => ({
      _id: rid(),
      key: x?.key != null ? String(x.key) : '',
      value: x?.value != null ? String(x.value) : '',
      enabled: x?.enabled !== false,
      description: x?.description != null ? String(x.description) : '',
      type: String(x?.type || typeOptions[0]?.value || 'string'),
    }))
  } catch {
    return [defaultRow(typeOptions)]
  }
}

function serializeRows(list: KvRow[], showType: boolean): string {
  const payload = list.map(({ key, value, enabled, description, type }) => ({
    key,
    value,
    enabled,
    description,
    ...(showType ? { type } : {}),
  }))
  return JSON.stringify(payload, null, 2)
}

export default function KvRowsEditor({
  value,
  onChange,
  showEnabled = true,
  showType = false,
  typeOptions = [{ label: 'string', value: 'string' }],
  keyLabel = '参数名',
  valueLabel = '参数值',
  typeLabel = '类型',
  descLabel = '说明',
  keyPh = 'Key',
  valuePh = 'Value',
  descPh = '说明',
  filePh = '未选择文件（保存为 Base64）',
}: KvRowsEditorProps) {
  const [rows, setRows] = useState<KvRow[]>(() => parseRows(value, typeOptions))
  const fileInputRef = useRef<HTMLInputElement>(null)
  const filePickIndex = useRef<number | null>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const typeItems = useMemo(
    () => typeOptions.map((o) => ({ id: o.value, label: o.label, value: o.value })),
    [typeOptions],
  )

  const gridCols = useMemo(() => {
    const en = showEnabled !== false
    const ty = !!showType
    if (en && ty) return '32px minmax(100px,1.1fr) 20px minmax(120px,1.3fr) 100px minmax(96px,1fr) 44px'
    if (en && !ty) return '32px minmax(100px,1.1fr) 20px minmax(140px,1.6fr) minmax(96px,1fr) 44px'
    if (!en && ty) return 'minmax(100px,1.1fr) 20px minmax(120px,1.3fr) 100px minmax(96px,1fr) 44px'
    return 'minmax(100px,1.1fr) 20px minmax(160px,1.8fr) minmax(96px,1fr) 44px'
  }, [showEnabled, showType])

  const emitSync = useCallback(
    (next: KvRow[]) => {
      onChange(serializeRows(next, showType))
    },
    [onChange, showType],
  )

  const emitSyncDebounced = useCallback(
    (next: KvRow[]) => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
      debounceRef.current = setTimeout(() => emitSync(next), 120)
    },
    [emitSync],
  )

  useEffect(() => {
    const next = parseRows(value, typeOptions)
    if (serializeRows(rows, showType) !== serializeRows(next, showType)) {
      setRows(next)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  useEffect(
    () => () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    },
    [],
  )

  function updateRows(updater: (prev: KvRow[]) => KvRow[], debounced = false) {
    setRows((prev) => {
      const next = updater(prev)
      if (debounced) emitSyncDebounced(next)
      else emitSync(next)
      return next
    })
  }

  function addRow() {
    updateRows((prev) => [...prev, defaultRow(typeOptions)])
  }

  function removeRow(i: number) {
    updateRows((prev) => {
      if (prev.length <= 1) return prev
      const next = prev.filter((_, idx) => idx !== i)
      return next.length ? next : [defaultRow(typeOptions)]
    })
  }

  function pickFile(idx: number) {
    filePickIndex.current = idx
    fileInputRef.current?.click()
  }

  function onFilePicked(ev: React.ChangeEvent<HTMLInputElement>) {
    const file = ev.target.files?.[0]
    const idx = filePickIndex.current
    filePickIndex.current = null
    if (!file || idx == null || !rows[idx]) {
      ev.target.value = ''
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const s = String(reader.result || '')
      const base64 = s.includes(',') ? s.split(',').pop() || '' : s
      updateRows((prev) =>
        prev.map((row, i) =>
          i === idx
            ? {
                ...row,
                value: base64,
                description: row.description?.trim() ? row.description : file.name,
              }
            : row,
        ),
      )
    }
    reader.readAsDataURL(file)
    ev.target.value = ''
  }

  function onTypeChange(idx: number, type: string) {
    updateRows((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, type, value: type !== 'file' ? row.value : '' } : row)),
    )
  }

  return (
    <div className="kv-editor">
      <div className="kv-head" style={{ gridTemplateColumns: gridCols }}>
        {showEnabled ? <span className="kv-cell kv-cell--tick" /> : null}
        <span className="kv-cell kv-cell--key">{keyLabel}</span>
        <span className="kv-cell kv-cell--eq" aria-hidden="true" />
        <span className="kv-cell kv-cell--val">{valueLabel}</span>
        {showType ? <span className="kv-cell kv-cell--type">{typeLabel}</span> : null}
        <span className="kv-cell kv-cell--desc">{descLabel}</span>
        <span className="kv-cell kv-cell--act" />
      </div>
      <div className="kv-body">
        {rows.map((row, idx) => (
          <div key={row._id} className="kv-row" style={{ gridTemplateColumns: gridCols }}>
            {showEnabled ? (
              <div className="kv-cell kv-cell--tick">
                <Checkbox
                  size="sm"
                  checked={row.enabled}
                  onCheckedChange={(checked) =>
                    updateRows((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, enabled: checked === true } : r)),
                    )
                  }
                />
              </div>
            ) : null}
            <div className="kv-cell kv-cell--key">
              <Input
                placeholder={keyPh}
                value={row.key}
                onChange={(e) =>
                  updateRows(
                    (prev) => prev.map((r, i) => (i === idx ? { ...r, key: e.target.value } : r)),
                    true,
                  )
                }
              />
            </div>
            <div className="kv-cell kv-cell--eq">
              <span className="kv-eq">=</span>
            </div>
            <div className="kv-cell kv-cell--val">
              {showType && row.type === 'file' ? (
                <div className="kv-file">
                  <Input readOnly placeholder={filePh} className="kv-file-input" value={row.value} />
                  <Button size="sm" variant="bordered" colors="neutral" onClick={() => pickFile(idx)}>
                    选择
                  </Button>
                </div>
              ) : (
                <Input
                  placeholder={valuePh}
                  value={row.value}
                  onChange={(e) =>
                    updateRows(
                      (prev) => prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r)),
                      true,
                    )
                  }
                />
              )}
            </div>
            {showType ? (
              <div className="kv-cell kv-cell--type">
                <Select
                  className="kv-type-select"
                  value={row.type}
                  items={typeItems}
                  onValueChange={(v) => onTypeChange(idx, v)}
                />
              </div>
            ) : null}
            <div className="kv-cell kv-cell--desc">
              <Input
                placeholder={row.type === 'file' ? '可填原始文件名' : descPh}
                value={row.description}
                onChange={(e) =>
                  updateRows(
                    (prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, description: e.target.value } : r)),
                    true,
                  )
                }
              />
            </div>
            <div className="kv-cell kv-cell--act">
              <button
                type="button"
                className="kv-del-btn"
                disabled={rows.length <= 1}
                title="删除此行"
                aria-label="删除此行"
                onClick={() => removeRow(idx)}
              >
                <IconTrash size={12} stroke={2} />
              </button>
            </div>
          </div>
        ))}
      </div>
      <input ref={fileInputRef} type="file" className="kv-hidden-file" onChange={onFilePicked} />
      <button type="button" className="kv-add" onClick={addRow}>
        添加参数
      </button>
    </div>
  )
}
