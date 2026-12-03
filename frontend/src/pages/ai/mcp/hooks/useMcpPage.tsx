import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import Textarea from '@ntestercui/Textarea'
import Switch from '@ntestercui/Switch'
import Empty from '@ntestercui/Empty'
import Tag from '@ntestercui/Tag'
import { Button } from '@ntestercui/Button'
import { IconDownload, IconUpload } from '@tabler/icons-react'
import { ToolbarButton, ToolbarFilterButton } from '@/components/core/toolbar'
import FormField from '@/components/business/FormField'
import SearchBar from '@/components/core/SearchBar'
import { StatusTag } from '@/components/core/StatusTag'
import { AppTable, TablePagination } from '@/components/core/tables'
import { confirm } from '@/utils/core/modal'
import {
  createMcpApi,
  deleteMcpApi,
  detailMcpApi,
  downloadMcpTemplateApi,
  exportMcpApi,
  fetchBatchSetMcpStatus,
  importMcpApi,
  isBuiltinRagflowMcp,
  listMcpApi,
  updateMcpApi,
} from '@/api/ai/mcp'
import toast from '@/utils/core/toast'
import useFlatCrudPage from '@/hooks/useFlatCrudPage'
import { buildIndexColumn, buildOpColumn } from '@/utils/framework/tableHelpers'
import { MCP_CATEGORY_OPTIONS, MCP_TYPE_OPTIONS } from '@/config/ai/constants'
import McpCard from '@/components/ai/McpCard'
import ViewModeToggle, { type ViewMode } from '@/components/ai/ViewModeToggle'
import { downloadBlob } from '@/utils/core/download'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import {
  extractMcpAuthToken,
  mergeMcpAuthToken,
  MCP_CONFIG_AUTH_HINT,
} from '@/utils/modules/ai/mcpConfigAuth'

const categoryItems = MCP_CATEGORY_OPTIONS.map((o) => ({
  id: o.value,
  label: o.label,
  value: o.value,
}))

const typeItems = MCP_TYPE_OPTIONS.map((o) => ({
  id: o.value,
  label: o.label,
  value: o.value,
}))

