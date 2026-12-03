import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiAutoInvokeAPI, ApiAutoProjectAPI } from '@/api/apitest'

import { Link } from 'react-router-dom'
import { IconCopy, IconPlayerPlay, IconRefresh, IconRepeat } from '@tabler/icons-react'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import Switch from '@ntestercui/Switch'
import Tag from '@ntestercui/Tag'
import CodeEditor, { JsonCodeEditor, guessCodeLanguage } from '@/components/core/editors/CodeEditor'
import { AppTable, type DataColumn } from '@/components/core/tables'
import toast from '@/utils/core/toast'
import { StudioSubTabs } from '@/pages/apitest/center/components/studio'
import {
  API_INVOKE_OPTS,
  buildCurlSnippet,
  buildGitlabSnippet,
  buildInvokeEndpointPath,
  buildInvokeQuery,
  buildJenkinsSnippet,
  type CiSnippetKind,
  type InvokeOptDoc,
} from './ciIntegrationModules'

function unwrapBundle(res: unknown): {
  variables: { key: string; value: string }[]
  texts: unknown[]
  settings: Record<string, unknown>
} {
  const root = (res as { data?: unknown })?.data ?? res
  const obj = (root && typeof root === 'object' ? root : {}) as {
    variables?: unknown
    texts?: unknown[]
    settings?: Record<string, unknown>
  }
  const vars = Array.isArray(obj.variables)
    ? (obj.variables as Array<{ key?: string; value?: unknown }>).map((v) => ({
        key: String(v.key || ''),
        value: String(v.value ?? ''),
      }))
    : []
  return {
    variables: vars.filter((v) => v.key),
    texts: Array.isArray(obj.texts) ? obj.texts : [],
    settings: obj.settings && typeof obj.settings === 'object' ? obj.settings : {},
  }
}

function unwrapToken(res: unknown): string {
  const root = res as { data?: { invoke_token?: string }; invoke_token?: string }
  return String(root?.data?.invoke_token || root?.invoke_token || '')
}

const SNIPPET_TABS = [
  { key: 'curl', label: 'cURL' },
  { key: 'jenkins', label: 'Jenkinsfile' },
  { key: 'gitlab', label: 'GitLab CI' },
]

