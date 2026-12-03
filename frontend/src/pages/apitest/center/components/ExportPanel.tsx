import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiAutoCollectionAPI, ApiAutoEnvironmentAPI, ApiAutoExportAPI, ApiAutoProjectAPI, ApiAutoRequestAPI } from '@/api/apitest'
import { IconTrash } from '@tabler/icons-react'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Tag from '@ntestercui/Tag'
import { Checkbox } from '@ntestercui/Checkbox'
import Segment from '@ntestercui/Segment'
import Steps from '@ntestercui/Steps'
import FormField from '@/components/business/FormField'
import { AppTable, type DataColumn } from '@/components/core/tables'
import type { ApiAutoExportFormat } from '@/api/apitest'
import toast from '@/utils/core/toast'
import { unwrapArray } from '../../utils'
import {
  buildFilteredProjectJson,
  buildPostmanCollection,
  downloadTextFile,
  type ExportHttpRequest,
} from '../../utils/exportBuild'
import { formatIsoDateTime } from '../../utils/runDisplay'
import {
  COL_FOLDER_OPTIONS,
  loadColDraft,
  stepCount,
} from '../../utils/useApiColDraft'
import {
  defaultExportSettings,
  EXPORT_FORMAT_META,
  exportTaskStatusLabel,
  exportTaskStatusTone,
  formatLabel,
  loadExportTasks,
  newExportTaskId,
  saveExportTasks,
  type ExportContentMode,
  type ExportFormatKey,
  type ExportTaskRecord,
  type ExportWizardSettings,
} from '../../utils/useApiExportDraft'
import AsideSearch from './studio/AsideSearch'

const WIZARD_STEPS = [
  { key: 0, title: '选择导出内容' },
  { key: 1, title: '选择导出格式' },
  { key: 2, title: '配置导出选项' },
  { key: 3, title: '确认导出' },
]

const CONTENT_MODE_LABEL: Record<ExportContentMode, string> = {
  collection: '按集合导出',
  tag: '按标签导出',
  status: '按接口状态导出',
}

interface ColRow {
  id: number
  name: string
  steps: { request_id?: number; sleep_ms?: number }[]
}

interface ColPreviewRow {
  id: number
  name: string
  apiCount: number
  stepCount: number
}

function unwrapProjectMeta(res: unknown, projectId: number) {
  const root = (res as { data?: unknown })?.data ?? res
  const p = (root && typeof root === 'object' ? root : {}) as {
    id?: number
    name?: string
    description?: string
  }
  return {
    id: p.id || projectId,
    name: p.name || `项目 ${projectId}`,
    description: p.description || '',
  }
}

