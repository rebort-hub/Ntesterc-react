import { isFrontendMode } from '@/constants/access';
import { usePermissionStore } from '@/store/usePermissionStore';
import { frontendRouteChildren } from '@/routes/frontend.routes';
import type { CustomRoute } from '@/types/route';

export function getAppRouteChildren(): CustomRoute[] {
  if (isFrontendMode()) return frontendRouteChildren;
  const { pageRoutes } = usePermissionStore.getState();
  return pageRoutes.length ? pageRoutes : frontendRouteChildren;
}
