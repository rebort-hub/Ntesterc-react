import { useEffect, useMemo, useState, type Dispatch, type SetStateAction } from 'react'
import { ApiAutoFolderAPI } from '@/api/apitest'
import { fetchAiWorkspaceRequests } from '@/api/apitest/aiWorkspace'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import { unwrapArray } from '@/pages/apitest/utils'
import {
  formatScopeSummary,
  isScopeActive,
  type OrchestrationFolderOption,
  type OrchestrationRequestOption,
  type OrchestrationScope,
  type OrchestrationScopeMode,
} from './orchestrationScope'

interface OrchestrationScopeBarProps {
  projectId: number
  value: OrchestrationScope
  onChange: Dispatch<SetStateAction<OrchestrationScope>>
}

const SCOPE_MODE_ITEMS = [
  { id: 'none', label: '不限定（默认）', value: 'none' },
  { id: 'endpoint', label: '指定接口', value: 'endpoint' },
  { id: 'module', label: '按模块', value: 'module' },
  { id: 'tag', label: 'OpenAPI Tag', value: 'tag' },
  { id: 'prefix', label: '路径前缀', value: 'prefix' },
]

export function OrchestrationScopeBar({ projectId, value, onChange }: OrchestrationScopeBarProps) {
  const [loading, setLoading] = useState(false)
  const [allRequests, setAllRequests] = useState<OrchestrationRequestOption[]>([])
  const [folders, setFolders] = useState<OrchestrationFolderOption[]>([])

  useEffect(() => {
    setLoading(true)
    void Promise.all([
      fetchAiWorkspaceRequests(projectId),
      ApiAutoFolderAPI.listFolder({ project_id: projectId }),
    ])
      .then(([reqRes, folderRes]) => {
        const requests = (reqRes || []).map((r) => ({
          ...r,
          folder_id: (r as OrchestrationRequestOption).folder_id ?? null,
        }))
        const folderList = unwrapArray<OrchestrationFolderOption>(folderRes)
        setAllRequests(requests)
        setFolders(folderList)
        onChange((prev) => ({
          ...prev,
          requests,
          folders: folderList,
        }))
      })
      .catch(() => {
        setAllRequests([])
        setFolders([])
      })
      .finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per project
  }, [projectId])

  const moduleRequests = useMemo(() => {
    if (value.mode !== 'module' || !value.folderId) return []
    return allRequests.filter((r) => r.folder_id === value.folderId)
  }, [allRequests, value.folderId, value.mode])

  const setMode = (mode: OrchestrationScopeMode) => {
    onChange({
      ...value,
      mode,
      requestId: null,
      folderId: null,
      tagFilter: '',
      pathPrefix: '',
    })
  }

  const scopeHint = useMemo(() => {
    if (loading) return '加载中…'
    if (value.mode === 'none') {
      return '未限定范围：按项目 Swagger / 仓库等原有逻辑执行'
    }
    const summary = formatScopeSummary(value)
    if (summary) return `已限定：${summary}`
    if (value.mode === 'endpoint') return '请选择接口'
    if (value.mode === 'module') return '请选择模块目录'
    if (value.mode === 'tag') return '输入 OpenAPI 文档中的 tag 名称'
    if (value.mode === 'prefix') return '如 /api/v1/users'
    return ''
  }, [loading, value, moduleRequests.length])

  return (
    <div className={`api-orchestrate-scope${isScopeActive(value) ? ' is-active' : ''}`}>
      <div className="api-orchestrate-scope__head">
        <span className="api-orchestrate-scope__label">测试范围（可选）</span>
        <span className="api-orchestrate-scope__hint">{scopeHint}</span>
      </div>
      <div className="api-orchestrate-scope__row">
        <Select
          size="sm"
          value={value.mode}
          onValueChange={(v) => setMode(v as OrchestrationScopeMode)}
          items={SCOPE_MODE_ITEMS}
          className="api-orchestrate-scope__mode"
        />
        {value.mode === 'endpoint' ? (
          <Select
            size="sm"
            placeholder={allRequests.length ? '选择接口' : '暂无接口'}
            value={value.requestId ? String(value.requestId) : ''}
            onValueChange={(v) =>
              onChange({ ...value, requestId: v ? Number(v) : null, requests: allRequests, folders })
            }
            items={allRequests.map((r) => ({
              id: String(r.id),
              label: `${r.method} ${r.path}`,
              value: String(r.id),
            }))}
            className="api-orchestrate-scope__target"
          />
        ) : null}
        {value.mode === 'module' ? (
          <Select
            size="sm"
            placeholder={folders.length ? '选择模块目录' : '暂无目录'}
            value={value.folderId ? String(value.folderId) : ''}
            onValueChange={(v) =>
              onChange({ ...value, folderId: v ? Number(v) : null, requests: allRequests, folders })
            }
            items={folders.map((f) => ({
              id: String(f.id),
              label: String(f.name || `#${f.id}`),
              value: String(f.id),
            }))}
            className="api-orchestrate-scope__target"
          />
        ) : null}
        {value.mode === 'tag' ? (
          <Input
            size="sm"
            placeholder="如 User、订单"
            value={value.tagFilter}
            onChange={(e) => onChange({ ...value, tagFilter: e.target.value })}
            className="api-orchestrate-scope__target"
          />
        ) : null}
        {value.mode === 'prefix' ? (
          <Input
            size="sm"
            placeholder="如 /api/v1"
            value={value.pathPrefix}
            onChange={(e) => onChange({ ...value, pathPrefix: e.target.value })}
            className="api-orchestrate-scope__target"
          />
        ) : null}
      </div>
    </div>
  )
}
