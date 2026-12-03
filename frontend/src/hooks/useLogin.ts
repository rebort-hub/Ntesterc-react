import { useNavigate } from 'react-router-dom';
import { ROUTE_PATHS } from '@/constants/app';
import { usePermissionStore } from '@/store/usePermissionStore';
import { useUserStore } from '@/store/useUserStore';

export function useLogin() {
  const navigate = useNavigate();
  const logout = useUserStore((s) => s.logout);
  const resetPermission = usePermissionStore((s) => s.reset);

  const handleLogout = async () => {
    await logout();
    resetPermission();
    navigate(ROUTE_PATHS.LOGIN, { replace: true });
  };

  return { logout: handleLogout };
}
