import { useCallback, useEffect, useMemo, useState } from 'react'
import { UiAutoElementAPI } from '@/api/uitest'
import AppTableCard from '@/components/core/cards/AppTableCard'
import { ToolbarButton } from '@/components/core/toolbar'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import { AppTable, type DataColumn } from '@/components/core/tables'
import {
  UI_AUTOMATION_LIST_PAGE_SIZE,
  UI_ELEMENT_STATUS,
  UI_ELEMENT_TYPES,
  UI_LOCATOR_STRATEGIES,
} from '@/api/uitest/constants'
import type { UiAutoElement, UiElementPageTreeNode } from '@/api/uitest/types'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { buildOpColumn, buildRowActions } from '@/utils/framework/tableHelpers'
import { UiAutomationPageShell } from '../components/UiAutomationPageShell'
import { UiFolderTreeAside, type UiFolderTreeNode } from '../components/UiFolderTreeAside'
import { useUiAutomationProjectScope } from '../hooks/useUiAutomationProjectScope'
import { runStatusTone, uiElementStatusLabel, uiElementTypeLabel, unwrapData, unwrapPageItems } from '../utils'

interface ElementForm {
  name: string
  page_id: string | undefined
  locator_strategy: string
  locator_value: string
  element_type: string
  element_status: string
  description: string
}

const DEFAULT_FORM: ElementForm = {
  name: '',
  page_id: undefined,
  locator_strategy: 'css',
  locator_value: '',
  element_type: 'input',
  element_status: 'enabled',
  description: '',
}

function mapPageTree(nodes: UiElementPageTreeNode[]): UiFolderTreeNode[] {
  return nodes.map((node) => ({
    id: node.id,
    name: node.name,
    count: node.element_count,
    children: node.children?.length ? mapPageTree(node.children) : undefined,
  }))
}

function sumPageCounts(nodes: UiElementPageTreeNode[]): number {
  return nodes.reduce(
    (sum, node) => sum + (node.element_count ?? 0) + sumPageCounts(node.children ?? []),
    0,
  )
}

function flattenPages(nodes: UiElementPageTreeNode[], prefix = ''): { id: string; label: string; value: string }[] {
  const out: { id: string; label: string; value: string }[] = []
  nodes.forEach((node) => {
    const label = `${prefix}${node.name}`
    out.push({ id: String(node.id), label, value: String(node.id) })
    if (node.children?.length) out.push(...flattenPages(node.children, `${label} / `))
  })
  return out
}

