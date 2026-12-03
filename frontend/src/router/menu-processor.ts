import { createElement } from 'react';
import { isBackendMode, isFrontendMode, isMixedMode } from '@/constants/access';
import { MenuType, ROUTE_PATH_ALIAS } from '@/constants/menu';
import MenuRouteIcon from '@/components/business/MenuRouteIcon';
import { collectPageRoutesFromMenus } from '@/router/component-registry';
import { frontendRouteChildren } from '@/routes/frontend.routes';
import type { BackendMenu } from '@/types/menu';
import type { CustomRoute } from '@/types/route';

function filterButtonNodes(nodes: BackendMenu[] = []): BackendMenu[] {
  return nodes
    .filter((node) => node.type !== MenuType.BUTTON && !node.hidden)
    .map((node) => ({
      ...node,
      children: node.children?.length ? filterButtonNodes(node.children) : undefined
    }));
}

function mapBackendMenuNode(item: BackendMenu): CustomRoute {
  const path = item.route_path ? (ROUTE_PATH_ALIAS[item.route_path] ?? item.route_path) : undefined;
  const children = item.children?.length ? item.children.map(mapBackendMenuNode) : undefined;

  return {
    id: item.route_name || String(item.id),
    path,
    redirect: item.redirect || undefined,
    meta: {
      name: item.route_name || String(item.id),
      label: item.title || item.name,
      icon: item.icon ? createElement(MenuRouteIcon, { icon: item.icon }) : undefined
    },
    children: children?.length ? children : undefined
  };
}

function backendMenusToMenuRoutes(menus: BackendMenu[] = []) {
  return filterButtonNodes(menus).map(mapBackendMenuNode);
}

function flattenPageRoutes(routes: CustomRoute[]): CustomRoute[] {
  const result: CustomRoute[] = [];
  const walk = (nodes: CustomRoute[]) => {
    nodes.forEach((node) => {
      if (node.path && node.Component) {
        result.push(node);
      }
      if (node.children?.length) walk(node.children);
    });
  };
  walk(routes);
  return result;
}

function mergeMenuRoutes(backendRoutes: CustomRoute[] = [], staticRoutes: CustomRoute[] = []) {
  const map = new Map<string, CustomRoute>();
  [...backendRoutes, ...staticRoutes].forEach((route) => {
    const key = route.id || route.path;
    if (!key) return;
    if (!map.has(key)) {
      map.set(key, route);
      return;
    }
    const prev = map.get(key)!;
    map.set(
      key,
      {
        ...prev,
        ...route,
        children: route.children?.length ? route.children : prev.children
      } as CustomRoute
    );
  });
  return Array.from(map.values());
}

function mergePageRoutes(routes: CustomRoute[] = []) {
  const map = new Map<string, CustomRoute>();
  flattenPageRoutes(frontendRouteChildren).forEach((route) => {
    if (route.path) map.set(route.path, route);
  });
  routes.forEach((route) => {
    if (route.path) map.set(route.path, route);
  });
  return Array.from(map.values());
}

export function resolveAppMenuRoutes(backendMenus: BackendMenu[] = []) {
  const backendRoutes = backendMenusToMenuRoutes(backendMenus);
  if (isFrontendMode()) return frontendRouteChildren;
  if (isBackendMode()) return backendRoutes;
  if (isMixedMode()) return mergeMenuRoutes(backendRoutes, frontendRouteChildren);
  return backendRoutes;
}

export function resolveAppPageRoutes(backendMenus: BackendMenu[] = []) {
  if (isFrontendMode()) return flattenPageRoutes(frontendRouteChildren);
  const backendPages = collectPageRoutesFromMenus(backendMenus);
  if (isBackendMode()) return mergePageRoutes(backendPages);
  if (isMixedMode()) return mergePageRoutes(backendPages);
  return mergePageRoutes(backendPages);
}
