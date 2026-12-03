import { useCallback, useEffect, useMemo, useState } from 'react'
import { UiAutoCaseAPI, UiAutoElementAPI } from '@/api/uitest'

import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  IconAdjustments,
  IconArrowDown,
  IconArrowUp,
  IconChevronLeft,
  IconLayersLinked,
  IconListTree,
  IconPlayerPlay,
  IconTrash,
} from '@tabler/icons-react'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import type { UiAutoCase, UiElementOption } from '@/api/uitest/types'
import toast from '@/utils/core/toast'
import { TableActionIcon, TableActions } from '@/components/business/TableActions'
import { CaseExecuteDialog } from '../components/CaseExecuteDialog'
import { useCaseExecute } from '../hooks/useCaseExecute'
import { uiCaseStatusLabel, unwrapData } from '../utils'
import {
  createDefaultStep,
  needsElementBinding,
  mergeFlowSources,
  serializeFlowData,
  stepSummary,
  type OrchCanvasNode,
  type OrchFlowData,
} from '../utils/orchestration'
import { OrchestratorPalette } from './OrchestratorPalette'
import { getStepVisual } from './orchestratorVisuals'
import {
  clearRecorderOrchestratorDraft,
  loadRecorderOrchestratorDraft,
} from '../recorder/recorderDraft'
import '@/styles/modules/uitest/page.css'

export default function UiAutomationOrchestratorPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const caseId = Number(searchParams.get('caseId'))
  const draftMode = searchParams.get('draft') === 'recorder'
  const draftProjectId = Number(searchParams.get('projectId'))
  const caseExecute = useCaseExecute()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [caseRow, setCaseRow] = useState<UiAutoCase | null>(null)
  const [flow, setFlow] = useState<OrchFlowData>(() => mergeFlowSources())
  const [selectedStepId, setSelectedStepId] = useState<string | null>(null)
  const [elementOptions, setElementOptions] = useState<UiElementOption[]>([])
  const [executeOpen, setExecuteOpen] = useState(false)

  const selectedStep = useMemo(
    () => flow.nodes.find((n) => n.id === selectedStepId) ?? null,
    [flow.nodes, selectedStepId],
  )

  const selectedElementLabel = useMemo(() => {
    if (!selectedStep?.elementId) return undefined
    const el = elementOptions.find((item) => item.id === selectedStep.elementId)
    if (!el) return undefined
    return `${el.name}${el.page_name ? ` · ${el.page_name}` : ''}`
  }, [selectedStep?.elementId, elementOptions])

  const loadCase = useCallback(async () => {
    if (draftMode) {
      setLoading(true)
      const draft = loadRecorderOrchestratorDraft()
      if (!draft || (draftProjectId && !Number.isNaN(draftProjectId) && draft.projectId !== draftProjectId)) {
        setCaseRow(null)
        setLoading(false)
        return
      }
      const parsed = mergeFlowSources(draft.flow_data, draft.steps_json)
      setCaseRow({
        id: 0,
        project_id: draft.projectId,
        name: `${draft.label || '录制会话'} · 编排草稿`,
        code: 'REC-DRAFT',
        case_status: 'draft',
        flow_data: draft.flow_data,
        steps_json: draft.steps_json,
        base_url: draft.baseUrl ?? null,
      } as UiAutoCase)
      setFlow(parsed)
      setSelectedStepId(parsed.nodes[0]?.id ?? null)
      setLoading(false)
      return
    }
    if (!caseId || Number.isNaN(caseId)) {
      setLoading(false)
      setCaseRow(null)
      return
    }
    setLoading(true)
    try {
      const res = await UiAutoCaseAPI.detailCase(caseId)
      const row = unwrapData<UiAutoCase>(res) ?? (res as UiAutoCase)
      setCaseRow(row)
      const parsed = mergeFlowSources(row.flow_data, row.steps_json)
      setFlow(parsed)
      setSelectedStepId(parsed.nodes[0]?.id ?? null)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载用例失败')
      setCaseRow(null)
    } finally {
      setLoading(false)
    }
  }, [caseId, draftMode, draftProjectId])

  const loadElements = useCallback(async () => {
    const projectId = caseRow?.project_id
    if (!projectId) {
      setElementOptions([])
      return
    }
    try {
      const res = await UiAutoElementAPI.elementOptions(projectId)
      const data = unwrapData<UiElementOption[]>(res)
      setElementOptions(Array.isArray(data) ? data : [])
    } catch {
      setElementOptions([])
    }
  }, [caseRow?.project_id])

  useEffect(() => {
    void loadCase()
  }, [loadCase])

  useEffect(() => {
    void loadElements()
  }, [loadElements])

  const updateNodes = (nodes: OrchCanvasNode[]) => {
    setFlow((prev) => ({ ...prev, nodes }))
  }

  const addStep = (component: string) => {
    const node = createDefaultStep(component)
    updateNodes([...flow.nodes, node])
    setSelectedStepId(node.id)
  }

  const removeStep = (id: string) => {
    const next = flow.nodes.filter((n) => n.id !== id)
    updateNodes(next)
    if (selectedStepId === id) setSelectedStepId(next[0]?.id ?? null)
  }

  const moveStep = (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= flow.nodes.length) return
    const next = [...flow.nodes]
    const [item] = next.splice(index, 1)
    next.splice(target, 0, item)
    updateNodes(next)
  }

  const patchSelectedStep = (patch: Partial<OrchCanvasNode>) => {
    if (!selectedStepId) return
    updateNodes(flow.nodes.map((n) => (n.id === selectedStepId ? { ...n, ...patch } : n)))
  }

  const saveFlow = async (publish = false) => {
    if (!caseRow) return
    setSaving(true)
    try {
      const flowPayload = serializeFlowData(flow)
      if (!caseRow.id) {
        const res = await UiAutoCaseAPI.createCase({
          project_id: caseRow.project_id,
          name: caseRow.name.replace(/ · 编排草稿$/, '') || '录制用例',
          code: `REC-${Date.now()}`,
          flow_data: flowPayload,
          steps_json: caseRow.steps_json || '[]',
          base_url: caseRow.base_url ?? undefined,
          case_status: publish ? 'active' : 'draft',
        })
        const row = unwrapData<UiAutoCase>(res) ?? (res as UiAutoCase)
        clearRecorderOrchestratorDraft()
        toast.success(publish ? '已发布用例' : '已保存为用例')
        if (row?.id) navigate(`/uitest/orchestrator?caseId=${row.id}`, { replace: true })
        return
      }
      await UiAutoCaseAPI.updateCaseFlow(caseRow.id, {
        flow_data: flowPayload,
        case_status: publish ? 'active' : caseRow.case_status,
      })
      toast.success(publish ? '已发布用例编排' : '编排已保存，步骤已同步到用例')
      await loadCase()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  if (!draftMode && (!caseId || Number.isNaN(caseId))) {
    return (
      <div className="ui-auto-page">
        <div className="ui-auto-orch__empty content-card">
          <p>请从用例列表选择用例，或在录制工作台「采纳到编排」进入草稿编排。</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" colors="primary" onClick={() => navigate('/uitest/recorder')}>
              打开录制工作台
            </Button>
            <Button size="sm" variant="bordered" colors="primary" onClick={() => navigate('/uitest/case')}>
              用例管理
            </Button>
          </div>
        </div>
      </div>
    )
  }

  if (draftMode && !loading && !caseRow) {
    return (
      <div className="ui-auto-page">
        <div className="ui-auto-orch__empty content-card">
          <p>编排草稿已过期或不存在，请返回录制页重新「采纳到编排」。</p>
          <Button size="sm" colors="primary" onClick={() => navigate('/uitest/recorder')}>
            返回录制工作台
          </Button>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="ui-auto-page">
        <div className="ui-auto-orch__empty content-card">加载编排工作台…</div>
      </div>
    )
  }

  if (!caseRow) {
    return (
      <div className="ui-auto-page">
        <div className="ui-auto-orch__empty content-card">
          <p>用例不存在或无权访问。</p>
          <Button size="sm" colors="primary" onClick={() => navigate('/uitest/case')}>
            返回用例管理
          </Button>
        </div>
      </div>
    )
  }

  const elementSelectItems = elementOptions.map((el) => ({
    id: String(el.id),
    label: `${el.name}${el.page_name ? ` · ${el.page_name}` : ''}`,
    value: String(el.id),
  }))

  return (
    <div className="ui-auto-page ui-auto-orch">
      <header className="ui-auto-orch__header content-card">
        <div className="ui-auto-orch__header-body">
          <div className="ui-auto-orch__header-left">
            <Link to="/uitest/case" className="ui-auto-orch__back">
              <IconChevronLeft size={18} />
              用例管理
            </Link>
            <div className="ui-auto-orch__header-main">
              <div className="ui-auto-orch__icon-badge ui-auto-orch__icon-badge--lg">
                <IconLayersLinked size={22} stroke={1.6} />
              </div>
              <div>
                <h1 className="ui-auto-orch__title">{caseRow.name}</h1>
                <div className="ui-auto-orch__meta">
                  {caseRow.id ? (
                    <span className="ui-auto-orch__meta-chip">编码 {caseRow.code}</span>
                  ) : (
                    <span className="ui-auto-orch__meta-chip ui-auto-orch__meta-chip--warn">未保存为用例</span>
                  )}
                  <Tag size="sm" bordered colors="primary">{uiCaseStatusLabel(caseRow.case_status)}</Tag>
                  <span className="ui-auto-orch__meta-chip">{flow.nodes.length} 个步骤</span>
                  {!caseRow.id ? (
                    <span className="ui-auto-page__hint">来自录制 · 保存草稿后将创建用例</span>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
          <div className="ui-auto-orch__header-actions">
          <Button size="sm" variant="bordered" colors="primary" disabled={saving} onClick={() => void saveFlow(false)}>
            保存草稿
          </Button>
          <Button size="sm" variant="bordered" colors="secondary" disabled={saving} onClick={() => void saveFlow(true)}>
            发布
          </Button>
          <Button size="sm" variant="bordered" colors="secondary" disabled={saving || !caseRow?.id} onClick={() => setExecuteOpen(true)}>
            <IconPlayerPlay size={16} />
            执行用例
          </Button>
          </div>
        </div>
      </header>

      <div className="ui-auto-orch__workspace">
        <aside className="ui-auto-orch__palette ui-auto-orch__panel content-card">
          <div className="ui-auto-orch__panel-header">
            <span className="ui-auto-orch__icon-badge">
              <IconListTree size={16} stroke={1.75} />
            </span>
            <div>
              <h2 className="ui-auto-orch__panel-title">步骤组件</h2>
              <p className="ui-auto-orch__panel-desc">点击添加至流水线</p>
            </div>
          </div>
          <OrchestratorPalette onAdd={addStep} />
        </aside>

        <section className="ui-auto-orch__pipeline ui-auto-orch__panel content-card">
          <div className="ui-auto-orch__panel-header ui-auto-orch__panel-header--row">
            <div className="ui-auto-orch__panel-header-left">
              <span className="ui-auto-orch__icon-badge">
                <IconLayersLinked size={16} stroke={1.75} />
              </span>
              <div>
                <h2 className="ui-auto-orch__panel-title">执行流水线</h2>
                <p className="ui-auto-orch__panel-desc">自上而下顺序执行</p>
              </div>
            </div>
            <span className="ui-auto-orch__pipeline-badge">{flow.nodes.length} 步</span>
          </div>
          {flow.nodes.length ? (
            <ol className="ui-auto-orch__steps">
              {flow.nodes.map((node, index) => {
                const visual = getStepVisual(node.component, node.type)
                const StepIcon = visual.icon
                const isLast = index === flow.nodes.length - 1
                return (
                  <li
                    key={node.id}
                    className={`ui-auto-orch__step-wrap ${isLast ? 'is-last' : ''}`}
                  >
                    <div
                      className={`ui-auto-orch__step ${selectedStepId === node.id ? 'is-active' : ''} ${!node.status ? 'is-disabled' : ''}`}
                      onClick={() => setSelectedStepId(node.id)}
                    >
                      <div className="ui-auto-orch__step-rail">
                        <span className="ui-auto-orch__step-index">{index + 1}</span>
                        {!isLast ? <span className="ui-auto-orch__step-line" /> : null}
                      </div>
                      <span className="ui-auto-orch__icon-badge">
                        <StepIcon size={16} stroke={1.75} />
                      </span>
                      <div className="ui-auto-orch__step-body">
                        <div className="ui-auto-orch__step-title-row">
                          <span className="ui-auto-orch__step-title">{node.name || node.component}</span>
                          <span className="ui-auto-orch__step-tag">{node.component}</span>
                        </div>
                        <div className="ui-auto-orch__step-sub">{stepSummary(node) || '待配置'}</div>
                      </div>
                      <TableActions className="ui-auto-orch__step-actions">
                        <TableActionIcon
                          label="上移"
                          icon={<IconArrowUp size={14} />}
                          colors="primary"
                          disabled={index === 0}
                          onClick={(e) => {
                            e.stopPropagation()
                            moveStep(index, -1)
                          }}
                        />
                        <TableActionIcon
                          label="下移"
                          icon={<IconArrowDown size={14} />}
                          colors="secondary"
                          disabled={index === flow.nodes.length - 1}
                          onClick={(e) => {
                            e.stopPropagation()
                            moveStep(index, 1)
                          }}
                        />
                        <TableActionIcon
                          label="删除"
                          icon={<IconTrash size={14} />}
                          colors="danger"
                          onClick={(e) => {
                            e.stopPropagation()
                            removeStep(node.id)
                          }}
                        />
                      </TableActions>
                    </div>
                  </li>
                )
              })}
            </ol>
          ) : (
            <div className="ui-auto-orch__pipeline-empty">
              <div className="ui-auto-orch__icon-badge ui-auto-orch__icon-badge--lg">
                <IconLayersLinked size={28} stroke={1.5} />
              </div>
              <p className="ui-auto-orch__pipeline-empty-title">流水线为空</p>
              <p className="ui-auto-orch__pipeline-empty-desc">从左侧组件库选择步骤，构建自动化执行流程</p>
            </div>
          )}
        </section>

        <aside className="ui-auto-orch__inspector ui-auto-orch__panel content-card">
          <div className="ui-auto-orch__panel-header">
            <span className="ui-auto-orch__icon-badge">
              <IconAdjustments size={16} stroke={1.75} />
            </span>
            <div>
              <h2 className="ui-auto-orch__panel-title">步骤配置</h2>
              <p className="ui-auto-orch__panel-desc">
                {selectedStep ? selectedStep.name || selectedStep.component : '选择步骤进行编辑'}
              </p>
            </div>
          </div>
          {selectedStep ? (
            <div className="ui-auto-orch__inspector-form">
              <div className="ui-auto-orch__inspector-section">
                <p className="ui-auto-orch__inspector-section-title">基本信息</p>
              <label className="ui-auto-orch__field">
                <span>步骤名称</span>
                <Input
                  value={selectedStep.name}
                  onChange={(e) => patchSelectedStep({ name: e.target.value })}
                />
              </label>
              <label className="ui-auto-orch__field">
                <span>组件类型</span>
                <Input value={selectedStep.component} disabled />
              </label>
              <label className="ui-auto-orch__field ui-auto-orch__field--switch">
                <input
                  type="checkbox"
                  checked={selectedStep.status}
                  onChange={(e) => patchSelectedStep({ status: e.target.checked })}
                />
                <span>启用此步骤</span>
              </label>
              </div>

              <div className="ui-auto-orch__inspector-section">
                <p className="ui-auto-orch__inspector-section-title">步骤参数</p>
              {(selectedStep.type === 0 || selectedStep.type === 13 || selectedStep.type === 17) && (
                <label className="ui-auto-orch__field">
                  <span>
                    {selectedStep.type === 0
                      ? '目标 URL'
                      : selectedStep.type === 13
                        ? '新窗口 URL'
                        : 'JS 脚本'}
                  </span>
                  <Textarea
                    rows={selectedStep.type === 17 ? 4 : 2}
                    value={String(selectedStep.action.element ?? '')}
                    onChange={(e) =>
                      patchSelectedStep({ action: { ...selectedStep.action, element: e.target.value } })
                    }
                  />
                </label>
              )}

              {selectedStep.type === 12 && (
                <label className="ui-auto-orch__field">
                  <span>等待秒数</span>
                  <Input
                    value={String(selectedStep.action.element ?? '')}
                    onChange={(e) =>
                      patchSelectedStep({ action: { ...selectedStep.action, element: e.target.value } })
                    }
                  />
                </label>
              )}

              {(selectedStep.type === 5 || selectedStep.type === 6) && (
                <label className="ui-auto-orch__field">
                  <span>{selectedStep.type === 6 ? '追加内容' : '输入内容'}</span>
                  <Input
                    value={String(selectedStep.action.input ?? '')}
                    onChange={(e) =>
                      patchSelectedStep({ action: { ...selectedStep.action, input: e.target.value } })
                    }
                  />
                </label>
              )}

              {selectedStep.type === 18 && (
                <label className="ui-auto-orch__field">
                  <span>文件路径</span>
                  <Input
                    value={String(selectedStep.action.input ?? '')}
                    onChange={(e) =>
                      patchSelectedStep({ action: { ...selectedStep.action, input: e.target.value } })
                    }
                  />
                </label>
              )}

              {selectedStep.type === 19 && (
                <label className="ui-auto-orch__field">
                  <span>AI 指令</span>
                  <Textarea
                    rows={3}
                    value={String(selectedStep.action.element ?? '')}
                    onChange={(e) =>
                      patchSelectedStep({ action: { ...selectedStep.action, element: e.target.value } })
                    }
                  />
                </label>
              )}

              {(selectedStep.type === 10 || selectedStep.type === 11) && (
                <label className="ui-auto-orch__field">
                  <span>{selectedStep.type === 10 ? '条件 / 循环次数' : '循环次数'}</span>
                  <Input
                    value={String(selectedStep.action.element ?? '')}
                    onChange={(e) =>
                      patchSelectedStep({ action: { ...selectedStep.action, element: e.target.value } })
                    }
                  />
                </label>
              )}

              {Array.isArray(selectedStep.action.assert) && (
                <label className="ui-auto-orch__field">
                  <span>断言内容</span>
                  <Input
                    value={String((selectedStep.action.assert as Array<Record<string, unknown>>)[0]?.element ?? '')}
                    onChange={(e) => {
                      const assertList = [...((selectedStep.action.assert as Array<Record<string, unknown>>) || [])]
                      if (!assertList.length) assertList.push({ type: 3, element: '' })
                      assertList[0] = { ...assertList[0], element: e.target.value }
                      patchSelectedStep({ action: { ...selectedStep.action, assert: assertList } })
                    }}
                  />
                </label>
              )}

              </div>

              {needsElementBinding(selectedStep.type) && !Array.isArray(selectedStep.action.assert) && (
                <div className="ui-auto-orch__inspector-section">
                  <p className="ui-auto-orch__inspector-section-title">元素定位</p>
                  <label className="ui-auto-orch__field">
                    <span>绑定元素库</span>
                    <div className="ui-auto-orch__element-select-wrap" title={selectedElementLabel}>
                      <Select
                        className="ui-auto-orch__element-select"
                        placeholder="手动输入或选择元素"
                        value={selectedStep.elementId != null ? String(selectedStep.elementId) : undefined}
                        onValueChange={(v) => patchSelectedStep({ elementId: v })}
                        items={elementSelectItems}
                      />
                    </div>
                  </label>
                  <label className="ui-auto-orch__field">
                    <span>定位值</span>
                    <Input
                      value={String(selectedStep.action.element ?? '')}
                      onChange={(e) =>
                        patchSelectedStep({ action: { ...selectedStep.action, element: e.target.value } })
                      }
                    />
                  </label>
                </div>
              )}

              <div className="ui-auto-orch__inspector-section">
                <p className="ui-auto-orch__inspector-section-title">执行控制</p>
              <div className="ui-auto-orch__field-row">
                <label className="ui-auto-orch__field">
                  <span>执行前等待(秒)</span>
                  <Input
                    value={String(selectedStep.action.before_wait ?? 1)}
                    onChange={(e) =>
                      patchSelectedStep({ action: { ...selectedStep.action, before_wait: e.target.value } })
                    }
                  />
                </label>
                <label className="ui-auto-orch__field">
                  <span>执行后等待(秒)</span>
                  <Input
                    value={String(selectedStep.action.after_wait ?? 1)}
                    onChange={(e) =>
                      patchSelectedStep({ action: { ...selectedStep.action, after_wait: e.target.value } })
                    }
                  />
                </label>
              </div>
              </div>

              <div className="ui-auto-orch__inspector-section">
                <p className="ui-auto-orch__inspector-section-title">备注</p>
              <label className="ui-auto-orch__field">
                <span>步骤说明</span>
                <Textarea
                  rows={2}
                  value={selectedStep.description}
                  onChange={(e) => patchSelectedStep({ description: e.target.value })}
                />
              </label>
              </div>
            </div>
          ) : (
            <div className="ui-auto-orch__inspector-empty">
              <IconAdjustments size={32} stroke={1.25} className="ui-auto-orch__inspector-empty-icon" />
              <p>选择流水线中的步骤进行配置</p>
            </div>
          )}
        </aside>
      </div>

      <CaseExecuteDialog
        open={executeOpen}
        loading={caseExecute.loading}
        projectId={caseRow.project_id}
        caseName={caseRow.name}
        onClose={() => setExecuteOpen(false)}
        onConfirm={async (options) => {
          await saveFlow(false)
          await caseExecute.executeCases(
            {
              projectId: caseRow.project_id,
              name: `执行 · ${caseRow.name}`,
              caseIds: [caseRow.id],
            },
            options,
          )
          setExecuteOpen(false)
        }}
      />
    </div>
  )
}
