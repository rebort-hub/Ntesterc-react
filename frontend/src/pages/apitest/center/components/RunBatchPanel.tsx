import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ApiAutoCollectionAPI,
  ApiAutoEnvironmentAPI,
  ApiAutoRequestAPI,
  ApiAutoRunBatchAPI,
  ApiAutoRunPlanAPI,
  ApiAutoRunReportAPI,
  ApiAutoTestCaseAPI,
} from '@/api/apitest'
import { NotificationChannelAPI } from '@/api/notification'

import CodeEditor from '@/components/core/editors/CodeEditor'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import Switch from '@ntestercui/Switch'
import { Checkbox } from '@ntestercui/Checkbox'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import Tag from '@ntestercui/Tag'
import Progress from '@ntestercui/Progress'
import Segment from '@ntestercui/Segment'
import { Tabs, TabsContent, TabsItem, TabsList } from '@ntestercui/Tabs'
import FormField from '@/components/business/FormField'
import { TableActions } from '@/components/business/TableActions'
import { AppTable, type DataColumn } from '@/components/core/tables'
import { DEFAULT_PAGE_SIZE } from '@/constants/pagination'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { buildOpColumn } from '@/utils/framework/tableHelpers'
import { governanceStatusLabel, governanceStatusTone, isGovernancePublished } from '../../constants'
import { unwrapArray } from '../../utils'
import { formatIsoDateTime, runStatusLabel, runStatusTone } from '../../utils/runDisplay'

interface RunBatchRow {
  id: number
  name: string
  code: string
  publish_gate?: boolean
  batch_status?: string
  environment_id?: number | null
  items?: Array<{ type: string; target_id: number; name?: string; order?: number }>
  fail_fast?: boolean
  schedule_config?: { enabled?: boolean; cron?: string; timezone?: string } | null
  notify_config?: {
    enabled?: boolean
    channel_id?: number
    when?: 'always' | 'on_success' | 'on_failure'
    msg_type?: string
  } | null
}

interface BatchExecutionRow {
  id: number
  batch_id: number
  run_status: string
  progress: number
  total_items: number
  passed_items: number
  failed_items: number
  report_id?: number | null
  worker_node_id?: number | null
  started_at?: string
  finished_at?: string
}

interface RunPlanRow {
  id: number
  name: string
  code: string
  batch_id: number
  environment_ids?: number[]
  execute_strategy?: string
  plan_status?: string
}

interface PlanExecutionRow {
  id: number
  plan_id: number
  run_status: string
  progress: number
  result_summary?: Record<string, unknown> | null
  started_at?: string
  finished_at?: string
}

interface EnvRow {
  id: number
  name: string
}

interface RequestRef {
  id: number
  name: string
  request_status?: string
}

interface CollectionRef {
  id: number
  name: string
  collection_status?: string
}

interface TestCaseRef {
  id: number
  name: string
  case_status?: string
}

interface BatchItemDraft {
  type: 'collection' | 'request' | 'test_case'
  target_id: number
  name?: string
  order: number
}

type BatchItemType = BatchItemDraft['type']

function normalizeBatchItemType(type: string): BatchItemType {
  if (type === 'collection' || type === 'request' || type === 'test_case') return type
  return 'request'
}

interface BatchFormState {
  name: string
  environment_id?: number
  fail_fast: boolean
  items: BatchItemDraft[]
  schedule_enabled: boolean
  schedule_cron: string
  schedule_timezone: string
  publish_gate: boolean
  notify_enabled: boolean
  notify_channel_id?: number
  notify_when: 'always' | 'on_success' | 'on_failure'
}

interface PlanFormState {
  name: string
  batch_id?: number
  environment_ids: number[]
  execute_strategy: string
}

const DEFAULT_BATCH_FORM: BatchFormState = {
  name: '',
  environment_id: undefined,
  fail_fast: true,
  items: [],
  schedule_enabled: false,
  schedule_cron: '0 2 * * *',
  schedule_timezone: 'Asia/Shanghai',
  publish_gate: true,
  notify_enabled: false,
  notify_channel_id: undefined,
  notify_when: 'on_failure',
}

const DEFAULT_PLAN_FORM: PlanFormState = {
  name: '',
  batch_id: undefined,
  environment_ids: [],
  execute_strategy: 'sequential_environments',
}

const PLAN_STRATEGY_LABEL: Record<string, string> = {
  sequential_environments: '环境串行',
  parallel_environments: '环境并行',
}

function slicePage<T>(rows: T[], page: { current: number; pageSize: number }) {
  const start = (page.current - 1) * page.pageSize
  return rows.slice(start, start + page.pageSize)
}

