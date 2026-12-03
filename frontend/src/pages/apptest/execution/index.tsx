import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  IconChartLine,
  IconCircleCheck,
  IconCircleX,
  IconPlayerPlay,
  IconSearch,
} from '@tabler/icons-react'
import {
  AppAutoCaseAPI,
  AppAutoDeviceAPI,
  AppAutoExecutionAPI,
} from '@/api/apptest'
import { APP_AUTOMATION_LIST_PAGE_SIZE } from '@/api/apptest/constants'
import type { AppAutoCase, AppAutoDevice, AppAutoExecution } from '@/api/apptest/types'
import AppTableCard from '@/components/core/cards/AppTableCard'
import { Button } from '@ntestercui/Button'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import Input from '@ntestercui/Input'
import { ToolbarButton } from '@/components/core/toolbar'
import { AppTable, type DataColumn } from '@/components/core/tables'
import toast from '@/utils/core/toast'
import { confirm } from '@/utils/core/modal'
import { buildOpColumn, buildRowActions } from '@/utils/framework/tableHelpers'
import { AppAutomationPageShell } from '../components/AppAutomationPageShell'
import {
  defaultEngineForPlatform,
  enginesForPlatform,
  type AppExecutionEngineType,
} from '../constants/executionEngines'
import { useAppCaseExecute, type AppExecutionCenterTab } from '../hooks/useAppCaseExecute'
import { useAppAutomationProjectScope } from '../hooks/useAppAutomationProjectScope'
import { appRunStatusLabel, runStatusTone, unwrapPageItems } from '../utils'
import { AppExecutionWorkbench } from './components/AppExecutionWorkbench'
import {
  computeExecutionStats,
  filterHistoryRows,
  filterRunningRows,
  formatExecutionDuration,
} from './utils'

const ALL_STATUS = '__all__'
const HISTORY_STATUSES = [
  { id: ALL_STATUS, label: '全部结果', value: ALL_STATUS },
  { id: 'passed', label: '通过', value: 'passed' },
  { id: 'failed', label: '失败', value: 'failed' },
]

function StatCard({
  icon,
  tone,
  label,
  value,
  trend,
}: {
  icon: ReactNode
  tone: 'blue' | 'green' | 'red' | 'purple'
  label: string
  value: string
  trend?: string | null
}) {
  return (
    <div className={`app-exec-center__stat app-exec-center__stat--${tone}`}>
      <div className="app-exec-center__stat-icon">{icon}</div>
      <div className="app-exec-center__stat-body">
        <span className="app-exec-center__stat-label">{label}</span>
        <strong className="app-exec-center__stat-value">{value}</strong>
        {trend ? <span className="app-exec-center__stat-trend">{trend}</span> : null}
      </div>
    </div>
  )
}

