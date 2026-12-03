import { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ROUTE_PATHS } from '@/constants/app';
import { isAuthenticated } from '@/lib/auth';
import { AuthExpiredError, isAuthFailure } from '@/lib/auth-error';
import { SectionLoading } from '@/components/common/LoadingSpinner';
import { usePermissionStore } from '@/store/usePermissionStore';
import { useUserStore } from '@/store/useUserStore';

interface AuthGuardProps {
  children: React.ReactNode;
}

export default function AuthGuard({ children }: AuthGuardProps) {
  const location = useLocation();
  const routesReady = usePermissionStore((s) => s.routesReady);
  const fetchUserInfo = useUserStore((s) => s.fetchUserInfo);

  useEffect(() => {
    if (!isAuthenticated() || routesReady) return;

    fetchUserInfo().catch((error) => {
      if (error instanceof AuthExpiredError || isAuthFailure(error)) {
        return;
      }
      usePermissionStore.getState().reset();
    });
  }, [routesReady, fetchUserInfo]);

  if (!isAuthenticated()) {
    const redirect = `${location.pathname}${location.search}`;
    const loginTo =
      redirect && redirect !== '/' && redirect !== ROUTE_PATHS.LOGIN
        ? `${ROUTE_PATHS.LOGIN}?redirect=${encodeURIComponent(redirect)}`
        : ROUTE_PATHS.LOGIN;
    return <Navigate to={loginTo} replace />;
  }

  if (!routesReady) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <SectionLoading className="py-0" />
      </div>
    );
  }

  return <>{children}</>;
}