export function ExportPanel({ projectId }: { projectId: number }) {
  const [wizardStep, setWizardStep] = useState(0)
  const [contentMode, setContentMode] = useState<ExportContentMode>('collection')
  const [exportFormat, setExportFormat] = useState<ExportFormatKey>('postman')
  const [settings, setSettings] = useState<ExportWizardSettings>(defaultExportSettings())
  const [colSearch, setColSearch] = useState('')
  const [taskSearch, setTaskSearch] = useState('')
  const [selectedColIds, setSelectedColIds] = useState<number[]>([])
  const [collections, setCollections] = useState<ColRow[]>([])
  const [httpRequests, setHttpRequests] = useState<ExportHttpRequest[]>([])
  const [environments, setEnvironments] = useState<unknown[]>([])
  const [projectMeta, setProjectMeta] = useState({ id: 0, name: '', description: '' })
  const [tasks, setTasks] = useState<ExportTaskRecord[]>([])
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)
  const [lastResult, setLastResult] = useState<{ ok: boolean; message: string } | null>(null)

  const filteredTasks = useMemo(() => {
    const q = taskSearch.trim().toLowerCase()
    return q ? tasks.filter((t) => t.name.toLowerCase().includes(q)) : tasks
  }, [tasks, taskSearch])

  const requestIdsForCollections = useCallback(
    (ids: number[]) => {
      const set = new Set<number>()
      for (const cid of ids) {
        const col = collections.find((c) => c.id === cid)
        for (const s of col?.steps || []) {
          const rid = Number(s.request_id)
          if (rid) set.add(rid)
        }
      }
      return set
    },
    [collections],
  )

  const selectedRequestCount = requestIdsForCollections(selectedColIds).size
  const selectedStepCount = selectedColIds.reduce((n, cid) => {
    const col = collections.find((c) => c.id === cid)
    return n + (col?.steps?.length || 0)
  }, 0)

  const selectedColPreview = useMemo<ColPreviewRow[]>(() => {
    return selectedColIds
      .map((id) => {
        const col = collections.find((c) => c.id === id)
        if (!col) return null
        const rids = new Set((col.steps || []).map((s) => Number(s.request_id)).filter(Boolean))
        return { id: col.id, name: col.name, apiCount: rids.size, stepCount: col.steps?.length || 0 }
      })
      .filter(Boolean) as ColPreviewRow[]
  }, [collections, selectedColIds])

  const folderGroups = useMemo(() => {
    let list = collections
    if (contentMode === 'tag') {
      list = list.filter((c) => loadColDraft(projectId, c.id, c.name).tags.length > 0)
    } else if (contentMode === 'status') {
      list = list.filter((c) => loadColDraft(projectId, c.id, c.name).status === 'enabled')
    }
    const q = colSearch.trim().toLowerCase()
    if (q) list = list.filter((c) => c.name.toLowerCase().includes(q))

    const groups: { key: string; label: string; items: ColRow[] }[] = []
    for (const f of COL_FOLDER_OPTIONS) {
      const items = list.filter((c) => loadColDraft(projectId, c.id, c.name).folderKey === f.key)
      if (items.length) groups.push({ key: f.key, label: f.label, items })
    }
    return groups
  }, [collections, colSearch, contentMode, projectId])

  const previewColumns = useMemo<DataColumn<ColPreviewRow>[]>(
    () => [
      { title: '集合名称', dataIndex: 'name', key: 'name' },
      { title: '接口数量', dataIndex: 'apiCount', key: 'apiCount', width: 88, align: 'center' },
      { title: '请求数量', dataIndex: 'stepCount', key: 'stepCount', width: 88, align: 'center' },
    ],
    [],
  )

  const persistTasks = useCallback(
    (next: ExportTaskRecord[]) => {
      setTasks(next)
      saveExportTasks(projectId, next)
    },
    [projectId],
  )

  const startNewExport = useCallback(() => {
    setActiveTaskId(null)
    setWizardStep(0)
    setContentMode('collection')
    setExportFormat('postman')
    setLastResult(null)
    setSelectedColIds([])
    setSettings(defaultExportSettings())
  }, [])

  const clearColSelection = useCallback(() => {
    setSelectedColIds([])
  }, [])

  const loadMeta = useCallback(async () => {
    try {
      const [colRes, reqRes, envRes, projRes] = await Promise.all([
        ApiAutoCollectionAPI.listCollection({ project_id: projectId }),
        ApiAutoRequestAPI.listRequest({ project_id: projectId }),
        ApiAutoEnvironmentAPI.listEnvironment({ project_id: projectId }),
        ApiAutoProjectAPI.detailProject(projectId),
      ])
      setCollections(unwrapArray<ColRow>(colRes))
      setHttpRequests(unwrapArray<ExportHttpRequest>(reqRes))
      setEnvironments(unwrapArray(envRes))
      setProjectMeta(unwrapProjectMeta(projRes, projectId))
    } catch {
      setCollections([])
      setHttpRequests([])
      setEnvironments([])
    }
  }, [projectId])

  const toggleColSelection = useCallback((colId: number, checked: boolean) => {
    setSelectedColIds((prev) => {
      if (checked) return prev.includes(colId) ? prev : [...prev, colId]
      return prev.filter((id) => id !== colId)
    })
  }, [])

  const confirmExport = useCallback(async () => {
    const taskId = newExportTaskId()
    const task: ExportTaskRecord = {
      id: taskId,
      name: `导出_${formatIsoDateTime(new Date().toISOString()).replace(/[-: ]/g, '').slice(0, 14)}`,
      status: 'running',
      createdAt: formatIsoDateTime(new Date().toISOString()),
      format: exportFormat,
      collectionCount: selectedColIds.length,
      requestCount: selectedRequestCount,
    }
    const nextTasks = [task, ...tasks]
    persistTasks(nextTasks)
    setActiveTaskId(taskId)
    setExporting(true)
    setLastResult(null)
    try {
      const pretty = settings.prettyJson ? 2 : 0
      let filename = 'export'
      let content = ''
      let mime = 'application/json;charset=utf-8'
      const rids = requestIdsForCollections(selectedColIds)
      const requests = httpRequests.filter((r) => rids.has(r.id))

      if (exportFormat === 'postman') {
        if (!requests.length) throw new Error('所选集合无可用接口')
        filename = `${projectMeta.name || 'collection'}.postman.json`
        content = JSON.stringify(buildPostmanCollection(projectMeta.name, requests), null, pretty)
      } else if (
        exportFormat === 'openapi' ||
        exportFormat === 'markdown' ||
        exportFormat === 'project_json'
      ) {
        const serverFormat = exportFormat as ApiAutoExportFormat
        const res = (await ApiAutoExportAPI.exportProject(
          projectId,
          serverFormat,
          settings.baseUrl,
        )) as { format?: string; content?: string; data?: { format?: string; content?: string } }
        const data = res?.data ?? res
        const raw = String(data?.content || '')
        if (!raw) throw new Error('服务端导出内容为空')
        if (exportFormat === 'markdown') {
          filename = `${projectMeta.name || 'api'}.md`
          content = raw
          mime = 'text/markdown;charset=utf-8'
        } else if (exportFormat === 'openapi') {
          filename = `${projectMeta.name || 'openapi'}.openapi.json`
          content = pretty ? JSON.stringify(JSON.parse(raw), null, pretty) : raw
        } else {
          filename = `${projectMeta.name || 'project'}.json`
          content = pretty ? JSON.stringify(JSON.parse(raw), null, pretty) : raw
        }
      } else {
        if (!requests.length) throw new Error('所选集合无可用接口')
        filename = `${projectMeta.name || 'project'}.json`
        const cols = collections.filter((c) => selectedColIds.includes(c.id))
        content = JSON.stringify(
          buildFilteredProjectJson(
            projectMeta,
            settings.includeEnv ? environments : [],
            requests,
            cols,
          ),
          null,
          pretty,
        )
      }

      downloadTextFile(filename, content, mime)
      const exportMode = exportFormat === 'postman' ? '客户端本地生成' : '服务端全量导出'
      const done = {
        ...task,
        status: 'success' as const,
        message: `已导出 ${exportFormat === 'postman' ? requests.length : '全项目'} 个接口（${exportMode}）`,
      }
      setLastResult({ ok: true, message: done.message! })
      persistTasks(nextTasks.map((t) => (t.id === taskId ? done : t)))
      toast.success('导出完成')
    } catch (error) {
      const msg = error instanceof Error ? error.message : '导出失败'
      const failed = { ...task, status: 'failed' as const, error: msg, message: msg }
      setLastResult({ ok: false, message: msg })
      persistTasks(nextTasks.map((t) => (t.id === taskId ? failed : t)))
      toast.error(msg)
    } finally {
      setExporting(false)
    }
  }, [
    collections,
    environments,
    exportFormat,
    httpRequests,
    persistTasks,
    projectId,
    projectMeta,
    requestIdsForCollections,
    selectedColIds,
    selectedRequestCount,
    settings,
    tasks,
  ])

  useEffect(() => {
    setTasks(loadExportTasks(projectId))
    startNewExport()
    void loadMeta()
  }, [projectId, loadMeta, startNewExport])

  useEffect(() => {
    clearColSelection()
  }, [contentMode, clearColSelection])

  return (
    <div className="api-export-page art-full-height">
      <div className="api-export-workbench">
        <aside className="studio-aside api-export-aside">
          <div className="api-export-aside__head">
            <span className="api-export-aside__title">导出历史</span>
            <Button size="sm" colors="primary" onClick={startNewExport}>
              + 新建导出
            </Button>
          </div>
          <div className="aside-toolbar">
            <AsideSearch value={taskSearch} onChange={setTaskSearch} placeholder="搜索导出名称" />
          </div>
          <div className="api-export-task-scroll">
            {filteredTasks.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`api-export-task${activeTaskId === t.id ? ' is-active' : ''}`}
                onClick={() => setActiveTaskId(t.id)}
              >
                <div className="api-export-task__row">
                  <span className="api-export-task__name">{t.name}</span>
                  <Tag size="sm" bordered colors={exportTaskStatusTone(t.status)}>
                    {exportTaskStatusLabel(t.status)}
                  </Tag>
                </div>
                <div className="api-export-task__time">{t.createdAt}</div>
                {t.message ? <div className="api-export-task__msg">{t.message}</div> : null}
              </button>
            ))}
            {!filteredTasks.length ? (
              <p className="api-import-aside__empty">暂无导出记录</p>
            ) : null}
          </div>
          <div className="api-export-aside__foot">
            <span className="api-export-bin">
              <IconTrash size={14} />
              回收站
            </span>
          </div>
        </aside>

        <main className="api-export-main">
          <div className="api-export-main__head">
            <h2 className="api-export-main__title">接口导出</h2>
          </div>

          <p className="tab-hint api-export-info-hint">
            Postman 按所选集合在客户端导出；OpenAPI / Markdown / 全量 JSON 走服务端导出。
          </p>

          <Steps
            current={wizardStep}
            size="small"
            items={WIZARD_STEPS.map((s) => ({ title: s.title }))}
            onChange={setWizardStep}
            className="api-export-steps"
          />

          <div className="api-export-body-scroll">
            {wizardStep === 0 ? (
              <section className="api-export-section">
                <div className="api-export-mode-tabs">
                  <Segment
                    key={contentMode}
                    size="sm"
                    defaultValue={contentMode}
                    options={[
                      { label: '按集合导出', value: 'collection' },
                      { label: '按标签导出', value: 'tag' },
                      { label: '按接口状态导出', value: 'status' },
                    ]}
                    onValueChange={(v) => setContentMode(v as ExportContentMode)}
                  />
                </div>
                <div className="api-export-split">
                  <div className="api-export-col-pane">
                    <h3 className="api-export-pane-title">集合选择</h3>
                    {contentMode === 'tag' ? (
                      <p className="api-export-mode-hint">
                        仅展示已配置标签的集合，请在左侧勾选要导出的集合。
                      </p>
                    ) : null}
                    {contentMode === 'status' ? (
                      <p className="api-export-mode-hint">
                        仅展示状态为「启用」的集合，请在左侧勾选要导出的集合。
                      </p>
                    ) : null}
                    <Input
                      size="sm"
                      value={colSearch}
                      onChange={(e) => setColSearch(e.target.value)}
                      placeholder="搜索集合名称"
                      className="mb-2"
                    />
                    <div className="api-export-col-tree">
                      <p className="api-export-tree-all">
                        全部集合（共 {collections.length} 个集合）
                      </p>
                      {folderGroups.map((group) => (
                        <div key={group.key} className="api-export-tree-group">
                          <div className="api-export-tree-folder">{group.label}</div>
                          {group.items.map((col) => (
                            <label key={col.id} className="api-export-tree-item">
                              <Checkbox
                                checked={selectedColIds.includes(col.id)}
                                onCheckedChange={(v) => toggleColSelection(col.id, v === true)}
                              />
                              <span>
                                {col.name} ({stepCount(col.steps)})
                              </span>
                            </label>
                          ))}
                        </div>
                      ))}
                      {!folderGroups.length ? (
                        <p className="api-export-hint">暂无符合条件的集合</p>
                      ) : null}
                    </div>
                    <div className="api-export-col-foot">
                      <span>
                        已选择：{selectedColIds.length} 个集合，{selectedRequestCount} 个接口
                      </span>
                      <Button variant="light" size="sm" colors="primary" onClick={clearColSelection}>
                        清空选择
                      </Button>
                    </div>
                  </div>
                  <div className="api-export-preview-pane">
                    <h3 className="api-export-pane-title">已选内容预览</h3>
                    <AppTable<ColPreviewRow>
                      rowKey="id"
                      columns={previewColumns}
                      dataSource={selectedColPreview}
                      pagination={false}
                    />
                    <p className="api-export-preview-total">
                      共 {selectedColPreview.length} 个集合，{selectedRequestCount} 个接口，{selectedStepCount}{' '}
                      条请求
                    </p>
                  </div>
                </div>
              </section>
            ) : null}

            {wizardStep === 1 ? (
              <section className="api-export-section">
                <h3 className="api-export-section__title">选择导出格式</h3>
                <div className="api-export-format-grid">
                  {EXPORT_FORMAT_META.map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      disabled={f.key === 'har'}
                      className={`api-export-format-card${exportFormat === f.key ? ' active' : ''}${f.key === 'har' ? ' disabled' : ''}`}
                      onClick={() => f.key !== 'har' && setExportFormat(f.key)}
                    >
                      <span className="api-export-format-card__label">{f.label}</span>
                      <span className="api-export-format-card__desc">{f.desc}</span>
                    </button>
                  ))}
                </div>
              </section>
            ) : null}

            {wizardStep === 2 ? (
              <section className="api-export-section">
                <h3 className="api-export-section__title">配置导出选项</h3>
                <div className="api-export-options-form">
                  <FormField name="Base URL">
                    <Input
                      value={settings.baseUrl}
                      onChange={(e) => setSettings({ ...settings, baseUrl: e.target.value })}
                    />
                  </FormField>
                  <FormField name="导出选项">
                    <div className="api-import-checks">
                      <label className="api-import-checks__item">
                        <Checkbox
                          checked={settings.includeEnv}
                          onCheckedChange={(v) => setSettings({ ...settings, includeEnv: !!v })}
                        />
                        <span>包含环境变量</span>
                      </label>
                      <label className="api-import-checks__item">
                        <Checkbox
                          checked={settings.includeExamples}
                          onCheckedChange={(v) => setSettings({ ...settings, includeExamples: !!v })}
                        />
                        <span>包含示例响应</span>
                      </label>
                      <label className="api-import-checks__item">
                        <Checkbox
                          checked={settings.prettyJson}
                          onCheckedChange={(v) => setSettings({ ...settings, prettyJson: !!v })}
                        />
                        <span>格式化 JSON</span>
                      </label>
                    </div>
                  </FormField>
                  <FormField name="说明">
                    <span className="api-export-hint">
                      {contentMode === 'collection'
                        ? '按集合导出时仅包含所选集合 steps 中的接口；全项目格式将走服务端全量导出后过滤。'
                        : contentMode === 'tag'
                          ? '按标签导出时仅列出已配置标签的集合，导出范围仍由左侧勾选的集合决定。'
                          : '按接口状态导出时仅列出启用状态的集合，导出范围仍由左侧勾选的集合决定。'}
                    </span>
                  </FormField>
                </div>
              </section>
            ) : null}

            {wizardStep === 3 ? (
              <section className="api-export-section">
                {lastResult ? (
                  <div className={`api-import-result api-import-result--${lastResult.ok ? 'ok' : 'err'}`}>
                    <h3 className="api-import-result__title">
                      {lastResult.ok ? '导出成功' : '导出失败'}
                    </h3>
                    <p className="api-import-result__msg">{lastResult.message}</p>
                  </div>
                ) : (
                  <>
                    <h3 className="api-export-section__title">确认导出</h3>
                    <dl className="api-import-confirm-grid">
                      <div>
                        <dt>导出方式</dt>
                        <dd>{CONTENT_MODE_LABEL[contentMode]}</dd>
                      </div>
                      <div>
                        <dt>导出格式</dt>
                        <dd>{formatLabel(exportFormat)}</dd>
                      </div>
                      <div>
                        <dt>集合数</dt>
                        <dd>{selectedColIds.length}</dd>
                      </div>
                      <div>
                        <dt>接口数</dt>
                        <dd>{selectedRequestCount}</dd>
                      </div>
                      <div className="api-import-confirm-grid__full">
                        <dt>Base URL</dt>
                        <dd>{settings.baseUrl}</dd>
                      </div>
                    </dl>
                  </>
                )}
              </section>
            ) : null}
          </div>

          <footer className="api-export-footer">
            {wizardStep > 0 && wizardStep < 3 ? (
              <Button variant="bordered" colors="neutral" onClick={() => setWizardStep((s) => s - 1)}>
                上一步
              </Button>
            ) : null}
            <Button variant="bordered" colors="neutral" onClick={startNewExport}>
              取消
            </Button>
            {wizardStep === 0 ? (
              <Button colors="primary" disabled={!selectedColIds.length} onClick={() => setWizardStep(1)}>
                下一步：选择导出格式
              </Button>
            ) : null}
            {wizardStep === 1 ? (
              <Button colors="primary" onClick={() => setWizardStep(2)}>
                下一步：配置选项
              </Button>
            ) : null}
            {wizardStep === 2 ? (
              <Button colors="primary" onClick={() => setWizardStep(3)}>
                下一步：确认导出
              </Button>
            ) : null}
            {wizardStep === 3 && !lastResult ? (
              <Button colors="primary" loading={exporting} onClick={() => void confirmExport()}>
                开始导出
              </Button>
            ) : null}
            {lastResult?.ok ? (
              <Button colors="primary" onClick={startNewExport}>
                完成
              </Button>
            ) : null}
          </footer>
        </main>
      </div>
    </div>
  )
}
