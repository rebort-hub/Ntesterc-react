import { useCallback, useEffect, useMemo, useState } from 'react'
import { AppAutoSuiteAPI } from '@/api/apptest'
import { APP_AUTOMATION_LIST_PAGE_SIZE } from '@/api/apptest/constants'
import type { AppCaseSuite, AppCaseSuiteTreeNode } from '@/api/apptest/types'
import AppTableCard from '@/components/core/cards/AppTableCard'
import { ToolbarButton } from '@/components/core/toolbar'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import { Button } from '@ntestercui/Button'
import { AppTable, type DataColumn } from '@/components/core/tables'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { buildOpColumn, buildRowActions } from '@/utils/framework/tableHelpers'
import { AppSuiteTreeAside } from '../../components/AppSuiteTreeAside'
import type { useAppAutomationProjectScope } from '../../hooks/useAppAutomationProjectScope'
import { unwrapData, unwrapPageItems } from '../../utils'

interface SuiteForm {
  name: string
  parent_id: string | undefined
  sort_order: string
}

const DEFAULT_FORM: SuiteForm = {
  name: '',
  parent_id: undefined,
  sort_order: '0',
}

type Scope = ReturnType<typeof useAppAutomationProjectScope>

function flattenSuites(nodes: AppCaseSuiteTreeNode[], prefix = ''): { id: string; label: string; value: string }[] {
  const out: { id: string; label: string; value: string }[] = []
  nodes.forEach((node) => {
    const label = prefix ? `${prefix} / ${node.name}` : node.name
    out.push({ id: String(node.id), label, value: String(node.id) })
    if (node.children?.length) out.push(...flattenSuites(node.children, label))
  })
  return out
}

function countTreeCases(nodes: AppCaseSuiteTreeNode[]): number {
  return nodes.reduce((sum, node) => sum + (node.case_count || 0) + countTreeCases(node.children || []), 0)
}

interface CaseSuiteTabProps {
  scope: Scope
  reloadToken: number
  onReload: () => void
}

export function CaseSuiteTab({ scope, reloadToken, onReload }: CaseSuiteTabProps) {
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState<AppCaseSuite[]>([])
  const [suiteTree, setSuiteTree] = useState<AppCaseSuiteTreeNode[]>([])
  const [selectedTreeId, setSelectedTreeId] = useState<number | undefined>()
  const [open, setOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState<SuiteForm>(DEFAULT_FORM)

  const parentOptions = useMemo(() => flattenSuites(suiteTree), [suiteTree])
  const filteredRows = useMemo(() => {
    if (selectedTreeId == null) return rows
    return rows.filter((row) => row.parent_id === selectedTreeId)
  }, [rows, selectedTreeId])

  const loadTree = useCallback(async () => {
    if (!scope.projectId) {
      setSuiteTree([])
      return
    }
    try {
      const res = await AppAutoSuiteAPI.treeSuite(scope.projectId)
      setSuiteTree(unwrapData<AppCaseSuiteTreeNode[]>(res) ?? [])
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
      const res = await AppAutoSuiteAPI.listSuite({
        project_id: scope.projectId,
        page_no: 1,
        page_size: APP_AUTOMATION_LIST_PAGE_SIZE,
      })
      setRows(unwrapPageItems<AppCaseSuite>(res))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载用例集失败')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [scope.projectId])

  useEffect(() => {
    void loadTree()
    void load()
  }, [loadTree, load, reloadToken])

  const openCreate = (parentId?: number) => {
    setEditingId(null)
    setForm({
      ...DEFAULT_FORM,
      parent_id: parentId != null ? String(parentId) : selectedTreeId != null ? String(selectedTreeId) : undefined,
    })
    setOpen(true)
  }

  const openEdit = (row: AppCaseSuite) => {
    setEditingId(row.id)
    setForm({
      name: row.name,
      parent_id: row.parent_id != null ? String(row.parent_id) : undefined,
      sort_order: String(row.sort_order ?? 0),
    })
    setOpen(true)
  }

  const submit = async () => {
    if (!scope.projectId || !form.name.trim()) {
      toast.warning('请填写用例集名称')
      return
    }
    const payload = {
      project_id: scope.projectId,
      name: form.name.trim(),
      parent_id: form.parent_id ? Number(form.parent_id) : null,
      sort_order: Number(form.sort_order) || 0,
    }
    setSubmitting(true)
    try {
      if (editingId != null) await AppAutoSuiteAPI.updateSuite(editingId, payload)
      else await AppAutoSuiteAPI.createSuite(payload)
      toast.success('已保存')
      setOpen(false)
      await loadTree()
      await load()
      onReload()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSubmitting(false)
    }
  }

  const columns = useMemo<DataColumn<AppCaseSuite>[]>(
    () => [
      { title: '名称', dataIndex: 'name', ellipsis: true },
      { title: '排序', dataIndex: 'sort_order', width: 80 },
      { title: '用例数', dataIndex: 'case_count', width: 90, render: (v?: number) => v ?? 0 },
      {
        ...buildOpColumn(140),
        render: (_: unknown, row) =>
          buildRowActions(row, [
            { key: 'edit', label: '编辑', onClick: () => openEdit(row) },
            {
              key: 'delete',
              label: '删除',
              onClick: () => {
                confirm({
                  title: '删除用例集',
                  content: `确定删除「${row.name}」？`,
                  onOk: async () => {
                    await AppAutoSuiteAPI.deleteSuite([row.id])
                    toast.success('已删除')
                    await loadTree()
                    await load()
                    onReload()
                  },
                })
              },
            },
          ]),
      },
    ],
    [load, loadTree, onReload],
  )

  return (
    <div className="app-case-manage__workspace">
      <AppSuiteTreeAside
        title="用例集树"
        allLabel="全部用例集"
        allCount={countTreeCases(suiteTree)}
        suiteTree={suiteTree}
        selectedId={selectedTreeId}
        onSelect={setSelectedTreeId}
        onAdd={() => openCreate()}
        addTitle="新建用例集"
      />
      <div className="app-case-manage__main">
        <div className="app-case-manage__filter-bar">
          <ToolbarButton action="create" onClick={() => openCreate()} disabled={!scope.projectId}>
            新建用例集
          </ToolbarButton>
        </div>
        <AppTableCard className="app-case-manage__table-card">
          <AppTable rowKey="id" loading={loading} columns={columns} dataSource={filteredRows} scroll={{ x: 720 }} />
        </AppTableCard>
      </div>

      <Dialog hideFooter open={open} onOpenChange={setOpen}>
        <div className="module-dialog-body">
          <h3 className="text-base font-semibold">{editingId != null ? '编辑用例集' : '新建用例集'}</h3>
          <FormField name="名称" required>
            <Input value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
          </FormField>
          <FormField name="父级用例集">
            <Select
              placeholder="根节点"
              value={form.parent_id}
              onValueChange={(v) => setForm((p) => ({ ...p, parent_id: v }))}
              items={parentOptions.filter((o) => o.value !== String(editingId ?? ''))}
            />
          </FormField>
          <FormField name="排序">
            <Input value={form.sort_order} onChange={(e) => setForm((p) => ({ ...p, sort_order: e.target.value }))} />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <DialogClose asChild>
              <Button size="sm" variant="bordered" colors="neutral">取消</Button>
            </DialogClose>
            <Button size="sm" colors="primary" disabled={submitting} onClick={() => void submit()}>
              保存
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  )
}
