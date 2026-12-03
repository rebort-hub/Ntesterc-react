import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  fetchAiGenerateCases,
  fetchAiWorkspaceRequestPreview,
  fetchAiWorkspaceRequests,
  type AiRequestOption,
  type AiRequestPreview,
} from '@/api/apitest/aiWorkspace'
import { Button } from '@ntestercui/Button'
import { Checkbox } from '@ntestercui/Checkbox'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import { IconSparkles } from '@tabler/icons-react'
import { AppTable, type DataColumn } from '@/components/core/tables'
import { JsonCodeEditor } from '@/components/core/editors/CodeEditor'
import toast from '@/utils/core/toast'
import { MethodChip, StudioEmptyTip, StudioSubTabs } from '../studio'
import { AdoptCaseDialog } from './AdoptCaseDialog'
import { AiStackCardCap } from './AiWorkspaceShell'
import { AiPytestScriptsPanel } from './AiPytestScriptsPanel'
import { WorkspaceDraftBanner } from './WorkspaceDraftBanner'
import type { AiGenMethod, AiGeneratedCaseRow } from './types'
import { formatJson } from './utils'

const GEN_METHODS: { key: AiGenMethod; title: string; desc: string }[] = [
  { key: 'doc', title: '基于接口文档/定义', desc: '从 OpenAPI/Swagger 生成用例' },
  { key: 'info', title: '基于接口信息', desc: '从请求方法、URL、参数生成' },
  { key: 'existing', title: '基于已有用例', desc: '在现有用例上补充更多场景' },
]

const CASE_TYPE_TAB: Record<string, string> = {
  正常: 'normal',
  异常: 'abnormal',
  边界: 'boundary',
  安全: 'security',
  性能: 'performance',
}

