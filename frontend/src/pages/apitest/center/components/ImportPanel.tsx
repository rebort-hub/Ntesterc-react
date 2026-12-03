import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ApiAutoCollectionAPI, ApiAutoFolderAPI, ApiAutoToolAPI } from '@/api/apitest'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import CodeEditor, { guessCodeLanguage } from '@/components/core/editors/CodeEditor'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import { Checkbox } from '@ntestercui/Checkbox'
import Segment from '@ntestercui/Segment'
import { IconCircleCheck } from '@tabler/icons-react'
import AsideSearch from './studio/AsideSearch'
import FormField from '@/components/business/FormField'
import { AppTable, type DataColumn } from '@/components/core/tables'
import toast from '@/utils/core/toast'
import { unwrapArray } from '../../utils'
import {
  countYamlOperations,
  detectFormatFromJson,
  formatFileSize,
  isOpenApiYamlText,
  previewFromDocument,
  type ImportPreviewRow,
} from '../../utils/importPreview'
import { formatIsoDateTime } from '../../utils/runDisplay'
import {
  defaultImportSettings,
  IMPORT_METHOD_META,
  importModeLabel,
  loadImportTasks,
  newTaskId,
  saveImportTasks,
  taskStatusLabel,
  taskStatusTone,
  type ImportMethodKey,
  type ImportTaskRecord,
  type ImportWizardSettings,
} from '../../utils/useApiImportDraft'
import Steps from '@ntestercui/Steps'

const WIZARD_STEPS = [
  { key: 0, title: '选择导入方式' },
  { key: 1, title: '上传/填写' },
  { key: 2, title: '预览映射' },
  { key: 3, title: '确认导入' },
]

function unwrapImportData(res: unknown): Record<string, unknown> {
  const root = res as { data?: Record<string, unknown> } | Record<string, unknown>
  if (root && typeof root === 'object' && root.data && typeof root.data === 'object') {
    return root.data as Record<string, unknown>
  }
  return (root as Record<string, unknown>) || {}
}

