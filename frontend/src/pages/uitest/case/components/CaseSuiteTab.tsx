import { useCallback, useEffect, useMemo, useState } from 'react'
import { IconFolder, IconFolders, IconList } from '@tabler/icons-react'
import { UiAutoCaseAPI, UiAutoSuiteAPI } from '@/api/uitest'
import AppTableCard from '@/components/core/cards/AppTableCard'
import { ToolbarButton } from '@/components/core/toolbar'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import Select from '@ntestercui/Select'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import { AppTable, type DataColumn } from '@/components/core/tables'
import { UI_AUTOMATION_LIST_PAGE_SIZE } from '@/api/uitest/constants'
import type { UiAutoCase, UiCaseSuite, UiCaseSuiteTreeNode } from '@/api/uitest/types'
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '@/constants/pagination'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { buildOpColumn, buildRowActions } from '@/utils/framework/tableHelpers'
import type { useUiAutomationProjectScope } from '../../hooks/useUiAutomationProjectScope'
import { CaseExecuteDialog } from '../../components/CaseExecuteDialog'
import { UiSuiteTreeAside } from '../../components/UiSuiteTreeAside'
import { useCaseExecute } from '../../hooks/useCaseExecute'
import { unwrapData, unwrapPageItems } from '../../utils'

interface SuiteForm {
  name: string
  parent_id: string | undefined
  sort_order: string
  description: string
}

const DEFAULT_FORM: SuiteForm = {
  name: '',
  parent_id: undefined,
  sort_order: '0',
  description: '',
}

type Scope = ReturnType<typeof useUiAutomationProjectScope>

function flattenSuites(nodes: UiCaseSuiteTreeNode[], prefix = ''): { id: string; label: string; value: string }[] {
  const out: { id: string; label: string; value: string }[] = []
  nodes.forEach((node) => {
    const label = prefix ? `${prefix} / ${node.name}` : node.name
    out.push({ id: String(node.id), label, value: String(node.id) })
    if (node.children?.length) out.push(...flattenSuites(node.children, label))
  })
  return out
}

function countTreeCases(nodes: UiCaseSuiteTreeNode[]): number {
  return nodes.reduce((sum, node) => sum + (node.case_count || 0) + countTreeCases(node.children || []), 0)
}

interface CaseSuiteTabProps {
  scope: Scope
  reloadToken: number
  onReload: () => void
}