export default function UiAutomationElementPage() {
  const scope = useUiAutomationProjectScope()
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState<UiAutoElement[]>([])
  const [pageTree, setPageTree] = useState<UiElementPageTreeNode[]>([])
  const [selectedPageId, setSelectedPageId] = useState<number | undefined>()
  const [keyword, setKeyword] = useState('')
  const [open, setOpen] = useState(false)
  const [pageOpen, setPageOpen] = useState(false)
  const [pageName, setPageName] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState<ElementForm>(DEFAULT_FORM)

  const pageOptions = useMemo(() => flattenPages(pageTree), [pageTree])
  const folderTree = useMemo(() => mapPageTree(pageTree), [pageTree])
  const totalElementCount = useMemo(() => sumPageCounts(pageTree), [pageTree])

  const loadPages = useCallback(async () => {
    if (!scope.projectId) {
      setPageTree([])
      return
    }
    try {
      const res = await UiAutoElementAPI.pageTree(scope.projectId)
      setPageTree(unwrapData<UiElementPageTreeNode[]>(res) ?? [])
    } catch {
      setPageTree([])
    }
  }, [scope.projectId])

  const load = useCallback(async () => {
    if (!scope.projectId) {
      setRows([])
      return
    }
    setLoading(true)
    try {
      const res = await UiAutoElementAPI.listElement({
        project_id: scope.projectId,
        page_no: 1,
        page_size: UI_AUTOMATION_LIST_PAGE_SIZE,
        page_id: selectedPageId,
        name: keyword.trim() || undefined,
        is_recycled: false,
      })
      setRows(unwrapPageItems<UiAutoElement>(res))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载元素失败')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [keyword, scope.projectId, selectedPageId])

  useEffect(() => {
    void loadPages()
  }, [loadPages])

  useEffect(() => {
    void load()
  }, [load])

  const openCreate = () => {
    setEditingId(null)
    setForm({
      ...DEFAULT_FORM,
      page_id: selectedPageId != null ? String(selectedPageId) : undefined,
    })
    setOpen(true)
  }

  const openEdit = (row: UiAutoElement) => {
    setEditingId(row.id)
    setForm({
      name: row.name,
      page_id: row.page_id != null ? String(row.page_id) : undefined,
      locator_strategy: row.locator_strategy,
      locator_value: row.locator_value || '',
      element_type: row.element_type,
      element_status: row.element_status,
      description: row.description || '',
    })
    setOpen(true)
  }

  const submit = async () => {
    if (!scope.projectId) return
    if (!form.name.trim()) {
      toast.warning('请填写元素名称')
      return
    }
    const payload = {
      project_id: scope.projectId,
      name: form.name.trim(),
      page_id: form.page_id ? Number(form.page_id) : null,
      locator_strategy: form.locator_strategy,
      locator_value: form.locator_value.trim() || null,
      element_type: form.element_type,
      element_status: form.element_status,
      description: form.description.trim() || null,
    }
    setSubmitting(true)
    try {
      if (editingId != null) await UiAutoElementAPI.updateElement(editingId, payload)
      else await UiAutoElementAPI.createElement(payload)
      toast.success('已保存')
      setOpen(false)
      await loadPages()
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSubmitting(false)
    }
  }

  const createPage = async () => {
    if (!scope.projectId || !pageName.trim()) {
      toast.warning('请输入页面名称')
      return
    }
    try {
      await UiAutoElementAPI.createPage({
        project_id: scope.projectId,
        name: pageName.trim(),
        parent_id: selectedPageId ?? null,
      })
      toast.success('页面已创建')
      setPageOpen(false)
      setPageName('')
      await loadPages()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '创建页面失败')
    }
  }

  const columns = useMemo<DataColumn<UiAutoElement>[]>(
    () => [
      { title: '名称', dataIndex: 'name', ellipsis: true },
      { title: '页面', dataIndex: 'page_name', width: 120, ellipsis: true },
      { title: '策略', dataIndex: 'locator_strategy', width: 88 },
      { title: '定位值', dataIndex: 'locator_value', ellipsis: true },
      {
        title: '类型',
        dataIndex: 'element_type',
        width: 88,
        render: (v: string) => uiElementTypeLabel(v),
      },
      {
        title: '状态',
        dataIndex: 'element_status',
        width: 88,
        render: (v: string) => (
          <Tag size="sm" bordered colors={runStatusTone(v)}>{uiElementStatusLabel(v)}</Tag>
        ),
      },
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
                  title: '删除元素',
                  content: `确定删除「${row.name}」？`,
                  onOk: async () => {
                    await UiAutoElementAPI.deleteElement([row.id])
                    toast.success('已删除')
                    await load()
                  },
                })
              },
            },
          ]),
      },
    ],
    [load],
  )

  return (
    <UiAutomationPageShell
      scope={scope}
      hint="按页面组织元素库，维护定位策略与元素属性。"
      onRefresh={() => {
        void loadPages()
        void load()
      }}
      primaryAction={{ label: '新建元素', onClick: openCreate }}
    >
      <div className="ui-auto-page__split ui-auto-page__split--tree">
        <UiFolderTreeAside
          title="页面树"
          allLabel="全部页面"
          allCount={totalElementCount}
          tree={folderTree}
          selectedId={selectedPageId}
          onSelect={setSelectedPageId}
          onAdd={() => setPageOpen(true)}
          addTitle="新建页面"
          emptyText="暂无页面，点击右上角 + 新建。"
        />
        <AppTableCard
          toolbar={(
            <Input
              placeholder="搜索元素名称"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              className="max-w-xs"
            />
          )}
        >
          <AppTable rowKey="id" loading={loading} columns={columns} dataSource={rows} scroll={{ x: 1000 }} />
        </AppTableCard>
      </div>

      <Dialog hideFooter open={open} onOpenChange={setOpen}>
        <div className="module-dialog-body">
          <h3 className="text-base font-semibold">{editingId != null ? '编辑元素' : '新建元素'}</h3>
          <FormField name="名称" required>
            <Input value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
          </FormField>
          <FormField name="所属页面">
            <Select
              placeholder="选择页面"
              value={form.page_id}
              onValueChange={(v) => setForm((p) => ({ ...p, page_id: v }))}
              items={pageOptions}
            />
          </FormField>
          <FormField name="定位策略">
            <Select
              value={form.locator_strategy}
              onValueChange={(v) => setForm((p) => ({ ...p, locator_strategy: v }))}
              items={UI_LOCATOR_STRATEGIES.map((s) => ({ id: s.value, label: s.label, value: s.value }))}
            />
          </FormField>
          <FormField name="定位值">
            <Input value={form.locator_value} onChange={(e) => setForm((p) => ({ ...p, locator_value: e.target.value }))} />
          </FormField>
          <FormField name="元素类型">
            <Select
              value={form.element_type}
              onValueChange={(v) => setForm((p) => ({ ...p, element_type: v }))}
              items={UI_ELEMENT_TYPES.map((t) => ({ id: t.value, label: t.label, value: t.value }))}
            />
          </FormField>
          <FormField name="状态">
            <Select
              value={form.element_status}
              onValueChange={(v) => setForm((p) => ({ ...p, element_status: v }))}
              items={UI_ELEMENT_STATUS.map((s) => ({ id: s.value, label: s.label, value: s.value }))}
            />
          </FormField>
          <FormField name="描述">
            <Input value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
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

      <Dialog hideFooter open={pageOpen} onOpenChange={setPageOpen}>
        <div className="module-dialog-body">
          <h3 className="text-base font-semibold">新建页面</h3>
          <FormField name="页面名称" required>
            <Input value={pageName} onChange={(e) => setPageName(e.target.value)} />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <DialogClose asChild>
              <ToolbarButton action="cancel">取消</ToolbarButton>
            </DialogClose>
            <ToolbarButton action="create" onClick={() => void createPage()}>
              创建
            </ToolbarButton>
          </div>
        </div>
      </Dialog>
    </UiAutomationPageShell>
  )
}
