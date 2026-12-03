import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from '@ntestercui/Button'
import Tag from '@ntestercui/Tag'
import { ContentLoading } from '@/components/common/LoadingSpinner'
import CodeEditor from '@/components/core/editors/CodeEditor'
import { AppTable, type DataColumn } from '@/components/core/tables'
import {
  fetchUiPlaywrightArtifactPreview,
  fetchUiPlaywrightArtifacts,
  runUiPlaywrightSpec,
  type UiPlaywrightArtifactFile,
  type UiPlaywrightArtifactPreview,
} from '@/api/uitest/aiOrchestration'
import toast from '@/utils/core/toast'

interface UiAiPlaywrightScriptsPanelProps {
  projectId: number
  paneActive?: boolean
  reloadToken?: number
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatModifiedTime(value?: string) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
}

export function UiAiPlaywrightScriptsPanel({
  projectId,
  paneActive = true,
  reloadToken = 0,
}: UiAiPlaywrightScriptsPanelProps) {
  const [listTab, setListTab] = useState<'scripts' | 'reports'>('scripts')
  const [loading, setLoading] = useState(false)
  const [running, setRunning] = useState(false)
  const [artifacts, setArtifacts] = useState<{
    test_dir: string
    scripts: UiPlaywrightArtifactFile[]
    reports: UiPlaywrightArtifactFile[]
  }>({ test_dir: '', scripts: [], reports: [] })
  const [selectedPath, setSelectedPath] = useState<string | null>(null)
  const [preview, setPreview] = useState<UiPlaywrightArtifactPreview | null>(null)
  const [editorContent, setEditorContent] = useState('')
  const [previewLoading, setPreviewLoading] = useState(false)

  const activeFiles = listTab === 'scripts' ? artifacts.scripts : artifacts.reports

  const loadArtifacts = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetchUiPlaywrightArtifacts(projectId)
      const data = ((res as any)?.data ?? res) as {
        test_dir: string
        scripts: UiPlaywrightArtifactFile[]
        reports: UiPlaywrightArtifactFile[]
      }
      setArtifacts({
        test_dir: data.test_dir,
        scripts: data.scripts || [],
        reports: data.reports || [],
      })
      setSelectedPath((prev) => {
        const files = listTab === 'scripts' ? data.scripts : data.reports
        if (prev && files?.some((f) => f.relative_path === prev)) return prev
        return files?.[0]?.relative_path ?? null
      })
    } catch (err: any) {
      setArtifacts({ test_dir: '', scripts: [], reports: [] })
      setSelectedPath(null)
      toast.error(err?.message || '加载脚本目录失败')
    } finally {
      setLoading(false)
    }
  }, [listTab, projectId])

  useEffect(() => {
    if (!paneActive) return
    void loadArtifacts()
  }, [loadArtifacts, paneActive])

  useEffect(() => {
    if (!paneActive || reloadToken <= 0) return
    void loadArtifacts()
  }, [loadArtifacts, paneActive, reloadToken])

  useEffect(() => {
    if (!selectedPath) {
      setPreview(null)
      return
    }
    setPreviewLoading(true)
    void fetchUiPlaywrightArtifactPreview(projectId, selectedPath)
      .then((res) => {
        const data = ((res as any)?.data ?? res) as UiPlaywrightArtifactPreview
        setPreview(data)
        setEditorContent(data?.content || '')
      })
      .catch((err: any) => {
        toast.error(err?.message || '加载脚本失败')
        setPreview(null)
      })
      .finally(() => setPreviewLoading(false))
  }, [projectId, selectedPath])

  const columns = useMemo<DataColumn<UiPlaywrightArtifactFile>[]>(
    () => [
      {
        title: '文件',
        dataIndex: 'name',
        ellipsis: true,
        render: (_: unknown, row) => (
          <button
            type="button"
            className="ui-ai-playwright-panel__file-link"
            onClick={() => setSelectedPath(row.relative_path)}
          >
            {row.name}
          </button>
        ),
      },
      {
        title: '类型',
        width: 88,
        render: (_: unknown, row) => (
          <Tag size="sm">{row.language === 'python' ? 'pytest' : 'playwright'}</Tag>
        ),
      },
      {
        title: '大小',
        width: 88,
        render: (_: unknown, row) => formatSize(row.size),
      },
      {
        title: '修改时间',
        dataIndex: 'modified_time',
        width: 168,
        render: (value: string) => formatModifiedTime(value),
      },
    ],
    [],
  )

  const handleRun = async (headed = false) => {
    if (!selectedPath || preview?.is_report) return
    setRunning(true)
    try {
      const res = await runUiPlaywrightSpec({
        project_id: projectId,
        relative_path: selectedPath,
        headed,
      })
      const job = ((res as any)?.data ?? res) as { job_status?: string }
      if (job?.job_status === 'passed') toast.success('脚本执行通过')
      else toast.warning('脚本执行完成，请查看输出')
      await loadArtifacts()
    } catch (err: any) {
      toast.error(err?.message || '执行失败')
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="ui-ai-playwright-panel">
      <div className="ui-ai-playwright-panel__head">
        <h3 className="ui-ai-draft-panel__title">Playwright / pytest 脚本</h3>
        <Button size="sm" variant="bordered" colors="primary" loading={loading} onClick={() => void loadArtifacts()}>
          刷新
        </Button>
      </div>

      <div className="ui-ai-param-panel__tabs">
        <button
          type="button"
          className={`ui-ai-param-panel__tab ${listTab === 'scripts' ? 'is-active' : ''}`}
          onClick={() => setListTab('scripts')}
        >
          脚本
        </button>
        <button
          type="button"
          className={`ui-ai-param-panel__tab ${listTab === 'reports' ? 'is-active' : ''}`}
          onClick={() => setListTab('reports')}
        >
          报告
        </button>
      </div>

      <div className="ui-ai-playwright-panel__grid">
        <div className="ui-ai-playwright-panel__list">
          {loading ? (
            <ContentLoading className="min-h-32" />
          ) : activeFiles.length === 0 ? (
            <p className="ui-ai-draft-panel__empty">暂无脚本。在 AI 编排中生成 spec 草稿后会自动写入此处。</p>
          ) : (
            <AppTable
              rowKey="relative_path"
              columns={columns}
              dataSource={activeFiles}
              pagination={false}
            />
          )}
        </div>
        <div className="ui-ai-playwright-panel__preview">
          {previewLoading ? (
            <ContentLoading className="min-h-40" />
          ) : preview ? (
            <>
              <div className="ui-ai-playwright-panel__preview-head">
                <span>{preview.name}</span>
                {!preview.is_report ? (
                  <div className="ui-ai-playwright-panel__preview-actions">
                    <Button size="sm" loading={running} onClick={() => void handleRun(false)}>
                      执行测试
                    </Button>
                    <Button size="sm" variant="bordered" colors="primary" loading={running} onClick={() => void handleRun(true)}>
                      有界面模式
                    </Button>
                  </div>
                ) : null}
              </div>
              <div className="ui-ai-playwright-panel__code">
                <CodeEditor
                  value={editorContent}
                  language="python"
                  readOnly={Boolean(preview.is_report)}
                  minHeight={360}
                  onChange={setEditorContent}
                />
              </div>
            </>
          ) : (
            <p className="ui-ai-draft-panel__empty">选择左侧脚本查看内容</p>
          )}
        </div>
      </div>
    </div>
  )
}
