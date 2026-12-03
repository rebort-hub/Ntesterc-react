import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { loadAppRecorderOrchestratorDraft } from '../case/recorder/recorderDraft'
import {
  IconArrowDown,
  IconArrowUp,
  IconChevronLeft,
  IconLayersLinked,
  IconPlayerPlay,
  IconTrash,
} from '@tabler/icons-react'
import { AppAutoCaseAPI, AppAutoDeviceAPI, AppAutoElementStrategyAPI } from '@/api/apptest'
import { APP_AUTOMATION_LIST_PAGE_SIZE } from '@/api/apptest/constants'
import Select from '@ntestercui/Select'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import type { AppAutoCase, AppAutoDevice, AppAutoElementStrategy } from '@/api/apptest/types'
import { Button } from '@ntestercui/Button'
import Tag from '@ntestercui/Tag'
import toast from '@/utils/core/toast'
import { TableActionIcon, TableActions } from '@/components/business/TableActions'
import {
  createDefaultAppStep,
  mergeAppFlowSources,
  serializeAppFlowData,
  stepSummary,
  type AppOrchCanvasNode,
  type AppOrchFlowData,
} from '../utils/orchestration'
import {
  defaultEngineForPlatform,
  enginesForPlatform,
  type AppExecutionEngineType,
} from '../constants/executionEngines'
import { useAppCaseExecute } from '../hooks/useAppCaseExecute'
import { appCaseStatusLabel, unwrapData, unwrapPageItems } from '../utils'
import { OrchestratorPalette } from './OrchestratorPalette'
import { StepInspectorFields } from './StepInspectorFields'
import { getAppStepVisual } from './orchestratorVisuals'
import '@/styles/modules/apptest/page.css'

