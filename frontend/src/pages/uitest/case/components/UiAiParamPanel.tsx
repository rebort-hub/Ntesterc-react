import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Tag from '@ntestercui/Tag'
import { JsonCodeEditor } from '@/components/core/editors/CodeEditor'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import { ContentLoading } from '@/components/common/LoadingSpinner'
import { AppTable, type DataColumn } from '@/components/core/tables'
import FormField from '@/components/business/FormField'
import {
  createUiTestDataset,
  createUiTestParam,
  deleteUiTestDataset,
  deleteUiTestParam,
  fetchUiTestDatasets,
  fetchUiTestParams,
  seedUiBuiltinParams,
  updateUiTestDataset,
  updateUiTestParam,
  type UiBuiltinParamItem,
  type UiTestDatasetItem,
  type UiTestParamItem,
} from '@/api/uitest/testData'
import { confirm } from '@/utils/core/modal'
import { buildOpColumn, buildRowActions } from '@/utils/framework/tableHelpers'
import toast from '@/utils/core/toast'
import { UiDataDrivePanel } from './UiDataDrivePanel'

interface UiAiParamPanelProps {
  projectId: number
  paneActive?: boolean
  reloadToken?: number
}

type InnerTab = 'param' | 'dataset' | 'drive'

export function UiAiParamPanel({ projectId, paneActive = true, reloadToken = 0 }: UiAiParamPanelProps) {
  const [innerTab, setInnerTab] = useState<InnerTab>('param')
  const [loading, setLoading] = useState(true)
  const [params, setParams] = useState<UiTestParamItem[]>([])
  const [builtin, setBuiltin] = useState<UiBuiltinParamItem[]>([])
  const [datasets, setDatasets] = useState<UiTestDatasetItem[]>([])
  const [datasetJson, setDatasetJson] = useState('[\n  {"username": "demo", "password": "***"}\n]')
  const [datasetName, setDatasetName] = useState('登录数据集')
  const [paramForm, setParamForm] = useState({ name: '', default_value: '', description: '' })

  const [paramDialogOpen, setParamDialogOpen] = useState(false)
  const [editingParam, setEditingParam] = useState<UiTestParamItem | null>(null)
  const [paramEditForm, setParamEditForm] = useState({ name: '', default_value: '', description: '' })

  const [datasetDialogOpen, setDatasetDialogOpen] = useState(false)
  const [editingDataset, setEditingDataset] = useState<UiTestDatasetItem | null>(null)
  const [datasetEditForm, setDatasetEditForm] = useState({ name: '', description: '', recordsJson: '[]' })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [paramRes, datasetRes] = await Promise.all([
        fetchUiTestParams(projectId),
        fetchUiTestDatasets(projectId),
      ])
      const paramData = ((paramRes as any)?.data ?? paramRes) as {
        items?: UiTestParamItem[]
        builtin?: UiBuiltinParamItem[]
      }
      const datasetData = ((datasetRes as any)?.data ?? datasetRes) as { items?: UiTestDatasetItem[] }
      setParams(paramData?.items || [])
      setBuiltin(paramData?.builtin || [])
      setDatasets(datasetData?.items || [])
    } catch (err: any) {
      toast.error(err?.message || '加载参数化数据失败')
    } finally {
      setLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    if (!paneActive) return
    void load()
  }, [load, paneActive])

  useEffect(() => {
    if (!paneActive || reloadToken <= 0) return
    void load()
  }, [load, paneActive, reloadToken])

  const openEditParam = (row: UiTestParamItem) => {
    setEditingParam(row)
    setParamEditForm({
      name: row.name,
      default_value: row.default_value || '',
      description: row.description || '',
    })
    setParamDialogOpen(true)
  }

  const openEditDataset = (row: UiTestDatasetItem) => {
    setEditingDataset(row)
    setDatasetEditForm({
      name: row.name,
      description: row.description || '',
      recordsJson: JSON.stringify(row.records || [], null, 2),
    })
    setDatasetDialogOpen(true)
  }

  const paramColumns = useMemo<DataColumn<UiTestParamItem>[]>(
    () => [
      { title: '参数名', dataIndex: 'name', width: 140 },
      { title: '类型', dataIndex: 'param_type', width: 88 },
      { title: '默认值', dataIndex: 'default_value', ellipsis: true },
      { title: '说明', dataIndex: 'description', ellipsis: true },
      {
        title: '来源',
        width: 88,
        render: (_: unknown, row) => (
          <Tag size="sm" colors={row.source === 'builtin' ? 'primary' : 'neutral'}>
            {row.source === 'builtin' ? '内置' : '自定义'}
          </Tag>
        ),
      },
      {
        ...buildOpColumn(140),
        render: (_: unknown, row) =>
          buildRowActions(row, [
            { key: 'edit', label: '编辑', onClick: () => openEditParam(row) },
            ...(row.source === 'builtin'
              ? []
              : [
                  {
                    key: 'delete',
                    label: '删除',
                    onClick: () => {
                      confirm({
                        title: '删除参数',
                        content: `确定删除参数「${row.name}」？`,
                        onOk: async () => {
                          await deleteUiTestParam(row.id)
                          toast.success('已删除')
                          await load()
                        },
                      })
                    },
                  },
                ]),
          ]),
      },
    ],
    [load],
  )

  const datasetColumns = useMemo<DataColumn<UiTestDatasetItem>[]>(
    () => [
      { title: '名称', dataIndex: 'name', ellipsis: true },
      { title: '行数', dataIndex: 'record_count', width: 72 },
      { title: '描述', dataIndex: 'description', ellipsis: true },
      {
        ...buildOpColumn(140),
        render: (_: unknown, row) =>
          buildRowActions(row, [
            { key: 'edit', label: '编辑', onClick: () => openEditDataset(row) },
            {
              key: 'delete',
              label: '删除',
              onClick: () => {
                confirm({
                  title: '删除数据集',
                  content: `确定删除数据集「${row.name}」？`,
                  onOk: async () => {
                    await deleteUiTestDataset(row.id)
                    toast.success('已删除')
                    await load()
                  },
                })
              },
            },
          ]),
      },
    ],
    [load],
  )

  const handleSeedBuiltin = async () => {
    try {
      await seedUiBuiltinParams(projectId)
      toast.success('已导入内置参数')
      await load()
    } catch (err: any) {
      toast.error(err?.message || '导入失败')
    }
  }

  const handleCreateParam = async () => {
    if (!paramForm.name.trim()) {
      toast.warning('请填写参数名')
      return
    }
    try {
      await createUiTestParam({
        project_id: projectId,
        name: paramForm.name.trim(),
        default_value: paramForm.default_value,
        description: paramForm.description,
      })
      toast.success('参数已创建')
      setParamForm({ name: '', default_value: '', description: '' })
      await load()
    } catch (err: any) {
      toast.error(err?.message || '创建失败')
    }
  }

  const handleSaveParam = async () => {
    if (!editingParam) return
    if (!paramEditForm.name.trim()) {
      toast.warning('请填写参数名')
      return
    }
    try {
      await updateUiTestParam(editingParam.id, {
        project_id: projectId,
        name: paramEditForm.name.trim(),
        param_type: editingParam.param_type,
        default_value: paramEditForm.default_value,
        description: paramEditForm.description,
        source: editingParam.source || 'custom',
      })
      toast.success('参数已更新')
      setParamDialogOpen(false)
      await load()
    } catch (err: any) {
      toast.error(err?.message || '更新失败')
    }
  }

  const handleCreateDataset = async () => {
    if (!datasetName.trim()) {
      toast.warning('请填写数据集名称')
      return
    }
    let records: Array<Record<string, unknown>> = []
    try {
      const parsed = JSON.parse(datasetJson)
      if (!Array.isArray(parsed)) throw new Error('records 必须是数组')
      records = parsed
    } catch {
      toast.error('数据行 JSON 格式不正确，需为对象数组')
      return
    }
    const fields = records.length
      ? Object.keys(records[0]).map((key) => ({ key, label: key, type: 'string' }))
      : []
    try {
      await createUiTestDataset({
        project_id: projectId,
        name: datasetName.trim(),
        description: 'AI/手工参数化数据集',
        fields_schema: fields,
        records,
      })
      toast.success('数据集已创建')
      await load()
    } catch (err: any) {
      toast.error(err?.message || '创建失败')
    }
  }

  const handleSaveDataset = async () => {
    if (!editingDataset) return
    if (!datasetEditForm.name.trim()) {
      toast.warning('请填写数据集名称')
      return
    }
    let records: Array<Record<string, unknown>> = []
    try {
      const parsed = JSON.parse(datasetEditForm.recordsJson)
      if (!Array.isArray(parsed)) throw new Error('records 必须是数组')
      records = parsed
    } catch {
      toast.error('数据行 JSON 格式不正确')
      return
    }
    const fields = records.length
      ? Object.keys(records[0]).map((key) => ({ key, label: key, type: 'string' }))
      : editingDataset.fields_schema || []
    try {
      await updateUiTestDataset(editingDataset.id, {
        project_id: projectId,
        name: datasetEditForm.name.trim(),
        description: datasetEditForm.description,
        fields_schema: fields,
        records,
      })
      toast.success('数据集已更新')
      setDatasetDialogOpen(false)
      await load()
    } catch (err: any) {
      toast.error(err?.message || '更新失败')
    }
  }

  if (loading) {
    return (
      <div className="content-card ui-ai-param-panel">
        <ContentLoading className="min-h-40" />
      </div>
    )
  }

  return (
    <div className="content-card ui-ai-param-panel">
      <div className="ui-ai-param-panel__head">
        <div>
          <h3 className="ui-ai-draft-panel__title">参数化 · 数据集</h3>
          <p className="ui-ai-param-panel__desc">
            管理项目级变量与数据驱动数据集，供 AI 编排、pytest Playwright 脚本与手动编排引用（{'{{PARAM}}'} 占位）。
          </p>
        </div>
        <div className="ui-ai-param-panel__actions">
          <Button size="sm" variant="bordered" colors="primary" onClick={() => void load()}>刷新</Button>
          <Button size="sm" variant="bordered" colors="primary" onClick={() => void handleSeedBuiltin()}>导入内置参数</Button>
        </div>
      </div>

      <div className="ui-ai-param-panel__tabs">
        <button
          type="button"
          className={`ui-ai-param-panel__tab ${innerTab === 'param' ? 'is-active' : ''}`}
          onClick={() => setInnerTab('param')}
        >
          参数配置
        </button>
        <button
          type="button"
          className={`ui-ai-param-panel__tab ${innerTab === 'dataset' ? 'is-active' : ''}`}
          onClick={() => setInnerTab('dataset')}
        >
          数据集
        </button>
        <button
          type="button"
          className={`ui-ai-param-panel__tab ${innerTab === 'drive' ? 'is-active' : ''}`}
          onClick={() => setInnerTab('drive')}
        >
          数据驱动
        </button>
      </div>

      {innerTab === 'param' ? (
        <div className="ui-ai-param-panel__body">
          {builtin.length ? (
            <div className="ui-ai-param-panel__builtin">
              <div className="ui-ai-param-panel__section-title">内置参数模板</div>
              <div className="ui-ai-param-panel__builtin-grid">
                {builtin.map((item) => (
                  <div key={item.name} className="ui-ai-param-panel__builtin-card">
                    <div className="font-medium">{item.name}</div>
                    <div className="text-xs text-muted-foreground">{item.description}</div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <div className="ui-ai-param-panel__form">
            <Input
              placeholder="参数名，如 API_TOKEN"
              value={paramForm.name}
              onChange={(e) => setParamForm((prev) => ({ ...prev, name: e.target.value }))}
            />
            <Input
              placeholder="默认值"
              value={paramForm.default_value}
              onChange={(e) => setParamForm((prev) => ({ ...prev, default_value: e.target.value }))}
            />
            <Input
              placeholder="说明"
              value={paramForm.description}
              onChange={(e) => setParamForm((prev) => ({ ...prev, description: e.target.value }))}
            />
            <Button onClick={() => void handleCreateParam()}>新增参数</Button>
          </div>

          <AppTable rowKey="id" columns={paramColumns} dataSource={params} pagination={false} />
        </div>
      ) : innerTab === 'dataset' ? (
        <div className="ui-ai-param-panel__body">
          <div className="ui-ai-param-panel__form ui-ai-param-panel__form--dataset">
            <Input
              placeholder="数据集名称"
              value={datasetName}
              onChange={(e) => setDatasetName(e.target.value)}
            />
            <JsonCodeEditor
              className="ui-ai-param-panel__json"
              minHeight={180}
              value={datasetJson}
              onChange={setDatasetJson}
            />
            <Button onClick={() => void handleCreateDataset()}>新增数据集</Button>
          </div>
          <AppTable rowKey="id" columns={datasetColumns} dataSource={datasets} pagination={false} />
        </div>
      ) : (
        <div className="ui-ai-param-panel__body">
          <UiDataDrivePanel projectId={projectId} onSaved={() => void load()} />
        </div>
      )}

      <Dialog hideFooter open={paramDialogOpen} onOpenChange={setParamDialogOpen}>
        <div className="module-dialog-body">
          <h3 className="text-base font-semibold">编辑参数</h3>
          <FormField name="参数名" required>
            <Input
              value={paramEditForm.name}
              onChange={(e) => setParamEditForm((p) => ({ ...p, name: e.target.value }))}
            />
          </FormField>
          <FormField name="默认值">
            <Input
              value={paramEditForm.default_value}
              onChange={(e) => setParamEditForm((p) => ({ ...p, default_value: e.target.value }))}
            />
          </FormField>
          <FormField name="说明">
            <Input
              value={paramEditForm.description}
              onChange={(e) => setParamEditForm((p) => ({ ...p, description: e.target.value }))}
            />
          </FormField>
          <div className="module-dialog-footer">
            <DialogClose>
              <Button variant="bordered" colors="primary">取消</Button>
            </DialogClose>
            <Button onClick={() => void handleSaveParam()}>保存</Button>
          </div>
        </div>
      </Dialog>

      <Dialog hideFooter open={datasetDialogOpen} onOpenChange={setDatasetDialogOpen}>
        <div className="module-dialog-body">
          <h3 className="text-base font-semibold">编辑数据集</h3>
          <FormField name="名称" required>
            <Input
              value={datasetEditForm.name}
              onChange={(e) => setDatasetEditForm((p) => ({ ...p, name: e.target.value }))}
            />
          </FormField>
          <FormField name="描述">
            <Input
              value={datasetEditForm.description}
              onChange={(e) => setDatasetEditForm((p) => ({ ...p, description: e.target.value }))}
            />
          </FormField>
          <FormField name="数据行 JSON">
            <JsonCodeEditor
              className="ui-ai-param-panel__json"
              minHeight={280}
              value={datasetEditForm.recordsJson}
              onChange={(value) => setDatasetEditForm((p) => ({ ...p, recordsJson: value }))}
            />
          </FormField>
          <div className="module-dialog-footer">
            <DialogClose>
              <Button variant="bordered" colors="primary">取消</Button>
            </DialogClose>
            <Button onClick={() => void handleSaveDataset()}>保存</Button>
          </div>
        </div>
      </Dialog>
    </div>
  )
}
