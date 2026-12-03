import '@/styles/modules/apitest/page.css'

export default function ApiAutomationPermissionsPage() {
  return (
    <div className="api-auto-page">
      <div className="api-auto-page__panel">
        <h3 className="api-auto-page__panel-title">API 权限</h3>
        <p className="api-auto-page__label" style={{ margin: 0, lineHeight: 1.6 }}>
          接口自动化权限由菜单与后端插件鉴权控制。可在系统角色管理中为角色分配
          ntesterc_apitest 相关权限点。
        </p>
      </div>
    </div>
  )
}
