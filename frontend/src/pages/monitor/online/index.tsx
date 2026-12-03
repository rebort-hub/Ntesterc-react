import { useState } from 'react'
import { Button } from '@ntestercui/Button'
import Empty from '@ntestercui/Empty'
import {
  IconActivity,
  IconDownload,
  IconMapPin,
  IconRefresh,
  IconUsers,
  IconUserPlus,
} from '@tabler/icons-react'
import FlatPage from '@/components/core/FlatPage'
import { TablePagination } from '@/components/core/tables'
import { ContentLoading } from '@/components/common/LoadingSpinner'
import ViewModeToggle, { type ViewMode } from '@/components/ai/ViewModeToggle'
import {
  MonitorDashboard,
  MonitorHeader,
  MonitorKpi,
} from '@/pages/monitor/components/MonitorLayout'
import { OnlineUserCard } from './components/OnlineUserCard'
import { useOnlinePage } from './hooks/useOnlinePage'
import '@/styles/modules/system/page.css'
import '@/styles/modules/monitor/dashboard.css'

function OnlineUserPage() {
  const page = useOnlinePage()
  const [viewMode, setViewMode] = useState<ViewMode>('table')

  return (
    <MonitorDashboard className="online-page">
      <MonitorHeader
        title="在线用户"
        description="实时查看系统当前在线用户信息，可管理用户会话"
        actions={
          <>
            <Button size="sm" colors="danger" variant="bordered" onClick={page.handleClearAll}>
              强退所有用户
            </Button>
            <Button size="sm" variant="bordered" colors="neutral" onClick={() => void page.loadData()}>
              <IconRefresh size={16} className={page.loading ? 'animate-spin' : undefined} />
              刷新
            </Button>
          </>
        }
      />

      {page.searchBar}

      <div className="monitor-dashboard__kpi-row monitor-dashboard__kpi-row--4">
        <MonitorKpi
          tone="primary"
          icon={<IconUsers size={18} />}
          label="在线用户总数"
          value={page.stats.onlineUsers}
          sub={<span>当前会话列表中的去重用户</span>}
        />
        <MonitorKpi
          tone="cyan"
          icon={<IconActivity size={18} />}
          label="活跃会话数"
          value={page.stats.activeSessions}
          sub={
            <span>
              当前页可见 {page.stats.activeSessions} / 总计 {page.stats.total}
            </span>
          }
        />
        <MonitorKpi
          tone="secondary"
          icon={<IconUserPlus size={18} />}
          label="今日登录会话"
          value={page.stats.todayLogins}
          sub={<span>登录时间属于今日的会话</span>}
        />
        <MonitorKpi
          tone="warning"
          icon={<IconMapPin size={18} />}
          label="登录地点数"
          value={page.stats.locationCount}
          sub={<span>当前列表中去重地点</span>}
        />
      </div>

      <section className="online-page__table-card">
        <div className="online-page__table-head">
          <h2>在线用户列表（{page.stats.total}）</h2>
          <div className="online-page__table-actions">
            <ViewModeToggle value={viewMode} onChange={setViewMode} />
            <Button
              size="sm"
              variant="bordered"
              colors="primary"
              disabled={page.exporting || page.loading}
              onClick={() => void page.handleExport()}
            >
              <IconDownload size={16} />
              {page.exporting ? '导出中…' : '导出'}
            </Button>
          </div>
        </div>

        {viewMode === 'table' ? (
          <FlatPage
            {...page}
            rowKey="session_id"
            formContent={null}
            searchBar={null}
            showSearchBar={false}
            toolbarMiddle={null}
            enableCreate={false}
          />
        ) : page.loading && !page.tableData.length ? (
          <ContentLoading className="min-h-60" />
        ) : page.tableData.length ? (
          <>
            <div className="online-user-card-grid">
              {page.tableData.map((row: any) => (
                <OnlineUserCard
                  key={row.session_id}
                  row={row}
                  onKick={() => page.kickUser(row)}
                />
              ))}
            </div>
            <TablePagination
              current={page.pagination.current}
              pageSize={page.pagination.pageSize}
              total={page.pagination.total}
              onChange={page.handlePageChange}
            />
          </>
        ) : (
          <Empty description="暂无在线用户" />
        )}
      </section>
    </MonitorDashboard>
  )
}

export default OnlineUserPage