export function AiGenerateCasesPanel({
  projectId,
  paneActive = true,
}: {
  projectId: number
  paneActive?: boolean
}) {
  const [genMethod, setGenMethod] = useState<AiGenMethod>('doc')
  const [requests, setRequests] = useState<AiRequestOption[]>([])
  const [requestId, setRequestId] = useState('')
  const [coverage, setCoverage] = useState('full')
  const [caseCount, setCaseCount] = useState('20')
  const [assertMode, setAssertMode] = useState('smart')
  const [optSecurity, setOptSecurity] = useState(true)
  const [optPerf, setOptPerf] = useState(false)
  const [optBiz, setOptBiz] = useState(true)
  const [respTab, setRespTab] = useState('200')
  const [resultTab, setResultTab] = useState('all')
  const [generating, setGenerating] = useState(false)
  const [generated, setGenerated] = useState(false)
  const [durationMs, setDurationMs] = useState(0)
  const [caseRows, setCaseRows] = useState<AiGeneratedCaseRow[]>([])
  const [selectedCase, setSelectedCase] = useState<AiGeneratedCaseRow | null>(null)
  const [preview, setPreview] = useState<AiRequestPreview | null>(null)
  const [loadingPreview, setLoadingPreview] = useState(false)
  const [adoptOpen, setAdoptOpen] = useState(false)
  const [adoptCases, setAdoptCases] = useState<AiGeneratedCaseRow[]>([])
  const [activeDraftId, setActiveDraftId] = useState<number | null>(null)
  const [draftRefreshKey, setDraftRefreshKey] = useState(0)
  const [pytestRefreshKey, setPytestRefreshKey] = useState(0)
  const [workspaceTab, setWorkspaceTab] = useState<'cases' | 'pytest'>('cases')
  const [collapsed, setCollapsed] = useState({
    config: false,
    preview: false,
    results: false,
    detail: false,
  })

  const togglePanel = (key: keyof typeof collapsed) => {
    setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  useEffect(() => {
    if (!paneActive) return
    setDraftRefreshKey((k) => k + 1)
    if (workspaceTab === 'pytest') {
      setPytestRefreshKey((k) => k + 1)
    }
  }, [paneActive, workspaceTab])

  const loadRequests = useCallback(async () => {
    try {
      const list = await fetchAiWorkspaceRequests(projectId)
      setRequests(list)
      if (list.length && !requestId) {
        setRequestId(String(list[0].id))
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载接口列表失败')
      setRequests([])
    }
  }, [projectId, requestId])

  useEffect(() => {
    void loadRequests()
  }, [loadRequests])

  const loadPreview = useCallback(async (id: number) => {
    setLoadingPreview(true)
    try {
      const data = await fetchAiWorkspaceRequestPreview(id)
      setPreview(data)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载接口预览失败')
      setPreview(null)
    } finally {
      setLoadingPreview(false)
    }
  }, [])

  useEffect(() => {
    const id = Number(requestId)
    if (!Number.isFinite(id) || id <= 0) {
      setPreview(null)
      return
    }
    void loadPreview(id)
  }, [loadPreview, requestId])

  const filteredRows = useMemo(() => {
    if (resultTab === 'all') return caseRows
    return caseRows.filter((row) => CASE_TYPE_TAB[row.caseType] === resultTab)
  }, [caseRows, resultTab])

  const resultTabs = useMemo(() => {
    const count = (type: string) => caseRows.filter((r) => CASE_TYPE_TAB[r.caseType] === type).length
    return [
      { key: 'all', label: `全部 (${caseRows.length})` },
      { key: 'normal', label: `正常 (${count('normal')})` },
      { key: 'abnormal', label: `异常 (${count('abnormal')})` },
      { key: 'boundary', label: `边界 (${count('boundary')})` },
      { key: 'security', label: `安全 (${count('security')})` },
    ]
  }, [caseRows])

  const markApproved = useCallback((row: AiGeneratedCaseRow) => {
    setCaseRows((prev) =>
      prev.map((c) => (c.id === row.id ? { ...c, status: '已通过' } : c)),
    )
    setSelectedCase((prev) => (prev?.id === row.id ? { ...prev, status: '已通过' } : prev))
    toast.success('已标记为通过')
  }, [])

  const openAdopt = useCallback((rows: AiGeneratedCaseRow[]) => {
    const approved = rows.filter((r) => r.status === '已通过')
    if (!approved.length) {
      toast.warning('请先审核并通过用例后再采纳')
      return
    }
    setAdoptCases(approved)
    setAdoptOpen(true)
  }, [])

  const columns = useMemo<DataColumn<AiGeneratedCaseRow>[]>(
    () => [
      { title: '用例名称', dataIndex: 'name', ellipsis: true },
      { title: '类型', dataIndex: 'caseType', width: 64 },
      { title: '场景', dataIndex: 'category', ellipsis: true, width: 96 },
      { title: '优先级', dataIndex: 'priority', width: 64 },
      {
        title: '状态',
        dataIndex: 'status',
        width: 88,
        render: (v: string) => (
          <Tag
            size="sm"
            bordered
            colors={v === '已通过' ? 'secondary' : v === '已采纳' ? 'primary' : 'warning'}
          >
            {v}
          </Tag>
        ),
      },
      {
        title: '操作',
        width: 180,
        render: (_: unknown, row: AiGeneratedCaseRow) => (
          <div className="api-ai-row-actions" onClick={(e) => e.stopPropagation()}>
            <Button size="sm" variant="light" colors="primary" onClick={() => setSelectedCase(row)}>
              查看
            </Button>
            {row.status === '待审核' ? (
              <Button size="sm" variant="light" colors="secondary" onClick={() => markApproved(row)}>
                通过
              </Button>
            ) : null}
            {row.status === '已通过' ? (
              <Button size="sm" variant="light" colors="primary" onClick={() => openAdopt([row])}>
                采纳
              </Button>
            ) : null}
          </div>
        ),
      },
    ],
    [markApproved, openAdopt],
  )

  const onGenerate = async () => {
    const rid = Number(requestId)
    if (genMethod !== 'doc' && (!Number.isFinite(rid) || rid <= 0)) {
      toast.error('请选择接口')
      return
    }
    setGenerating(true)
    try {
      const res = await fetchAiGenerateCases({
        project_id: projectId,
        gen_method: genMethod,
        request_id: Number.isFinite(rid) && rid > 0 ? rid : undefined,
        include_security: optSecurity,
        include_perf: optPerf,
        include_biz: optBiz,
        case_count: Number(caseCount) || 20,
      })
      setCaseRows(res.cases)
      setSelectedCase(res.cases[0] ?? null)
      setActiveDraftId(res.draft_id ?? null)
      setGenerated(true)
      setDurationMs(res.duration_ms)
      if (res.preview) setPreview(res.preview)
      toast.success(`已生成 ${res.total} 条用例`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '生成失败')
    } finally {
      setGenerating(false)
    }
  }

  const onImportDraft = useCallback((cases: AiGeneratedCaseRow[], draftId: number, _title: string) => {
    setCaseRows(cases)
    setSelectedCase(cases[0] ?? null)
    setActiveDraftId(draftId)
    setGenerated(true)
    setWorkspaceTab('cases')
  }, [])

  const previewApi = preview ?? {
    method: requests.find((r) => String(r.id) === requestId)?.method || 'GET',
    path: requests.find((r) => String(r.id) === requestId)?.path || '/',
    title: requests.find((r) => String(r.id) === requestId)?.name || '',
    description: requests.find((r) => String(r.id) === requestId)?.description || '',
    parameters: [],
    response_sample: '{\n  "code": 0\n}',
  }

  return (
    <div className="api-ai-gen-cases">
      <header className="api-ai-gen-cases__head">
        <div>
          <div className="api-ai-page__title-row">
            <h2 className="api-ai-page__title">AI 生成接口用例</h2>
            <Tag size="sm" bordered colors="warning" className="api-ai-beta">N-Ai</Tag>
          </div>
          <p className="api-ai-page__desc">
            基于接口文档或请求信息，由 AI 自动生成覆盖正常/异常/边界/安全等场景的测试用例
          </p>
        </div>
      </header>

      <div className="api-ai-gen-cases__workspace-tabs">
        <StudioSubTabs
          className="studio-sub-tabs"
          items={[
            { key: 'cases', label: '结构化用例' },
            { key: 'pytest', label: 'pytest 脚本' },
          ]}
          active={workspaceTab}
          onChange={(key) => setWorkspaceTab(key as 'cases' | 'pytest')}
        />
      </div>

      {workspaceTab === 'pytest' ? (
        <div className="api-ai-gen-cases__pytest-wrap">
          <AiPytestScriptsPanel projectId={projectId} refreshKey={pytestRefreshKey} />
        </div>
      ) : (
      <div className="api-ai-gen-cases__scroll">
      <div className="api-ai-gen-cases__grid">
        <section className={`api-ai-stack-card api-ai-panel--config${collapsed.config ? ' is-collapsed' : ''}`}>
          <AiStackCardCap
            title="生成配置"
            collapsed={collapsed.config}
            onToggle={() => togglePanel('config')}
          />
          {!collapsed.config ? (
            <>
          <div className="api-ai-stack-card__body">
            <p className="api-ai-step-label api-ai-step-label--first">1. 选择生成方式</p>
            <div className="api-ai-gen-cards">
              {GEN_METHODS.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  className={`api-ai-gen-card${genMethod === m.key ? ' is-active' : ''}`}
                  onClick={() => setGenMethod(m.key)}
                >
                  <div className="api-ai-gen-card__title">{m.title}</div>
                  <div className="api-ai-gen-card__desc">{m.desc}</div>
                </button>
              ))}
            </div>

            <p className="api-ai-step-label">2. 选择接口</p>
            <Select
              size="sm"
              placeholder={requests.length ? '选择接口' : '暂无接口，请先在接口中心创建'}
              value={requestId}
              onValueChange={setRequestId}
              items={requests.map((r) => ({
                id: String(r.id),
                label: `${r.method} ${r.path}`,
                value: String(r.id),
              }))}
              className="w-full"
            />

            <p className="api-ai-step-label">3. 高级设置（可选）</p>
            <div className="api-ai-advanced-grid">
              <div className="api-ai-advanced-item">
                <span className="api-ai-advanced-item__label">覆盖范围</span>
                <Select
                  size="sm"
                  value={coverage}
                  onValueChange={setCoverage}
                  items={[{ id: 'full', label: '全量覆盖（正常/异常/边界/安全）', value: 'full' }]}
                  className="w-full"
                />
              </div>
              <div className="api-ai-advanced-item">
                <span className="api-ai-advanced-item__label">用例数量</span>
                <Select
                  size="sm"
                  value={caseCount}
                  onValueChange={setCaseCount}
                  items={[
                    { id: '10', label: '约 10 条', value: '10' },
                    { id: '20', label: '约 20 条', value: '20' },
                    { id: '50', label: '约 50 条', value: '50' },
                  ]}
                  className="w-full"
                />
              </div>
              <div className="api-ai-advanced-item api-ai-advanced-item--full">
                <span className="api-ai-advanced-item__label">断言方式</span>
                <Select
                  size="sm"
                  value={assertMode}
                  onValueChange={setAssertMode}
                  items={[{ id: 'smart', label: '智能断言（推荐）', value: 'smart' }]}
                  className="w-full"
                />
              </div>
            </div>
            <div className="api-ai-checkgroup">
              <Checkbox checked={optSecurity} onCheckedChange={(v) => setOptSecurity(v === true)}>
                包含安全相关用例
              </Checkbox>
              <Checkbox checked={optPerf} onCheckedChange={(v) => setOptPerf(v === true)}>
                包含性能相关用例
              </Checkbox>
              <Checkbox checked={optBiz} onCheckedChange={(v) => setOptBiz(v === true)}>
                包含业务规则校验
              </Checkbox>
            </div>
          </div>
          <div className="api-ai-stack-card__footer">
            <Button colors="primary" className="api-ai-gen-cases__submit" loading={generating} onClick={() => void onGenerate()}>
              <IconSparkles size={16} />
              开始生成
            </Button>
          </div>
            </>
          ) : null}
        </section>

        <section className={`api-ai-stack-card api-ai-panel--preview${collapsed.preview ? ' is-collapsed' : ''}`}>
          <AiStackCardCap
            title="接口信息预览"
            collapsed={collapsed.preview}
            onToggle={() => togglePanel('preview')}
          />
          {!collapsed.preview ? (
          <div className="api-ai-stack-card__body">
            {loadingPreview ? <StudioEmptyTip>加载中…</StudioEmptyTip> : null}
            <p className="api-ai-api-line">
              <MethodChip method={previewApi.method} />
              <code className="api-ai-api-line__path">{previewApi.path}</code>
            </p>
            <p className="api-ai-api-desc">{previewApi.description || previewApi.title}</p>
            <div className="api-ai-preview-params">
              <AppTable
                rowKey="name"
                columns={[
                  { title: '参数名', dataIndex: 'name', width: 96 },
                  { title: '类型', dataIndex: 'type', width: 72 },
                  {
                    title: '必填',
                    width: 56,
                    render: (_: unknown, row: { required: boolean }) => (row.required ? '是' : '否'),
                  },
                  { title: '说明', dataIndex: 'description', ellipsis: true },
                ]}
                dataSource={preview?.parameters ?? []}
                pagination={false}
              />
            </div>
            <StudioSubTabs
              className="api-ai-preview-tabs studio-sub-tabs"
              items={[
                { key: '200', label: '成功响应 (200)' },
                { key: 'other', label: '其他状态码' },
              ]}
              active={respTab}
              onChange={setRespTab}
            />
            <JsonCodeEditor
              readOnly
              value={
                respTab === '200'
                  ? previewApi.response_sample
                  : '{ "code": 400, "message": "参数错误" }'
              }
              minHeight={240}
              className="app-code-editor--fill"
            />
          </div>
          ) : null}
        </section>

        <section className={`api-ai-stack-card api-ai-panel--results${collapsed.results ? ' is-collapsed' : ''}`}>
          <AiStackCardCap
            title="生成结果"
            collapsed={collapsed.results}
            onToggle={() => togglePanel('results')}
          />
          {!collapsed.results ? (
          <>
          <WorkspaceDraftBanner
            projectId={projectId}
            refreshKey={draftRefreshKey}
            hasResults={caseRows.length > 0}
            onImport={onImportDraft}
          />
          <div className="api-ai-stack-card__body api-ai-stack-card__body--table">
            <div className="api-ai-results-head api-ai-mb-2">
              {generated ? (
                <>
                  <Tag size="sm" bordered colors="secondary">生成完成</Tag>
                  <span className="api-ai-results-meta">
                    {caseRows.length} 条 · {(durationMs / 1000).toFixed(2)}s
                  </span>
                </>
              ) : null}
              <div className="api-ai-toolbar-actions">
                <Button size="sm" variant="bordered" colors="primary" onClick={() => void onGenerate()}>
                  重新生成
                </Button>
                <Button
                  size="sm"
                  variant="bordered"
                  colors="primary"
                  onClick={() => openAdopt(caseRows.filter((r) => r.status === '已通过'))}
                >
                  批量采纳
                </Button>
              </div>
            </div>
            <StudioSubTabs
              className="api-ai-results-tabs studio-sub-tabs"
              items={resultTabs}
              active={resultTab}
              onChange={setResultTab}
            />
            <div className="api-ai-table-wrap">
              <AppTable
                rowKey="id"
                columns={columns}
                dataSource={filteredRows}
                pagination={false}
                onRowClick={(row) => setSelectedCase(row)}
                getRowClassName={(row) => (selectedCase?.id === row.id ? 'is-row-selected' : undefined)}
              />
            </div>
          </div>
          </>
          ) : null}
        </section>

        <section className={`api-ai-stack-card api-ai-panel--detail${collapsed.detail ? ' is-collapsed' : ''}`}>
          <AiStackCardCap
            title="用例详情预览"
            collapsed={collapsed.detail}
            onToggle={() => togglePanel('detail')}
          />
          {!collapsed.detail ? (
          selectedCase ? (
            <>
              <div className="api-ai-stack-card__body">
                <div className="api-ai-detail-head">
                  <p className="api-ai-detail-name">{selectedCase.name}</p>
                  <p className="api-ai-detail-meta">
                    {selectedCase.caseType} · {selectedCase.category} · {selectedCase.priority}
                  </p>
                </div>
                <p className="api-ai-api-line">
                  <MethodChip method={selectedCase.method} />
                  <code>{selectedCase.path}</code>
                </p>
                <p className="api-ai-step-label">Headers</p>
                <JsonCodeEditor
                  readOnly
                  value={formatJson(selectedCase.headers)}
                  minHeight={160}
                  className="app-code-editor--fill"
                />
                <p className="api-ai-step-label">Body</p>
                <JsonCodeEditor
                  readOnly
                  value={formatJson(selectedCase.body)}
                  minHeight={160}
                  className="app-code-editor--fill"
                />
                <p className="api-ai-step-label">预期结果</p>
                <div className="api-ai-expected">
                  <p>状态码：{selectedCase.expectedStatus}</p>
                  <p>断言：{selectedCase.assertion}</p>
                </div>
              </div>
              <div className="api-ai-panel__footer api-ai-panel__footer--row">
                {selectedCase.status === '待审核' ? (
                  <Button size="sm" variant="bordered" colors="secondary" onClick={() => markApproved(selectedCase)}>
                    审核通过
                  </Button>
                ) : null}
                {selectedCase.status === '已通过' ? (
                  <Button size="sm" colors="primary" onClick={() => openAdopt([selectedCase])}>
                    采纳用例
                  </Button>
                ) : null}
              </div>
            </>
          ) : (
            <div className="api-ai-panel__empty">
              <StudioEmptyTip>在左侧选择用例查看详情</StudioEmptyTip>
            </div>
          )
          ) : null}
        </section>
      </div>
      </div>
      )}

      <AdoptCaseDialog
        open={adoptOpen}
        onOpenChange={setAdoptOpen}
        projectId={projectId}
        cases={adoptCases}
        draftId={activeDraftId}
        onSuccess={() => {
          const ids = new Set(adoptCases.map((c) => c.id))
          setCaseRows((prev) => prev.map((c) => (ids.has(c.id) ? { ...c, status: '已采纳' } : c)))
          setActiveDraftId(null)
          setDraftRefreshKey((k) => k + 1)
        }}
      />
    </div>
  )
}
