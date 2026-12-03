import type { ComponentType } from 'react';
import { lazy } from 'react';
import { COMPONENT_PATH_ALIAS, MenuType, ROUTE_PATH_ALIAS } from '@/constants/menu';
import type { BackendMenu } from '@/types/menu';
import type { CustomRoute } from '@/types/route';

const pageModules = import.meta.glob('/src/pages/**/index.tsx') as Record<string, () => Promise<{ default: ComponentType }>>;

/** 隐藏页路由对应的 i18n 菜单 key（相对 menus. 前缀） */
const ROUTE_MENU_NAME_KEYS: Record<string, string> = {
  '/ai/profile': 'account.center',
};

export function normalizeComponentPath(componentPath = '') {
  return componentPath
    .trim()
    .replace(/^\/+/, '')
    .replace(/\.(jsx|tsx)?$/, '')
    .replace(/^ntesterc_system\//, 'system/')
    .replace(/^ntesterc_monitor\//, 'monitor/')
    .replace(/^ntesterc_ai\//, 'ai/')
    .replace(/^ntesterc_task\//, 'task/')
    .replace(/^ntesterc_project\//, 'project/')
    .replace(/^ntesterc_application\//, 'application/');
}

export function resolvePagePath(componentPath: string) {
  const normalized = normalizeComponentPath(componentPath);
  if (!normalized) return null;
  return COMPONENT_PATH_ALIAS[normalized] ?? normalized;
}

export function resolvePageLoader(componentPath: string) {
  const pagePath = resolvePagePath(componentPath);
  if (!pagePath) return null;

  const candidates = [`/src/pages/${pagePath}.tsx`, `/src/pages/${pagePath}/index.tsx`];
  for (const key of candidates) {
    if (pageModules[key]) return pageModules[key];
  }

  if (import.meta.env.DEV) {
    console.warn(`[component-registry] 未找到页面: ${componentPath}`);
  }
  return null;
}

export function resolvePageComponent(componentPath: string) {
  const loader = resolvePageLoader(componentPath);
  return loader ? lazy(loader) : null;
}

export function collectPageRoutesFromMenus(menus: BackendMenu[] = []): CustomRoute[] {
  const routes: CustomRoute[] = [];

  const walk = (nodes: BackendMenu[]) => {
    nodes.forEach((node) => {
      if (node.type === MenuType.BUTTON) return;

      if (node.route_path && node.component_path) {
        const Component = resolvePageComponent(node.component_path);
        const path = ROUTE_PATH_ALIAS[node.route_path] ?? node.route_path;
        if (Component) {
          routes.push({
            id: node.route_name || String(node.id),
            path,
            Component,
            meta: {
              name: ROUTE_MENU_NAME_KEYS[path] ?? node.route_name ?? String(node.id),
              label: node.title || node.name,
              visible: node.hidden ? false : undefined,
            },
          });
        }
      }

      if (node.children?.length) walk(node.children);
    });
  };

  walk(menus);
  return routes;
}
