import { useCallback, useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import Input from '@ntestercui/Input'
import FormField from '@/components/business/FormField'
import SearchBar from '@/components/core/SearchBar'
import { clearOnlineApi, deleteOnlineApi, listOnlineApi } from '@/api/monitor/online'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { downloadBlob } from '@/utils/core/download'
import { fetchAllPages } from '@/utils/core/pagination'
import useFlatCrudPage from '@/hooks/useFlatCrudPage'
import { buildIndexColumn, buildOpColumn } from '@/utils/framework/tableHelpers'

function isToday(value?: string | null) {
  if (!value) return false
  const d = new Date(String(value).replace('T', ' '))
  if (Number.isNaN(d.getTime())) return false
  const now = new Date()
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  )
}

function escapeCsv(value: unknown) {
  const text = String(value ?? '')
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

function resolveBrowserTone(browser?: string | null) {
  const text = String(browser || '').toLowerCase()
  if (text.includes('chrome')) return 'is-chrome'
  if (text.includes('edge')) return 'is-edge'
  if (text.includes('firefox')) return 'is-firefox'
  if (text.includes('safari')) return 'is-safari'
  return 'is-default'
}

export function useOnlinePage() {
  const handlersRef = useRef<{
    kick?: (row: any) => void
  }>({})
  const [exporting, setExporting] = useState(false)
  const searchForm = useForm({
    defaultValues: { name: '', ipaddr: '', login_location: '' },
  })

  const crud = useFlatCrudPage({
    listApi: listOnlineApi,
    deleteApi: undefined,
    patchStatusApi: undefined,
    enableBatchPatch: false,
    enableCreate: false,
    rowKey: 'session_id',
    scrollX: 1480,
    buildColumns: ({ buildRowActions, pagination }) => [
      buildIndexColumn(pagination),
      {
        title: '会话编号',
        dataIndex: 'session_id',
        width: 200,
        ellipsis: true,
        render: (text: string) => <span className="online-mono">{text || '-'}</span>,
      },
      {
        title: '登录名称',
        dataIndex: 'name',
        width: 120,
        render: (_: unknown, row: any) => row.name || row.user_name || '-',
      },
      {
        title: '部门名称',
        dataIndex: 'dept_name',
        width: 120,
        render: (text: string) => text || '-',
      },
      {
        title: '登录主机',
        dataIndex: 'ipaddr',
        width: 140,
        render: (text: string) => <span className="online-mono">{text || '-'}</span>,
      },
      {
        title: '登录地点',
        dataIndex: 'login_location',
        width: 160,
        ellipsis: true,
        render: (text: string) => (
          <span className="online-cell-with-icon">
            <i className="online-flag" aria-hidden />
            {text || '未知'}
          </span>
        ),
      },
      {
        title: '浏览器',
        dataIndex: 'browser',
        width: 130,
        render: (text: string) => (
          <span className="online-cell-with-icon">
            <i className={`online-browser-dot ${resolveBrowserTone(text)}`} aria-hidden />
            {text || '-'}
          </span>
        ),
      },
      {
        title: '操作系统',
        dataIndex: 'os',
        width: 130,
        render: (text: string) => text || '-',
      },
      {
        title: '登录时间',
        dataIndex: 'login_time',
        width: 168,
        render: (text: string) => text || '-',
      },
      {
        ...buildOpColumn(100),
        render: (_: unknown, row: any) =>
          buildRowActions(row, [
            {
              key: 'kick',
              label: '强退',
              danger: true,
              onClick: () => handlersRef.current.kick?.(row),
            },
          ]),
      },
    ],
  })

  const kickUser = useCallback((row: any) => {
    confirm({
      title: '强退确认',
      content: `确认强制退出用户 ${row.user_name || row.name || ''} 的会话？`,
      okType: 'danger',
      onOk: async () => {
        await deleteOnlineApi(row.session_id)
        toast.success('操作成功')
        await crud.loadData()
      },
    })
  }, [crud])

  handlersRef.current.kick = kickUser

  const handleClearAll = () => {
    confirm({
      title: '强退所有用户',
      content: '确认强制退出所有在线用户？此操作不可撤销。',
      okType: 'danger',
      onOk: async () => {
        await clearOnlineApi()
        toast.success('操作成功')
        await crud.loadData()
      },
    })
  }

  const handleExport = useCallback(async () => {
    setExporting(true)
    try {
      const filters = searchForm.getValues()
      const rows = await fetchAllPages<Api.SystemModule.OnlineUser>((page) =>
        listOnlineApi({ ...filters, ...page }),
      )
      const header = ['会话编号', '登录名称', '部门名称', '登录主机', '登录地点', '浏览器', '操作系统', '登录时间']
      const lines = [
        header.join(','),
        ...rows.map((row: any) =>
          [
            row.session_id,
            row.name || row.user_name,
            row.dept_name,
            row.ipaddr,
            row.login_location,
            row.browser,
            row.os,
            row.login_time,
          ]
            .map(escapeCsv)
            .join(','),
        ),
      ]
      const stamp = new Date().toISOString().slice(0, 10)
      downloadBlob(new Blob([`\ufeff${lines.join('\n')}`], { type: 'text/csv;charset=utf-8' }), `online_users_${stamp}.csv`)
      toast.success(`已导出 ${rows.length} 条`)
    } catch (e: any) {
      toast.error(e?.message || '导出失败')
    } finally {
      setExporting(false)
    }
  }, [searchForm])

  const stats = useMemo(() => {
    const list = (crud.tableData || []) as any[]
    const uniqueUsers = new Set(
      list.map((item) => String(item.user_id || item.user_name || item.name || item.session_id)),
    )
    const todayLogins = list.filter((item) => isToday(item.login_time)).length
    const locations = new Set(
      list.map((item) => String(item.login_location || '').trim()).filter(Boolean),
    )
    return {
      onlineUsers: uniqueUsers.size,
      activeSessions: list.length,
      todayLogins,
      locationCount: locations.size,
      total: Number(crud.pagination?.total) || list.length,
    }
  }, [crud.pagination?.total, crud.tableData])

  const searchBar = useMemo(
    () => (
      <SearchBar
        form={searchForm}
        loading={crud.loading}
        onSearch={(values) => crud.handleSearch(values)}
        onReset={() => crud.handleResetSearch()}
        defaultValues={{ name: '', ipaddr: '', login_location: '' }}
        className="online-page__search"
      >
        <FormField name="用户名" layout="compact">
          <Input placeholder="搜索用户名" {...searchForm.register('name')} />
        </FormField>
        <FormField name="IP地址" layout="compact">
          <Input placeholder="搜索 IP 地址" {...searchForm.register('ipaddr')} />
        </FormField>
        <FormField name="登录位置" layout="compact">
          <Input placeholder="登录位置" {...searchForm.register('login_location')} />
        </FormField>
      </SearchBar>
    ),
    [crud, searchForm],
  )

  return {
    ...crud,
    showSearchBar: false,
    searchBar,
    stats,
    exporting,
    handleClearAll,
    handleExport,
    kickUser,
    onAdd: undefined,
  }
}

export default useOnlinePage
