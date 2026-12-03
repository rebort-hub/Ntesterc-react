import { useCallback, useEffect, useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import Tag from '@ntestercui/Tag'
import { ToolbarButton } from '@/components/core/toolbar'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import FormField from '@/components/business/FormField'
import CrudShell from '@/components/core/CrudShell'
import SearchBar from '@/components/core/SearchBar'
import { AppTable } from '@/components/core/tables'
import { StatusTag } from '@/components/core/StatusTag'
import MenuRouteIcon from '@/components/common/MenuRouteIcon'
import { buildRowActions } from '@/utils/framework/tableHelpers'
import {
  DEFAULT_MENU_FORM,
  MENU_TYPE_LABELS,
  MenuClientEnum,
  MenuTypeEnum,
} from '@/constants/menuManage'
import {
  batchUpdateMenuStatusApi,
  createMenuApi,
  deleteMenuApi,
  getMenuDetailApi,
  listMenuTreeApi,
  updateMenuApi,
} from '@/api/system/menu'
import { useUserStore } from '@/store/useUserStore'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import {
  collectExpandableKeys,
  filterParentMenuNodes,
  flattenTreeSelectItems,
} from '@/utils/core/tree'
import MenuDrawer from './components/MenuDrawer'
import useTableColumnSettings from '@/hooks/useTableColumnSettings'
import './menu.css'

const typeColor: Record<number, 'warning' | 'secondary' | 'danger' | 'primary' | 'neutral'> = {
  [MenuTypeEnum.CATALOG]: 'warning',
  [MenuTypeEnum.MENU]: 'secondary',
  [MenuTypeEnum.BUTTON]: 'danger',
  [MenuTypeEnum.EXTLINK]: 'primary',
}

function ynTag(value: boolean) {
  return (
    <Tag colors={value ? 'secondary' : 'neutral'} size="sm" bordered>
      {value ? '是' : '否'}
    </Tag>
  )
}

function normalizeParams(params: unknown) {
  if (Array.isArray(params)) return params
  if (params && typeof params === 'object') {
    return Object.entries(params as Record<string, unknown>).map(([key, value]) => ({
      key,
      value: String(value ?? ''),
    }))
  }
  return []
}

function MenuManagePage() {
  const fetchUserInfo = useUserStore((s) => s.fetchUserInfo)
  const searchForm = useForm({ defaultValues: { name: '', status: '' } })
  const form = useForm({ defaultValues: { ...DEFAULT_MENU_FORM, params: [] } as any })

  const [loading, setLoading] = useState(false)
  const [submitLoading, setSubmitLoading] = useState(false)
  const [batchDeleting, setBatchDeleting] = useState(false)
  const [showSearchBar, setShowSearchBar] = useState(true)
  const [searchParams, setSearchParams] = useState<any>({})
  const [tableData, setTableData] = useState<any[]>([])
  const [fullMenuTree, setFullMenuTree] = useState<any[]>([])
  const [selectedRowKeys, setSelectedRowKeys] = useState<any[]>([])
  const [expandedRowKeys, setExpandedRowKeys] = useState<any[]>([])
  const [isExpanded, setIsExpanded] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [drawerMode, setDrawerMode] = useState('create')
  const [drawerTitle, setDrawerTitle] = useState('')
  const [detailData, setDetailData] = useState<any>({})
  const [createParentLocked, setCreateParentLocked] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)

  const parentItems = useMemo(
    () => flattenTreeSelectItems(filterParentMenuNodes(fullMenuTree)),
    [fullMenuTree],
  )

  const loadMenuData = useCallback(
    async (query = searchParams) => {
      setLoading(true)
      try {
        const tree = await listMenuTreeApi({ ...query, menu_client: 'pc' })
        setFullMenuTree(tree || [])
        setTableData(tree || [])
      } catch (error: any) {
        toast.error(error)
      } finally {
        setLoading(false)
      }
    },
    [searchParams],
  )

  useEffect(() => {
    void loadMenuData()
  }, [loadMenuData])

  const closeDrawer = () => {
    setDrawerOpen(false)
    setCreateParentLocked(false)
    setEditingId(null)
    form.reset({ ...DEFAULT_MENU_FORM, params: [] } as any)
  }

  const openDrawer = async (mode: string, id?: number, parentRow?: any) => {
    setDrawerMode(mode)
    setCreateParentLocked(false)
    if (id) {
      try {
        const data = await getMenuDetailApi(id)
        if (mode === 'detail') {
          setDrawerTitle('菜单详情')
          setDetailData(data)
        } else {
          setDrawerTitle('修改菜单')
          setEditingId(id)
          form.reset({
            ...DEFAULT_MENU_FORM,
            ...data,
            parent_id: data.parent_id != null ? String(data.parent_id) : '',
            params: normalizeParams(data.params),
          })
        }
      } catch (error: any) {
        toast.error(error)
        return
      }
    } else {
      setDrawerTitle('新增菜单')
      setEditingId(null)
      const initial: any = { ...DEFAULT_MENU_FORM, params: [] }
      if (parentRow?.id != null) {
        initial.parent_id = String(parentRow.id)
        if (parentRow.type === MenuTypeEnum.MENU) {
          setCreateParentLocked(true)
          initial.type = MenuTypeEnum.BUTTON
        } else if (parentRow.type === MenuTypeEnum.CATALOG) {
          initial.type = MenuTypeEnum.MENU
        }
      }
      form.reset(initial)
    }
    setDrawerOpen(true)
  }

  const handleSubmit = form.handleSubmit(async (values) => {
    setSubmitLoading(true)
    try {
      const cleanedParams = Array.isArray(values.params)
        ? values.params.filter((item: any) => String(item?.key || '').trim())
        : []
      const payload = {
        ...values,
        type: Number(values.type),
        parent_id:
          values.parent_id === '' || values.parent_id == null ? undefined : Number(values.parent_id),
        client: MenuClientEnum.PC,
        params: cleanedParams.length ? cleanedParams : undefined,
      }
      if (editingId) {
        await updateMenuApi(editingId, { id: editingId, ...payload })
        toast.success('修改成功')
      } else {
        await createMenuApi(payload)
        toast.success('新增成功')
      }
      closeDrawer()
      await loadMenuData()
      await fetchUserInfo().catch(() => {})
    } catch (error: any) {
      toast.error(error)
    } finally {
      setSubmitLoading(false)
    }
  })

  const deleteMenuRow = (id: number) => {
    confirm({
      title: '警告',
      content: '确认删除该项数据?',
      okType: 'danger',
      onOk: async () => {
        await deleteMenuApi([id])
        toast.success('删除成功')
        setSelectedRowKeys([])
        await loadMenuData()
        await fetchUserInfo().catch(() => {})
      },
    })
  }

  const handleBatchDelete = () => {
    if (!selectedRowKeys.length) return
    confirm({
      title: '批量删除',
      content: `确定删除选中的 ${selectedRowKeys.length} 条数据吗？`,
      okType: 'danger',
      onOk: async () => {
        setBatchDeleting(true)
        try {
          await deleteMenuApi(selectedRowKeys)
          toast.success('删除成功')
          setSelectedRowKeys([])
          await loadMenuData()
          await fetchUserInfo().catch(() => {})
        } finally {
          setBatchDeleting(false)
        }
      },
    })
  }

  const handleBatchPatch = (status: string) => {
    if (!selectedRowKeys.length) {
      toast.warning('请先选择要操作的数据')
      return
    }
    confirm({
      title: '警告',
      content: `确认${status === '0' ? '启用' : '停用'}选中数据?`,
      onOk: async () => {
        await batchUpdateMenuStatusApi({ ids: selectedRowKeys, status })
        toast.success('操作成功')
        await loadMenuData()
      },
    })
  }

  const toggleExpand = () => {
    if (isExpanded) setExpandedRowKeys([])
    else setExpandedRowKeys(collectExpandableKeys(tableData))
    setIsExpanded(!isExpanded)
  }

  const allColumns = useMemo(
    () => [
      { title: '菜单名称', dataIndex: 'name', width: 220, ellipsis: true },
      {
        title: '图标',
        dataIndex: 'icon',
        width: 80,
        align: 'center' as const,
        render: (icon: string) =>
          icon ? <MenuRouteIcon icon={icon} className="text-foreground" /> : <span className="text-description">—</span>,
      },
      {
        title: '状态',
        dataIndex: 'status',
        width: 88,
        render: (status: string) => <StatusTag value={status} />,
      },
      {
        title: '类型',
        dataIndex: 'type',
        width: 100,
        render: (type: number) => (
          <Tag colors={typeColor[type] || 'neutral'} size="sm" bordered>
            {MENU_TYPE_LABELS[type] || '—'}
          </Tag>
        ),
      },
      {
        title: '终端',
        dataIndex: 'client',
        width: 80,
        render: (client: string) => {
          if (client === MenuClientEnum.PC) {
            return (
              <Tag colors="primary" size="sm" bordered>
                PC
              </Tag>
            )
          }
          if (client === MenuClientEnum.APP) {
            return (
              <Tag colors="secondary" size="sm" bordered>
                APP
              </Tag>
            )
          }
          return client || '—'
        },
      },
      { title: '排序', dataIndex: 'order', width: 72 },
      { title: '路由名称', dataIndex: 'route_name', width: 120, ellipsis: true },
      { title: '路由路径', dataIndex: 'route_path', width: 140, ellipsis: true },
      { title: '权限标识', dataIndex: 'permission', width: 160, ellipsis: true },
      { title: '组件路径', dataIndex: 'component_path', width: 140, ellipsis: true },
      { title: '重定向', dataIndex: 'redirect', width: 120, ellipsis: true },
      { title: '是否缓存', dataIndex: 'keep_alive', width: 96, render: ynTag },
      { title: '是否隐藏', dataIndex: 'hidden', width: 96, render: ynTag },
      { title: '显示根路由', dataIndex: 'always_show', width: 108, render: ynTag },
      { title: '固定路由', dataIndex: 'affix', width: 96, render: ynTag },
      { title: '菜单标题', dataIndex: 'title', width: 120, ellipsis: true },
      {
        title: '路由参数',
        dataIndex: 'params',
        width: 120,
        ellipsis: true,
        render: (params: any) =>
          params == null
            ? '—'
            : typeof params === 'object'
              ? JSON.stringify(params)
              : String(params),
      },
      { title: '描述', dataIndex: 'description', width: 140, ellipsis: true },
      { title: '创建时间', dataIndex: 'created_time', width: 168, ellipsis: true },
      { title: '更新时间', dataIndex: 'updated_time', width: 168, ellipsis: true },
      {
        title: '操作',
        key: 'operation',
        columnSetting: false,
        width: 220,
        align: 'center' as const,
        fixed: 'right' as const,
        className: 'app-table-op-cell',
        render: (_: any, row: any) =>
          buildRowActions(row, [
            ...(row.type === MenuTypeEnum.CATALOG || row.type === MenuTypeEnum.MENU
              ? [{ key: 'add', label: '新增', onClick: () => openDrawer('create', undefined, row) }]
              : []),
            { key: 'detail', label: '详情', onClick: () => openDrawer('detail', row.id) },
            { key: 'edit', label: '编辑', onClick: () => openDrawer('update', row.id) },
            { key: 'delete', label: '删除', danger: true, onClick: () => deleteMenuRow(row.id) },
          ]),
      },
    ],
    [tableData],
  )

  const { columnChecks, setColumnChecks, visibleColumns } = useTableColumnSettings(allColumns)

  const searchBar = (
    <SearchBar
      form={searchForm}
      loading={loading}
      onSearch={(values) => {
        setSearchParams(values)
        void loadMenuData(values)
      }}
      onReset={() => {
        setSearchParams({})
        void loadMenuData({})
      }}
      defaultValues={{ name: '', status: '' }}
    >
      <FormField name="菜单名称" layout="compact">
        <Input placeholder="请输入菜单名称" {...searchForm.register('name')} />
      </FormField>
      <FormField name="状态" layout="compact">
        <Controller
          control={searchForm.control}
          name="status"
          render={({ field }) => (
            <Select
              placeholder="全部状态"
              value={field.value || undefined}
              onValueChange={(v) => field.onChange(v === '__all__' ? '' : v)}
              items={[
                { id: '__all__', label: '全部', value: '__all__' },
                { id: '0', label: '启用', value: '0' },
                { id: '1', label: '停用', value: '1' },
              ]}
              className="w-full"
            />
          )}
        />
      </FormField>
    </SearchBar>
  )

  return (
    <div className="menu-manage-page">
      <CrudShell
        showSearchBar={showSearchBar}
        onToggleSearch={() => setShowSearchBar((v) => !v)}
        searchBar={searchBar}
        loading={loading}
        onRefresh={() => loadMenuData()}
        columnChecks={columnChecks}
        onColumnChecksChange={setColumnChecks}
        batchMoreActions={[
          { key: 'enable', label: '批量启用', onClick: () => handleBatchPatch('0') },
          { key: 'disable', label: '批量停用', onClick: () => handleBatchPatch('1') },
        ]}
        toolbarExtra={{
          onAdd: () => openDrawer('create'),
          onDelete: handleBatchDelete,
          deleteDisabled: !selectedRowKeys.length,
          deleteLoading: batchDeleting,
          middle: (
            <ToolbarButton action="action" onClick={toggleExpand}>
              {isExpanded ? '收起' : '展开'}
            </ToolbarButton>
          ),
        }}
        table={
          <AppTable
            className="menu-manage-table"
            rowKey="id"
            loading={loading}
            columns={visibleColumns}
            dataSource={tableData}
            scroll={{ x: 2600 }}
            selectedRowKeys={selectedRowKeys}
            onSelectedRowKeysChange={setSelectedRowKeys}
            expandable={{
              expandedRowKeys,
              onExpandedRowsChange: setExpandedRowKeys,
            }}
          />
        }
      />

      <MenuDrawer
        open={drawerOpen}
        title={drawerTitle}
        mode={drawerMode}
        detail={detailData}
        form={form}
        parentItems={parentItems}
        fullMenuTree={fullMenuTree}
        createParentLocked={createParentLocked}
        submitLoading={submitLoading}
        onClose={closeDrawer}
        onSubmit={() => void handleSubmit()}
      />
    </div>
  )
}

export default MenuManagePage