export default function AppAutomationOrchestratorPage() {
  const navigate = useNavigate()
  const { executeAndNavigate } = useAppCaseExecute()
  const [searchParams] = useSearchParams()
  const caseId = Number(searchParams.get('caseId'))
  const draftMode = searchParams.get('draft') === 'recorder'
  const draftProjectId = Number(searchParams.get('projectId'))

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [caseRow, setCaseRow] = useState<AppAutoCase | null>(null)
  const [flow, setFlow] = useState<AppOrchFlowData>(() => mergeAppFlowSources())
  const [selectedStepId, setSelectedStepId] = useState<string | null>(null)
  const [elements, setElements] = useState<AppAutoElementStrategy[]>([])
  const [devices, setDevices] = useState<AppAutoDevice[]>([])
  const [runOpen, setRunOpen] = useState(false)
  const [running, setRunning] = useState(false)
  const [runDeviceId, setRunDeviceId] = useState<string | undefined>()
  const [runEngine, setRunEngine] = useState<AppExecutionEngineType>('adb')
  const runEngineOptions = useMemo(
    () => enginesForPlatform(caseRow?.platform),
    [caseRow?.platform],
  )

  const selectedStep = useMemo(
    () => flow.nodes.find((n) => n.id === selectedStepId) ?? null,
    [flow.nodes, selectedStepId],
  )

  const loadCase = useCallback(async () => {
    if (draftMode) {
      setLoading(true)
      const draft = loadAppRecorderOrchestratorDraft()
      if (
        !draft ||
        (draftProjectId && !Number.isNaN(draftProjectId) && draft.projectId !== draftProjectId)
      ) {
        toast.error('录制草稿不存在或已过期，请从录制页重新采纳')
        setCaseRow(null)
        setLoading(false)
        return
      }
      const parsed = mergeAppFlowSources(draft.flow_data, draft.steps_json)
      setFlow(parsed)
      setSelectedStepId(parsed.nodes[0]?.id ?? null)
      setCaseRow({
        id: 0,
        project_id: draft.projectId,
        name: `${draft.label || '录制会话'} · 编排草稿`,
        code: 'DRAFT-REC',
        platform: 'android',
        case_status: 'draft',
        package_name: draft.package_name ?? null,
        flow_data: draft.flow_data,
        steps_json: draft.steps_json,
      })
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
      const res = await AppAutoCaseAPI.detailCase(caseId)
      const row = unwrapData<AppAutoCase>(res) ?? (res as AppAutoCase)
      setCaseRow(row)
      const parsed = mergeAppFlowSources(row.flow_data, row.steps_json)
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
    if (!caseRow?.project_id) {
      setElements([])
      return
    }
    try {
      const res = await AppAutoElementStrategyAPI.listStrategy({
        project_id: caseRow.project_id,
        page_no: 1,
        page_size: 100,
      })
      setElements(unwrapPageItems<AppAutoElementStrategy>(res))
    } catch {
      setElements([])
    }
  }, [caseRow?.project_id])

  useEffect(() => {
    void loadCase()
  }, [loadCase])

  useEffect(() => {
    void loadElements()
  }, [loadElements])

  const loadDevices = useCallback(async () => {
    if (!caseRow?.project_id) {
      setDevices([])
      return
    }
    try {
      const res = await AppAutoDeviceAPI.listDevice({
        project_id: caseRow.project_id,
        page_no: 1,
        page_size: APP_AUTOMATION_LIST_PAGE_SIZE,
      })
      setDevices(unwrapPageItems<AppAutoDevice>(res))
    } catch {
      setDevices([])
    }
  }, [caseRow?.project_id])

  useEffect(() => {
    void loadDevices()
  }, [loadDevices])

  const updateNodes = (nodes: AppOrchCanvasNode[]) => {
    setFlow((prev) => ({ ...prev, nodes }))
  }

  const addStep = (component: string) => {
    const node = createDefaultAppStep(component)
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

  const patchSelectedStep = (patch: Partial<AppOrchCanvasNode>) => {
    if (!selectedStepId) return
    updateNodes(flow.nodes.map((n) => (n.id === selectedStepId ? { ...n, ...patch } : n)))
  }

  const patchAction = (key: string, value: unknown) => {
    if (!selectedStep) return
    patchSelectedStep({
      action: { ...selectedStep.action, [key]: value },
    })
  }

  const onlineDevices = useMemo(
    () => devices.filter((d) => d.platform === caseRow?.platform && d.connection_status !== 'busy'),
    [caseRow?.platform, devices],
  )

  const openRunDialog = () => {
    if (draftMode) {
      toast.warning('录制草稿请先保存为用例后再执行')
      return
    }
    if (!flow.nodes.length) {
      toast.warning('请先添加步骤')
      return
    }
    setRunDeviceId(onlineDevices[0] ? String(onlineDevices[0].id) : undefined)
    setRunEngine(defaultEngineForPlatform(caseRow?.platform))
    setRunOpen(true)
  }

  const runFlow = async () => {
    if (!caseRow?.id || !caseRow.project_id || !runDeviceId) {
      toast.warning('请选择设备')
      return
    }
    setRunning(true)
    try {
      await AppAutoCaseAPI.updateCaseFlow(caseRow.id, {
        flow_data: serializeAppFlowData(flow),
        case_status: caseRow.case_status,
      })
      await executeAndNavigate(
        {
          project_id: caseRow.project_id,
          case_id: caseRow.id,
          device_id: Number(runDeviceId),
          flow_data: serializeAppFlowData(flow),
          execution_engine: runEngine,
        },
        { tab: 'running' },
      )
      setRunOpen(false)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '执行失败')
    } finally {
      setRunning(false)
    }
  }

  const saveFlow = async (publish = false) => {
    if (draftMode) {
      toast.success('录制草稿：请使用「保存为用例」创建正式用例后再发布')
      return
    }
    if (!caseRow?.id) return
    setSaving(true)
    try {
      await AppAutoCaseAPI.updateCaseFlow(caseRow.id, {
        flow_data: serializeAppFlowData(flow),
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
      <div className="app-auto-page">
        <div className="app-auto-orch__empty content-card">
          <p>请从 APP 用例页选择用例进入编排。</p>
          <Button size="sm" colors="primary" onClick={() => navigate('/apptest/case', { state: { tab: 'orchestrate' } })}>
            返回用例管理
          </Button>
        </div>
      </div>
    )
  }

  if (draftMode && !loading && !caseRow) {
    return (
      <div className="app-auto-page">
        <div className="app-auto-orch__empty content-card">
          <p>无法加载录制草稿。</p>
          <Button size="sm" colors="primary" onClick={() => navigate('/apptest/case', { state: { tab: 'recorder' } })}>
            返回录制
          </Button>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="app-auto-page">
        <div className="app-auto-orch__empty content-card">加载编排工作台…</div>
      </div>
    )
  }

  if (!caseRow) {
    return (
      <div className="app-auto-page">
        <div className="app-auto-orch__empty content-card">
          <p>用例不存在或无权访问。</p>
          <Button size="sm" colors="primary" onClick={() => navigate('/apptest/case')}>
            返回用例管理
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="app-auto-page app-auto-orch">
      <header className="app-auto-orch__header content-card">
        <div className="app-auto-orch__header-left">
          <Link to="/apptest/case" className="app-auto-orch__back">
            <IconChevronLeft size={18} />
            APP 用例
          </Link>
          <div className="app-auto-orch__header-main">
            <IconLayersLinked size={22} className="text-primary" />
            <div>
              <h1 className="app-auto-orch__title">{caseRow.name}</h1>
              <div className="app-auto-orch__meta">
                <span>编码 {caseRow.code}</span>
                <Tag size="sm" bordered colors="primary">{appCaseStatusLabel(caseRow.case_status)}</Tag>
                <span>{flow.nodes.length} 个步骤</span>
              </div>
            </div>
          </div>
        </div>
        <div className="app-auto-orch__header-actions">
          <Button size="sm" variant="bordered" colors="primary" disabled={saving} onClick={() => void saveFlow(false)}>
            保存草稿
          </Button>
          <Button size="sm" colors="primary" disabled={saving} onClick={() => void saveFlow(true)}>
            发布
          </Button>
          <Button size="sm" colors="secondary" disabled={saving || running} onClick={openRunDialog}>
            <IconPlayerPlay size={16} />
            运行
          </Button>
        </div>
      </header>

      <div className="app-auto-orch__workspace">
        <OrchestratorPalette onAdd={addStep} />

        <section className="app-auto-orch__pipeline app-auto-orch__panel content-card">
          <h2 className="app-auto-orch__section-title">步骤流水线</h2>
          {!flow.nodes.length ? (
            <div className="app-auto-orch__pipeline-scroll">
              <p className="text-description text-sm">从左侧添加步骤，或先在用例中维护 steps_json。</p>
            </div>
          ) : (
            <ul className="app-auto-orch__steps">
              {flow.nodes.map((node, index) => {
                const visual = getAppStepVisual(node.component)
                const Icon = visual.icon
                const active = node.id === selectedStepId
                return (
                  <li key={node.id} className={`app-auto-orch__step ${active ? 'is-active' : ''}`}>
                    <button type="button" className="app-auto-orch__step-main" onClick={() => setSelectedStepId(node.id)}>
                      <Icon size={16} />
                      <div className="min-w-0">
                        <div className="font-medium">{node.name}</div>
                        <div className="text-description truncate text-xs">{stepSummary(node)}</div>
                      </div>
                    </button>
                    <TableActions>
                      <TableActionIcon
                        label="上移"
                        icon={<IconArrowUp size={14} />}
                        colors="primary"
                        disabled={index === 0}
                        onClick={() => moveStep(index, -1)}
                      />
                      <TableActionIcon
                        label="下移"
                        icon={<IconArrowDown size={14} />}
                        colors="secondary"
                        disabled={index === flow.nodes.length - 1}
                        onClick={() => moveStep(index, 1)}
                      />
                      <TableActionIcon
                        label="删除"
                        icon={<IconTrash size={14} />}
                        colors="danger"
                        onClick={() => removeStep(node.id)}
                      />
                    </TableActions>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <aside className="app-auto-orch__inspector app-auto-orch__panel content-card">
          <h2 className="app-auto-orch__section-title">步骤属性</h2>
          {!selectedStep ? (
            <div className="app-auto-orch__inspector-scroll">
              <p className="text-description text-sm">选择步骤以编辑参数</p>
            </div>
          ) : (
            <StepInspectorFields
              step={selectedStep}
              caseRow={caseRow}
              elements={elements}
              onPatchStep={patchSelectedStep}
              onPatchAction={patchAction}
            />
          )}
        </aside>
      </div>

      <Dialog hideFooter open={runOpen} onOpenChange={setRunOpen}>
        <div className="module-dialog-body">
          <h3 className="text-base font-semibold">运行编排用例</h3>
          <p className="text-description text-sm">将先保存当前编排，再在选定设备上执行全部步骤。</p>
          <FormField name="录制设备">
            <Select
              placeholder="选择设备"
              value={runDeviceId}
              onValueChange={setRunDeviceId}
              items={onlineDevices.map((d) => ({
                id: String(d.id),
                label: `${d.name} · ${d.connection_status}`,
                value: String(d.id),
              }))}
            />
          </FormField>
          <FormField name="执行引擎">
            <Select
              placeholder="选择执行引擎"
              value={runEngine}
              onValueChange={(v) => setRunEngine(v as AppExecutionEngineType)}
              items={runEngineOptions.map((o) => ({
                id: o.value,
                label: o.label,
                value: o.value,
              }))}
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <DialogClose asChild>
              <Button size="sm" variant="bordered" colors="neutral">取消</Button>
            </DialogClose>
            <Button size="sm" colors="primary" disabled={running || !onlineDevices.length} onClick={() => void runFlow()}>
              <IconPlayerPlay size={16} />
              开始执行
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  )
}
