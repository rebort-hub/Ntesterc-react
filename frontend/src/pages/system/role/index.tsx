import FlatPage from '@/components/core/FlatPage'
import RolePermissionDrawer from './components/RolePermissionDrawer'
import { useRolePage } from './hooks/useRolePage'

function RoleManagePage() {
  const page = useRolePage()

  return (
    <>
      <FlatPage {...page} />
      <RolePermissionDrawer
        open={page.permOpen}
        roleId={page.permRole?.id}
        roleName={page.permRole?.name}
        onClose={page.closePerm}
        onSaved={page.handlePermSaved}
      />
    </>
  )
}

export default RoleManagePage
