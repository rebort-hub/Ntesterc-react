import { useMemo, useState } from 'react'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import { IconPlus, IconTrash } from '@tabler/icons-react'
import { createUiTestDataset } from '@/api/uitest/testData'
import toast from '@/utils/core/toast'
import {
  buildRangeRows,
  buildVariableHint,
  parseCsvText,
  type DataDriveSource,
} from './dataDriveUtils'

interface UiDataDrivePanelProps {
  projectId: number
  onSaved?: () => void
}

function emptyRow(fields: string[]): Record<string, string> {
  return Object.fromEntries(fields.map((f) => [f, '']))
}

export function UiDataDrivePanel({ projectId, onSaved }: UiDataDrivePanelProps) {
  const [source, setSource] = useState<DataDriveSource>('table')
  const [datasetName, setDatasetName] = useState('数据驱动方案')
  const [rowVar, setRowVar] = useState('row')
  const [fieldText, setFieldText] = useState('用户名,密码')
  const [tableRows, setTableRows] = useState<Record<string, string>[]>([
    { 用户名: 'demo', 密码: '***' },
  ])
  const [rangeConfig, setRangeConfig] = useState({
    start: '1',
    end: '10',
    step: '1',
    fieldName: 'index',
  })
  const [saving, setSaving] = useState(false)

  const fields = useMemo(
    () =>
      fieldText
        .split(/[,，]/)
        .map((f) => f.trim())
        .filter(Boolean),
    [fieldText],
  )

  const previewRows = useMemo(() => {
    if (source === 'range') {
      return buildRangeRows({
        start: Number(rangeConfig.start) || 0,
        end: Number(rangeConfig.end) || 0,
        step: Number(rangeConfig.step) || 1,
        fieldName: rangeConfig.fieldName.trim() || 'index',
      })
    }
    return tableRows
  }, [source, tableRows, rangeConfig])

  const variableHint = buildVariableHint(
    source === 'range' ? [rangeConfig.fieldName.trim() || 'index'] : fields,
    rowVar,
  )

  const addTableRow = () => {
    setTableRows((prev) => [...prev, emptyRow(fields.length ? fields : ['col_1'])])
  }

  const updateCell = (rowIndex: number, field: string, value: string) => {
    setTableRows((prev) =>
      prev.map((row, idx) => (idx === rowIndex ? { ...row, [field]: value } : row)),
    )
  }

  const removeRow = (rowIndex: number) => {
    setTableRows((prev) => prev.filter((_, idx) => idx !== rowIndex))
  }

  const handleCsvUpload = async (file: File | null) => {
    if (!file) return
    try {
      const text = await file.text()
      const parsed = parseCsvText(text)
      if (!parsed.fields.length) {
        toast.warning('CSV 文件为空')
        return
      }
      setFieldText(parsed.fields.join(','))
      setTableRows(parsed.rows)
      setSource('table')
      toast.success(`已解析 ${parsed.rows.length} 行数据`)
    } catch {
      toast.error('CSV 解析失败')
    }
  }

  const handleSave = async () => {
    if (!datasetName.trim()) {
      toast.warning('请填写方案名称')
      return
    }
    const records = previewRows.map((row) => ({ ...row }))
    if (!records.length) {
      toast.warning('请至少准备一行测试数据')
      return
    }
    const schemaFields = Object.keys(records[0]).map((key) => ({
      key,
      label: key,
      type: 'string',
    }))
    setSaving(true)
    try {
      await createUiTestDataset({
        project_id: projectId,
        name: datasetName.trim(),
        description: `数据驱动 · ${source} · 行变量 ${rowVar || 'row'}`,
        fields_schema: schemaFields,
        records,
      })
      toast.success('数据驱动方案已保存到数据集')
      onSaved?.()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  const displayFields =
    source === 'range'
      ? [rangeConfig.fieldName.trim() || 'index']
      : fields.length
        ? fields
        : Object.keys(tableRows[0] || { col_1: '' })

  return (
    <div className="ui-data-drive">
      <div className="ui-data-drive__intro">
        <p>
          数据驱动用于同一套用例步骤在多组输入上重复执行。保存后会写入「数据集」，执行时可绑定到任务或在编排中引用
          {' '}
          <code>{'{{字段名}}'}</code>
          {' '}
          占位符。
        </p>
      </div>

      <div className="ui-data-drive__toolbar">
        <FormFieldInline label="方案名称">
          <Input value={datasetName} onChange={(e) => setDatasetName(e.target.value)} />
        </FormFieldInline>
        <FormFieldInline label="数据来源">
          <Select
            value={source}
            onValueChange={(v) => setSource(v as DataDriveSource)}
            items={[
              { id: 'table', label: '手动表格', value: 'table' },
              { id: 'range', label: '数字序列', value: 'range' },
              { id: 'csv', label: 'CSV 导入', value: 'csv' },
            ]}
          />
        </FormFieldInline>
        <FormFieldInline label="行变量名">
          <Input
            value={rowVar}
            onChange={(e) => setRowVar(e.target.value)}
            placeholder="row"
          />
        </FormFieldInline>
      </div>

      {source === 'table' ? (
        <div className="ui-data-drive__section">
          <FormFieldInline label="字段名">
            <Input
              value={fieldText}
              onChange={(e) => setFieldText(e.target.value)}
              placeholder="用户名,密码"
            />
          </FormFieldInline>
          <div className="ui-data-drive__table-wrap">
            <table className="ui-data-drive__table">
              <thead>
                <tr>
                  {displayFields.map((field) => (
                    <th key={field}>{field}</th>
                  ))}
                  <th className="w-16">操作</th>
                </tr>
              </thead>
              <tbody>
                {tableRows.map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {displayFields.map((field) => (
                      <td key={field}>
                        <Input
                          value={row[field] ?? ''}
                          onChange={(e) => updateCell(rowIndex, field, e.target.value)}
                        />
                      </td>
                    ))}
                    <td>
                      <button
                        type="button"
                        className="ui-data-drive__icon-btn"
                        onClick={() => removeRow(rowIndex)}
                        aria-label="删除行"
                      >
                        <IconTrash size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Button size="sm" variant="bordered" colors="primary" onClick={addTableRow}>
            <IconPlus size={14} />
            添加一行
          </Button>
        </div>
      ) : null}

      {source === 'range' ? (
        <div className="ui-data-drive__section ui-data-drive__range">
          <FormFieldInline label="字段名">
            <Input
              value={rangeConfig.fieldName}
              onChange={(e) => setRangeConfig((p) => ({ ...p, fieldName: e.target.value }))}
            />
          </FormFieldInline>
          <FormFieldInline label="起始">
            <Input
              value={rangeConfig.start}
              onChange={(e) => setRangeConfig((p) => ({ ...p, start: e.target.value }))}
            />
          </FormFieldInline>
          <FormFieldInline label="结束">
            <Input
              value={rangeConfig.end}
              onChange={(e) => setRangeConfig((p) => ({ ...p, end: e.target.value }))}
            />
          </FormFieldInline>
          <FormFieldInline label="步长">
            <Input
              value={rangeConfig.step}
              onChange={(e) => setRangeConfig((p) => ({ ...p, step: e.target.value }))}
            />
          </FormFieldInline>
        </div>
      ) : null}

      {source === 'csv' ? (
        <div className="ui-data-drive__section">
          <label className="ui-data-drive__upload">
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => void handleCsvUpload(e.target.files?.[0] ?? null)}
            />
            <span>选择 CSV 文件上传</span>
          </label>
          <p className="ui-data-drive__hint">首行为表头，后续每行一组测试数据；上传后可在「手动表格」模式继续编辑。</p>
        </div>
      ) : null}

      <div className="ui-data-drive__preview">
        <div className="ui-data-drive__preview-head">
          <span>预览 · 共 {previewRows.length} 组</span>
          <span className="ui-data-drive__hint">引用方式：{variableHint}</span>
        </div>
        <div className="ui-data-drive__preview-body">
          {previewRows.slice(0, 5).map((row, idx) => (
            <code key={idx} className="ui-data-drive__preview-row">
              {JSON.stringify(row)}
            </code>
          ))}
          {previewRows.length > 5 ? (
            <span className="ui-data-drive__hint">… 还有 {previewRows.length - 5} 组</span>
          ) : null}
        </div>
      </div>

      <div className="ui-data-drive__footer">
        <Button colors="primary" disabled={saving} onClick={() => void handleSave()}>
          保存到数据集
        </Button>
      </div>
    </div>
  )
}

function FormFieldInline({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="ui-data-drive__field">
      <span>{label}</span>
      {children}
    </label>
  )
}
