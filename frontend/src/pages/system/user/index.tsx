import FlatPage from '@/components/core/FlatPage'
import TreePanel from '@/components/business/TreePanel'
import { useUserPage } from './hooks/useUserPage'
import './user.css'

function UserManagePage() {
  const page = useUserPage()

  return (
    <div className="user-manage-page">
      <aside className="user-manage-page__dept content-card !p-0">
        <div className="border-line border-b px-3 py-2.5 text-sm font-medium">部门</div>
        <TreePanel
          className="user-manage-page__dept-tree p-2"
          nodes={page.deptPanelNodes}
          selectedId={page.deptFilterId ?? 'all'}
          onSelect={(id) => page.setDeptFilterId(id === 'all' ? null : Number(id))}
        />
      </aside>

      <div className="user-manage-page__main">
        <FlatPage {...page} modalSize="lg" />
      </div>
    </div>
  )
}

export default UserManagePage
