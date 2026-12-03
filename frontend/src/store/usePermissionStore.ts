import { create } from 'zustand';
import UserAPI from '@/api/system/user';
import { isFrontendMode } from '@/constants/access';
import { resolveAppMenuRoutes, resolveAppPageRoutes } from '@/router/menu-processor';
import { frontendRouteChildren } from '@/routes/frontend.routes';
import type { BackendMenu } from '@/types/menu';
import type { CustomRoute } from '@/types/route';

interface PermissionStore {
  menuRoutes: CustomRoute[];
  pageRoutes: CustomRoute[];
  backendMenus: BackendMenu[];
  routesReady: boolean;
  applyUserMenus: (menus?: BackendMenu[]) => void;
  reset: () => void;
  initRoutes: () => Promise<unknown>;
}

const initialMenuRoutes = isFrontendMode() ? frontendRouteChildren : [];
const initialPageRoutes = isFrontendMode() ? frontendRouteChildren : [];

export const usePermissionStore = create<PermissionStore>((set, get) => ({
  menuRoutes: initialMenuRoutes,
  pageRoutes: initialPageRoutes,
  backendMenus: [],
  routesReady: isFrontendMode(),

  applyUserMenus(menus = []) {
    set({
      backendMenus: menus,
      menuRoutes: resolveAppMenuRoutes(menus),
      pageRoutes: resolveAppPageRoutes(menus),
      routesReady: true
    });
  },

  reset() {
    set({
      menuRoutes: initialMenuRoutes,
      pageRoutes: initialPageRoutes,
      backendMenus: [],
      routesReady: isFrontendMode()
    });
  },

  async initRoutes() {
    if (get().routesReady) return;
    if (isFrontendMode()) {
      get().applyUserMenus([]);
      return;
    }
    const info = (await UserAPI.getCurrentUserInfo()) as { menus?: BackendMenu[] };
    get().applyUserMenus(info?.menus || []);
    return info;
  }
}));

export default usePermissionStore;
