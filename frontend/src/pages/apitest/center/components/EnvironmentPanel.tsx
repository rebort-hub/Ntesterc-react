import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiAutoEnvironmentAPI } from '@/api/apitest'
import { IconDots, IconEye, IconEyeOff } from '@tabler/icons-react'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import CodeEditor, { JsonCodeEditor } from '@/components/core/editors/CodeEditor'
import Select from '@ntestercui/Select'
import Switch from '@ntestercui/Switch'
import Tag from '@ntestercui/Tag'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import { Popover } from '@ntestercui/Popover'
import FormField from '@/components/business/FormField'
import MultiSelect, { type MultiSelectOption } from '@/components/business/MultiSelect'
import { ToolbarButton } from '@/components/core/toolbar'
import { AppTable, type DataColumn } from '@/components/core/tables'
import TablePagination from '@/components/core/tables/TablePagination'
import UserAPI from '@/api/system/user'
import RoleAPI from '@/api/system/role'
import type { ApiAutoEnvironment } from '@/api/apitest/types'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { useUserStore } from '@/store/useUserStore'
import { AsideSearch, KvRowsEditor, StudioEmptyTip, StudioSubTabs } from './studio'
import { unwrapArray } from '../../utils'
import {
  ENV_GROUP_OPTIONS,
  emptyVarRow,
  groupFromEnv,
  loadEnvDraft,
  parseVariablesFromApi,
  saveEnvDraft,
  variablesToApiPayload,
  type ApiEnvDraft,
  type EnvGroupKey,
  type EnvVarRow,
  type EnvVarType,
} from '../../utils/envDraft'

const MAIN_TABS = [
  { key: 'config', label: '环境配置' },
  { key: 'variables', label: '环境变量' },
  { key: 'headers', label: '请求头' },
  { key: 'cookies', label: 'Cookies' },
  { key: 'pre', label: '前置脚本' },
  { key: 'post', label: '后置脚本' },
  { key: 'ssl', label: 'SSL证书' },
  { key: 'http', label: 'HTTP请求设置' },
]

const QUICK_REF = ['{{baseUrl}}', '{{apiPrefix}}', '{{timeout}}', '{{token}}']

const GROUP_SELECT_ITEMS = ENV_GROUP_OPTIONS.map((o) => ({
  id: o.value,
  label: o.label,
  value: o.value,
}))

function pickJsonFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json,application/json'
    input.onchange = () => resolve(input.files?.[0] ?? null)
    input.click()
  })
}

function EnvPublicRadio({
  value,
  onChange,
}: {
  value: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <div className="body-mode-radio" role="radiogroup">
      <button
        type="button"
        role="radio"
        aria-checked={!value}
        className={`body-mode-radio__btn${!value ? ' is-active' : ''}`}
        onClick={() => onChange(false)}
      >
        私有环境
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={value}
        className={`body-mode-radio__btn${value ? ' is-active' : ''}`}
        onClick={() => onChange(true)}
      >
        公共环境
      </button>
    </div>
  )
}

function extractId(res: unknown): number | null {
  const root = res as { id?: number; data?: { id?: number } } | null
  if (root?.id != null) return root.id
  if (root?.data?.id != null) return root.data.id
  return null
}

