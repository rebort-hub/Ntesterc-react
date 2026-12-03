import type { CustomRoute } from '@/types/route';
import { isFrontendMode } from '@/constants/access';
import { frontendRouteChildren } from '@/routes/frontend.routes';
import { usePermissionStore } from '@/store/usePermissionStore';

export interface RouteBreadcrumb {
  id: string;
  name?: string;
  label?: string;
  path?: string;
}

/** 获取当前生效的路由树（菜单/面包屑/标签页名称解析） */
export function getAppRouteChildren(): CustomRoute[] {
  if (isFrontendMode()) return frontendRouteChildren;
  const { menuRoutes, pageRoutes } = usePermissionStore.getState();
  if (menuRoutes.length) return menuRoutes;
  if (pageRoutes.length) return pageRoutes;
  return frontendRouteChildren;
}

export function filterVisibleRoutes(routes: CustomRoute[]): CustomRoute[] {
  return routes.reduce<CustomRoute[]>((acc, route) => {
    if (route.meta?.visible === false) return acc;

    const { children, ...baseResult } = route;
    const result: CustomRoute = { ...baseResult };

    if (children?.length) {
      const filteredChildren = filterVisibleRoutes(children);
      if (filteredChildren.length) {
        result.children = filteredChildren;
      }
    }

    return [...acc, result];
  }, []);
}

function matchRoute(route: CustomRoute, pathname: string): boolean {
  if (route.path === pathname) return true;
  if (route.children?.some((child) => matchRoute(child, pathname))) return true;
  return false;
}

export function findRouteBreadcrumbs(routes: CustomRoute[], pathname: string, trail: RouteBreadcrumb[] = []): RouteBreadcrumb[] | null {
  for (const route of routes) {
    const current: RouteBreadcrumb = {
      id: route.id ?? route.path ?? '',
      name: route.meta?.name,
      label: route.meta?.label,
      path: route.path
    };

    if (route.path === pathname) {
      return [...trail, current];
    }

    if (route.children?.length) {
      const found = findRouteBreadcrumbs(route.children, pathname, [...trail, current]);
      if (found) return found;
    }
  }

  return null;
}

export function findActiveTopLevelRoute(routes: CustomRoute[], pathname: string): CustomRoute | null {
  for (const route of routes) {
    if (route.path === pathname) return route;
    if (route.children?.length && matchRoute(route, pathname)) {
      return route;
    }
  }
  return routes[0] ?? null;
}

export function getMixedSidebarMenus(menus: CustomRoute[], pathname: string): CustomRoute[] {
  const activeTop = findActiveTopLevelRoute(menus, pathname);
  if (!activeTop?.children?.length) return [];
  return flattenChildRoutes(activeTop);
}

export function findRouteByPath(routes: CustomRoute[], pathname: string): CustomRoute | null {
  for (const route of routes) {
    if (route.path === pathname) return route;
    if (route.children?.length) {
      const found = findRouteByPath(route.children, pathname);
      if (found) return found;
    }
  }
  return null;
}

export function flattenChildRoutes(route: CustomRoute | null): CustomRoute[] {
  if (!route?.children?.length) return route?.path ? [route] : [];
  return route.children.filter((child) => (child as CustomRoute).meta?.visible !== false) as CustomRoute[];
}

/** 侧栏 + 隐藏页，供面包屑/标签标题解析 */
export function getAppRouteTree(): CustomRoute[] {
  if (isFrontendMode()) return frontendRouteChildren;
  const { menuRoutes, pageRoutes } = usePermissionStore.getState();
  const extras = pageRoutes.filter((route) => route.path && !findRouteByPath(menuRoutes, route.path));
  return [...menuRoutes, ...extras];
}