export function CaseSuiteTab({ scope, reloadToken, onReload }: CaseSuiteTabProps) {
  const caseExecute = useCaseExecute()
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState<UiCaseSuite[]>([])
  const [suiteTree, setSuiteTree] = useState<UiCaseSuiteTreeNode[]>([])
  const [selectedTreeId, setSelectedTreeId] = useState<number | undefined>()
  const [page, setPage] = useState({ current: 1, pageSize: DEFAULT_PAGE_SIZE })
  const [open, setOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState<SuiteForm>(DEFAULT_FORM)
  const [executeOpen, setExecuteOpen] = useState(false)
  const [executeSuite, setExecuteSuite] = useState<UiCaseSuite | null>(null)

  const parentOptions = useMemo(() => flattenSuites(suiteTree), [suiteTree])

  const parentNameMap = useMemo(() => {
    const map = new Map<number, string>()
    parentOptions.forEach((o) => map.set(Number(o.value), o.label))
    return map
  }, [parentOptions])

  const filteredRows = useMemo(() => {
    if (selectedTreeId == null) return rows
    return rows.filter((row) => row.parent_id === selectedTreeId)
  }, [rows, selectedTreeId])

  const pagedRows = useMemo(() => {
    const start = (page.current - 1) * page.pageSize
    return filteredRows.slice(start, start + page.pageSize)
  }, [filteredRows, page.current, page.pageSize])

  const stats = useMemo(() => {
    const totalCases = rows.reduce((sum, row) => sum + (row.case_count || 0), 0)
    const rootCount = rows.filter((row) => row.parent_id == null).length
    return { total: rows.length, totalCases, rootCount }
  }, [rows])

  const selectedSuite = useMemo(
    () => rows.find((row) => row.id === selectedTreeId) ?? null,
    [rows, selectedTreeId],
  )

  const loadTree = useCallback(async () => {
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
      const res = await UiAutoSuiteAPI.listSuite({
        project_id: scope.projectId,
        page_no: 1,
        page_size: UI_AUTOMATION_LIST_PAGE_SIZE,
      })
      setRows(unwrapPageItems<UiCaseSuite>(res))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载用例集失败')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [scope.projectId])

  useEffect(() => {
    void loadTree()
  }, [loadTree, reloadToken])

  useEffect(() => {
    void load()
  }, [load, reloadToken])

  useEffect(() => {
    setPage((prev) => ({ ...prev, current: 1 }))
  }, [selectedTreeId, scope.projectId])

  const openCreate = (parentId?: number) => {
    setEditingId(null)
    setForm({
      ...DEFAULT_FORM,
      parent_id: parentId != null ? String(parentId) : undefined,
    })
    setOpen(true)
  }

  const openEdit = (row: UiCaseSuite) => {
    setEditingId(row.id)
    setForm({
      name: row.name,
      parent_id: row.parent_id != null ? String(row.parent_id) : undefined,
      sort_order: String(row.sort_order ?? 0),
      description: row.description || '',
    })
    setOpen(true)
  }

  const submit = async () => {
    if (!scope.projectId) return
    if (!form.name.trim()) {
      toast.warning('请填写用例集名称')
      return
    }
    const payload = {
      project_id: scope.projectId,
      name: form.name.trim(),
      parent_id: form.parent_id ? Number(form.parent_id) : null,
      sort_order: Number(form.sort_order) || 0,
      description: form.description.trim() || null,
    }
    setSubmitting(true)
    try {
      if (editingId != null) await UiAutoSuiteAPI.updateSuite(editingId, payload)
      else await UiAutoSuiteAPI.createSuite(payload)
      toast.success('已保存')
      setOpen(false)
      await load()
      await loadTree()
      onReload()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSubmitting(false)
    }
  }

  const runSuiteCases = async (suite: UiCaseSuite, options: Parameters<typeof caseExecute.executeCases>[1]) => {
    if (!scope.projectId) return
    const res = await UiAutoCaseAPI.listCase({
      project_id: scope.projectId,
      suite_id: suite.id,
      page_no: 1,
      page_size: UI_AUTOMATION_LIST_PAGE_SIZE,
      is_recycled: false,
    })
    const cases = unwrapPageItems<UiAutoCase>(res)
    if (!cases.length) {
      toast.warning('该用例集下暂无可执行用例')
      return
    }
    await caseExecute.executeCases(
      {
        projectId: scope.projectId,
        name: `批量执行 · ${suite.name}`,
        caseIds: cases.map((c) => c.id),
        description: `用例集 ${suite.name} 批量执行`,
      },
      options,
    )
  }

  const columns = useMemo<DataColumn<UiCaseSuite>[]>(
    () => [
      { title: '用例集名称', dataIndex: 'name', ellipsis: true, width: 180 },
      {
        title: '上级分组',
        dataIndex: 'parent_id',
        width: 160,
        ellipsis: true,
        render: (v?: number | null) => (v != null ? parentNameMap.get(v) || `集 #${v}` : '顶级'),
      },
      { title: '用例数', dataIndex: 'case_count', width: 88, render: (v?: number) => v ?? 0 },
      { title: '排序', dataIndex: 'sort_order', width: 72 },
      { title: '描述', dataIndex: 'description', ellipsis: true, render: (v?: string | null) => v || '—' },
      {
        ...buildOpColumn(200),
        render: (_: unknown, row) =>
          buildRowActions(
            row,
            [
              {
                key: 'run',
                label: '执行',
                onClick: () => {
                  setExecuteSuite(row)
                  setExecuteOpen(true)
                },
              },
              { key: 'edit', label: '编辑', onClick: () => openEdit(row) },
              {
                key: 'delete',
                label: '删除',
                danger: true,
                onClick: () => {
                  confirm({
                    title: '删除用例集',
                    content: `确定删除「${row.name}」？`,
                    onOk: async () => {
                      await UiAutoSuiteAPI.deleteSuite([row.id])
                      toast.success('已删除')
                      if (selectedTreeId === row.id) setSelectedTreeId(undefined)
                      await load()
                      await loadTree()
                      onReload()
                    },
                  })
                },
              },
            ],
            'text',
          ),
      },
    ],
    [load, loadTree, onReload, parentNameMap, selectedTreeId],
  )

  const treeCaseTotal = countTreeCases(suiteTree) || stats.totalCases

  return (
    <div className="ui-case-suite">
      <div className="ui-case-suite__head">
        <div className="ui-case-suite__head-text">
          <h2 className="ui-case-suite__title">用例集管理</h2>
          <p className="ui-case-suite__desc">按模块组织用例分组，支持多级目录、批量执行与结构维护。</p>
        </div>
        <div className="ui-case-suite__head-actions">
          <ToolbarButton action="create" disabled={!scope.projectId} onClick={() => openCreate()}>
            新建用例集
          </ToolbarButton>
          <ToolbarButton
            action="action"
            disabled={!scope.projectId || selectedTreeId == null}
            onClick={() => openCreate(selectedTreeId)}
          >
            新建子分组
          </ToolbarButton>
        </div>
      </div>

      <div className="ui-case-suite__stats">
        <div className="ui-case-suite__stat">
          <div className="ui-case-suite__stat-icon ui-case-suite__stat-icon--blue">
            <IconFolders size={18} />
          </div>
          <div>
            <span className="ui-case-suite__stat-label">用例集总数</span>
            <strong className="ui-case-suite__stat-value">{stats.total}</strong>
          </div>
        </div>
        <div className="ui-case-suite__stat">
          <div className="ui-case-suite__stat-icon ui-case-suite__stat-icon--green">
            <IconList size={18} />
          </div>
          <div>
            <span className="ui-case-suite__stat-label">关联用例</span>
            <strong className="ui-case-suite__stat-value">{stats.totalCases}</strong>
          </div>
        </div>
        <div className="ui-case-suite__stat">
          <div className="ui-case-suite__stat-icon ui-case-suite__stat-icon--purple">
            <IconFolder size={18} />
          </div>
          <div>
            <span className="ui-case-suite__stat-label">顶级分组</span>
            <strong className="ui-case-suite__stat-value">{stats.rootCount}</strong>
          </div>
        </div>
      </div>

      <div className="ui-case-suite__workspace">
        <UiSuiteTreeAside
          title="分组结构"
          allLabel="全部用例集"
          allCount={stats.total}
          suiteTree={suiteTree}
          selectedId={selectedTreeId}
          onSelect={setSelectedTreeId}
          onAdd={() => openCreate()}
          addTitle="新建顶级分组"
          emptyText="暂无用例集，点击右上角 + 新建。"
        />

        <div className="ui-case-suite__main">
          {selectedSuite ? (
            <div className="ui-case-suite__detail content-card">
              <div className="ui-case-suite__detail-head">
                <div>
                  <h3 className="ui-case-suite__detail-title">{selectedSuite.name}</h3>
                  <p className="ui-case-suite__detail-meta">
                    {selectedSuite.case_count ?? 0} 个用例
                    {selectedSuite.description ? ` · ${selectedSuite.description}` : ''}
                  </p>
                </div>
                <div className="ui-case-suite__detail-actions">
                  <ToolbarButton action="action" onClick={() => openEdit(selectedSuite)}>
                    编辑
                  </ToolbarButton>
                  <ToolbarButton action="action" onClick={() => openCreate(selectedSuite.id)}>
                    添加子分组
                  </ToolbarButton>
                </div>
              </div>
            </div>
          ) : null}

          <AppTableCard
            className="ui-case-suite__table-card"
            header={
              <div className="ui-case-suite__table-head">
                <span>
                  {selectedTreeId == null
                    ? `全部子级用例集（${filteredRows.length}）`
                    : `「${selectedSuite?.name || '分组'}」下的子分组（${filteredRows.length}）`}
                </span>
                <span className="ui-case-suite__table-sub">项目内共 {treeCaseTotal} 个关联用例</span>
              </div>
            }
          >
            <AppTable
              rowKey="id"
              loading={loading}
              columns={columns}
              dataSource={pagedRows}
              scroll={{ x: 960 }}
              pagination={{ current: page.current, pageSize: page.pageSize, total: filteredRows.length }}
              pageSizeOptions={PAGE_SIZE_OPTIONS}
              onPageChange={({ current, pageSize }) => setPage({ current, pageSize })}
            />
          </AppTableCard>
        </div>
      </div>

      <Dialog hideFooter open={open} onOpenChange={setOpen}>
        <div className="module-dialog-body">
          <h3 className="text-base font-semibold">{editingId != null ? '编辑用例集' : '新建用例集'}</h3>
          <FormField name="名称" required>
            <Input value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
          </FormField>
          <FormField name="上级用例集">
            <Select
              placeholder="无（顶级）"
              value={form.parent_id}
              onValueChange={(v) => setForm((p) => ({ ...p, parent_id: v }))}
              items={parentOptions.filter((o) => editingId == null || Number(o.value) !== editingId)}
            />
          </FormField>
          <FormField name="排序">
            <Input value={form.sort_order} onChange={(e) => setForm((p) => ({ ...p, sort_order: e.target.value }))} />
          </FormField>
          <FormField name="描述">
            <Textarea rows={3} value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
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
        caseName={executeSuite?.name}
        onClose={() => setExecuteOpen(false)}
        onConfirm={async (options) => {
          if (!executeSuite) return
          await runSuiteCases(executeSuite, options)
          setExecuteOpen(false)
        }}
      />
    </div>
  )
}
