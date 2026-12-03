import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  fetchAiApplyAssertions,
  fetchAiGenerateAssertions,
  fetchAiWorkspaceRequestPreview,
  fetchAiWorkspaceRequests,
} from '@/api/apitest/aiWorkspace'
import { Button } from '@ntestercui/Button'
import { Checkbox } from '@ntestercui/Checkbox'
import Select from '@ntestercui/Select'
import Switch from '@ntestercui/Switch'
import Textarea from '@ntestercui/Textarea'
import CodeEditor from '@/components/core/editors/CodeEditor'
import { AppTable, type DataColumn } from '@/components/core/tables'
import toast from '@/utils/core/toast'
import { StudioSubTabs } from '../studio'
import { AiVerticalSteps, AiWorkspaceShell } from './AiWorkspaceShell'
import type { AiAssertionRow } from './types'

const STEPS = ['选择接口', '接口响应示例', '生成断言', '断言预览与编辑']

const STRATEGIES = [
  { key: 'smart', title: '智能推荐', desc: '根据响应内容推荐关键断言' },
  { key: 'full', title: '全量覆盖', desc: '为所有字段生成断言' },
  { key: 'custom', title: '自定义重点', desc: '聚焦用户指定关键字段' },
]

const ASSERT_TYPE_OPTIONS = [
  { key: 'status', label: '状态码' },
  { key: 'header', label: '响应头' },
  { key: 'body', label: '响应体' },
  { key: 'biz', label: '业务规则' },
]

