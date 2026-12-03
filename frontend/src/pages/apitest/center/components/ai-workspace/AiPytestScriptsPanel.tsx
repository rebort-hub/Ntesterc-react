import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  fetchAiAdoptPytest,
  fetchAiPytestArtifactPreview,
  fetchAiPytestArtifacts,
} from '@/api/apitest/aiWorkspace'
import { ApiAutoFolderAPI } from '@/api/apitest'
import { Button } from '@ntestercui/Button'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import { AppTable, type DataColumn } from '@/components/core/tables'
import FormField from '@/components/business/FormField'
import CodeEditor from '@/components/core/editors/CodeEditor'
import toast from '@/utils/core/toast'
import { unwrapArray } from '@/pages/apitest/utils'
import { StudioSubTabs } from '../studio'
import type { AiPytestArtifactFile, AiPytestArtifactPreview } from './types'

interface FolderRow {
  id: number
  name?: string
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function AiPytestScriptsPanel({
  projectId,
  refreshKey = 0,
}: {
  projectId: number
  refreshKey?: number
}) {
  const [listTab, setListTab] = useState<'scripts' | 'reports'>('scripts')
  const [artifacts, setArtifacts] = useState<{ test_dir: string; scripts: AiPytestArtifactFile[]; reports: AiPytestArtifactFile[] }>({
    test_dir: '',
    scripts: [],
    reports: [],
  })
  const [loading, setLoading] = useState(false)
  const [selectedPath, setSelectedPath] = useState<string | null>(null)
  const [preview, setPreview] = useState<AiPytestArtifactPreview | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [approved, setApproved] = useState(false)
  const [folders, setFolders] = useState<FolderRow[]>([])
  const [folderId, setFolderId] = useState('none')
  const [adopting, setAdopting] = useState(false)

  const activeFiles = listTab === 'scripts' ? artifacts.scripts : artifacts.reports

  const loadArtifacts = useCallback(async () => {
    setLoading(true)
    try {
      const data = await fetchAiPytestArtifacts(projectId)
      setArtifacts({
        test_dir: data.test_dir,
        scripts: data.scripts,
        reports: data.reports,
      })
      setSelectedPath((prev) => {
        const files = listTab === 'scripts' ? data.scripts : data.reports
        if (prev && files.some((f) => f.relative_path === prev)) return prev
        return files[0]?.relative_path ?? null
      })
    } catch (error) {
      setArtifacts({ test_dir: '', scripts: [], reports: [] })
      setSelectedPath(null)
      toast.error(error instanceof Error ? error.message : '加载测试目录失败')
    } finally {
      setLoading(false)
    }
  }, [listTab, projectId])

  useEffect(() => {
    void loadArtifacts()
    void ApiAutoFolderAPI.listFolder({ project_id: projectId }).then((res) => {
      setFolders(unwrapArray<FolderRow>(res))
    }).catch(() => setFolders([]))
  }, [loadArtifacts, projectId, refreshKey])

  useEffect(() => {
    const files = listTab === 'scripts' ? artifacts.scripts : artifacts.reports
    setSelectedPath((prev) => {
      if (prev && files.some((f) => f.relative_path === prev)) return prev
      return files[0]?.relative_path ?? null
    })
  }, [artifacts.reports, artifacts.scripts, listTab])

  useEffect(() => {
    if (!selectedPath) {
      setPreview(null)
      setApproved(false)
      return
    }
    setPreviewLoading(true)
    setApproved(false)
    void fetchAiPytestArtifactPreview(projectId, selectedPath)
      .then((data) => setPreview(data))
      .catch((error) => {
        toast.error(error instanceof Error ? error.message : '加载文件失败')
        setPreview(null)
      })
      .finally(() => setPreviewLoading(false))
  }, [projectId, selectedPath])

  const columns = useMemo<DataColumn<AiPytestArtifactFile>[]>(
    () => [
      { title: '文件名', dataIndex: 'name', ellipsis: true },
      {
        title: '大小',
        width: 80,
        render: (_: unknown, row) => formatSize(row.size),
      },
      { title: '修改时间', dataIndex: 'modified_time', width: 160 },
    ],
    [],
  )

  const onAdopt = async () => {
    if (!selectedPath || !preview || preview.is_report) return
    if (!approved) {
      toast.warning('请先审核通过脚本')
      return
    }
    setAdopting(true)
    try {
      await fetchAiAdoptPytest({
        project_id: projectId,
        relative_path: selectedPath,
        folder_id: folderId !== 'none' ? Number(folderId) : null,
        name: preview.name.replace(/\.py$/i, ''),
        mark_active: false,
      })
      toast.success('pytest 脚本已采纳为用例（执行模式：Python）')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '采纳失败')
    } finally {
      setAdopting(false)
    }
  }

