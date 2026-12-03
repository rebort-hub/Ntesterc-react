import { useMemo } from 'react';
import { isFrontendMode } from '@/constants/access';
import { usePermissionStore } from '@/store/usePermissionStore';
import { frontendRouteChildren } from '@/routes/frontend.routes';
import { filterVisibleRoutes } from '@/utils/framework/routes';
import type { CustomRoute } from '@/types/route';

/** 当前侧栏菜单：frontend 模式用静态路由，backend/mixed 用权限 store */
export function useAppMenus() {
  const menuRoutes = usePermissionStore((s) => s.menuRoutes);

  return useMemo(() => {
    const source = isFrontendMode() ? frontendRouteChildren : menuRoutes;
    return filterVisibleRoutes(source);
  }, [menuRoutes]);
}

export function useRouteChildren(): CustomRoute[] {
  const pageRoutes = usePermissionStore((s) => s.pageRoutes);

  return useMemo(() => {
    if (isFrontendMode()) return frontendRouteChildren;
    return pageRoutes.length ? pageRoutes : frontendRouteChildren;
  }, [pageRoutes]);
}