export function EnvironmentPanel({
  projectId,
  reloadToken,
}: {
  projectId: number
  reloadToken: number
}) {
  const userInfo = useUserStore((s) => s.userInfo)
  const currentUserName = useMemo(
    () => String(userInfo?.nickname || userInfo?.name || userInfo?.username || '用户'),
    [userInfo],
  )

  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [creating, setCreating] = useState(false)
  const [envList, setEnvList] = useState<ApiAutoEnvironment[]>([])
  const [envSearch, setEnvSearch] = useState('')
  const [activeGroup, setActiveGroup] = useState<EnvGroupKey>('all')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [mainTab, setMainTab] = useState('config')
  const [varSubTab, setVarSubTab] = useState<'all' | EnvVarType>('all')
  const [varSearch, setVarSearch] = useState('')
  const [varPage, setVarPage] = useState(1)
  const [varPageSize, setVarPageSize] = useState(20)
  const [revealed, setRevealed] = useState<Record<string, boolean>>({})
  const [shareOptions, setShareOptions] = useState<MultiSelectOption[]>([])
  const [createVisible, setCreateVisible] = useState(false)
  const [menuEnvId, setMenuEnvId] = useState<number | null>(null)

  const [form, setForm] = useState({ name: '', base_url: '', verify_ssl: true })
  const [draft, setDraft] = useState<ApiEnvDraft>(() => loadEnvDraft(projectId, 0))
  const [variables, setVariables] = useState<EnvVarRow[]>([emptyVarRow()])
  const [createForm, setCreateForm] = useState({
    name: '测试环境',
    base_url: 'https://api-test.demo.com',
    group: 'test' as EnvGroupKey,
  })

  const selectedEnv = useMemo(
    () => envList.find((e) => e.id === selectedId) ?? null,
    [envList, selectedId],
  )
  const currentEnvId = useMemo(() => envList.find((e) => e.is_current)?.id, [envList])

  const getEnvGroup = useCallback(
    (env: ApiAutoEnvironment): EnvGroupKey => {
      if (env.env_group) return groupFromEnv(env.env_group)
      return loadEnvDraft(projectId, env.id, env.name).group
    },
    [projectId],
  )

  const filteredEnvs = useMemo(() => {
    const q = envSearch.trim().toLowerCase()
    return envList.filter((e) => {
      if (activeGroup !== 'all' && getEnvGroup(e) !== activeGroup) return false
      if (!q) return true
      return (
        e.name.toLowerCase().includes(q) || String(e.base_url || '').toLowerCase().includes(q)
      )
    })
  }, [activeGroup, envList, envSearch, getEnvGroup])

  const groupFilters = useMemo(() => {
    const all = envList.length
    const count = (k: EnvGroupKey) =>
      k === 'all' ? all : envList.filter((e) => getEnvGroup(e) === k).length
    return [
      { key: 'all' as EnvGroupKey, label: '全部环境', count: count('all') },
      { key: 'dev' as EnvGroupKey, label: '开发环境', count: count('dev') },
      { key: 'test' as EnvGroupKey, label: '测试环境', count: count('test') },
      { key: 'pre' as EnvGroupKey, label: '预发布环境', count: count('pre') },
      { key: 'prod' as EnvGroupKey, label: '生产环境', count: count('prod') },
    ]
  }, [envList, getEnvGroup])

  const filteredVars = useMemo(() => {
    const q = varSearch.trim().toLowerCase()
    return variables.filter((r) => {
      if (varSubTab !== 'all' && r.varType !== varSubTab) return false
      if (!q) return true
      return r.key.toLowerCase().includes(q) || r.description.toLowerCase().includes(q)
    })
  }, [variables, varSubTab, varSearch])

  const pagedVars = useMemo(() => {
    const start = (varPage - 1) * varPageSize
    return filteredVars.slice(start, start + varPageSize)
  }, [filteredVars, varPage, varPageSize])

  const varSubTabs = useMemo(() => {
    const cnt = (t: EnvVarType) => variables.filter((r) => r.varType === t).length
    return [
      { key: 'all' as const, label: '全部变量', count: variables.length },
      { key: 'custom' as const, label: '自定义变量', count: cnt('custom') },
      { key: 'default' as const, label: '默认变量', count: cnt('default') },
      { key: 'system' as const, label: '系统变量', count: cnt('system') },
    ]
  }, [variables])

  const syncFormFromEnv = useCallback(
    (env: ApiAutoEnvironment) => {
      setForm({
        name: env.name,
        base_url: env.base_url || '',
        verify_ssl: env.verify_ssl !== false,
      })
      setDraft(loadEnvDraft(projectId, env.id, env.name))
      setVariables(parseVariablesFromApi(env.variables ?? [], env.base_url))
      setVarPage(1)
      setVarSearch('')
      setVarSubTab('all')
      setRevealed({})
    },
    [projectId],
  )

  const loadEnvs = useCallback(
    async (preferId?: number | null) => {
      setLoading(true)
      try {
        const list = unwrapArray<ApiAutoEnvironment>(
          await ApiAutoEnvironmentAPI.listEnvironment({ project_id: projectId }),
        )
        setEnvList(list)
        setSelectedId((prev) => {
          const next =
            preferId != null && list.some((e) => e.id === preferId)
              ? preferId
              : prev != null && list.some((e) => e.id === prev)
                ? prev
                : (list[0]?.id ?? null)
          if (next != null) {
            const env = list.find((e) => e.id === next)
            if (env) syncFormFromEnv(env)
          }
          return next
        })
      } catch (error) {
        toast.error(error instanceof Error ? error.message : '加载环境失败')
        setEnvList([])
        setSelectedId(null)
      } finally {
        setLoading(false)
      }
    },
    [projectId, syncFormFromEnv],
  )

  useEffect(() => {
    setActiveGroup('all')
    setEnvSearch('')
    void loadEnvs()
  }, [projectId, reloadToken])

  useEffect(() => {
    void Promise.all([
      UserAPI.listUser({ current: 1, size: 200 }),
      RoleAPI.listRole({ current: 1, size: 200 }),
    ])
      .then(([userRes, roleRes]) => {
        const opts: MultiSelectOption[] = [
          ...userRes.records.map((u) => ({
            label: `成员: ${u.name || u.username}`,
            value: `user:${u.id}`,
          })),
          ...roleRes.records.map((r) => ({
            label: `角色: ${r.name}`,
            value: `role:${r.id}`,
          })),
        ]
        setShareOptions(opts)
      })
      .catch(() => setShareOptions([]))
  }, [projectId, reloadToken])

  function selectEnv(env: ApiAutoEnvironment) {
    setSelectedId(env.id)
    syncFormFromEnv(env)
  }

  async function setAsCurrent(env: ApiAutoEnvironment) {
    try {
      await Promise.all(
        envList.map((e) =>
          ApiAutoEnvironmentAPI.updateEnvironment(e.id, {
            ...e,
            project_id: projectId,
            is_current: e.id === env.id,
          }),
        ),
      )
      toast.success('已设为当前环境')
      await loadEnvs(env.id)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '设置失败')
    }
  }

  async function saveEnv() {
    if (!selectedEnv) return
    const name = form.name.trim()
    if (!name) {
      toast.warning('请输入环境名称')
      return
    }
    setSaving(true)
    try {
      await ApiAutoEnvironmentAPI.updateEnvironment(selectedEnv.id, {
        project_id: projectId,
        name,
        base_url: form.base_url.trim(),
        variables: variablesToApiPayload(variables),
        verify_ssl: form.verify_ssl,
        is_current: selectedEnv.is_current,
        env_group: draft.group,
        description: draft.description,
      })
      saveEnvDraft(projectId, selectedEnv.id, draft)
      toast.success('已保存')
      await loadEnvs(selectedEnv.id)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  function removeEnv(env: ApiAutoEnvironment) {
    confirm({
      title: '删除确认',
      content: `确定删除环境「${env.name}」？`,
      okType: 'danger',
      onOk: async () => {
        await ApiAutoEnvironmentAPI.deleteEnvironment([env.id])
        toast.success('已删除')
        setSelectedId((prev) => (prev === env.id ? null : prev))
        await loadEnvs()
      },
    })
  }

  async function cloneEnv(env: ApiAutoEnvironment) {
    const live = selectedId === env.id
    const baseUrl = live ? form.base_url : env.base_url || ''
    const verifySsl = live ? form.verify_ssl : env.verify_ssl !== false
    const vars = live
      ? variables
      : parseVariablesFromApi(env.variables ?? [], env.base_url)
    const envDraft = live ? draft : loadEnvDraft(projectId, env.id, env.name)
    const envGroup = env.env_group
      ? groupFromEnv(env.env_group)
      : envDraft.group === 'all'
        ? 'test'
        : envDraft.group
    try {
      const res = await ApiAutoEnvironmentAPI.createEnvironment({
        project_id: projectId,
        name: `${env.name}_副本`,
        code: `ENV-${Date.now()}`,
        base_url: baseUrl,
        variables: variablesToApiPayload(vars),
        verify_ssl: verifySsl,
        env_group: envGroup,
        description: `${env.name} 的副本`,
      })
      const id = extractId(res)
      if (id != null) {
        saveEnvDraft(projectId, id, {
          ...envDraft,
          envCode: `env_${String(id).padStart(3, '0')}`,
          creator: currentUserName,
          description: `${env.name} 的副本`,
        })
      }
      toast.success('已克隆')
      await loadEnvs(id)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '克隆失败')
    }
  }

  async function submitCreate() {
    const name = createForm.name.trim()
    if (!name) {
      toast.warning('请输入环境名称')
      return
    }
    setCreating(true)
    try {
      const vars = parseVariablesFromApi([], createForm.base_url)
      const res = await ApiAutoEnvironmentAPI.createEnvironment({
        project_id: projectId,
        name,
        code: `ENV-${Date.now()}`,
        base_url: createForm.base_url.trim(),
        variables: variablesToApiPayload(vars),
        verify_ssl: true,
        env_group: createForm.group,
      })
      const id = extractId(res)
      if (id != null) {
        const d = loadEnvDraft(projectId, id, name)
        d.group = createForm.group
        d.creator = currentUserName
        saveEnvDraft(projectId, id, d)
      }
      toast.success('已创建')
      setCreateVisible(false)
      await loadEnvs(id)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '创建失败')
    } finally {
      setCreating(false)
    }
  }

  function copyText(text: string) {
    void navigator.clipboard?.writeText(text)
    toast.success('已复制')
  }

  function exportVars() {
    const blob = new Blob([JSON.stringify(variablesToApiPayload(variables), null, 2)], {
      type: 'application/json',
    })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${form.name || 'env'}-variables.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  function exportEnv() {
    const payload = {
      name: form.name,
      base_url: form.base_url,
      verify_ssl: form.verify_ssl,
      env_group: draft.group,
      description: draft.description,
      is_public: draft.isPublic,
      share_with: draft.shareWith,
      variables: variablesToApiPayload(variables),
      headers: safeParseJson(draft.headersJson),
      cookies: safeParseJson(draft.cookiesJson),
      pre_script: draft.preScript,
      post_script: draft.postScript,
      ssl_cert: draft.sslCert,
      http_settings: safeParseJson(draft.httpSettingsJson),
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${form.name || 'env'}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  async function importVars() {
    const file = await pickJsonFile()
    if (!file) return
    try {
      const parsed = JSON.parse(await file.text())
      if (!Array.isArray(parsed)) throw new Error('须为 JSON 数组')
      setVariables(parseVariablesFromApi(parsed, form.base_url))
      setVarPage(1)
      toast.success('已导入变量')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '导入失败')
    }
  }

  async function importEnv() {
    const file = await pickJsonFile()
    if (!file) return
    try {
      const parsed = JSON.parse(await file.text())
      if (Array.isArray(parsed)) {
        setVariables(parseVariablesFromApi(parsed, form.base_url))
        setVarPage(1)
        toast.success('已导入变量')
        return
      }
      if (typeof parsed !== 'object' || parsed == null) throw new Error('格式不正确')
      const obj = parsed as Record<string, unknown>
      if (obj.name != null) setForm((f) => ({ ...f, name: String(obj.name) }))
      if (obj.base_url != null) setForm((f) => ({ ...f, base_url: String(obj.base_url) }))
      if (typeof obj.verify_ssl === 'boolean') setForm((f) => ({ ...f, verify_ssl: obj.verify_ssl as boolean }))
      if (Array.isArray(obj.variables)) {
        setVariables(parseVariablesFromApi(obj.variables, String(obj.base_url ?? form.base_url)))
        setVarPage(1)
      }
      if (obj.env_group != null) setDraft((d) => ({ ...d, group: groupFromEnv(String(obj.env_group)) }))
      if (obj.description != null) setDraft((d) => ({ ...d, description: String(obj.description) }))
      if (typeof obj.is_public === 'boolean') setDraft((d) => ({ ...d, isPublic: obj.is_public as boolean }))
      if (Array.isArray(obj.share_with)) {
        setDraft((d) => ({ ...d, shareWith: (obj.share_with as unknown[]).map(String) }))
      }
      if (obj.headers != null) setDraft((d) => ({ ...d, headersJson: JSON.stringify(obj.headers, null, 2) }))
      if (obj.cookies != null) setDraft((d) => ({ ...d, cookiesJson: JSON.stringify(obj.cookies, null, 2) }))
      if (obj.pre_script != null) setDraft((d) => ({ ...d, preScript: String(obj.pre_script) }))
      if (obj.post_script != null) setDraft((d) => ({ ...d, postScript: String(obj.post_script) }))
      if (obj.ssl_cert != null) setDraft((d) => ({ ...d, sslCert: String(obj.ssl_cert) }))
      if (obj.http_settings != null) {
        setDraft((d) => ({ ...d, httpSettingsJson: JSON.stringify(obj.http_settings, null, 2) }))
      }
      toast.success('已导入环境配置')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '导入失败')
    }
  }

  function safeParseJson(raw: string) {
    try {
      return JSON.parse(raw || '[]')
    } catch {
      return []
    }
  }

  function updateVar(id: string, patch: Partial<EnvVarRow>) {
    setVariables((rows) => rows.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  }

  function removeVar(id: string) {
    setVariables((rows) => (rows.length <= 1 ? rows : rows.filter((r) => r.id !== id)))
  }

  function duplicateVar(row: EnvVarRow) {
    setVariables((rows) => [
      ...rows,
      emptyVarRow({
        key: `${row.key}_copy`,
        varType: row.varType,
        value: row.value,
        currentValue: row.currentValue,
        description: row.description,
        secret: row.secret,
      }),
    ])
  }

  const varColumns = useMemo<DataColumn<EnvVarRow>[]>(
    () => [
      {
        title: '变量名',
        dataIndex: 'key',
        render: (v: string, row) => (
          <Input
            size="sm"
            value={v}
            onChange={(e) => updateVar(row.id, { key: e.target.value })}
          />
        ),
      },
      {
        title: '类型',
        width: 96,
        render: (_: unknown, row) => (
          <Tag size="sm" bordered colors="neutral">
            {row.varType}
          </Tag>
        ),
      },
      {
        title: '变量值',
        render: (_: unknown, row) => (
          <Input
            size="sm"
            value={row.value}
            onChange={(e) => updateVar(row.id, { value: e.target.value })}
          />
        ),
      },
      {
        title: '当前值',
        render: (_: unknown, row) => (
          <div className="api-env-secret-cell">
            <Input
              size="sm"
              type={row.secret && !revealed[row.id] ? 'password' : 'text'}
              value={row.currentValue}
              onChange={(e) =>
                updateVar(row.id, {
                  currentValue: e.target.value,
                  value: e.target.value,
                })
              }
            />
            {row.secret ? (
              <button
                type="button"
                className="api-env-secret-toggle"
                onClick={() => setRevealed((v) => ({ ...v, [row.id]: !v[row.id] }))}
              >
                {revealed[row.id] ? <IconEyeOff size={14} /> : <IconEye size={14} />}
              </button>
            ) : null}
          </div>
        ),
      },
      {
        title: '描述',
        render: (_: unknown, row) => (
          <Input
            size="sm"
            value={row.description}
            onChange={(e) => updateVar(row.id, { description: e.target.value })}
          />
        ),
      },
      {
        title: '操作',
        width: 120,
        render: (_: unknown, row) => (
          <div className="inline-flex items-center gap-1">
            <Button size="sm" variant="light" colors="primary" onClick={() => duplicateVar(row)}>
              复制
            </Button>
            <Button
              size="sm"
              variant="light"
              colors="danger"
              disabled={variables.length <= 1}
              onClick={() => removeVar(row.id)}
            >
              删
            </Button>
          </div>
        ),
      },
    ],
    [revealed, variables.length],
  )

  return (
    <div className="api-env-page">
      <div className="api-env-workbench">
        <aside className="studio-aside api-env-aside">
          <div className="api-env-aside__head">
            <span className="api-env-aside__title">环境管理</span>
            <Button size="sm" colors="primary" onClick={() => setCreateVisible(true)}>
              + 新建环境
            </Button>
          </div>
          <div className="aside-toolbar">
            <AsideSearch value={envSearch} onChange={setEnvSearch} placeholder="搜索环境" />
          </div>
          <div className="api-env-list-scroll">
            {loading ? (
              <div className="api-env-list-hint">加载中…</div>
            ) : !filteredEnvs.length ? (
              <div className="api-env-list-hint">暂无环境</div>
            ) : (
              <ul className="api-env-list">
                {filteredEnvs.map((env) => (
                  <li
                    key={env.id}
                    className={`api-env-item${selectedId === env.id ? ' active' : ''}${currentEnvId === env.id ? ' current' : ''}`}
                    onClick={() => selectEnv(env)}
                  >
                    <div className="api-env-item__main">
                      <span className="api-env-item__name">{env.name}</span>
                      {currentEnvId === env.id ? (
                        <Tag size="sm" bordered colors="secondary" className="api-env-item__badge">
                          当前环境
                        </Tag>
                      ) : null}
                    </div>
                    <Popover
                      open={menuEnvId === env.id}
                      onOpenChange={(next) => setMenuEnvId(next ? env.id : null)}
                      modal={false}
                      align="end"
                      trigger={
                        <span
                          className="api-env-item__more"
                          title="更多"
                          role="button"
                          tabIndex={0}
                          onClick={(e) => e.stopPropagation()}
                          onKeyDown={(e) => e.stopPropagation()}
                        >
                          <IconDots size={14} />
                        </span>
                      }
                    >
                      <div className="tree-node-menu" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuEnvId(null)
                            selectEnv(env)
                            void setAsCurrent(env)
                          }}
                        >
                          设为当前
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuEnvId(null)
                            void cloneEnv(env)
                          }}
                        >
                          克隆
                        </button>
                        <button
                          type="button"
                          className="is-danger"
                          onClick={() => {
                            setMenuEnvId(null)
                            removeEnv(env)
                          }}
                        >
                          删除
                        </button>
                      </div>
                    </Popover>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="api-env-groups">
            <div className="api-env-groups__head">
              <span>环境分组</span>
            </div>
            <ul className="api-env-group-list">
              {groupFilters.map((g) => (
                <li
                  key={g.key}
                  className={`api-env-group-item${activeGroup === g.key ? ' active' : ''}`}
                  onClick={() => setActiveGroup(g.key)}
                >
                  <span>{g.label}</span>
                  <span className="api-env-group-item__cnt">{g.count}</span>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        <main className={`api-env-detail${selectedEnv ? '' : ' is-empty'}`}>
          {!selectedEnv ? (
            <StudioEmptyTip>请选择左侧环境查看配置</StudioEmptyTip>
          ) : (
            <>
              <header className="api-env-detail__head">
                <div className="api-env-detail__head-main">
                  <h2 className="api-env-detail__title">
                    {form.name}
                    {currentEnvId === selectedEnv.id ? (
                      <Tag size="sm" bordered colors="secondary">
                        当前环境
                      </Tag>
                    ) : null}
                  </h2>
                  <div className="api-env-detail__meta">
                    <span>
                      环境ID：<code>{draft.envCode}</code>
                    </span>
                    <span>
                      创建人：
                      {draft.creator && draft.creator !== '当前用户'
                        ? draft.creator
                        : currentUserName}
                    </span>
                    <span>创建时间：{draft.createdAt}</span>
                    <span>更新时间：{draft.updatedAt}</span>
                    {draft.description ? (
                      <span className="api-env-detail__desc">描述：{draft.description}</span>
                    ) : null}
                  </div>
                </div>
                <div className="api-env-detail__actions">
                  <Button
                    size="sm"
                    variant="bordered"
                    colors="neutral"
                    onClick={() => void cloneEnv(selectedEnv)}
                  >
                    克隆
                  </Button>
                  <ToolbarButton action="export" onClick={exportEnv}>
                    导出
                  </ToolbarButton>
                  <ToolbarButton action="import" onClick={() => void importEnv()}>
                    导入
                  </ToolbarButton>
                  <Button
                    size="sm"
                    variant="bordered"
                    colors="primary"
                    onClick={() => void setAsCurrent(selectedEnv)}
                  >
                    设为当前
                  </Button>
                  <Button
                    size="sm"
                    variant="bordered"
                    colors="danger"
                    onClick={() => removeEnv(selectedEnv)}
                  >
                    删除
                  </Button>
                  <Button size="sm" colors="primary" loading={saving} onClick={() => void saveEnv()}>
                    保存
                  </Button>
                </div>
              </header>

              <StudioSubTabs items={MAIN_TABS} active={mainTab} onChange={setMainTab} />

              <div className="api-env-detail__scroll">
                {mainTab === 'config' ? (
                  <div className="api-env-config-grid">
                    <section className="api-env-block">
                      <h4 className="api-env-block__title">基础配置</h4>
                      <div className="api-workbench__form">
                        <FormField name="环境名称" required layout="horizontal">
                          <Input
                            value={form.name}
                            maxLength={120}
                            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                          />
                        </FormField>
                        <FormField name="环境分组" layout="horizontal">
                          <Select
                            className="w-full"
                            value={draft.group === 'all' ? 'test' : draft.group}
                            onValueChange={(v) =>
                              setDraft((d) => ({ ...d, group: v as EnvGroupKey }))
                            }
                            items={GROUP_SELECT_ITEMS}
                          />
                        </FormField>
                        <FormField name="环境域名" required layout="horizontal">
                          <Input
                            value={form.base_url}
                            placeholder="https://api-test.demo.com"
                            onChange={(e) => setForm((f) => ({ ...f, base_url: e.target.value }))}
                          />
                        </FormField>
                        <FormField name="环境描述" layout="horizontal">
                          <Textarea
                            rows={3}
                            value={draft.description}
                            onChange={(e) =>
                              setDraft((d) => ({ ...d, description: e.target.value }))
                            }
                          />
                        </FormField>
                        <FormField name="是否公共" layout="horizontal">
                          <EnvPublicRadio
                            value={draft.isPublic}
                            onChange={(isPublic) =>
                              setDraft((d) => ({
                                ...d,
                                isPublic,
                                shareWith: isPublic ? d.shareWith : [],
                              }))
                            }
                          />
                        </FormField>
                        {draft.isPublic ? (
                          <FormField name="共享给" layout="horizontal">
                            <MultiSelect
                              options={shareOptions}
                              value={draft.shareWith}
                              onChange={(v) =>
                                setDraft((d) => ({ ...d, shareWith: v.map(String) }))
                              }
                              placeholder="成员或角色"
                            />
                            {!shareOptions.length ? (
                              <p className="tab-hint">暂无可选成员或角色，请检查系统用户/角色配置</p>
                            ) : null}
                          </FormField>
                        ) : null}
                        <FormField name="SSL 校验" layout="horizontal">
                          <div className="inline-flex items-center gap-2 text-sm">
                            <Switch
                              checked={form.verify_ssl}
                              onCheckedChange={(checked) =>
                                setForm((f) => ({ ...f, verify_ssl: checked === true }))
                              }
                            />
                            <span>{form.verify_ssl ? '校验证书' : '跳过校验'}</span>
                          </div>
                        </FormField>
                      </div>
                    </section>
                    <aside className="api-env-quick-ref">
                      <h4 className="api-env-block__title">快速引用</h4>
                      <p className="api-env-quick-ref__text">
                        在请求 URL、Header、Body 中使用 <code>{'{{变量名}}'}</code>{' '}
                        引用环境变量，例如：
                      </p>
                      <ul className="api-env-quick-ref__list">
                        {QUICK_REF.map((ex) => (
                          <li key={ex}>
                            <code>{ex}</code>
                            <Button
                              size="sm"
                              variant="light"
                              colors="primary"
                              onClick={() => copyText(ex)}
                            >
                              复制
                            </Button>
                          </li>
                        ))}
                      </ul>
                    </aside>
                  </div>
                ) : null}

                {mainTab === 'variables' ? (
                  <section className="api-env-block api-env-vars-block">
                    <div className="api-env-vars-head">
                      <h4 className="api-env-block__title">环境变量</h4>
                      <div className="api-env-vars-subtabs">
                        {varSubTabs.map((st) => (
                          <button
                            key={st.key}
                            type="button"
                            className={`api-env-var-subtab${varSubTab === st.key ? ' active' : ''}`}
                            onClick={() => {
                              setVarSubTab(st.key)
                              setVarPage(1)
                            }}
                          >
                            {st.label} ({st.count})
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="api-env-vars-toolbar">
                      <Button
                        size="sm"
                        colors="primary"
                        onClick={() => setVariables((v) => [...v, emptyVarRow()])}
                      >
                        添加变量
                      </Button>
                      <ToolbarButton action="import" onClick={() => void importVars()}>
                        导入变量
                      </ToolbarButton>
                      <ToolbarButton action="export" onClick={exportVars}>
                        导出变量
                      </ToolbarButton>
                      <Input
                        size="sm"
                        className="api-env-vars-search"
                        placeholder="搜索变量名/描述"
                        value={varSearch}
                        onChange={(e) => {
                          setVarSearch(e.target.value)
                          setVarPage(1)
                        }}
                      />
                    </div>
                    <div className="api-workbench-table-host">
                      <AppTable
                        rowKey="id"
                        columns={varColumns}
                        dataSource={pagedVars}
                        pagination={false}
                      />
                    </div>
                    <div className="api-env-var-pagination">
                      <span className="api-env-var-pagination__total">共 {filteredVars.length} 条</span>
                      <TablePagination
                        current={varPage}
                        pageSize={varPageSize}
                        total={filteredVars.length}
                        pageSizeOptions={[10, 20, 50]}
                        onChange={({ current, pageSize }) => {
                          setVarPage(current)
                          setVarPageSize(pageSize)
                        }}
                      />
                    </div>
                  </section>
                ) : null}

                {mainTab === 'headers' ? (
                  <section className="api-env-block api-env-vars-block">
                    <h4 className="api-env-block__title">全局请求头</h4>
                    <p className="tab-hint">在此环境生效的默认 Header（勾选启用）</p>
                    <KvRowsEditor
                      value={draft.headersJson}
                      onChange={(v) => setDraft((d) => ({ ...d, headersJson: v }))}
                      showEnabled
                    />
                  </section>
                ) : null}

                {mainTab === 'cookies' ? (
                  <section className="api-env-block api-env-vars-block">
                    <h4 className="api-env-block__title">Cookies</h4>
                    <p className="tab-hint">环境级 Cookie 键值（勾选启用）</p>
                    <KvRowsEditor
                      value={draft.cookiesJson}
                      onChange={(v) => setDraft((d) => ({ ...d, cookiesJson: v }))}
                      showEnabled
                      keyPh="Cookie 名"
                      valuePh="Cookie 值"
                    />
                  </section>
                ) : null}

                {mainTab === 'pre' ? (
                  <section className="api-env-block">
                    <h4 className="api-env-block__title">环境级前置脚本</h4>
                    <p className="tab-hint">
                      在此环境发起的每个请求执行前运行（JavaScript），可使用 <code>ctx</code>{' '}
                      读写变量。
                    </p>
                    <CodeEditor
                      language="javascript"
                      minHeight={320}
                      value={draft.preScript}
                      onChange={(v) => setDraft((d) => ({ ...d, preScript: v }))}
                      className="app-code-editor--fill"
                    />
                  </section>
                ) : null}

                {mainTab === 'post' ? (
                  <section className="api-env-block">
                    <h4 className="api-env-block__title">环境级后置脚本</h4>
                    <p className="tab-hint">
                      请求完成后运行，可读取 <code>ctx</code> 与 <code>response</code>。
                    </p>
                    <CodeEditor
                      language="javascript"
                      minHeight={320}
                      value={draft.postScript}
                      onChange={(v) => setDraft((d) => ({ ...d, postScript: v }))}
                      className="app-code-editor--fill"
                    />
                  </section>
                ) : null}

                {mainTab === 'ssl' ? (
                  <section className="api-env-block">
                    <h4 className="api-env-block__title">SSL 客户端证书</h4>
                    <p className="tab-hint">
                      可选：在此环境请求时附加的 PEM 格式客户端证书（含私钥）。
                    </p>
                    <CodeEditor
                      language="plaintext"
                      minHeight={280}
                      value={draft.sslCert}
                      onChange={(v) => setDraft((d) => ({ ...d, sslCert: v }))}
                      className="app-code-editor--fill"
                    />
                  </section>
                ) : null}

                {mainTab === 'http' ? (
                  <section className="api-env-block">
                    <h4 className="api-env-block__title">HTTP 请求设置</h4>
                    <p className="tab-hint">
                      环境级 HTTP 默认行为（JSON），例如跟随重定向、最大重定向次数等。
                    </p>
                    <JsonCodeEditor
                      minHeight={240}
                      value={draft.httpSettingsJson}
                      onChange={(v) => setDraft((d) => ({ ...d, httpSettingsJson: v }))}
                      className="app-code-editor--fill"
                    />
                  </section>
                ) : null}
              </div>
            </>
          )}
        </main>
      </div>

      <Dialog
        open={createVisible}
        onOpenChange={setCreateVisible}
        title="新建环境"
        size="sm"
        footer={
          <div className="flex justify-end gap-3 px-3.5 pt-4">
            <DialogClose>
              <Button variant="bordered" colors="neutral">
                取消
              </Button>
            </DialogClose>
            <Button colors="primary" loading={creating} onClick={() => void submitCreate()}>
              创建
            </Button>
          </div>
        }
      >
        <div className="api-workbench__form">
          <FormField name="环境名称" required>
            <Input
              value={createForm.name}
              maxLength={120}
              onChange={(e) => setCreateForm((f) => ({ ...f, name: e.target.value }))}
            />
          </FormField>
          <FormField name="环境域名">
            <Input
              value={createForm.base_url}
              onChange={(e) => setCreateForm((f) => ({ ...f, base_url: e.target.value }))}
            />
          </FormField>
          <FormField name="环境分组">
            <Select
              className="w-full"
              value={createForm.group === 'all' ? 'test' : createForm.group}
              onValueChange={(v) => setCreateForm((f) => ({ ...f, group: v as EnvGroupKey }))}
              items={GROUP_SELECT_ITEMS}
            />
          </FormField>
        </div>
      </Dialog>
    </div>
  )
}
