import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react'
import {
  IconArchive,
  IconCircleCheck,
  IconFileText,
  IconSearch,
} from '@tabler/icons-react'
import { UiAutoCaseAPI, UiAutoSuiteAPI } from '@/api/uitest'
import { useNavigate } from 'react-router-dom'
import AppTableCard from '@/components/core/cards/AppTableCard'
import { ToolbarButton } from '@/components/core/toolbar'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import { JsonCodeEditor } from '@/components/core/editors/CodeEditor'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import { AppTable, type DataColumn } from '@/components/core/tables'
import {
  UI_AUTOMATION_LIST_PAGE_SIZE,
  UI_BROWSERS,
  UI_CASE_PRIORITIES,
  UI_CASE_PUBLISH_STATUS,
} from '@/api/uitest/constants'
import type { UiAutoCase, UiCaseSuiteTreeNode } from '@/api/uitest/types'
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '@/constants/pagination'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { buildOpColumn, buildRowActions } from '@/utils/framework/tableHelpers'
import type { useUiAutomationProjectScope } from '../../hooks/useUiAutomationProjectScope'
import { CaseExecuteDialog } from '../../components/CaseExecuteDialog'
import { UiSuiteTreeAside } from '../../components/UiSuiteTreeAside'
import { useCaseExecute } from '../../hooks/useCaseExecute'
import { runStatusTone, uiCaseStatusLabel, unwrapData, unwrapPageItems } from '../../utils'

const FILTER_ALL = '__all__'
const DEFAULT_STEPS = '[]'

function stepsJsonPreview(row: UiAutoCase): string {
  if (row.flow_data?.trim()) {
    try {
      const flow = JSON.parse(row.flow_data) as { script?: unknown[]; nodes?: unknown[] }
      if (Array.isArray(flow.script) && flow.script.length) {
        return JSON.stringify(flow.script, null, 2)
      }
      if (Array.isArray(flow.nodes) && flow.nodes.length) {
        return JSON.stringify(flow.nodes, null, 2)
      }
    } catch {
      /* fall through */
    }
  }
  return row.steps_json?.trim() ? row.steps_json : DEFAULT_STEPS
}

interface CaseForm {
  name: string
  code: string
  browser_type: string
  case_status: string
  priority: string
  base_url: string
  suite_id: string | undefined
  description: string
  steps_json: string
}

const DEFAULT_FORM: CaseForm = {
  name: '',
  code: '',
  browser_type: 'chromium',
  case_status: 'draft',
  priority: 'P2',
  base_url: '',
  suite_id: undefined,
  description: '',
  steps_json: DEFAULT_STEPS,
}

type Scope = ReturnType<typeof useUiAutomationProjectScope>

function flattenSuites(
  nodes: UiCaseSuiteTreeNode[],
  prefix = '',
): { id: number; label: string; path: string }[] {
  const out: { id: number; label: string; path: string }[] = []
  nodes.forEach((node) => {
    const path = prefix ? `${prefix} / ${node.name}` : node.name
    out.push({ id: node.id, label: path, path })
    if (node.children?.length) out.push(...flattenSuites(node.children, path))
  })
  return out
}

function countSuiteCases(nodes: UiCaseSuiteTreeNode[]): number {
  return nodes.reduce((sum, node) => sum + (node.case_count || 0) + countSuiteCases(node.children || []), 0)
}

function priorityTone(priority?: string) {
  if (priority === 'P0') return 'danger' as const
  if (priority === 'P1') return 'warning' as const
  if (priority === 'P2') return 'primary' as const
  return 'neutral' as const
}

function computeCaseStats(rows: UiAutoCase[]) {
  const total = rows.length
  const active = rows.filter((row) => row.case_status === 'active').length
  const draft = rows.filter((row) => row.case_status === 'draft').length
  const archived = rows.filter((row) => row.case_status === 'archived').length
  const publishRate = total > 0 ? Math.round((active / total) * 1000) / 10 : 0
  return { total, active, draft, archived, publishRate }
}

interface CaseListTabProps {
  scope: Scope
  reloadToken: number
}