export default function AppAutomationExecutionPage() {
  const scope = useAppAutomationProjectScope()
  const navigate = useNavigate()
  const { executeAndNavigate } = useAppCaseExecute()
  const [searchParams, setSearchParams] = useSearchParams()
  const [tab, setTab] = useState<AppExecutionCenterTab>('running')
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState<AppAutoExecution[]>([])
  const [cases, setCases] = useState<AppAutoCase[]>([])
  const [devices, setDevices] = useState<AppAutoDevice[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [keyword, setKeyword] = useState('')
  const [keywordDraft, setKeywordDraft] = useState('')
  const [statusFilter, setStatusFilter] = useState(ALL_STATUS)
  const [runOpen, setRunOpen] = useState(false)
  const [running, setRunning] = useState(false)
  const [runCaseId, setRunCaseId] = useState<string | undefined>()
  const [runDeviceId, setRunDeviceId] = useState<string | undefined>()
  const [runEngine, setRunEngine] = useState<AppExecutionEngineType>('adb')
  const runCaseRow = useMemo(
    () => cases.find((c) => String(c.id) === runCaseId) ?? null,
    [cases, runCaseId],
  )
  const runEngineOptions = useMemo(
    () => enginesForPlatform(runCaseRow?.platform),
    [runCaseRow?.platform],
  )

  const loadRefs = useCallback(async () => {
    if (!scope.projectId) {
      setCases([])
      setDevices([])
      return
    }
    const [caseRes, deviceRes] = await Promise.all([
      AppAutoCaseAPI.listCase({ project_id: scope.projectId, page_no: 1, page_size: APP_AUTOMATION_LIST_PAGE_SIZE }),
      AppAutoDeviceAPI.listDevice({ project_id: scope.projectId, page_no: 1, page_size: APP_AUTOMATION_LIST_PAGE_SIZE }),
    ])
    setCases(unwrapPageItems<AppAutoCase>(caseRes))
    setDevices(unwrapPageItems<AppAutoDevice>(deviceRes))
  }, [scope.projectId])

  const load = useCallback(async () => {
    if (!scope.projectId) {
      setRows([])
      return
    }
    setLoading(true)
    try {
      const res = await AppAutoExecutionAPI.listExecution({
        project_id: scope.projectId,
        page_no: 1,
        page_size: APP_AUTOMATION_LIST_PAGE_SIZE,
        is_recycled: tab === 'recycle',
      })
      setRows(unwrapPageItems<AppAutoExecution>(res))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载执行记录失败')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [scope.projectId, tab])

  useEffect(() => {
    void loadRefs()
    void load()
  }, [load, loadRefs])

  useEffect(() => {
    const qTab = searchParams.get('tab')
    if (qTab === 'running' || qTab === 'history' || qTab === 'recycle') setTab(qTab)
    const q = searchParams.get('executionId')
    if (q) {
      const id = Number(q)
      if (!Number.isNaN(id)) setSelectedId(id)
    }
  }, [searchParams])

  const runningRows = useMemo(() => filterRunningRows(rows), [rows])
  const historyRows = useMemo(() => {
    const kw = keyword.trim().toLowerCase()
    return filterHistoryRows(rows).filter((row) => {
      if (statusFilter !== ALL_STATUS && row.run_status !== statusFilter) return false
      if (!kw) return true
      return (
        row.name.toLowerCase().includes(kw) ||
        String(row.id).includes(kw) ||
        String(row.case_id ?? '').includes(kw)
      )
    })
  }, [keyword, rows, statusFilter])

  const stats = useMemo(() => computeExecutionStats(filterHistoryRows(rows)), [rows])

  const hasRunning = runningRows.length > 0
  useEffect(() => {
    if (tab !== 'running' || !hasRunning) return undefined
    const timer = window.setInterval(() => void load(), 3000)
    return () => window.clearInterval(timer)
  }, [hasRunning, load, tab])

  useEffect(() => {
    if (tab !== 'running') return
    if (selectedId && runningRows.some((r) => r.id === selectedId)) return
    if (runningRows.length) setSelectedId(runningRows[0].id)
  }, [runningRows, selectedId, tab])

  const activeCases = cases.filter((c) => c.case_status === 'active' || c.case_status === 'draft')
  const onlineDevices = useMemo(() => {
    const platform = runCaseRow?.platform
    return devices.filter(
      (d) => d.connection_status !== 'busy' && (!platform || d.platform === platform),
    )
  }, [devices, runCaseRow?.platform])

  useEffect(() => {
    if (!runCaseRow?.platform) return
    setRunEngine(defaultEngineForPlatform(runCaseRow.platform))
  }, [runCaseRow?.platform, runCaseId])

  const selectExecution = (id: number, nextTab: AppExecutionCenterTab = tab) => {
    setSelectedId(id)
    setSearchParams({ executionId: String(id), tab: nextTab }, { replace: true })
  }

  const runCase = async () => {
    if (!scope.projectId || !runCaseId || !runDeviceId) {
      toast.warning('请选择用例与设备')
      return
    }
    setRunning(true)
    try {
      await executeAndNavigate(
        {
          project_id: scope.projectId,
          case_id: Number(runCaseId),
          device_id: Number(runDeviceId),
          execution_engine: runEngine,
        },
        { tab: 'running' },
      )
      setRunOpen(false)
      setTab('running')
      await load()
    } finally {
      setRunning(false)
    }
  }

  const moveToRecycle = (row: AppAutoExecution) => {
    confirm({
      title: '移入回收站',
      content: `确定将「${row.name}」移入回收站？`,
      onOk: async () => {
        await AppAutoExecutionAPI.deleteExecution([row.id])
        toast.success('已移入回收站')
        await load()
      },
    })
  }

  const restoreFromRecycle = async (row: AppAutoExecution) => {
    try {
      await AppAutoExecutionAPI.restoreExecution(row.id)
      toast.success('已恢复')
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '恢复失败')
    }
  }

  const purgeFromRecycle = (row: AppAutoExecution) => {
    confirm({
      title: '彻底删除',
      content: `确定彻底删除「${row.name}」？删除后无法恢复。`,
      onOk: async () => {
        await AppAutoExecutionAPI.deleteExecution([row.id], true)
        toast.success('已彻底删除')
        await load()
      },
    })
  }

  const historyColumns = useMemo<DataColumn<AppAutoExecution>[]>(
    () => [
      { title: '执行时间', dataIndex: 'started_at', width: 168, render: (v?: string | null) => v || '—' },
      { title: '任务名称', dataIndex: 'name', ellipsis: true, width: 220 },
      {
        title: '状态',
        dataIndex: 'run_status',
        width: 96,
        render: (v: string) => (
          <Tag size="sm" bordered colors={runStatusTone(v)}>{appRunStatusLabel(v)}</Tag>
        ),
      },
      { title: '平台', dataIndex: 'platform', width: 96 },
      { title: '用例 ID', dataIndex: 'case_id', width: 88, render: (v?: number | null) => v ?? '—' },
      { title: '设备 ID', dataIndex: 'device_id', width: 88, render: (v?: number | null) => v ?? '—' },
      {
        title: '耗时',
        width: 96,
        render: (_: unknown, row) => formatExecutionDuration(row.started_at, row.finished_at),
      },
      {
        ...buildOpColumn(160),
        render: (_: unknown, row) =>
          buildRowActions(row, [
            {
              key: 'detail',
              label: '详情',
              onClick: () => {
                setTab('running')
                selectExecution(row.id, 'running')
              },
            },
            {
              key: 'report',
              label: '报告',
              onClick: () => navigate(`/apptest/report?executionId=${row.id}`),
            },
            {
              key: 'delete',
              label: '删除',
              onClick: () => moveToRecycle(row),
            },
          ]),
      },
    ],
    [navigate],
  )

  const recycleColumns = useMemo<DataColumn<AppAutoExecution>[]>(
    () => [
      { title: '执行时间', dataIndex: 'started_at', width: 168, render: (v?: string | null) => v || '—' },
      { title: '任务名称', dataIndex: 'name', ellipsis: true, width: 220 },
      {
        title: '状态',
        dataIndex: 'run_status',
        width: 96,
        render: (v: string) => (
          <Tag size="sm" bordered colors={runStatusTone(v)}>{appRunStatusLabel(v)}</Tag>
        ),
      },
      { title: '平台', dataIndex: 'platform', width: 96 },
      {
        title: '耗时',
        width: 96,
        render: (_: unknown, row) => formatExecutionDuration(row.started_at, row.finished_at),
      },
      {
        ...buildOpColumn(160),
        render: (_: unknown, row) =>
          buildRowActions(row, [
            { key: 'resume', label: '恢复', onClick: () => void restoreFromRecycle(row) },
            { key: 'purge', label: '彻底删除', onClick: () => purgeFromRecycle(row) },
          ]),
      },
    ],
    [],
  )

  const applyFilters = () => setKeyword(keywordDraft.trim())
  const resetFilters = () => {
    setKeyword('')
    setKeywordDraft('')
    setStatusFilter(ALL_STATUS)
  }

  const workbenchRows = tab === 'running'
    ? (selectedId && !runningRows.some((r) => r.id === selectedId)
      ? rows.filter((r) => r.id === selectedId)
      : runningRows)
    : rows.filter((r) => r.id === selectedId)

  return (
    <AppAutomationPageShell
      scope={scope}
      hint="查看正在执行的任务与历史记录；执行中可实时预览设备画面、步骤与日志。"
      onRefresh={() => {
        void loadRefs()
        void load()
      }}
      primaryAction={{
        label: '执行用例',
        onClick: () => {
          setRunCaseId(activeCases[0] ? String(activeCases[0].id) : undefined)
          setRunDeviceId(onlineDevices[0] ? String(onlineDevices[0].id) : undefined)
          setRunOpen(true)
        },
      }}
    >
      <div className="app-exec-center">
        <div className="app-exec-center__tabs">
          <button
            type="button"
            className={`app-exec-center__tab${tab === 'running' ? ' is-active' : ''}`}
            onClick={() => {
              setTab('running')
              setSearchParams(
                (prev) => {
                  const next = new URLSearchParams(prev)
                  next.set('tab', 'running')
                  return next
                },
                { replace: true },
              )
            }}
          >
            正在执行
            {runningRows.length ? ` (${runningRows.length})` : ''}
          </button>
          <button
            type="button"
            className={`app-exec-center__tab${tab === 'history' ? ' is-active' : ''}`}
            onClick={() => {
              setTab('history')
              setSearchParams(
                (prev) => {
                  const next = new URLSearchParams(prev)
                  next.set('tab', 'history')
                  return next
                },
                { replace: true },
              )
            }}
          >
            执行历史
          </button>
          <button
            type="button"
            className={`app-exec-center__tab${tab === 'recycle' ? ' is-active' : ''}`}
            onClick={() => {
              setTab('recycle')
              setSearchParams(
                (prev) => {
                  const next = new URLSearchParams(prev)
                  next.set('tab', 'recycle')
                  return next
                },
                { replace: true },
              )
            }}
          >
            回收站
          </button>
        </div>

        {tab === 'running' ? (
          <>
            <div className="app-exec-center__head">
              <p className="app-exec-center__subtitle">
                实时刷新运行中的任务，左侧查看步骤与日志，中间为设备实时画面。
              </p>
            </div>
            <AppExecutionWorkbench
              rows={workbenchRows}
              devices={devices}
              selectedId={selectedId}
              loading={loading}
              showLiveBadge
              emptyHint={hasRunning ? '暂无选中任务' : '暂无正在执行的任务，可点击右上角「执行用例」开始'}
              onSelect={(id) => selectExecution(id, 'running')}
            />
          </>
        ) : tab === 'recycle' ? (
          <>
            <div className="app-exec-center__head">
              <p className="app-exec-center__subtitle">
                已删除的执行记录保留在回收站，可恢复或彻底删除。
              </p>
            </div>
            <AppTableCard className="app-exec-center__table-card">
              <AppTable
                rowKey="id"
                loading={loading}
                columns={recycleColumns}
                dataSource={rows}
                scroll={{ x: 960 }}
              />
            </AppTableCard>
          </>
        ) : (
          <>
            <div className="app-exec-center__stats">
              <StatCard icon={<IconChartLine size={22} />} tone="blue" label="总执行" value={String(stats.total)} />
              <StatCard
                icon={<IconCircleCheck size={22} />}
                tone="green"
                label="通过"
                value={String(stats.passed)}
                trend={stats.passed ? `占比 ${stats.passRate}%` : null}
              />
              <StatCard icon={<IconCircleX size={22} />} tone="red" label="失败" value={String(stats.failed)} />
              <StatCard
                icon={<IconPlayerPlay size={22} />}
                tone="purple"
                label="进行中"
                value={String(stats.running)}
              />
            </div>

            <div className="app-exec-center__head">
              <div className="app-exec-center__toolbar">
                <div className="app-exec-center__search">
                  <IconSearch size={16} className="app-exec-center__search-icon" />
                  <Input
                    size="sm"
                    className="app-exec-center__search-input"
                    placeholder="搜索任务名称 / ID"
                    value={keywordDraft}
                    onChange={(e) => setKeywordDraft(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                  />
                </div>
                <Select
                  size="sm"
                  className="app-exec-center__status"
                  value={statusFilter}
                  onValueChange={setStatusFilter}
                  items={HISTORY_STATUSES.map((s) => ({ id: s.id, label: s.label, value: s.value }))}
                />
                <ToolbarButton action="create" onClick={applyFilters}>搜索</ToolbarButton>
                <ToolbarButton action="reset" onClick={resetFilters}>重置</ToolbarButton>
              </div>
            </div>

            <AppTableCard className="app-exec-center__table-card">
              <AppTable
                rowKey="id"
                loading={loading}
                columns={historyColumns}
                dataSource={historyRows}
                scroll={{ x: 1080 }}
              />
            </AppTableCard>
          </>
        )}
      </div>

      <Dialog hideFooter open={runOpen} onOpenChange={setRunOpen}>
        <div className="module-dialog-body">
          <h3 className="text-base font-semibold">执行 APP 用例</h3>
          <FormField name="用例">
            <Select
              placeholder="选择用例"
              value={runCaseId}
              onValueChange={setRunCaseId}
              items={activeCases.map((c) => ({
                id: String(c.id),
                label: `${c.name} (${c.platform})`,
                value: String(c.id),
              }))}
            />
          </FormField>
          <FormField name="设备">
            <Select
              placeholder="选择设备"
              value={runDeviceId}
              onValueChange={setRunDeviceId}
              items={onlineDevices.map((d) => ({
                id: String(d.id),
                label: `${d.name} · ${d.udid}`,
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
            <Button size="sm" colors="primary" disabled={running} onClick={() => void runCase()}>
              <IconPlayerPlay size={16} />
              执行
            </Button>
          </div>
        </div>
      </Dialog>
    </AppAutomationPageShell>
  )
}