export function useMcpPage() {
  const handlersRef = useRef<{
    edit?: (row: any) => void
    remove?: (row: any) => void
    toggleStatus?: (row: any) => void
  }>({})
  const [viewMode, setViewMode] = useState<ViewMode>('card')
  const [selectedCategory, setSelectedCategory] = useState('')
  const [categoryStats, setCategoryStats] = useState<Record<string, number>>({})
  const [modalOpen, setModalOpen] = useState(false)
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create')
  const [modalLoading, setModalLoading] = useState(false)
  const [editingId, setEditingId] = useState<number>()
  const [togglingId, setTogglingId] = useState<number>()
  const form = useForm({
    defaultValues: { name: '', category: '', type: '', abstract: '', config: '', authToken: '', enabled: true },
  })
  const searchForm = useForm({ defaultValues: { name: '', category: '' } })
  const importInputRef = useRef<HTMLInputElement>(null)

  const crud = useFlatCrudPage({
    listApi: listMcpApi,
    deleteApi: deleteMcpApi,
    patchStatusApi: undefined,
    enableBatchPatch: false,
    defaultPageSize: viewMode === 'card' ? 12 : 10,
    scrollX: 1400,
    buildColumns: ({ buildRowActions, pagination }) => [
      buildIndexColumn(pagination),
      { title: '名称', dataIndex: 'name', width: 180, ellipsis: true },
      {
        title: '分类',
        dataIndex: 'category',
        width: 130,
        render: (v: string) => <Tag size="sm" bordered colors="neutral">{v || '未分类'}</Tag>,
      },
      { title: '类型', dataIndex: 'type', width: 100 },
      { title: '摘要', dataIndex: 'abstract', width: 220, ellipsis: true },
      { title: '状态', dataIndex: 'status', width: 90, render: (v: any) => <StatusTag value={v} /> },
      { title: '创建时间', dataIndex: 'created_time', width: 168 },
      {
        ...buildOpColumn(200),
        render: (_: any, row: any) =>
          buildRowActions(row, [
            {
              key: 'toggle',
              label: String(row.status ?? '1') === '0' ? '禁用' : '启用',
              onClick: () => handlersRef.current.toggleStatus?.(row),
            },
            { key: 'edit', label: '编辑', onClick: () => handlersRef.current.edit?.(row) },
            { key: 'delete', label: '删除', danger: true, onClick: () => handlersRef.current.remove?.(row) },
          ]),
      },
    ],
  })

  const displayData = useMemo(
    () => crud.tableData.filter((m) => !isBuiltinRagflowMcp(m)),
    [crud.tableData],
  )

  const loadCategoryStats = useCallback(async () => {
    try {
      const res = await listMcpApi({ page_no: 1, page_size: 100, status: '0' })
      const payload = (res as any)?.items ? res : (res as any)?.data
      const items = (payload?.items || []).filter((m: any) => !isBuiltinRagflowMcp(m))
      const stats: Record<string, number> = { __all__: payload?.total ?? items.length }
      items.forEach((m: any) => {
        const key = (m.category || '').trim() || '__uncategorized__'
        stats[key] = (stats[key] || 0) + 1
      })
      setCategoryStats(stats)
    } catch {
      setCategoryStats({})
    }
  }, [])

  const refreshAll = useCallback(async () => {
    await crud.loadData()
    await loadCategoryStats()
  }, [crud.loadData, loadCategoryStats])

  const toggleMcpStatus = useCallback(
    async (row: { id?: number; name?: string }, enabled: boolean) => {
      if (!row.id) return
      setTogglingId(row.id)
      try {
        await fetchBatchSetMcpStatus({ ids: [row.id], status: enabled ? '0' : '1' })
        toast.success(enabled ? `已启用 ${row.name || 'MCP'}` : `已禁用 ${row.name || 'MCP'}`)
        await refreshAll()
      } catch (error) {
        toast.error(error instanceof Error ? error.message : '状态更新失败')
      } finally {
        setTogglingId(undefined)
      }
    },
    [refreshAll],
  )

  useEffect(() => {
    loadCategoryStats()
  }, [loadCategoryStats])

  const openModal = async (mode: 'create' | 'edit', row?: any) => {
    setModalMode(mode)
    setEditingId(row?.id)
    if (mode === 'edit' && row?.id) {
      const data = (await detailMcpApi(row.id)) || row
      form.reset({
        name: data.name || '',
        category: data.category || '',
        type: data.type || '',
        abstract: data.abstract || '',
        config: data.config || '',
        authToken: extractMcpAuthToken(String(data.config || '')),
        enabled: String(data.status ?? '0') === '0',
      })
    } else {
      form.reset({ name: '', category: '', type: '', abstract: '', config: '', authToken: '', enabled: true })
    }
    setModalOpen(true)
  }

  handlersRef.current = {
    edit: (row) => openModal('edit', row),
    remove: (row) => {
      confirm({
        title: '删除确认',
        content: `确定删除 ${row.name} 吗？`,
        okType: 'danger',
        onOk: async () => {
          await deleteMcpApi([row.id])
          toast.success('删除成功')
          await refreshAll()
        },
      })
    },
    toggleStatus: (row) => void toggleMcpStatus(row, String(row.status ?? '1') !== '0'),
  }

  const submitModal = form.handleSubmit(async (values) => {
    setModalLoading(true)
    try {
      const payload = {
        name: values.name,
        category: values.category,
        type: values.type,
        abstract: values.abstract,
        config: mergeMcpAuthToken(values.config, values.authToken),
        status: values.enabled ? '0' : '1',
      }
      if (modalMode === 'create') {
        await createMcpApi(payload)
      } else if (editingId) {
        await updateMcpApi(editingId, payload)
      }
      toast.success('保存成功')
      setModalOpen(false)
      await refreshAll()
    } finally {
      setModalLoading(false)
    }
  })

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const fd = new FormData()
    fd.append('file', file)
    try {
      await importMcpApi(fd)
      toast.success('导入成功')
      await refreshAll()
    } catch (err: any) {
      toast.error(err.message || '导入失败')
    } finally {
      e.target.value = ''
    }
  }

  const handleExport = async () => {
    try {
      const res = await exportMcpApi({ page_no: 1, page_size: 100 })
      const blob = res instanceof Blob ? res : new Blob([res as any])
      downloadBlob(blob, 'mcp_export.xlsx')
    } catch (e: any) {
      toast.error(e.message || '导出失败')
    }
  }

  const handleDownloadTemplate = async () => {
    try {
      const res = await downloadMcpTemplateApi()
      const blob = res instanceof Blob ? res : new Blob([res as any])
      downloadBlob(blob, 'mcp_import_template.xlsx')
    } catch (e: any) {
      toast.error(e.message || '下载失败')
    }
  }

  const categoryTabs = useMemo(() => {
    const tabs: { label: string; value: string; count?: number }[] = [
      { label: '全部', value: '', count: categoryStats.__all__ },
    ]
    MCP_CATEGORY_OPTIONS.forEach((opt) => {
      tabs.push({ label: opt.label, value: opt.value, count: categoryStats[opt.value] })
    })
    Object.keys(categoryStats).forEach((key) => {
      if (key === '__all__' || MCP_CATEGORY_OPTIONS.some((o) => o.value === key)) return
      tabs.push({
        label: key === '__uncategorized__' ? '未分类' : key,
        value: key,
        count: categoryStats[key],
      })
    })
    return tabs
  }, [categoryStats])

  const onCategoryChange = (value: string) => {
    setSelectedCategory(value)
    const category = !value ? undefined : value === '__uncategorized__' ? '' : value
    crud.handleSearch({ ...searchForm.getValues(), category })
  }

  const searchBar = (
    <SearchBar
      form={searchForm}
      loading={crud.loading}
      onSearch={(values) => {
        setSelectedCategory(values.category || '')
        crud.handleSearch(values)
      }}
      onReset={() => {
        setSelectedCategory('')
        crud.handleResetSearch()
      }}
      defaultValues={{ name: '', category: '' }}
    >
      <FormField name="名称" layout="compact">
        <Input placeholder="工具名称" {...searchForm.register('name')} />
      </FormField>
      <FormField name="分类" layout="compact">
        <Controller
          control={searchForm.control}
          name="category"
          render={({ field }) => (
            <Select
              placeholder="全部分类"
              value={field.value || undefined}
              onValueChange={(v) => field.onChange(v === '__all__' ? '' : v)}
              items={[{ id: '__all__', label: '全部分类', value: '__all__' }, ...categoryItems]}
              className="w-full"
            />
          )}
        />
      </FormField>
    </SearchBar>
  )

  const formContent = (
    <div className="space-y-1">
      <FormField name="名称" required showError={form.formState.errors.name} errorMsg="请输入名称">
        <Input maxLength={128} placeholder="请输入工具名称" {...form.register('name', { required: true })} />
      </FormField>
      <FormField name="分类">
        <Controller
          control={form.control}
          name="category"
          render={({ field }) => (
            <Select
              placeholder="请选择分类"
              value={field.value || undefined}
              onValueChange={field.onChange}
              items={categoryItems}
              className="w-full"
            />
          )}
        />
      </FormField>
      <FormField name="类型">
        <Controller
          control={form.control}
          name="type"
          render={({ field }) => (
            <Select
              placeholder="请选择类型"
              value={field.value || undefined}
              onValueChange={field.onChange}
              items={typeItems}
              className="w-full"
            />
          )}
        />
      </FormField>
      <FormField name="摘要">
        <Textarea rows={3} maxLength={500} className="w-full" placeholder="请输入摘要" {...form.register('abstract')} />
      </FormField>
      <FormField name="鉴权 Token（可选）">
        <Input
          type="password"
          autoComplete="off"
          placeholder="Bearer Token / API Key（写入 headers.Authorization）"
          {...form.register('authToken')}
        />
        <p className="text-description mt-1 text-xs leading-relaxed">{MCP_CONFIG_AUTH_HINT}</p>
      </FormField>
      <FormField name="配置 JSON">
        <Textarea
          rows={10}
          className="w-full font-mono text-xs"
          placeholder={'示例 SSE（本地 Playwright）：\n{\n  "mcpServers": {\n    "playwright-test": {\n      "url": "http://localhost:8931/mcp"\n    }\n  }\n}\n\n示例 SSE（需鉴权）：\n{\n  "mcpServers": {\n    "my-mcp": {\n      "url": "https://example.com/mcp",\n      "headers": { "Authorization": "Bearer <token>" }\n    }\n  }\n}'}
          {...form.register('config')}
        />
      </FormField>
      <FormField name="启用">
        <Controller
          control={form.control}
          name="enabled"
          render={({ field }) => (
            <label className="inline-flex items-center gap-2 text-sm">
              <Switch checked={!!field.value} onCheckedChange={field.onChange} />
              <span>{field.value ? '已启用（UI 编排等平台可绑定）' : '已禁用'}</span>
            </label>
          )}
        />
      </FormField>
    </div>
  )

  const cardView = (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {displayData.map((row) => (
          <McpCard
            key={row.id}
            mcp={row}
            showEdit
            showDelete
            toggling={togglingId === row.id}
            onClick={() => openModal('edit', row)}
            onEdit={() => openModal('edit', row)}
            onDelete={() => handlersRef.current.remove?.(row)}
            onToggleStatus={(enabled) => void toggleMcpStatus(row, enabled)}
          />
        ))}
        {!crud.loading && !displayData.length ? (
          <div className="col-span-full py-12">
            <Empty description="暂无 MCP 工具" />
          </div>
        ) : null}
      </div>
      {displayData.length ? (
        <TablePagination
          current={crud.pagination.current}
          pageSize={crud.pagination.pageSize}
          total={crud.pagination.total}
          onChange={crud.handlePageChange}
          pageSizeOptions={[12, 20, 40, 100]}
        />
      ) : null}
    </div>
  )

  const toolbarMiddle = (
    <>
      <ViewModeToggle value={viewMode} onChange={setViewMode} />
      <ToolbarButton action="template" onClick={handleDownloadTemplate}>
        <IconDownload size={16} />
        模板
      </ToolbarButton>
      <ToolbarButton action="import" onClick={() => importInputRef.current?.click()}>
        <IconUpload size={16} />
        导入
      </ToolbarButton>
      <ToolbarButton action="export" onClick={handleExport}>
        导出
      </ToolbarButton>
      <input ref={importInputRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={handleImport} />
    </>
  )

  const categoryBar = (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <span className="text-description text-sm">分类</span>
      <div className="flex flex-wrap gap-1.5">
        {categoryTabs.map((tab) => (
          <ToolbarFilterButton
            key={tab.value || '__all__'}
            active={selectedCategory === tab.value}
            onClick={() => onCategoryChange(tab.value)}
          >
            {tab.label}
            {tab.count !== undefined ? <span className="ml-1 opacity-70">{tab.count}</span> : null}
          </ToolbarFilterButton>
        ))}
      </div>
    </div>
  )

  const tableContent =
    viewMode === 'card' ? (
      <>
        {categoryBar}
        {cardView}
      </>
    ) : (
      <>
        {categoryBar}
        <AppTable
          rowKey="id"
          loading={crud.loading}
          columns={crud.columns}
          dataSource={displayData}
          selectedRowKeys={crud.selectedRowKeys}
          onSelectedRowKeysChange={crud.setSelectedRowKeys}
          pagination={crud.pagination}
          onPageChange={crud.handlePageChange}
        />
      </>
    )

  const modalNode = (
    <Dialog
      open={modalOpen}
      onOpenChange={(open) => {
        if (!open) setModalOpen(false)
      }}
      size="lg"
      title={modalMode === 'create' ? '新建 MCP 工具' : '编辑 MCP 工具'}
      hideFooter
      footer={
        <div className="flex justify-end gap-2 px-3.5 pt-3">
          <DialogClose>
            <Button colors="neutral" variant="light" disabled={modalLoading}>
              取消
            </Button>
          </DialogClose>
          <Button disabled={modalLoading} onClick={() => void submitModal()}>
            {modalLoading ? '提交中…' : '确定'}
          </Button>
        </div>
      }
    >
      {formContent}
    </Dialog>
  )

  return {
    ...crud,
    viewMode,
    displayData,
    searchBar,
    formContent,
    cardView,
    categoryBar,
    toolbarMiddle,
    tableContent,
    modalNode,
    onAdd: () => openModal('create'),
    refreshAll,
    loadData: refreshAll,
  }
}

export default useMcpPage