export function CaseListTab({ scope, reloadToken }: CaseListTabProps) {
  const navigate = useNavigate()
  const caseExecute = useCaseExecute()
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState<UiAutoCase[]>([])
  const [suiteTree, setSuiteTree] = useState<UiCaseSuiteTreeNode[]>([])
  const [selectedSuiteId, setSelectedSuiteId] = useState<number | undefined>()
  const [keyword, setKeyword] = useState('')
  const [keywordDraft, setKeywordDraft] = useState('')
  const [priorityFilter, setPriorityFilter] = useState(FILTER_ALL)
  const [statusFilter, setStatusFilter] = useState(FILTER_ALL)
  const [page, setPage] = useState({ current: 1, pageSize: DEFAULT_PAGE_SIZE })
  const [open, setOpen] = useState(false)
  const [editingRow, setEditingRow] = useState<UiAutoCase | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState<CaseForm>(DEFAULT_FORM)
  const [executeOpen, setExecuteOpen] = useState(false)
  const [executeCase, setExecuteCase] = useState<UiAutoCase | null>(null)

  const stats = useMemo(() => computeCaseStats(rows), [rows])
  const suiteMap = useMemo(() => {
    const map = new Map<number, string>()
    flattenSuites(suiteTree).forEach((s) => map.set(s.id, s.path))
    return map
  }, [suiteTree])

  const suiteOptions = useMemo(
    () => flattenSuites(suiteTree).map((s) => ({ id: String(s.id), label: s.label, value: String(s.id) })),
    [suiteTree],
  )

  const pagedRows = useMemo(() => {
    const start = (page.current - 1) * page.pageSize
    return rows.slice(start, start + page.pageSize)
  }, [page.current, page.pageSize, rows])

  const loadSuites = useCallback(async () => {
    if (!scope.projectId) {
      setSuiteTree([])
      return
    }
    try {
      const res = await UiAutoSuiteAPI.treeSuite(scope.projectId)
      setSuiteTree(unwrapData<UiCaseSuiteTreeNode[]>(res) ?? [])
    } catch {
      setSuiteTree([])
    }
  }, [scope.projectId])

  const load = useCallback(async () => {
    if (!scope.projectId) {
      setRows([])
      return
    }
    setLoading(true)
    try {
      const res = await UiAutoCaseAPI.listCase({
        project_id: scope.projectId,
        page_no: 1,
        page_size: UI_AUTOMATION_LIST_PAGE_SIZE,
        is_recycled: false,
        suite_id: selectedSuiteId,
        name: keyword.trim() || undefined,
        priority: priorityFilter === FILTER_ALL ? undefined : priorityFilter,
        case_status: statusFilter === FILTER_ALL ? undefined : statusFilter,
      })
      setRows(unwrapPageItems<UiAutoCase>(res))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载用例失败')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [keyword, priorityFilter, scope.projectId, selectedSuiteId, statusFilter])

  useEffect(() => {
    void loadSuites()
  }, [loadSuites, reloadToken])

  useEffect(() => {
    void load()
  }, [load, reloadToken])

  useEffect(() => {
    setPage((prev) => ({ ...prev, current: 1 }))
  }, [keyword, priorityFilter, statusFilter, selectedSuiteId, scope.projectId])

  const openCreate = () => {
    setEditingRow(null)
    setForm({
      ...DEFAULT_FORM,
      suite_id: selectedSuiteId != null ? String(selectedSuiteId) : undefined,
    })
    setOpen(true)
  }

  const openEdit = (row: UiAutoCase) => {
    setEditingRow(row)
    setForm({
      name: row.name,
      code: row.code,
      browser_type: row.browser_type,
      case_status: row.case_status,
      priority: row.priority || 'P2',
      base_url: row.base_url || '',
      suite_id: row.suite_id != null ? String(row.suite_id) : undefined,
      description: row.description || '',
      steps_json: stepsJsonPreview(row),
    })
    setOpen(true)
  }

  const openCopy = (row: UiAutoCase) => {
    setEditingRow(null)
    setForm({
      name: `${row.name}（副本）`,
      code: `${row.code}_copy`,
      browser_type: row.browser_type,
      case_status: 'draft',
      priority: row.priority || 'P2',
      base_url: row.base_url || '',
      suite_id: row.suite_id != null ? String(row.suite_id) : undefined,
      description: row.description || '',
      steps_json: stepsJsonPreview(row),
    })
    setOpen(true)
  }

  const hasOrchestrationFlow = useMemo(() => {
    if (!editingRow?.flow_data?.trim()) return false
    try {
      const flow = JSON.parse(editingRow.flow_data) as { nodes?: unknown[]; script?: unknown[] }
      return Boolean(
        (Array.isArray(flow.nodes) && flow.nodes.length) ||
          (Array.isArray(flow.script) && flow.script.length),
      )
    } catch {
      return false
    }
  }, [editingRow?.flow_data])

  const submit = async () => {
    if (!scope.projectId) return
    if (!form.name.trim() || !form.code.trim()) {
      toast.warning('请填写名称与编码')
      return
    }
    try {
      JSON.parse(form.steps_json)
    } catch {
      toast.warning('步骤 JSON 格式不正确')
      return
    }
    const payload: Record<string, unknown> = {
      project_id: scope.projectId,
      name: form.name.trim(),
      code: form.code.trim(),
      browser_type: form.browser_type,
      case_status: form.case_status,
      priority: form.priority,
      base_url: form.base_url.trim() || null,
      suite_id: form.suite_id ? Number(form.suite_id) : null,
      description: form.description.trim() || null,
    }
    if (!hasOrchestrationFlow) {
      payload.steps_json = form.steps_json
    }
    setSubmitting(true)
    try {
      if (editingRow != null) await UiAutoCaseAPI.updateCase(editingRow.id, payload)
      else await UiAutoCaseAPI.createCase({ ...payload, steps_json: form.steps_json || DEFAULT_STEPS })
      toast.success('已保存')
      setOpen(false)
      await load()
      await loadSuites()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSubmitting(false)
    }
  }

  const applyFilters = () => setKeyword(keywordDraft.trim())

  const resetFilters = () => {
    setKeyword('')
    setKeywordDraft('')
    setPriorityFilter(FILTER_ALL)
    setStatusFilter(FILTER_ALL)
    setSelectedSuiteId(undefined)
  }

  const columns = useMemo<DataColumn<UiAutoCase>[]>(
    () => [
      { title: '用例编号', dataIndex: 'code', width: 120, ellipsis: true },
      { title: '用例名称', dataIndex: 'name', ellipsis: true, width: 200 },
      {
        title: '所属模块',
        dataIndex: 'suite_id',
        width: 140,
        ellipsis: true,
        render: (v?: number | null) => (v != null ? suiteMap.get(v) || `集 #${v}` : '未分组'),
      },
      {
        title: '优先级',
        dataIndex: 'priority',
        width: 80,
        render: (v?: string) => (
          <Tag size="sm" bordered colors={priorityTone(v)}>
            {v || 'P2'}
          </Tag>
        ),
      },
      {
        title: '用例类型',
        dataIndex: 'case_type',
        width: 100,
        ellipsis: true,
        render: (v: string | undefined, row) => v || row.browser_type || '—',
      },
      {
        title: '状态',
        dataIndex: 'case_status',
        width: 96,
        render: (v: string) => (
          <Tag size="sm" bordered colors={runStatusTone(v)}>
            {uiCaseStatusLabel(v)}
          </Tag>
        ),
      },
      {
        title: '更新时间',
        dataIndex: 'updated_time',
        width: 168,
        render: (v: string | null | undefined, row) => v || row.created_time || '—',
      },
      {
        ...buildOpColumn(240),
        render: (_: unknown, row) =>
          buildRowActions(
            row,
            [
              { key: 'edit', label: '编辑', onClick: () => openEdit(row) },
              { key: 'copy', label: '复制', onClick: () => openCopy(row) },
              {
                key: 'orchestrate',
                label: '编排',
                onClick: () => navigate(`/uitest/orchestrator?caseId=${row.id}`),
              },
              {
                key: 'run',
                label: '执行',
                onClick: () => {
                  setExecuteCase(row)
                  setExecuteOpen(true)
                },
              },
              {
                key: 'delete',
                label: '删除',
                danger: true,
                onClick: () => {
                  confirm({
                    title: '删除用例',
                    content: `确定删除「${row.name}」？`,
                    onOk: async () => {
                      await UiAutoCaseAPI.deleteCase([row.id])
                      toast.success('已删除')
                      await load()
                      await loadSuites()
                    },
                  })
                },
              },
            ],
            'text',
          ),
      },
    ],
    [load, loadSuites, navigate, suiteMap],
  )

  const treeTotal = countSuiteCases(suiteTree) || stats.total

  return (
    <div className="ui-case-manage">
      <div className="ui-case-manage__head">
        <div className="ui-case-manage__head-text">
          <h2 className="ui-case-manage__title">用例管理</h2>
          <p className="ui-case-manage__desc">管理 UI 自动化用例、分组与编排，支持一键执行与 AI 辅助测试。</p>
        </div>
        <div className="ui-case-manage__head-actions">
          <ToolbarButton action="create" disabled={!scope.projectId} onClick={openCreate}>
            新建用例
          </ToolbarButton>
          <ToolbarButton action="import" onClick={() => toast.info('导入功能即将上线')}>
            导入
          </ToolbarButton>
          <ToolbarButton action="export" onClick={() => toast.info('导出功能即将上线')}>
            导出
          </ToolbarButton>
        </div>
      </div>

      <div className="ui-case-manage__stats">
        <div className="ui-case-manage__stat ui-case-manage__stat--blue">
          <div className="ui-case-manage__stat-icon">
            <IconFileText size={20} stroke={1.6} />
          </div>
          <div className="ui-case-manage__stat-body">
            <span className="ui-case-manage__stat-label">用例总数</span>
            <strong className="ui-case-manage__stat-value">{stats.total}</strong>
          </div>
        </div>
        <div className="ui-case-manage__stat ui-case-manage__stat--green">
          <div className="ui-case-manage__stat-icon">
            <IconCircleCheck size={20} stroke={1.6} />
          </div>
          <div className="ui-case-manage__stat-body">
            <span className="ui-case-manage__stat-label">已发布</span>
            <strong className="ui-case-manage__stat-value">{stats.active}</strong>
            <span className="ui-case-manage__stat-sub">
              {stats.total ? `${Math.round((stats.active / stats.total) * 1000) / 10}%` : '0%'}
            </span>
          </div>
        </div>
        <div className="ui-case-manage__stat ui-case-manage__stat--orange">
          <div className="ui-case-manage__stat-icon">
            <IconFileText size={20} stroke={1.6} />
          </div>
          <div className="ui-case-manage__stat-body">
            <span className="ui-case-manage__stat-label">草稿</span>
            <strong className="ui-case-manage__stat-value">{stats.draft}</strong>
          </div>
        </div>
        <div className="ui-case-manage__stat ui-case-manage__stat--gray">
          <div className="ui-case-manage__stat-icon">
            <IconArchive size={20} stroke={1.6} />
          </div>
          <div className="ui-case-manage__stat-body">
            <span className="ui-case-manage__stat-label">已归档</span>
            <strong className="ui-case-manage__stat-value">{stats.archived}</strong>
          </div>
        </div>
        <div className="ui-case-manage__rate-card">
          <div
            className="ui-case-manage__rate-ring"
            style={{ '--rate': `${stats.publishRate}%` } as CSSProperties}
          >
            <span className="ui-case-manage__rate-value">{stats.publishRate}%</span>
          </div>
          <span className="ui-case-manage__rate-label">发布率</span>
        </div>
      </div>

      <div className="ui-case-manage__toolbar">
        <div className="ui-case-manage__search">
          <IconSearch size={16} className="ui-case-manage__search-icon" />
          <Input
            value={keywordDraft}
            onChange={(e) => setKeywordDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') applyFilters()
            }}
            placeholder="请输入用例名称或编号"
            className="ui-case-manage__search-input"
          />
        </div>
        <Select
          value={priorityFilter}
          onValueChange={setPriorityFilter}
          className="ui-case-manage__filter-select"
          items={[
            { id: FILTER_ALL, label: '全部优先级', value: FILTER_ALL },
            ...UI_CASE_PRIORITIES.map((p) => ({ id: p.value, label: p.label, value: p.value })),
          ]}
        />
        <Select
          value={statusFilter}
          onValueChange={setStatusFilter}
          className="ui-case-manage__filter-select"
          items={[
            { id: FILTER_ALL, label: '全部状态', value: FILTER_ALL },
            ...UI_CASE_PUBLISH_STATUS.map((s) => ({ id: s.value, label: s.label, value: s.value })),
          ]}
        />
        <ToolbarButton action="create" onClick={applyFilters}>
          搜索
        </ToolbarButton>
        <ToolbarButton action="reset" onClick={resetFilters}>
          重置
        </ToolbarButton>
      </div>

      <div className="ui-case-manage__workspace">
        <UiSuiteTreeAside
          title="用例分组"
          allLabel="全部用例"
          allCount={treeTotal}
          suiteTree={suiteTree}
          selectedId={selectedSuiteId}
          onSelect={setSelectedSuiteId}
          onAdd={() => toast.info('请在「用例集」页签中新建分组')}
          addTitle="在用例集页签中管理分组"
          emptyText="暂无用例集，可在「用例集」页签创建。"
        />

        <AppTableCard className="ui-case-manage__table-card">
          <AppTable
            rowKey="id"
            loading={loading}
            columns={columns}
            dataSource={pagedRows}
            scroll={{ x: 1280 }}
            pagination={{ current: page.current, pageSize: page.pageSize, total: rows.length }}
            pageSizeOptions={PAGE_SIZE_OPTIONS}
            onPageChange={({ current, pageSize }) => setPage({ current, pageSize })}
          />
        </AppTableCard>
      </div>

      <Dialog hideFooter open={open} onOpenChange={setOpen}>
        <div className="module-dialog-body">
          <h3 className="text-base font-semibold">{editingRow != null ? '编辑用例' : '新建用例'}</h3>
          <FormField name="名称" required>
            <Input value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
          </FormField>
          <FormField name="编码" required>
            <Input value={form.code} onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))} />
          </FormField>
          <FormField name="所属用例集">
            <Select
              placeholder="未分组"
              value={form.suite_id}
              onValueChange={(v) => setForm((p) => ({ ...p, suite_id: v }))}
              items={suiteOptions}
            />
          </FormField>
          <FormField name="浏览器">
            <Select
              value={form.browser_type}
              onValueChange={(v) => setForm((p) => ({ ...p, browser_type: v }))}
              items={UI_BROWSERS.map((b) => ({ id: b.value, label: b.label, value: b.value }))}
            />
          </FormField>
          <FormField name="优先级">
            <Select
              value={form.priority}
              onValueChange={(v) => setForm((p) => ({ ...p, priority: v }))}
              items={UI_CASE_PRIORITIES.map((p) => ({ id: p.value, label: p.label, value: p.value }))}
            />
          </FormField>
          <FormField name="状态">
            <Select
              value={form.case_status}
              onValueChange={(v) => setForm((p) => ({ ...p, case_status: v }))}
              items={UI_CASE_PUBLISH_STATUS.map((s) => ({ id: s.value, label: s.label, value: s.value }))}
            />
          </FormField>
          <FormField name="基础 URL">
            <Input value={form.base_url} onChange={(e) => setForm((p) => ({ ...p, base_url: e.target.value }))} />
          </FormField>
          <FormField name="描述">
            <Input value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
          </FormField>
          <FormField
            name={hasOrchestrationFlow ? '步骤预览（来自编排，请在编排页修改）' : '步骤 JSON'}
          >
            <JsonCodeEditor
              readOnly={hasOrchestrationFlow}
              minHeight={240}
              value={form.steps_json}
              onChange={(steps_json) => {
                if (!hasOrchestrationFlow) setForm((p) => ({ ...p, steps_json }))
              }}
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <DialogClose asChild>
              <ToolbarButton action="cancel">取消</ToolbarButton>
            </DialogClose>
            <ToolbarButton action="create" disabled={submitting} onClick={() => void submit()}>
              保存
            </ToolbarButton>
          </div>
        </div>
      </Dialog>

      <CaseExecuteDialog
        open={executeOpen}
        loading={caseExecute.loading}
        projectId={scope.projectId}
        caseName={executeCase?.name}
        onClose={() => setExecuteOpen(false)}
        onConfirm={async (options) => {
          if (!scope.projectId || !executeCase) return
          await caseExecute.executeCases(
            {
              projectId: scope.projectId,
              name: `执行 · ${executeCase.name}`,
              caseIds: [executeCase.id],
            },
            options,
          )
          setExecuteOpen(false)
        }}
      />
    </div>
  )
}