function TextRowActions({
  actions,
}: {
  actions: Array<{
    key: string
    label: string
    danger?: boolean
    disabled?: boolean
    onClick?: () => void
  }>
}) {
  return (
    <TableActions className="system-table-op-cell justify-center flex-wrap gap-1">
      {actions.map((action) => (
        <Button
          key={action.key}
          size="sm"
          variant="light"
          colors={action.danger ? 'danger' : 'primary'}
          disabled={action.disabled}
          onClick={action.onClick}
        >
          {action.label}
        </Button>
      ))}
    </TableActions>
  )
}

export function RunBatchPanel({
  projectId,
  reloadToken,
}: {
  projectId: number
  reloadToken: number
}) {
  const [subTab, setSubTab] = useState<'batch' | 'executions' | 'plan'>('batch')
  const [executionKind, setExecutionKind] = useState<'batch' | 'plan'>('batch')
  const [loading, setLoading] = useState(false)
  const [batches, setBatches] = useState<RunBatchRow[]>([])
  const [executions, setExecutions] = useState<BatchExecutionRow[]>([])
  const [planExecutions, setPlanExecutions] = useState<PlanExecutionRow[]>([])
  const [plans, setPlans] = useState<RunPlanRow[]>([])
  const [environments, setEnvironments] = useState<EnvRow[]>([])
  const [requests, setRequests] = useState<RequestRef[]>([])
  const [collections, setCollections] = useState<CollectionRef[]>([])
  const [testCases, setTestCases] = useState<TestCaseRef[]>([])
  const [notifyChannels, setNotifyChannels] = useState<Array<{ id: number; name: string; channel_type: string }>>([])

  const [batchOpen, setBatchOpen] = useState(false)
  const [editingBatchId, setEditingBatchId] = useState<number | null>(null)
  const [batchForm, setBatchForm] = useState<BatchFormState>(DEFAULT_BATCH_FORM)
  const [batchSubmitting, setBatchSubmitting] = useState(false)
  const [itemPickToken, setItemPickToken] = useState(0)

  const [planOpen, setPlanOpen] = useState(false)
  const [editingPlanId, setEditingPlanId] = useState<number | null>(null)
  const [planForm, setPlanForm] = useState<PlanFormState>(DEFAULT_PLAN_FORM)
  const [planSubmitting, setPlanSubmitting] = useState(false)

  const [batchPage, setBatchPage] = useState({ current: 1, pageSize: DEFAULT_PAGE_SIZE })
  const [execPage, setExecPage] = useState({ current: 1, pageSize: DEFAULT_PAGE_SIZE })
  const [planPage, setPlanPage] = useState({ current: 1, pageSize: DEFAULT_PAGE_SIZE })

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const envItems = useMemo(
    () => environments.map((e) => ({ id: String(e.id), label: e.name, value: String(e.id) })),
    [environments],
  )

  const pickableRequests = useMemo(() => {
    if (!batchForm.publish_gate) return requests
    return requests.filter((r) => isGovernancePublished(r.request_status))
  }, [batchForm.publish_gate, requests])

  const pickableCollections = useMemo(() => {
    if (!batchForm.publish_gate) return collections
    return collections.filter((r) => isGovernancePublished(r.collection_status))
  }, [batchForm.publish_gate, collections])

  const pickableTestCases = useMemo(() => {
    if (!batchForm.publish_gate) return testCases
    return testCases.filter((r) => isGovernancePublished(r.case_status))
  }, [batchForm.publish_gate, testCases])

  const requestPickerItems = useMemo(
    () => pickableRequests.map((r) => ({ id: String(r.id), label: r.name, value: String(r.id) })),
    [pickableRequests],
  )

  const collectionPickerItems = useMemo(
    () => pickableCollections.map((r) => ({ id: String(r.id), label: r.name, value: String(r.id) })),
    [pickableCollections],
  )

  const testCasePickerItems = useMemo(
    () => pickableTestCases.map((r) => ({ id: String(r.id), label: r.name, value: String(r.id) })),
    [pickableTestCases],
  )

  const loadRefs = useCallback(async () => {
    const [reqRes, colRes, caseRes, envRes] = await Promise.all([
      ApiAutoRequestAPI.listRequest({ project_id: projectId }),
      ApiAutoCollectionAPI.listCollection({ project_id: projectId }),
      ApiAutoTestCaseAPI.listTestCase({ project_id: projectId }),
      ApiAutoEnvironmentAPI.listEnvironment({ project_id: projectId }),
    ])
    setRequests(unwrapArray<RequestRef>(reqRes))
    setCollections(unwrapArray<CollectionRef>(colRes))
    setTestCases(unwrapArray<TestCaseRef>(caseRes))
    setEnvironments(unwrapArray<EnvRow>(envRes))
  }, [projectId])

  const loadBatches = useCallback(async () => {
    setLoading(true)
    try {
      const res = await ApiAutoRunBatchAPI.listRunBatch(projectId)
      setBatches(unwrapArray<RunBatchRow>(res))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载作业失败')
      setBatches([])
    } finally {
      setLoading(false)
    }
  }, [projectId])

  const loadExecutions = useCallback(async () => {
    try {
      const res = await ApiAutoRunBatchAPI.batchExecutionList(projectId)
      setExecutions(unwrapArray<BatchExecutionRow>(res))
    } catch {
      setExecutions([])
    }
  }, [projectId])

  const loadPlanExecutions = useCallback(async () => {
    try {
      const res = await ApiAutoRunPlanAPI.planExecutionList(projectId)
      setPlanExecutions(unwrapArray<PlanExecutionRow>(res))
    } catch {
      setPlanExecutions([])
    }
  }, [projectId])

  const loadPlans = useCallback(async () => {
    try {
      const res = await ApiAutoRunPlanAPI.listRunPlan(projectId)
      setPlans(unwrapArray<RunPlanRow>(res))
    } catch {
      setPlans([])
    }
  }, [projectId])

  const loadNotifyChannels = useCallback(async () => {
    try {
      const res = await NotificationChannelAPI.listChannel({ channel_status: 'active' })
      setNotifyChannels(unwrapArray<{ id: number; name: string; channel_type: string }>(res))
    } catch {
      setNotifyChannels([])
    }
  }, [])

  const reloadAll = useCallback(async () => {
    await loadRefs()
    await Promise.all([loadBatches(), loadExecutions(), loadPlanExecutions(), loadPlans(), loadNotifyChannels()])
  }, [loadBatches, loadExecutions, loadPlanExecutions, loadPlans, loadRefs, loadNotifyChannels])

  useEffect(() => {
    void reloadAll()
  }, [reloadAll, reloadToken])

  useEffect(() => {
    const list = executionKind === 'batch' ? executions : planExecutions
    const hasRunning = list.some((x) => x.run_status === 'running' || x.run_status === 'pending')
    if (!hasRunning) {
      if (pollRef.current) clearInterval(pollRef.current)
      pollRef.current = null
      return
    }
    pollRef.current = setInterval(() => {
      if (executionKind === 'batch') void loadExecutions()
      else void loadPlanExecutions()
    }, 3000)
    return () => {
      if (pollRef.current) clearInterval(pollRef.current)
    }
  }, [executionKind, executions, planExecutions, loadExecutions, loadPlanExecutions])

  const openCreateBatch = () => {
    setEditingBatchId(null)
    setBatchForm({ ...DEFAULT_BATCH_FORM })
    void loadNotifyChannels()
    setBatchOpen(true)
  }

  const openEditBatch = (row: RunBatchRow) => {
    const schedule = row.schedule_config
    const notify = row.notify_config
    setEditingBatchId(row.id)
    setBatchForm({
      name: row.name,
      environment_id: row.environment_id ?? undefined,
      fail_fast: row.fail_fast !== false,
      items: (row.items || []).map((x, i) => ({
        type: normalizeBatchItemType(String(x.type)),
        target_id: x.target_id,
        name: x.name,
        order: x.order ?? i,
      })),
      schedule_enabled: schedule?.enabled === true,
      schedule_cron: schedule?.cron || '0 2 * * *',
      schedule_timezone: schedule?.timezone || 'Asia/Shanghai',
      publish_gate: row.publish_gate !== false,
      notify_enabled: notify?.enabled === true,
      notify_channel_id: notify?.channel_id,
      notify_when: notify?.when || 'on_failure',
    })
    void loadNotifyChannels()
    setBatchOpen(true)
  }

  const addBatchItem = (type: BatchItemType, targetId: number, name: string) => {
    setBatchForm((prev) => ({
      ...prev,
      items: [...prev.items, { type, target_id: targetId, name, order: prev.items.length }],
    }))
    setItemPickToken((t) => t + 1)
  }

  const buildNotifyConfig = () => {
    if (!batchForm.notify_enabled || !batchForm.notify_channel_id) return { enabled: false }
    return {
      enabled: true,
      channel_id: batchForm.notify_channel_id,
      scope_type: 'platform',
      when: batchForm.notify_when,
      msg_type: 'markdown',
    }
  }

  const buildScheduleConfig = () =>
    batchForm.schedule_enabled
      ? {
          enabled: true,
          cron: batchForm.schedule_cron.trim(),
          timezone: batchForm.schedule_timezone.trim() || 'Asia/Shanghai',
        }
      : { enabled: false }

  const submitBatch = async () => {
    if (!batchForm.name.trim()) {
      toast.error('请输入作业名称')
      return
    }
    if (batchForm.notify_enabled && !batchForm.notify_channel_id) {
      toast.error('请选择通知渠道')
      return
    }
    const payload = {
      project_id: projectId,
      name: batchForm.name.trim(),
      environment_id: batchForm.environment_id ?? null,
      fail_fast: batchForm.fail_fast,
      items: batchForm.items,
      batch_status: 'active',
      schedule_config: buildScheduleConfig(),
      publish_gate: batchForm.publish_gate,
      notify_config: buildNotifyConfig(),
    }
    setBatchSubmitting(true)
    try {
      if (editingBatchId != null) {
        await ApiAutoRunBatchAPI.updateRunBatch(editingBatchId, payload)
        toast.success('已更新')
      } else {
        await ApiAutoRunBatchAPI.createRunBatch(payload)
        toast.success('已创建')
      }
      setBatchOpen(false)
      await loadBatches()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setBatchSubmitting(false)
    }
  }

  const runBatch = async (row: RunBatchRow, distributed = false) => {
    try {
      const res = await ApiAutoRunBatchAPI.runBatch(row.id, {
        environment_id: row.environment_id ?? undefined,
        async_mode: true,
        distributed,
      })
      const data = (res as { data?: { execution_id?: number } })?.data ?? res
      const execId = (data as { execution_id?: number }).execution_id
      toast.success(
        distributed ? `已提交分布式执行 #${execId ?? ''}` : `已提交执行 #${execId ?? ''}`,
      )
      setSubTab('executions')
      await loadExecutions()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '执行失败')
    }
  }

  const deleteBatch = (row: RunBatchRow) => {
    confirm({
      title: '删除作业',
      content: `确定删除「${row.name}」？`,
      okType: 'danger',
      onOk: async () => {
        try {
          await ApiAutoRunBatchAPI.deleteRunBatch([row.id])
          toast.success('已删除')
          await loadBatches()
        } catch (error) {
          toast.error(error instanceof Error ? error.message : '删除失败')
        }
      },
    })
  }

  const openExecutionReport = async (reportId: number) => {
    try {
      const html = String(await ApiAutoRunReportAPI.htmlRunReport(reportId))
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      window.open(url, '_blank', 'noopener,noreferrer')
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '打开报告失败')
    }
  }

  const cancelExecution = async (row: BatchExecutionRow) => {
    try {
      await ApiAutoRunBatchAPI.cancelBatchExecution(row.id)
      toast.success('已请求取消')
      await loadExecutions()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '取消失败')
    }
  }

  const openCreatePlan = () => {
    setEditingPlanId(null)
    setPlanForm({ ...DEFAULT_PLAN_FORM })
    setPlanOpen(true)
  }

  const submitPlan = async () => {
    if (!planForm.name.trim() || !planForm.batch_id) {
      toast.error('请填写计划名称并选择批量作业')
      return
    }
    if (!planForm.environment_ids.length) {
      toast.error('请至少选择一个环境')
      return
    }
    const payload = {
      project_id: projectId,
      name: planForm.name.trim(),
      batch_id: planForm.batch_id,
      environment_ids: planForm.environment_ids,
      execute_strategy: planForm.execute_strategy as 'parallel_environments' | 'sequential_environments',
      plan_status: 'active',
    }
    setPlanSubmitting(true)
    try {
      if (editingPlanId != null) {
        await ApiAutoRunPlanAPI.updateRunPlan(editingPlanId, payload)
      } else {
        await ApiAutoRunPlanAPI.createRunPlan(payload)
      }
      toast.success('计划已保存')
      setPlanOpen(false)
      await loadPlans()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setPlanSubmitting(false)
    }
  }

  const runPlan = async (row: RunPlanRow) => {
    try {
      await ApiAutoRunPlanAPI.runPlan(row.id, { async_mode: true })
      toast.success('多环境计划已提交')
      setSubTab('executions')
      setExecutionKind('plan')
      await loadPlanExecutions()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '执行失败')
    }
  }

  const deletePlan = (row: RunPlanRow) => {
    confirm({
      title: '删除计划',
      content: `确定删除「${row.name}」？`,
      okType: 'danger',
      onOk: async () => {
        try {
          await ApiAutoRunPlanAPI.deleteRunPlan([row.id])
          toast.success('已删除')
          await loadPlans()
        } catch (error) {
          toast.error(error instanceof Error ? error.message : '删除失败')
        }
      },
    })
  }

  const togglePlanEnv = (envId: number, checked: boolean) => {
    setPlanForm((prev) => ({
      ...prev,
      environment_ids: checked
        ? [...prev.environment_ids, envId]
        : prev.environment_ids.filter((id) => id !== envId),
    }))
  }

  const pagedBatches = useMemo(() => slicePage(batches, batchPage), [batches, batchPage])
  const pagedPlans = useMemo(() => slicePage(plans, planPage), [plans, planPage])

  const batchColumns = useMemo<DataColumn<RunBatchRow>[]>(
    () => [
      { title: '名称', dataIndex: 'name', ellipsis: true },
      { title: '编码', dataIndex: 'code', width: 140, ellipsis: true },
      {
        title: '项数',
        width: 72,
        render: (_: unknown, row: RunBatchRow) => row.items?.length ?? 0,
      },
      {
        title: '状态',
        dataIndex: 'batch_status',
        width: 96,
        render: (v: string) => (
          <Tag size="sm" bordered colors={governanceStatusTone(v)}>
            {governanceStatusLabel(v)}
          </Tag>
        ),
      },
      {
        title: '定时',
        width: 72,
        render: (_: unknown, row: RunBatchRow) =>
          row.schedule_config?.enabled ? (
            <Tag size="sm" bordered colors="primary">Cron</Tag>
          ) : (
            '—'
          ),
      },
      {
        ...buildOpColumn(320),
        render: (_: unknown, row: RunBatchRow) => (
          <TextRowActions
            actions={[
              { key: 'run', label: '执行', onClick: () => void runBatch(row) },
              { key: 'distributed', label: '分布式', onClick: () => void runBatch(row, true) },
              { key: 'edit', label: '编辑', onClick: () => openEditBatch(row) },
              { key: 'delete', label: '删除', danger: true, onClick: () => deleteBatch(row) },
            ]}
          />
        ),
      },
    ],
    [],
  )

  const executionColumns = useMemo<DataColumn<BatchExecutionRow>[]>(
    () => [
      { title: 'ID', dataIndex: 'id', width: 72 },
      { title: '作业ID', dataIndex: 'batch_id', width: 88 },
      {
        title: '状态',
        dataIndex: 'run_status',
        width: 96,
        render: (v: string) => (
          <Tag size="sm" bordered colors={runStatusTone(v)}>
            {runStatusLabel(v)}
          </Tag>
        ),
      },
      {
        title: '进度',
        width: 160,
        render: (_: unknown, row: BatchExecutionRow) => (
          <div className="api-batch-progress">
            <Progress
              size="sm"
              value={row.progress ?? 0}
              colors={row.run_status === 'failed' ? 'danger' : 'primary'}
            />
            <span className="api-batch-progress__label">{row.progress ?? 0}%</span>
          </div>
        ),
      },
      {
        title: '通过/失败',
        width: 100,
        render: (_: unknown, row: BatchExecutionRow) => `${row.passed_items ?? 0}/${row.failed_items ?? 0}`,
      },
      {
        title: '开始时间',
        dataIndex: 'started_at',
        width: 168,
        render: (v?: string) => formatIsoDateTime(v),
      },
      {
        ...buildOpColumn(160),
        render: (_: unknown, row: BatchExecutionRow) => (
          <TextRowActions
            actions={[
              {
                key: 'report',
                label: '报告',
                disabled: !row.report_id || !['passed', 'failed', 'cancelled'].includes(row.run_status),
                onClick: () => row.report_id && void openExecutionReport(row.report_id),
              },
              {
                key: 'cancel',
                label: '取消',
                danger: true,
                disabled: !['pending', 'running'].includes(row.run_status),
                onClick: () => void cancelExecution(row),
              },
            ]}
          />
        ),
      },
    ],
    [],
  )

  const planExecutionColumns = useMemo<DataColumn<PlanExecutionRow>[]>(
    () => [
      { title: 'ID', dataIndex: 'id', width: 72 },
      { title: '计划ID', dataIndex: 'plan_id', width: 88 },
      {
        title: '状态',
        dataIndex: 'run_status',
        width: 96,
        render: (v: string) => (
          <Tag size="sm" bordered colors={runStatusTone(v)}>
            {runStatusLabel(v)}
          </Tag>
        ),
      },
      {
        title: '进度',
        width: 160,
        render: (_: unknown, row: PlanExecutionRow) => (
          <div className="api-batch-progress">
            <Progress
              size="sm"
              value={row.progress ?? 0}
              colors={row.run_status === 'failed' ? 'danger' : 'primary'}
            />
            <span className="api-batch-progress__label">{row.progress ?? 0}%</span>
          </div>
        ),
      },
      {
        title: '开始时间',
        dataIndex: 'started_at',
        width: 168,
        render: (v?: string) => formatIsoDateTime(v),
      },
    ],
    [],
  )

  const planColumns = useMemo<DataColumn<RunPlanRow>[]>(
    () => [
      { title: '名称', dataIndex: 'name', ellipsis: true },
      { title: '作业ID', dataIndex: 'batch_id', width: 88 },
      {
        title: '环境数',
        width: 88,
        render: (_: unknown, row: RunPlanRow) => row.environment_ids?.length ?? 0,
      },
      {
        title: '策略',
        dataIndex: 'execute_strategy',
        width: 120,
        ellipsis: true,
        render: (v: string) => PLAN_STRATEGY_LABEL[v] || v || '—',
      },
      {
        ...buildOpColumn(160),
        render: (_: unknown, row: RunPlanRow) => (
          <TextRowActions
            actions={[
              { key: 'run', label: '执行', onClick: () => void runPlan(row) },
              { key: 'delete', label: '删除', danger: true, onClick: () => deletePlan(row) },
            ]}
          />
        ),
      },
    ],
    [],
  )

  return (
    <div className="studio-tab-page api-batch-page">
      <Tabs
        className="api-batch-subtabs"
        value={subTab}
        onValueChange={(v) => setSubTab(v as typeof subTab)}
      >
        <TabsList>
          <TabsItem value="batch">批量作业</TabsItem>
          <TabsItem value="executions">执行记录</TabsItem>
          <TabsItem value="plan">多环境计划</TabsItem>
        </TabsList>

        <TabsContent value="batch" className="api-batch-subtabs__panel">
          <div className="studio-tab-page__toolbar">
            <div className="api-auto-page__label">批量作业（{batches.length}）</div>
            <div className="studio-tab-page__toolbar-actions">
              <Button size="sm" variant="bordered" colors="neutral" onClick={() => void loadBatches()}>
                刷新
              </Button>
              <Button size="sm" colors="primary" onClick={openCreateBatch}>
                新建作业
              </Button>
            </div>
          </div>
          <div className="api-workbench-table-host">
            <AppTable
              rowKey="id"
              loading={loading}
              columns={batchColumns}
              dataSource={pagedBatches}
              pagination={{ current: batchPage.current, pageSize: batchPage.pageSize, total: batches.length }}
              onPageChange={({ current, pageSize }) => setBatchPage({ current, pageSize })}
            />
          </div>
        </TabsContent>

        <TabsContent value="executions" className="api-batch-subtabs__panel">
          <div className="api-batch-exec-kind">
            <Segment
              size="sm"
              defaultValue={executionKind}
              options={[
                { label: '批量作业执行', value: 'batch' },
                { label: '多环境计划执行', value: 'plan' },
              ]}
              onValueChange={(v) => {
                setExecutionKind(v as 'batch' | 'plan')
                setExecPage((p) => ({ ...p, current: 1 }))
              }}
            />
          </div>
          <div className="api-workbench-table-host">
            {executionKind === 'batch' ? (
              <AppTable<BatchExecutionRow>
                rowKey="id"
                loading={loading}
                columns={executionColumns}
                dataSource={slicePage(executions, execPage)}
                pagination={{ current: execPage.current, pageSize: execPage.pageSize, total: executions.length }}
                onPageChange={({ current, pageSize }) => setExecPage({ current, pageSize })}
              />
            ) : (
              <AppTable<PlanExecutionRow>
                rowKey="id"
                loading={loading}
                columns={planExecutionColumns}
                dataSource={slicePage(planExecutions, execPage)}
                pagination={{ current: execPage.current, pageSize: execPage.pageSize, total: planExecutions.length }}
                onPageChange={({ current, pageSize }) => setExecPage({ current, pageSize })}
              />
            )}
          </div>
        </TabsContent>

        <TabsContent value="plan" className="api-batch-subtabs__panel">
          <div className="studio-tab-page__toolbar">
            <div className="api-auto-page__label">多环境计划（{plans.length}）</div>
            <div className="studio-tab-page__toolbar-actions">
              <Button size="sm" colors="primary" onClick={openCreatePlan}>
                新建计划
              </Button>
            </div>
          </div>
          <div className="api-workbench-table-host">
            <AppTable
              rowKey="id"
              columns={planColumns}
              dataSource={pagedPlans}
              pagination={{ current: planPage.current, pageSize: planPage.pageSize, total: plans.length }}
              onPageChange={({ current, pageSize }) => setPlanPage({ current, pageSize })}
            />
          </div>
        </TabsContent>
      </Tabs>

      <Dialog
        open={batchOpen}
        onOpenChange={setBatchOpen}
        title={editingBatchId != null ? '编辑批量作业' : '新建批量作业'}
        size="lg"
        footer={
          <div className="flex justify-end gap-3 px-3.5 pt-4">
            <DialogClose>
              <Button variant="bordered" colors="neutral">取消</Button>
            </DialogClose>
            <Button colors="primary" loading={batchSubmitting} onClick={() => void submitBatch()}>
              保存
            </Button>
          </div>
        }
      >
        <div className="api-workbench__form">
          <FormField name="名称" required>
            <Input
              value={batchForm.name}
              onChange={(e) => setBatchForm((p) => ({ ...p, name: e.target.value }))}
            />
          </FormField>
          <FormField name="默认环境">
            <Select
              value={batchForm.environment_id != null ? String(batchForm.environment_id) : undefined}
              onValueChange={(v) =>
                setBatchForm((p) => ({ ...p, environment_id: v ? Number(v) : undefined }))
              }
              placeholder="可选"
              items={envItems}
              className="w-full"
            />
          </FormField>
          <FormField name="遇错即停">
            <Switch
              id="batch-fail-fast"
              checked={batchForm.fail_fast}
              onCheckedChange={(v) => setBatchForm((p) => ({ ...p, fail_fast: v }))}
            >
              开启后遇到失败项即停止后续执行
            </Switch>
          </FormField>
          <FormField name="发布门禁">
            <Switch
              id="batch-publish-gate"
              checked={batchForm.publish_gate}
              onCheckedChange={(v) => {
                setBatchForm((p) => {
                  if (!v) return { ...p, publish_gate: false }
                  const nextItems = p.items.filter((item) => {
                    if (item.type === 'request') {
                      const row = requests.find((r) => r.id === item.target_id)
                      return row ? isGovernancePublished(row.request_status) : false
                    }
                    if (item.type === 'collection') {
                      const row = collections.find((r) => r.id === item.target_id)
                      return row ? isGovernancePublished(row.collection_status) : false
                    }
                    if (item.type === 'test_case') {
                      const row = testCases.find((r) => r.id === item.target_id)
                      return row ? isGovernancePublished(row.case_status) : false
                    }
                    return true
                  })
                  return { ...p, publish_gate: true, items: nextItems }
                })
                setItemPickToken((t) => t + 1)
              }}
            >
              仅允许引用已发布的接口/用例/集合
            </Switch>
          </FormField>
          <FormField name="定时调度">
            <div className="api-batch-form-block">
              <Switch
                id="batch-schedule"
                checked={batchForm.schedule_enabled}
                onCheckedChange={(v) => setBatchForm((p) => ({ ...p, schedule_enabled: v }))}
              >
                启用 Cron 定时
              </Switch>
              {batchForm.schedule_enabled ? (
                <div className="api-batch-form-block__fields">
                  <Input
                    value={batchForm.schedule_cron}
                    onChange={(e) => setBatchForm((p) => ({ ...p, schedule_cron: e.target.value }))}
                    placeholder="0 2 * * *"
                  />
                  <Input
                    value={batchForm.schedule_timezone}
                    onChange={(e) => setBatchForm((p) => ({ ...p, schedule_timezone: e.target.value }))}
                    placeholder="Asia/Shanghai"
                  />
                </div>
              ) : null}
            </div>
          </FormField>
          <FormField name="完成通知">
            <div className="api-batch-form-block">
              <Switch
                id="batch-notify"
                checked={batchForm.notify_enabled}
                onCheckedChange={(v) => setBatchForm((p) => ({ ...p, notify_enabled: v }))}
              >
                执行完成后发送通知
              </Switch>
              {batchForm.notify_enabled ? (
                <div className="api-batch-form-block__fields">
                  <Select
                    placeholder="选择通知渠道"
                    value={batchForm.notify_channel_id != null ? String(batchForm.notify_channel_id) : undefined}
                    onValueChange={(v) =>
                      setBatchForm((p) => ({ ...p, notify_channel_id: Number(v) }))
                    }
                    items={notifyChannels.map((c) => ({
                      id: String(c.id),
                      label: `${c.name} (${c.channel_type})`,
                      value: String(c.id),
                    }))}
                    className="w-full"
                  />
                  <Select
                    value={batchForm.notify_when}
                    onValueChange={(v) =>
                      setBatchForm((p) => ({
                        ...p,
                        notify_when: v as BatchFormState['notify_when'],
                      }))
                    }
                    items={[
                      { id: 'always', label: '每次完成都通知', value: 'always' },
                      { id: 'on_success', label: '仅成功时通知', value: 'on_success' },
                      { id: 'on_failure', label: '仅失败/取消时通知', value: 'on_failure' },
                    ]}
                    className="w-full"
                  />
                </div>
              ) : null}
            </div>
          </FormField>
          <FormField name="添加作业项">
            {batchForm.publish_gate ? (
              <p className="tab-hint api-batch-item-pickers__hint">
                发布门禁已开启，仅展示已发布（{pickableRequests.length}/{requests.length} 接口、
                {pickableCollections.length}/{collections.length} 集合、
                {pickableTestCases.length}/{testCases.length} 用例）
              </p>
            ) : null}
            <div className="api-batch-item-pickers">
              <Select
                key={`request-${itemPickToken}`}
                placeholder={requestPickerItems.length ? '选择接口' : '暂无已发布接口'}
                items={requestPickerItems}
                onValueChange={(v) => {
                  const id = Number(v)
                  const name = pickableRequests.find((r) => r.id === id)?.name || ''
                  addBatchItem('request', id, name)
                }}
                className="min-w-[180px]"
              />
              <Select
                key={`collection-${itemPickToken}`}
                placeholder={collectionPickerItems.length ? '选择集合' : '暂无已发布集合'}
                items={collectionPickerItems}
                onValueChange={(v) => {
                  const id = Number(v)
                  const name = pickableCollections.find((r) => r.id === id)?.name || ''
                  addBatchItem('collection', id, name)
                }}
                className="min-w-[180px]"
              />
              <Select
                key={`case-${itemPickToken}`}
                placeholder={testCasePickerItems.length ? '选择用例' : '暂无已发布用例'}
                items={testCasePickerItems}
                onValueChange={(v) => {
                  const id = Number(v)
                  const name = pickableTestCases.find((r) => r.id === id)?.name || ''
                  addBatchItem('test_case', id, name)
                }}
                className="min-w-[180px]"
              />
            </div>
          </FormField>
          <FormField name={`已选 ${batchForm.items.length} 项`}>
            <CodeEditor
              readOnly
              value={
                batchForm.items.length
                  ? batchForm.items.map((x, i) => `${i + 1}. [${x.type}] ${x.name || x.target_id}`).join('\n')
                  : '—'
              }
              language="plaintext"
              minHeight={160}
            />
          </FormField>
        </div>
      </Dialog>

      <Dialog
        open={planOpen}
        onOpenChange={setPlanOpen}
        title={editingPlanId != null ? '编辑多环境计划' : '新建多环境计划'}
        size="md"
        footer={
          <div className="flex justify-end gap-3 px-3.5 pt-4">
            <DialogClose>
              <Button variant="bordered" colors="neutral">取消</Button>
            </DialogClose>
            <Button colors="primary" loading={planSubmitting} onClick={() => void submitPlan()}>
              保存
            </Button>
          </div>
        }
      >
        <div className="api-workbench__form">
          <FormField name="名称" required>
            <Input
              value={planForm.name}
              onChange={(e) => setPlanForm((p) => ({ ...p, name: e.target.value }))}
            />
          </FormField>
          <FormField name="批量作业" required>
            <Select
              placeholder="选择作业"
              value={planForm.batch_id != null ? String(planForm.batch_id) : undefined}
              onValueChange={(v) => setPlanForm((p) => ({ ...p, batch_id: Number(v) }))}
              items={batches.map((b) => ({ id: String(b.id), label: b.name, value: String(b.id) }))}
              className="w-full"
            />
          </FormField>
          <FormField name="环境列表" required>
            <div className="api-batch-env-checks">
              {environments.length ? (
                environments.map((env) => (
                  <label key={env.id} className="api-batch-env-checks__item">
                    <Checkbox
                      checked={planForm.environment_ids.includes(env.id)}
                      onCheckedChange={(v) => togglePlanEnv(env.id, !!v)}
                    />
                    <span>{env.name}</span>
                  </label>
                ))
              ) : (
                <span className="tab-hint">暂无环境，请先在环境管理中创建</span>
              )}
            </div>
          </FormField>
          <FormField name="执行策略">
            <Select
              value={planForm.execute_strategy}
              onValueChange={(v) => setPlanForm((p) => ({ ...p, execute_strategy: v }))}
              items={[
                { id: 'sequential', label: '环境串行', value: 'sequential_environments' },
                { id: 'parallel', label: '环境并行', value: 'parallel_environments' },
              ]}
              className="w-full"
            />
          </FormField>
        </div>
      </Dialog>
    </div>
  )
}
