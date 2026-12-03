import NavLayout from '@/layout/NavLayout';
import AuthGuard from '@/components/business/AuthGuard';
import { ROUTE_PATHS } from '@/constants/app';
import { CustomRoute } from '@/types/route';
import { lazy } from 'react';
import { Navigate } from 'react-router-dom';
import { discoverPageRoutes } from './page-routes';

const mainRoutes: CustomRoute = {
  path: '/',
  id: 'root',
  element: (
    <AuthGuard>
      <NavLayout />
    </AuthGuard>
  ),
  children: [
    {
      index: true,
      id: 'replace-to-dashboard',
      element: <Navigate to={ROUTE_PATHS.DASHBOARD} replace />,
      meta: {
        visible: false
      }
    },
    ...discoverPageRoutes(),
    {
      id: 'not-found-fallback',
      path: '*',
      Component: lazy(() => import('@/pages/not-found')),
      meta: { visible: false }
    }
  ] as CustomRoute[]
};

export default mainRoutes;