export function ImportPanel({ projectId }: { projectId: number }) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [wizardStep, setWizardStep] = useState(0)
  const [method, setMethod] = useState<ImportMethodKey>('postman')
  const [uploadMode, setUploadMode] = useState<'file' | 'url'>('file')
  const [pasteJson, setPasteJson] = useState('')
  const [curlText, setCurlText] = useState('')
  const [swaggerUrl, setSwaggerUrl] = useState('')
  const [swaggerBearer, setSwaggerBearer] = useState('')
  const [parsedDoc, setParsedDoc] = useState<Record<string, unknown> | null>(null)
  const [importIsYaml, setImportIsYaml] = useState(false)
  const [parseOk, setParseOk] = useState(false)
  const [importing, setImporting] = useState(false)
  const [lastResult, setLastResult] = useState<{ ok: boolean; message: string } | null>(null)
  const [settings, setSettings] = useState<ImportWizardSettings>(defaultImportSettings())
  const [tasks, setTasks] = useState<ImportTaskRecord[]>([])
  const [taskSearch, setTaskSearch] = useState('')
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null)
  const [folders, setFolders] = useState<{ id: number; name: string }[]>([])
  const [collections, setCollections] = useState<{ id: number; name: string }[]>([])
  const [uploadedFile, setUploadedFile] = useState({ name: '', size: 0, sizeLabel: '' })

  const currentMethodMeta = IMPORT_METHOD_META.find((m) => m.key === method)

  const preview = useMemo(() => {
    if (importIsYaml && pasteJson.trim()) {
      const count = countYamlOperations(pasteJson)
      return { count, rows: [] as ImportPreviewRow[] }
    }
    if (!parsedDoc) return { count: 0, rows: [] as ImportPreviewRow[] }
    const kind = method === 'swagger' || method === 'custom' || method === 'apifox' ? 'swagger' : method
    return previewFromDocument(kind, parsedDoc)
  }, [importIsYaml, parsedDoc, method, pasteJson])

  const filteredTasks = useMemo(() => {
    const q = taskSearch.trim().toLowerCase()
    if (!q) return tasks
    return tasks.filter((t) => t.name.toLowerCase().includes(q))
  }, [tasks, taskSearch])

  const canNextFromStep1 =
    (method === 'swagger' && uploadMode === 'url' && !!swaggerUrl.trim()) ||
    (method === 'curl' && (!!curlText.trim() || !!pasteJson.trim())) ||
    parseOk ||
    !!pasteJson.trim()

  const previewTableRows = useMemo(
    () => preview.rows.map((row, index) => ({ ...row, _rowKey: String(index) })),
    [preview.rows],
  )

  const previewColumns = useMemo<DataColumn<ImportPreviewRow & { _rowKey?: string }>[]>(
    () => [
      {
        title: '#',
        width: 48,
        render: (_: unknown, __: ImportPreviewRow, index: number) => index + 1,
      },
      { title: '接口名称', dataIndex: 'name', ellipsis: true },
      {
        title: '目录',
        dataIndex: 'folder',
        width: 160,
        ellipsis: true,
        render: (v?: string) => v || '—',
      },
      { title: '方法', dataIndex: 'method', width: 80 },
      { title: '路径', dataIndex: 'path', ellipsis: true },
    ],
    [],
  )

  const persistTasks = useCallback(
    (next: ImportTaskRecord[]) => {
      setTasks(next)
      saveImportTasks(projectId, next)
    },
    [projectId],
  )

  const startNewImport = useCallback(() => {
    setActiveTaskId(null)
    setWizardStep(0)
    setLastResult(null)
    setParsedDoc(null)
    setImportIsYaml(false)
    setParseOk(false)
    setPasteJson('')
    setCurlText('')
    setSwaggerUrl('')
    setSwaggerBearer('')
    setUploadMode('file')
    setUploadedFile({ name: '', size: 0, sizeLabel: '' })
    setSettings(defaultImportSettings())
  }, [])

  const tryParseContent = useCallback(
    (text = pasteJson) => {
      setParseOk(false)
      setParsedDoc(null)
      setImportIsYaml(false)
      const trimmed = text.trim()
      if (!trimmed) return
      if (isOpenApiYamlText(trimmed)) {
        setImportIsYaml(true)
        setParseOk(true)
        if (method === 'postman') setMethod('swagger')
        return
      }
      try {
        const doc = JSON.parse(trimmed) as Record<string, unknown>
        setParsedDoc(doc)
        setParseOk(true)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'JSON 解析失败')
      }
    },
    [method, pasteJson],
  )

  const onFileChange = useCallback(async (file: File) => {
    setUploadedFile({ name: file.name, size: file.size, sizeLabel: formatFileSize(file.size) })
    const text = await file.text()
    setPasteJson(text)
    setImportIsYaml(false)
    setParsedDoc(null)
    try {
      const doc = JSON.parse(text) as Record<string, unknown>
      setParsedDoc(doc)
      const detected = detectFormatFromJson(doc)
      if (detected === 'postman') setMethod('postman')
      if (detected === 'swagger' && method === 'postman') setMethod('swagger')
      if (detected === 'apifox') setMethod('apifox')
      setParseOk(true)
    } catch {
      if (isOpenApiYamlText(text)) {
        setImportIsYaml(true)
        setParseOk(true)
        setMethod('swagger')
        toast.success('已识别为 OpenAPI YAML，导入时将按 tags 创建目录')
      } else {
        setParseOk(false)
        toast.error('无法解析为 JSON 或 OpenAPI YAML，请检查文件格式')
      }
    }
  }, [method])

  const goStep2 = useCallback(() => {
    if (method === 'swagger' && uploadMode === 'url') {
      if (!swaggerUrl.trim()) {
        toast.error('请填写 OpenAPI 地址')
        return
      }
      setWizardStep(2)
      setParseOk(true)
      return
    }
    if (method === 'curl' && curlText.trim() && !pasteJson.trim()) {
      setWizardStep(2)
      setParseOk(true)
      return
    }
    tryParseContent()
    const trimmed = pasteJson.trim()
    const yamlReady = isOpenApiYamlText(trimmed)
    if (!yamlReady && !trimmed) {
      toast.error('请上传文件或粘贴 OpenAPI JSON/YAML')
      return
    }
    if (yamlReady) {
      setImportIsYaml(true)
      setParseOk(true)
    }
    setWizardStep(2)
  }, [curlText, method, pasteJson, swaggerUrl, tryParseContent, uploadMode])

  const genericFormat = useCallback(() => {
    const map: Record<ImportMethodKey, string> = {
      postman: 'postman',
      swagger: 'openapi',
      apifox: 'apifox',
      curl: 'openapi',
      har: 'openapi',
      yapi: 'yapi',
      custom: 'openapi',
    }
    return map[method] || 'openapi'
  }, [method])

  const confirmImport = useCallback(async () => {
    const taskId = newTaskId()
    const taskName = `${currentMethodMeta?.label || '导入'}_${formatIsoDateTime(new Date().toISOString()).replace(/[-: ]/g, '').slice(0, 14)}`
    const task: ImportTaskRecord = {
      id: taskId,
      name: taskName,
      method,
      status: 'running',
      createdAt: formatIsoDateTime(new Date().toISOString()),
      fileName: uploadedFile.name || undefined,
      apiCount: preview.count,
    }
    const nextTasks = [task, ...tasks]
    persistTasks(nextTasks)
    setActiveTaskId(taskId)
    setImporting(true)
    setLastResult(null)
    try {
      let data: Record<string, unknown> = {}
      const folderId = settings.folderId ?? undefined
      const envName = settings.importEnv ? 'imported' : 'imported'
      if (method === 'swagger' && uploadMode === 'url') {
        data = unwrapImportData(
          await ApiAutoToolAPI.importSwaggerUrl({
            project_id: projectId,
            url: swaggerUrl.trim(),
            bearer_token: swaggerBearer || undefined,
            environment_name: envName,
            folder_id: folderId,
            organize_by_tags: true,
          }),
        )
      } else if (method === 'postman') {
        const doc = parsedDoc || (JSON.parse(pasteJson) as Record<string, unknown>)
        data = unwrapImportData(
          await ApiAutoToolAPI.importPostman({
            project_id: projectId,
            collection: doc,
            folder_id: folderId,
          }),
        )
      } else if (method === 'swagger' || (method === 'apifox' && (importIsYaml || parsedDoc?.paths))) {
        const openapiPayload = importIsYaml
          ? {
              project_id: projectId,
              spec_text: pasteJson,
              folder_id: folderId,
              environment_name: envName,
              organize_by_tags: true,
            }
          : {
              project_id: projectId,
              spec: parsedDoc || (JSON.parse(pasteJson) as Record<string, unknown>),
              folder_id: folderId,
              environment_name: envName,
              organize_by_tags: true,
            }
        data = unwrapImportData(await ApiAutoToolAPI.importOpenapi(openapiPayload))
      } else if (method === 'curl') {
        data = unwrapImportData(
          await ApiAutoToolAPI.importCurl({
            project_id: projectId,
            curl_text: (curlText || pasteJson).trim(),
            folder_id: folderId,
          }),
        )
      } else if (method === 'har') {
        const doc = parsedDoc || (JSON.parse(pasteJson) as Record<string, unknown>)
        data = unwrapImportData(
          await ApiAutoToolAPI.importHar({
            project_id: projectId,
            har: doc,
            folder_id: folderId,
          }),
        )
      } else if (method === 'custom' && pasteJson.trim().startsWith('[')) {
        const payload = JSON.parse(pasteJson) as unknown
        const isDubbo =
          Array.isArray(payload) &&
          payload.some(
            (row) => typeof row === 'object' && row && ('interface' in row || 'dubbo_method' in row),
          )
        data = unwrapImportData(
          await (isDubbo ? ApiAutoToolAPI.importDubboLog : ApiAutoToolAPI.importHttpLog)({
            project_id: projectId,
            payload,
            folder_id: folderId,
          }),
        )
      } else {
        const doc = parsedDoc || (JSON.parse(pasteJson) as Record<string, unknown>)
        data = unwrapImportData(
          await ApiAutoToolAPI.importGeneric({
            project_id: projectId,
            format: genericFormat(),
            document: doc,
            folder_id: folderId,
            environment_name: envName,
            organize_by_tags: true,
          }),
        )
      }
      const created = Number(data.created_requests ?? data.created ?? 0)
      const folderCount = Number(data.created_folders ?? 0)
      const folderHint = folderCount > 0 ? `，新建 ${folderCount} 个目录` : ''
      const message = `成功导入 ${created || preview.count} 个接口${folderHint}`
      const done: ImportTaskRecord = {
        ...task,
        status: 'success',
        apiCount: created || preview.count,
        message,
      }
      setLastResult({ ok: true, message })
      toast.success(message)
      persistTasks(nextTasks.map((t) => (t.id === taskId ? done : t)))
    } catch (error) {
      const msg = error instanceof Error ? error.message : '导入失败'
      const failed: ImportTaskRecord = { ...task, status: 'failed', message: msg }
      setLastResult({ ok: false, message: msg })
      toast.error(msg)
      persistTasks(nextTasks.map((t) => (t.id === taskId ? failed : t)))
    } finally {
      setImporting(false)
    }
  }, [
    curlText,
    currentMethodMeta?.label,
    genericFormat,
    importIsYaml,
    method,
    parsedDoc,
    pasteJson,
    persistTasks,
    preview.count,
    projectId,
    settings.folderId,
    settings.importEnv,
    swaggerBearer,
    swaggerUrl,
    tasks,
    uploadMode,
    uploadedFile.name,
  ])

  useEffect(() => {
    setTasks(loadImportTasks(projectId))
    startNewImport()
    void (async () => {
      try {
        const [fRes, cRes] = await Promise.all([
          ApiAutoFolderAPI.listFolder({ project_id: projectId }),
          ApiAutoCollectionAPI.listCollection({ project_id: projectId }),
        ])
        setFolders(unwrapArray<{ id: number; name: string }>(fRes))
        setCollections(unwrapArray<{ id: number; name: string }>(cRes))
      } catch {
        setFolders([])
        setCollections([])
      }
    })()
  }, [projectId, startNewImport])

  useEffect(() => {
    if (wizardStep >= 1 && pasteJson) tryParseContent(pasteJson)
  }, [pasteJson, tryParseContent, wizardStep])

  return (
    <div className="api-import-page art-full-height">
      <div className="api-import-workbench">
        <aside className="studio-aside api-import-aside">
          <div className="api-import-aside__head">
            <span className="api-import-aside__title">导入管理</span>
            <Button size="sm" colors="primary" onClick={startNewImport}>
              + 新建导入
            </Button>
          </div>
          <div className="aside-toolbar">
            <AsideSearch value={taskSearch} onChange={setTaskSearch} placeholder="搜索导入任务名称" />
          </div>
          <div className="api-import-task-scroll">
            {filteredTasks.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`api-import-task${activeTaskId === t.id ? ' is-active' : ''}`}
                onClick={() => {
                  setActiveTaskId(t.id)
                  setMethod(t.method)
                }}
              >
                <div className="api-import-task__row">
                  <span className="api-import-task__name">{t.name}</span>
                  <Tag size="sm" bordered colors={taskStatusTone(t.status)}>
                    {taskStatusLabel(t.status)}
                  </Tag>
                </div>
                <div className="api-import-task__time">{t.createdAt}</div>
                {t.message ? <div className="api-import-task__msg">{t.message}</div> : null}
              </button>
            ))}
            {!filteredTasks.length ? (
              <p className="api-import-aside__empty">暂无导入记录</p>
            ) : null}
          </div>
        </aside>

        <main className="api-import-main">
          <div className="api-import-main__head">
            <h2 className="api-import-main__title">接口导入</h2>
          </div>

          <Steps
            current={wizardStep}
            size="small"
            items={WIZARD_STEPS.map((s) => ({ title: s.title }))}
            onChange={setWizardStep}
            className="api-import-steps"
          />

          <div className="api-import-body-scroll">
            {wizardStep === 0 ? (
              <section className="api-import-section">
                <h3 className="api-import-section__title">选择导入方式</h3>
                <div className="api-import-method-grid">
                  {IMPORT_METHOD_META.map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      className={`api-import-method-card${method === m.key ? ' active' : ''}`}
                      onClick={() => setMethod(m.key)}
                    >
                      <span className="api-import-method-card__label">{m.label}</span>
                      <span className="api-import-method-card__desc">{m.desc}</span>
                    </button>
                  ))}
                </div>
              </section>
            ) : null}

            {wizardStep === 1 ? (
              <section className="api-import-section api-import-section--split">
                <div className="api-import-upload-col">
                  <h3 className="api-import-section__title">上传文件</h3>
                  {method !== 'swagger' || uploadMode === 'file' ? (
                    <>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept={currentMethodMeta?.exts || '.json'}
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0]
                          if (file) void onFileChange(file)
                          e.target.value = ''
                        }}
                      />
                      <button
                        type="button"
                        className="api-import-dropzone"
                        onClick={() => fileInputRef.current?.click()}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault()
                          const file = e.dataTransfer.files?.[0]
                          if (file) void onFileChange(file)
                        }}
                      >
                        <span className="api-import-dropzone__title">拖拽文件到此处，或点击上传</span>
                        <span className="api-import-dropzone__hint">
                          支持 {currentMethodMeta?.exts || '.json'} 等格式
                        </span>
                      </button>
                    </>
                  ) : null}
                  {method === 'swagger' ? (
                    <>
                      <div className="api-import-swagger-tabs">
                        <Segment
                          size="sm"
                          defaultValue={uploadMode}
                          options={[
                            { label: '本地文件', value: 'file' },
                            { label: '在线地址', value: 'url' },
                          ]}
                          onValueChange={(v) => setUploadMode(v as 'file' | 'url')}
                        />
                      </div>
                      {uploadMode === 'url' ? (
                        <div className="api-import-url-box">
                          <Input
                            value={swaggerUrl}
                            onChange={(e) => setSwaggerUrl(e.target.value)}
                            placeholder="https://example.com/v3/openapi.json"
                          />
                          <Input
                            type="password"
                            value={swaggerBearer}
                            onChange={(e) => setSwaggerBearer(e.target.value)}
                            placeholder="Bearer Token（可选）"
                          />
                        </div>
                      ) : null}
                    </>
                  ) : null}
                  {method === 'curl' ? (
                    <CodeEditor
                      language="plaintext"
                      minHeight={200}
                      value={curlText}
                      onChange={setCurlText}
                    />
                  ) : null}
                  <CodeEditor
                    minHeight={200}
                    value={pasteJson}
                    language={guessCodeLanguage(pasteJson, 'json')}
                    onChange={setPasteJson}
                  />
                  {uploadedFile.name ? (
                    <div className="api-import-file-chip">
                      <IconCircleCheck size={16} className="text-emerald-600" />
                      <span>{uploadedFile.name}</span>
                      <span className="api-import-file-chip__size">{uploadedFile.sizeLabel}</span>
                      <Button
                        size="sm"
                        variant="light"
                        colors="danger"
                        onClick={() => setUploadedFile({ name: '', size: 0, sizeLabel: '' })}
                      >
                        移除
                      </Button>
                    </div>
                  ) : null}
                </div>
                <div className="api-import-side-col">
                  <div className="api-import-info-card">
                    <h4 className="api-import-info-card__title">文件信息</h4>
                    <ul className="api-import-info-list">
                      <li>
                        <span>文件名</span>
                        {uploadedFile.name || '—'}
                      </li>
                      <li>
                        <span>大小</span>
                        {uploadedFile.sizeLabel || '—'}
                      </li>
                      <li>
                        <span>格式</span>
                        {currentMethodMeta?.label || '—'}
                      </li>
                      <li>
                        <span>接口数量</span>
                        {preview.count || '—'}
                      </li>
                      <li>
                        <span>解析状态</span>
                        {parseOk ? '已解析' : '待解析'}
                      </li>
                    </ul>
                  </div>
                  <div className="api-import-tips-card">
                    <h4 className="api-import-info-card__title">导入提示</h4>
                    <ul className="api-import-tips">
                      <li>超过 50MB 的文件可能耗时较长</li>
                      <li>导入过程中请勿刷新页面</li>
                      <li>完成后可在「接口测试」与「接口集合」查看</li>
                      <li>覆盖/跳过模式为前端记录，当前后端默认追加导入</li>
                    </ul>
                  </div>
                </div>
              </section>
            ) : null}

            {wizardStep === 2 ? (
              <section className="api-import-section api-import-section--preview">
                <h3 className="api-import-section__title">数据预览（共 {preview.count} 条）</h3>
                <div className="api-workbench-table-host api-import-preview-table">
                  <AppTable
                    rowKey="_rowKey"
                    columns={previewColumns}
                    dataSource={previewTableRows}
                    pagination={false}
                    scroll={{ y: 320 }}
                  />
                </div>
                {importIsYaml && preview.count > 0 && !preview.rows.length ? (
                  <p className="api-import-preview-more">
                    OpenAPI YAML 将在服务端解析，预计约 {preview.count} 个接口；导入后按 tags 自动创建目录树
                  </p>
                ) : null}
                {preview.count > preview.rows.length ? (
                  <p className="api-import-preview-more">
                    仅展示前 {preview.rows.length} 条，导入时将处理全部 {preview.count} 条
                  </p>
                ) : null}
                <h3 className="api-import-section__title api-import-section__title--spaced">导入设置</h3>
                <div className="api-import-settings-form">
                  <FormField name="目标集合">
                    <Select
                      placeholder="可选，导入后手动加入集合"
                      value={settings.targetCollectionId != null ? String(settings.targetCollectionId) : undefined}
                      onValueChange={(v) =>
                        setSettings({ ...settings, targetCollectionId: v ? Number(v) : null })
                      }
                      items={collections.map((c) => ({
                        id: String(c.id),
                        label: c.name,
                        value: String(c.id),
                      }))}
                      className="w-full"
                    />
                  </FormField>
                  <FormField name="所属目录">
                    <Select
                      placeholder="导入到调试台目录"
                      value={settings.folderId != null ? String(settings.folderId) : undefined}
                      onValueChange={(v) => setSettings({ ...settings, folderId: v ? Number(v) : null })}
                      items={folders.map((f) => ({
                        id: String(f.id),
                        label: f.name,
                        value: String(f.id),
                      }))}
                      className="w-full"
                    />
                    <p className="tab-hint api-import-settings-hint">
                      留空则在项目根目录下按 OpenAPI tags 自动创建目录树
                    </p>
                  </FormField>
                  <FormField name="导入模式">
                    <Segment
                      size="sm"
                      defaultValue={settings.importMode}
                      options={[
                        { label: '追加', value: 'append' },
                        { label: '覆盖', value: 'overwrite' },
                        { label: '跳过', value: 'skip' },
                      ]}
                      onValueChange={(v) =>
                        setSettings({ ...settings, importMode: v as ImportWizardSettings['importMode'] })
                      }
                    />
                  </FormField>
                  <FormField name="去重规则">
                    <Select
                      value={settings.dedupeRule}
                      onValueChange={(v) => setSettings({ ...settings, dedupeRule: v })}
                      items={[
                        { id: 'method_url', label: '根据 Method + URL 去重', value: 'method_url' },
                        { id: 'url', label: '根据 URL 去重', value: 'url' },
                        { id: 'none', label: '不去重', value: 'none' },
                      ]}
                      className="w-full"
                    />
                  </FormField>
                  <FormField name="高级选项">
                    <div className="api-import-checks">
                      <label className="api-import-checks__item">
                        <Checkbox
                          checked={settings.importCases}
                          onCheckedChange={(v) => setSettings({ ...settings, importCases: !!v })}
                        />
                        <span>导入接口用例</span>
                      </label>
                      <label className="api-import-checks__item">
                        <Checkbox
                          checked={settings.importEnv}
                          onCheckedChange={(v) => setSettings({ ...settings, importEnv: !!v })}
                        />
                        <span>导入环境</span>
                      </label>
                      <label className="api-import-checks__item">
                        <Checkbox
                          checked={settings.importGlobal}
                          onCheckedChange={(v) => setSettings({ ...settings, importGlobal: !!v })}
                        />
                        <span>导入全局参数</span>
                      </label>
                      <label className="api-import-checks__item">
                        <Checkbox
                          checked={settings.smartTypes}
                          onCheckedChange={(v) => setSettings({ ...settings, smartTypes: !!v })}
                        />
                        <span>智能匹配数据类型</span>
                      </label>
                    </div>
                  </FormField>
                </div>
              </section>
            ) : null}

            {wizardStep === 3 ? (
              <section className="api-import-section">
                {lastResult ? (
                  <div className={`api-import-result api-import-result--${lastResult.ok ? 'ok' : 'err'}`}>
                    <h3 className="api-import-result__title">
                      {lastResult.ok ? '导入成功' : '导入失败'}
                    </h3>
                    <p className="api-import-result__msg">{lastResult.message}</p>
                  </div>
                ) : (
                  <>
                    <h3 className="api-import-section__title">确认导入</h3>
                    <dl className="api-import-confirm-grid">
                      <div>
                        <dt>导入方式</dt>
                        <dd>{currentMethodMeta?.label}</dd>
                      </div>
                      <div>
                        <dt>接口数量</dt>
                        <dd>{preview.count}</dd>
                      </div>
                      <div>
                        <dt>目标目录</dt>
                        <dd>{folders.find((f) => f.id === settings.folderId)?.name || '默认'}</dd>
                      </div>
                      <div>
                        <dt>导入模式</dt>
                        <dd>{importModeLabel(settings.importMode)}</dd>
                      </div>
                    </dl>
                    <p className="tab-hint">
                      点击「开始导入」将调用服务端接口写入项目，完成后可在接口调试台查看。
                    </p>
                  </>
                )}
              </section>
            ) : null}
          </div>

          <footer className="api-import-footer">
            {wizardStep > 0 && wizardStep < 3 ? (
              <Button variant="bordered" colors="neutral" onClick={() => setWizardStep((s) => s - 1)}>
                上一步
              </Button>
            ) : null}
            <Button variant="bordered" colors="neutral" onClick={startNewImport}>
              取消
            </Button>
            {wizardStep === 0 ? (
              <Button colors="primary" onClick={() => setWizardStep(1)}>
                下一步
              </Button>
            ) : null}
            {wizardStep === 1 ? (
              <Button colors="primary" disabled={!canNextFromStep1} onClick={goStep2}>
                下一步：预览数据
              </Button>
            ) : null}
            {wizardStep === 2 ? (
              <Button
                colors="primary"
                disabled={!parseOk && !(method === 'swagger' && uploadMode === 'url')}
                onClick={() => setWizardStep(3)}
              >
                下一步：确认导入
              </Button>
            ) : null}
            {wizardStep === 3 && !lastResult ? (
              <Button colors="primary" loading={importing} onClick={() => void confirmImport()}>
                开始导入
              </Button>
            ) : null}
            {lastResult?.ok ? (
              <Button colors="primary" onClick={startNewImport}>
                完成
              </Button>
            ) : null}
          </footer>
        </main>
      </div>
    </div>
  )
}