  return (
    <div className="api-ai-pytest-panel">
      <div className="api-ai-pytest-panel__list">
        <div className="api-ai-results-head api-ai-mb-2">
          <h3 className="api-ai-panel__title">pytest 脚本与报告</h3>
          <Button size="sm" variant="bordered" colors="primary" loading={loading} onClick={() => void loadArtifacts()}>
            刷新
          </Button>
        </div>
        <StudioSubTabs
          className="studio-sub-tabs api-ai-mb-2"
          items={[
            { key: 'scripts', label: `脚本 (${artifacts.scripts.length})` },
            { key: 'reports', label: `报告 (${artifacts.reports.length})` },
          ]}
          active={listTab}
          onChange={(key) => setListTab(key as 'scripts' | 'reports')}
        />
        <AppTable
          rowKey="relative_path"
          loading={loading}
          columns={columns}
          dataSource={activeFiles}
          pagination={false}
          scroll={{ y: 220 }}
          onRowClick={(row) => setSelectedPath(row.relative_path)}
          getRowClassName={(row) => (selectedPath === row.relative_path ? 'is-row-selected' : undefined)}
        />
      </div>

      <div className="api-ai-pytest-panel__preview">
        <h3 className="api-ai-panel__title">{listTab === 'reports' ? '报告预览' : '脚本预览'}</h3>
        {previewLoading ? <p className="api-ai-text-sm">加载中…</p> : null}
        {preview ? (
          <>
            <p className="api-ai-text-sm api-ai-mb-1">
              文件：<code>{preview.relative_path}</code>
            </p>
            <p className="api-ai-text-xs api-ai-text-secondary api-ai-mb-2">
              {formatSize(preview.size)} · {preview.modified_time}
            </p>
            {preview.is_report ? (
              <div className="api-ai-pytest-report-preview">
                <iframe
                  title={preview.name}
                  srcDoc={preview.content}
                  className="api-ai-pytest-report-frame"
                  sandbox=""
                />
              </div>
            ) : (
              <CodeEditor
                readOnly
                value={preview.content}
                language="python"
                minHeight={360}
                className="app-code-editor--fill"
              />
            )}
            {!preview.is_report ? (
              <>
                <FormField name="保存目录">
                  <Select
                    size="sm"
                    value={folderId}
                    onValueChange={setFolderId}
                    items={[
                      { id: 'none', label: '默认（不指定目录）', value: 'none' },
                      ...folders.map((f) => ({
                        id: String(f.id),
                        label: String(f.name || `#${f.id}`),
                        value: String(f.id),
                      })),
                    ]}
                    className="w-full"
                  />
                </FormField>
                <div className="api-ai-footer-actions">
                  {!approved ? (
                    <Button size="sm" variant="bordered" colors="secondary" onClick={() => setApproved(true)}>
                      审核通过
                    </Button>
                  ) : (
                    <Tag size="sm" bordered colors="secondary">已审核</Tag>
                  )}
                  <Button size="sm" colors="primary" loading={adopting} onClick={() => void onAdopt()}>
                    采纳为用例
                  </Button>
                </div>
              </>
            ) : null}
          </>
        ) : (
          <p className="api-ai-text-secondary">
            {loading ? '加载中…' : '请选择左侧文件预览'}
          </p>
        )}
      </div>
    </div>
  )
}
