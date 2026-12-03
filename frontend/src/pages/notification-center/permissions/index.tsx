import '@/styles/modules/notification-center/page.css'

export default function NotificationCenterPermissionsPage() {
  return (
    <div className="notify-center-page">
      <div className="content-card">
        <h3 style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 600 }}>通知 API 权限</h3>
        <p className="notify-center-page__hint" style={{ margin: 0 }}>
          通知中心权限由菜单与后端插件鉴权控制。可在系统角色管理中为角色分配
          ntesterc_notification 相关权限点。
        </p>
      </div>
    </div>
  )
}