export function ApiAutomationCiPanel({
  projectId,
  projectName,
  projects,
  loadingProjects,
  onProjectChange,
  onReloadProjects,
}: {
  projectId?: number
  projectName?: string
  projects: { id: number; name: string }[]
  loadingProjects: boolean
  onProjectChange: (id: number) => void
  onReloadProjects: () => void
}) {
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [invokeEnabled, setInvokeEnabled] = useState(true)
  const [invokeToken, setInvokeToken] = useState('')
  const [snippetOpt, setSnippetOpt] = useState('runbatch')
  const [snippetTargetId, setSnippetTargetId] = useState('1')
  const [snippetEnvId, setSnippetEnvId] = useState('')
  const [snippetTab, setSnippetTab] = useState<CiSnippetKind>('curl')
  const [testOpt, setTestOpt] = useState('ping')
  const [testTargetId, setTestTargetId] = useState('')
  const [testEnvId, setTestEnvId] = useState('')
  const [testLoading, setTestLoading] = useState(false)
  const [testResult, setTestResult] = useState('')

  const invokeBaseUrl = useMemo(() => buildInvokeEndpointPath(), [])

  const projectItems = useMemo(
    () => projects.map((p) => ({ id: String(p.id), label: p.name, value: String(p.id) })),
    [projects],
  )

  const testOptItems = useMemo(
    () =>
      API_INVOKE_OPTS.map((o) => ({
        id: o.opt,
        label: `${o.opt} — ${o.description}`,
        value: o.opt,
      })),
    [],
  )

  const snippetOptItems = useMemo(
    () =>
      API_INVOKE_OPTS
        .filter((o) => o.opt !== 'ping' && o.targetId !== '—')
        .map((o) => ({ id: o.opt, label: o.description, value: o.opt })),
    [],
  )

  const loadConfig = useCallback(async () => {
    if (projectId == null) return
    setLoading(true)
    try {
      const bundle = unwrapBundle(await ApiAutoProjectAPI.getGlobalBundle(projectId))
      setInvokeToken(String(bundle.settings.invoke_token || ''))
      setInvokeEnabled(bundle.settings.invoke_enabled !== false)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载 CI 配置失败')
    } finally {
      setLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    void loadConfig()
  }, [loadConfig])

  const saveInvokeSettings = useCallback(
    async (next: { enabled?: boolean; token?: string }) => {
      if (projectId == null) return
      setSaving(true)
      try {
        const bundle = unwrapBundle(await ApiAutoProjectAPI.getGlobalBundle(projectId))
        const settings = { ...bundle.settings }
        if (next.enabled != null) settings.invoke_enabled = next.enabled
        if (next.token != null) settings.invoke_token = next.token
        await ApiAutoProjectAPI.putGlobalBundle(projectId, {
          variables: bundle.variables,
          texts: bundle.texts,
          settings,
        })
        if (next.enabled != null) setInvokeEnabled(next.enabled)
        if (next.token != null) setInvokeToken(next.token)
        toast.success('已保存')
      } catch (error) {
        toast.error(error instanceof Error ? error.message : '保存失败')
      } finally {
        setSaving(false)
      }
    },
    [projectId],
  )

  const rotateToken = useCallback(async () => {
    if (projectId == null) return
    try {
      const token = unwrapToken(await ApiAutoInvokeAPI.rotateToken(projectId))
      setInvokeToken(token)
      toast.success('已轮换 Invoke Token')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '轮换失败')
    }
  }, [projectId])

  const copyText = useCallback(async (text: string, label = '已复制') => {
    try {
      await navigator.clipboard.writeText(text)
      toast.success(label)
    } catch {
      toast.error('复制失败')
    }
  }, [])

  const testOptMeta = API_INVOKE_OPTS.find((o) => o.opt === testOpt)
  const needsTestTarget = testOptMeta && testOptMeta.targetId !== '—'

  const testInvokeUrl = useMemo(() => {
    if (projectId == null || !invokeToken) return ''
    return buildInvokeQuery({
      baseUrl: invokeBaseUrl,
      projectId,
      token: invokeToken,
      opt: testOpt,
      targetId: needsTestTarget ? Number(testTargetId) || undefined : undefined,
      environmentId: testEnvId ? Number(testEnvId) : undefined,
    })
  }, [
    invokeBaseUrl,
    invokeToken,
    needsTestTarget,
    projectId,
    testEnvId,
    testOpt,
    testTargetId,
  ])

  const runInvokeTest = useCallback(async () => {
    if (!testInvokeUrl) {
      toast.warning('请先配置 Invoke Token')
      return
    }
    if (needsTestTarget && !testTargetId.trim()) {
      toast.warning('请填写 target_id')
      return
    }
    setTestLoading(true)
    setTestResult('')
    try {
      const res = await fetch(testInvokeUrl, { method: 'GET', credentials: 'include' })
      const text = await res.text()
      let display = text
      try {
        display = JSON.stringify(JSON.parse(text), null, 2)
      } catch {
        /* keep raw */
      }
      setTestResult(`HTTP ${res.status}\n\n${display}`)
      if (!res.ok) toast.error(`请求失败 (${res.status})`)
      else toast.success('试调完成')
    } catch (error) {
      const msg = error instanceof Error ? error.message : '试调失败'
      setTestResult(msg)
      toast.error(msg)
    } finally {
      setTestLoading(false)
    }
  }, [needsTestTarget, testInvokeUrl, testTargetId])

  const snippetUrl = useMemo(() => {
    if (projectId == null) return ''
    return buildInvokeQuery({
      baseUrl: invokeBaseUrl,
      projectId,
      token: '${INVOKE_TOKEN}',
      opt: snippetOpt,
      targetId: snippetTargetId ? Number(snippetTargetId) : undefined,
      environmentId: snippetEnvId ? Number(snippetEnvId) : undefined,
    })
  }, [invokeBaseUrl, projectId, snippetEnvId, snippetOpt, snippetTargetId])

  const pollOpt = useMemo(() => {
    if (snippetOpt === 'runbatch') return 'batchstatus'
    if (snippetOpt === 'runplan') return 'plan_progress'
    if (['runrequest', 'runcollection', 'runtestcase'].includes(snippetOpt)) return 'runstatus'
    return undefined
  }, [snippetOpt])

  const pollUrl = useMemo(() => {
    if (!pollOpt || projectId == null) return undefined
    return buildInvokeQuery({
      baseUrl: invokeBaseUrl,
      projectId,
      token: '${INVOKE_TOKEN}',
      opt: pollOpt,
      targetId: '${EXECUTION_ID}',
    })
  }, [invokeBaseUrl, pollOpt, projectId])

  const snippetText = useMemo(() => {
    if (!snippetUrl) return ''
    if (snippetTab === 'curl') return buildCurlSnippet(snippetUrl)
    if (snippetTab === 'jenkins') return buildJenkinsSnippet(snippetUrl, pollUrl)
    return buildGitlabSnippet(snippetUrl)
  }, [pollUrl, snippetTab, snippetUrl])

  const optColumns = useMemo<DataColumn<InvokeOptDoc>[]>(
    () => [
      {
        title: 'opt',
        dataIndex: 'opt',
        width: 140,
        render: (v: string) => <code>{v}</code>,
      },
      {
        title: '别名',
        dataIndex: 'aliases',
        width: 160,
        render: (v?: string) => v || '—',
      },
      { title: 'target_id', dataIndex: 'targetId', width: 120 },
      { title: '说明', dataIndex: 'description', ellipsis: true },
      {
        title: '返回',
        dataIndex: 'returns',
        width: 120,
        render: (v?: string) => (v ? <code>{v}</code> : '—'),
      },
    ],
    [],
  )

  return (
    <div className="ci-panel">
      <div className="ci-panel__card">
        <div className="ci-panel__toolbar">
          <span className="ci-panel__label">关联项目</span>
          <Select
            size="sm"
            className="min-w-[220px]"
            placeholder="选择接口自动化项目"
            value={projectId != null ? String(projectId) : undefined}
            items={projectItems}
            onValueChange={(v) => onProjectChange(Number(v))}
          />
          <Button
            size="sm"
            variant="bordered"
            colors="neutral"
            loading={loadingProjects}
            onClick={onReloadProjects}
          >
            <IconRefresh size={16} />
            刷新项目
          </Button>
          {projectId != null ? (
            <Link
              to={
                projectId
                  ? `/apitest/center?project_id=${projectId}`
                  : '/apitest/center'
              }
            >
              <Button size="sm" variant="light" colors="primary">
                打开工作台{projectName ? `（${projectName}）` : ''}
              </Button>
            </Link>
          ) : null}
        </div>

        {loading && projectId != null ? (
          <p className="tab-hint">加载配置中…</p>
        ) : null}

        {projectId == null ? (
          <p className="ci-panel__hint">请先创建接口自动化项目后再配置 CI 集成。</p>
        ) : (
          <>
            <section className="ci-panel__section">
              <div className="ci-panel__section-head">
                <h3 className="ci-panel__section-title">Invoke 鉴权</h3>
                <Tag size="sm" bordered colors={invokeEnabled ? 'success' : 'neutral'}>
                  {invokeEnabled ? '已启用' : '已关闭'}
                </Tag>
              </div>
              <p className="ci-panel__hint">
                Jenkins / GitLab CI 等外部流水线通过 Token 调用 Invoke API，无需用户登录。Token 按项目隔离存储。
              </p>
              <div className="ci-panel__fields">
                <div className="ci-panel__field ci-panel__field--switch">
                  <span className="ci-panel__field-label">启用 Invoke</span>
                  <Switch
                    checked={invokeEnabled}
                    disabled={saving}
                    onCheckedChange={(v) => void saveInvokeSettings({ enabled: v })}
                  />
                </div>
                <div className="ci-panel__field">
                  <span className="ci-panel__field-label">Invoke Token</span>
                  <div className="ci-panel__input-row">
                    <Input size="sm" readOnly value={invokeToken || '未配置，请轮换生成'} />
                    <Button
                      size="sm"
                      variant="bordered"
                      colors="neutral"
                      onClick={() => void copyText(invokeToken, 'Token 已复制')}
                    >
                      <IconCopy size={14} />
                      复制
                    </Button>
                    <Button size="sm" colors="primary" onClick={() => void rotateToken()}>
                      <IconRepeat size={14} />
                      轮换
                    </Button>
                  </div>
                </div>
                <div className="ci-panel__field">
                  <span className="ci-panel__field-label">Invoke 入口</span>
                  <div className="ci-panel__input-row">
                    <Input size="sm" readOnly value={invokeBaseUrl} />
                    <Button
                      size="sm"
                      variant="bordered"
                      colors="neutral"
                      onClick={() => void copyText(invokeBaseUrl, '地址已复制')}
                    >
                      <IconCopy size={14} />
                      复制
                    </Button>
                  </div>
                </div>
              </div>
            </section>

            <section className="ci-panel__section">
              <h3 className="ci-panel__section-title">Invoke 在线试调</h3>
              <p className="ci-panel__hint">
                使用当前项目的真实 Token 发起 GET 请求，验证 Jenkins 流水线调用是否正常。
              </p>
              <div className="ci-panel__inline-tools">
                <Select
                  size="sm"
                  className="min-w-[200px]"
                  value={testOpt}
                  items={testOptItems}
                  onValueChange={setTestOpt}
                />
                {needsTestTarget ? (
                  <Input
                    size="sm"
                    className="w-[120px]"
                    placeholder="target_id"
                    value={testTargetId}
                    onChange={(e) => setTestTargetId(e.target.value)}
                  />
                ) : null}
                <Input
                  size="sm"
                  className="w-[160px]"
                  placeholder="environment_id（可选）"
                  value={testEnvId}
                  onChange={(e) => setTestEnvId(e.target.value)}
                />
                <Button
                  size="sm"
                  colors="primary"
                  loading={testLoading}
                  disabled={!invokeEnabled || !invokeToken}
                  onClick={() => void runInvokeTest()}
                >
                  <IconPlayerPlay size={14} />
                  发送试调
                </Button>
              </div>
              {testResult ? (
                <div className="ci-panel__snippet">
                  <JsonCodeEditor readOnly minHeight={200} value={testResult} />
                  <div className="ci-panel__snippet-footer">
                    <Button
                      size="sm"
                      colors="primary"
                      onClick={() => void copyText(testResult, '响应已复制')}
                    >
                      <IconCopy size={14} />
                      复制响应
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="ci-panel__hint">试调响应将显示在此处</p>
              )}
            </section>

            <section className="ci-panel__section">
              <h3 className="ci-panel__section-title">操作参数（opt）</h3>
              <p className="ci-panel__hint">
                所有请求均为 <code>GET {invokeBaseUrl}</code>，Query 参数：
                <code>project_id</code>、<code>token</code>、<code>opt</code>、<code>target_id</code>
                （部分操作可选 <code>environment_id</code>）。
              </p>
              <AppTable
                rowKey="opt"
                columns={optColumns}
                dataSource={API_INVOKE_OPTS}
                pagination={false}
                scroll={{ x: 800 }}
              />
            </section>

            <section className="ci-panel__section">
              <h3 className="ci-panel__section-title">流水线片段生成</h3>
              <div className="ci-panel__inline-tools">
                <Select
                  size="sm"
                  className="min-w-[180px]"
                  value={snippetOpt}
                  items={snippetOptItems}
                  onValueChange={setSnippetOpt}
                />
                <Input
                  size="sm"
                  className="w-[120px]"
                  placeholder="target_id"
                  value={snippetTargetId}
                  onChange={(e) => setSnippetTargetId(e.target.value)}
                />
                <Input
                  size="sm"
                  className="w-[160px]"
                  placeholder="environment_id（可选）"
                  value={snippetEnvId}
                  onChange={(e) => setSnippetEnvId(e.target.value)}
                />
              </div>
              <StudioSubTabs
                className="studio-sub-tabs ci-panel__snippet-tabs"
                tabClassName="studio-sub-tab"
                activeKey={snippetTab}
                items={SNIPPET_TABS}
                onChange={(k) => setSnippetTab(k as CiSnippetKind)}
              />
              <div className="ci-panel__snippet">
                <CodeEditor
                  readOnly
                  minHeight={240}
                  value={snippetText}
                  language={guessCodeLanguage(snippetText, 'plaintext')}
                />
                <div className="ci-panel__snippet-footer">
                  <Button
                    size="sm"
                    colors="primary"
                    onClick={() => void copyText(snippetText, '片段已复制')}
                  >
                    <IconCopy size={14} />
                    复制片段
                  </Button>
                </div>
              </div>
              {pollUrl ? (
                <p className="ci-panel__hint">
                  异步执行后使用 <code>{pollOpt}</code> 轮询进度，将{' '}
                  <code>${'${EXECUTION_ID}'}</code> 替换为响应中的 execution_id 或 run_log_id。
                </p>
              ) : null}
            </section>

            <section className="ci-panel__section ci-panel__section--muted">
              <h3 className="ci-panel__section-title">CI 门禁说明</h3>
              <p className="ci-panel__hint">
                通过 Invoke 触发的批量作业会标记 <code>from_invoke=true</code>，并受发布门禁约束：仅允许引用状态为
                active 的接口/用例/集合。请在批量作业中开启「发布门禁」以保障流水线质量。
              </p>
            </section>
          </>
        )}
      </div>
    </div>
  )
}
