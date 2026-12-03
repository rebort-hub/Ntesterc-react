import { lazy } from 'react';
import type { CustomRoute } from '@/types/route';
import { BACKEND_ROUTE_COMPONENT_ALIAS, ROUTE_TAB_LABELS } from '@/constants/menu';
import { resolvePageComponent } from '@/router/component-registry';

const pageModules = import.meta.glob('/src/pages/**/index.tsx');

const EXCLUDED_PREFIXES = ['auth/', 'error/', 'not-found'];

function toRoutePath(modulePath: string) {
  const relative = modulePath.replace('/src/pages/', '').replace(/\/index\.tsx$/, '');
  return `/${relative}`;
}

/** 自动注册 pages 下所有业务页面 */
export function discoverPageRoutes(): CustomRoute[] {
  const routes = Object.entries(pageModules)
    .map(([modulePath, loader]) => {
      const relative = modulePath.replace('/src/pages/', '').replace(/\/index\.tsx$/, '');
      if (EXCLUDED_PREFIXES.some((prefix) => relative.startsWith(prefix))) return null;
      if (relative === 'not-found') return null;

      return {
        id: relative.replace(/\//g, '-'),
        path: toRoutePath(modulePath),
        Component: lazy(loader as () => Promise<{ default: React.ComponentType }>),
        meta: {
          label: ROUTE_TAB_LABELS[toRoutePath(modulePath)],
        },
      } as CustomRoute;
    })
    .filter((route): route is CustomRoute => Boolean(route));

  const existingPaths = new Set(
    routes.map((route) => ('path' in route ? route.path : undefined)).filter((p): p is string => !!p)
  );
  const aliasRoutes = Object.entries(BACKEND_ROUTE_COMPONENT_ALIAS).flatMap(([path, componentPath]) => {
    if (existingPaths.has(path)) return [];
    const Component = resolvePageComponent(componentPath);
    if (!Component) return [];
    return [
      {
        id: `alias-${path.replace(/^\//, '').replace(/\//g, '-')}`,
        path,
        Component,
      } as CustomRoute,
    ];
  });

  return [...routes, ...aliasRoutes];
}