export function AiGenerateAssertionsPanel({ projectId }: { projectId: number }) {
  const [requests, setRequests] = useState<Array<{ id: number; name: string; method: string; path: string }>>([])
  const [requestId, setRequestId] = useState('')
  const [responseSource, setResponseSource] = useState('200')
  const [respExampleTab, setRespExampleTab] = useState('success')
  const [responseJson, setResponseJson] = useState('{\n  "code": 0\n}')
  const [useJsonSchema, setUseJsonSchema] = useState(false)
  const [assertTypes, setAssertTypes] = useState<string[]>(['body', 'biz'])
  const [strategy, setStrategy] = useState('smart')
  const [bizRules, setBizRules] = useState('')
  const [generating, setGenerating] = useState(false)
  const [generated, setGenerated] = useState(false)
  const [stepActive, setStepActive] = useState(0)
  const [assertFilter, setAssertFilter] = useState('all')
  const [assertions, setAssertions] = useState<AiAssertionRow[]>([])
  const [selectedAssert, setSelectedAssert] = useState<AiAssertionRow | null>(null)
  const [applying, setApplying] = useState(false)

  useEffect(() => {
    void fetchAiWorkspaceRequests(projectId).then((list) => {
      setRequests(list)
      if (list.length) setRequestId(String(list[0].id))
    }).catch(() => setRequests([]))
  }, [projectId])

  useEffect(() => {
    const id = Number(requestId)
    if (!Number.isFinite(id) || id <= 0) return
    void fetchAiWorkspaceRequestPreview(id).then((preview) => {
      setResponseJson(preview.response_sample || '{\n  "code": 0\n}')
      setStepActive(1)
    }).catch(() => undefined)
  }, [requestId])

  const filteredAssertions = useMemo(() => {
    if (assertFilter === 'all') return assertions
    return assertions.filter((a) => a.level === assertFilter)
  }, [assertFilter, assertions])

  const levelCount = useCallback(
    (level: string) => assertions.filter((a) => a.level === level).length,
    [assertions],
  )

  const columns = useMemo<DataColumn<AiAssertionRow>[]>(
    () => [
      { title: '断言表达式', dataIndex: 'expression', ellipsis: true },
      { title: '类型', dataIndex: 'assertType', width: 88 },
      { title: '期望值', dataIndex: 'expected', ellipsis: true, width: 100 },
      { title: '说明', dataIndex: 'description', ellipsis: true },
    ],
    [],
  )

  const toggleAssertType = (key: string, checked: boolean) => {
    setAssertTypes((prev) => (checked ? [...prev, key] : prev.filter((k) => k !== key)))
  }

  const onGenerate = async () => {
    const rid = Number(requestId)
    if (!Number.isFinite(rid) || rid <= 0) {
      toast.error('请选择接口')
      return
    }
    setGenerating(true)
    try {
      const res = await fetchAiGenerateAssertions({
        project_id: projectId,
        request_id: rid,
        response_json: responseJson,
        assert_types: assertTypes,
        strategy,
        biz_rules: bizRules,
      })
      setAssertions(res.assertions)
      setSelectedAssert(res.assertions[0] ?? null)
      setGenerated(true)
      setStepActive(3)
      toast.success(`已生成 ${res.total} 条断言`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '生成失败')
    } finally {
      setGenerating(false)
    }
  }

  const selectedApi = requests.find((r) => String(r.id) === requestId)

  const applyableAssertions = useMemo(
    () => assertions.filter((a) => a.level === 'required' || a.level === 'recommended' || !a.level),
    [assertions],
  )

  const onApply = async () => {
    const rid = Number(requestId)
    if (!Number.isFinite(rid) || rid <= 0) {
      toast.error('请选择接口')
      return
    }
    if (!applyableAssertions.length) {
      toast.error('请先生成断言')
      return
    }
    setApplying(true)
    try {
      const res = await fetchAiApplyAssertions({
        project_id: projectId,
        request_id: rid,
        assertions: applyableAssertions,
        sync_linked_cases: true,
      })
      const caseTip = res.updated_case_ids.length
        ? `，已同步 ${res.updated_case_ids.length} 个关联用例`
        : ''
      toast.success(`已应用 ${res.applied_count} 条断言到接口${caseTip}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '应用断言失败')
    } finally {
      setApplying(false)
    }
  }

  return (
    <AiWorkspaceShell
      title="AI 生成断言"
      description="根据接口响应示例与业务规则，由 AI 智能生成 JSONPath 断言表达式"
    >
      <div className="api-ai-assert-layout">
        <AiVerticalSteps steps={STEPS} active={stepActive} />

        <div className="api-ai-assert-main">
          <div className="api-ai-panel api-ai-panel--assert-config">
            <div className="api-ai-panel__body">
            <h3 className="api-ai-panel__title">1. 选择接口</h3>
            <Select
              size="sm"
              value={requestId}
              onValueChange={setRequestId}
              items={requests.map((api) => ({
                id: String(api.id),
                label: `${api.method} ${api.path}（${api.name}）`,
                value: String(api.id),
              }))}
              className="w-full"
            />
            <label className="api-ai-field-label">响应来源</label>
            <Select
              size="sm"
              value={responseSource}
              onValueChange={setResponseSource}
              items={[
                { id: '200', label: '成功响应 (200)', value: '200' },
                { id: 'mock', label: 'Mock / 真实响应', value: 'mock' },
              ]}
              className="w-full"
            />

            <h3 className="api-ai-panel__title api-ai-panel__title--spaced">2. 接口响应示例</h3>
            <StudioSubTabs
              className="studio-sub-tabs"
              items={[
                { key: 'success', label: '成功响应示例' },
                { key: 'fail', label: '失败响应示例' },
                { key: 'custom', label: '自定义响应' },
              ]}
              active={respExampleTab}
              onChange={setRespExampleTab}
            />
            <CodeEditor
              value={responseJson}
              language="json"
              minHeight={280}
              onChange={setResponseJson}
            />
            <div className="api-ai-switch-row">
              <Switch checked={useJsonSchema} onCheckedChange={(v) => setUseJsonSchema(v === true)} />
              <span>基于 JSON Schema 生成（可选）</span>
            </div>

            <h3 className="api-ai-panel__title api-ai-panel__title--spaced">3. 生成断言</h3>
            <div className="api-ai-checkgroup api-ai-checkgroup--row">
              {ASSERT_TYPE_OPTIONS.map((opt) => (
                <Checkbox
                  key={opt.key}
                  checked={assertTypes.includes(opt.key)}
                  onCheckedChange={(v) => toggleAssertType(opt.key, v === true)}
                >
                  {opt.label}
                </Checkbox>
              ))}
            </div>
            <p className="api-ai-step-label">生成策略</p>
            <div className="api-ai-strategy-cards">
              {STRATEGIES.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  className={`api-ai-strategy-card${strategy === s.key ? ' is-active' : ''}`}
                  onClick={() => setStrategy(s.key)}
                >
                  <strong>{s.title}</strong>
                  {s.desc}
                </button>
              ))}
            </div>
            <Textarea
              value={bizRules}
              onChange={(e) => setBizRules(e.target.value)}
              rows={2}
              placeholder="业务规则补充（可选）"
            />
            <Button colors="primary" className="api-ai-mt-2" loading={generating} onClick={() => void onGenerate()}>
              生成断言
            </Button>
            </div>
          </div>

          <div className="api-ai-panel api-ai-panel--assert-preview">
            <div className="api-ai-panel__body api-ai-panel__body--table">
            <h3 className="api-ai-panel__title">4. 断言预览与编辑</h3>
            {generated ? (
              <div className="api-ai-results-head api-ai-mb-2">
                <span className="api-ai-text-sm">已生成 {assertions.length} 条断言</span>
                <Button size="sm" variant="bordered" colors="primary" onClick={() => void onGenerate()}>重新生成</Button>
              </div>
            ) : null}
            <StudioSubTabs
              className="studio-sub-tabs"
              items={[
                { key: 'all', label: `全部 (${assertions.length})` },
                { key: 'required', label: `必选 (${levelCount('required')})` },
                { key: 'recommended', label: `推荐 (${levelCount('recommended')})` },
                { key: 'optional', label: `可选 (${levelCount('optional')})` },
              ]}
              active={assertFilter}
              onChange={setAssertFilter}
            />
            <AppTable
              rowKey="id"
              columns={columns}
              dataSource={filteredAssertions}
              pagination={false}
              scroll={{ y: 240 }}
              onRowClick={(row) => setSelectedAssert(row)}
              getRowClassName={(row) => (selectedAssert?.id === row.id ? 'is-row-selected' : undefined)}
            />

            {selectedAssert ? (
              <div className="api-ai-assert-preview">
                <h4 className="api-ai-step-label">断言示例</h4>
                <p className="api-ai-text-sm">JSONPath：<code>{selectedAssert.expression}</code></p>
                <p className="api-ai-text-sm">
                  类型：{selectedAssert.assertType} · 期望：{selectedAssert.expected}
                </p>
                <p className="api-ai-text-secondary">{selectedAssert.description}</p>
              </div>
            ) : null}

            {selectedApi && generated ? (
              <div className="api-ai-footer-actions">
                <Button colors="primary" loading={applying} onClick={() => void onApply()}>
                  应用到当前用例
                </Button>
              </div>
            ) : null}
            </div>
          </div>
        </div>
      </div>
    </AiWorkspaceShell>
  )
}
