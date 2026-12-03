import { ROUTE_PATHS } from '@/constants/app';
import { clearAuth } from '@/lib/auth';
import { usePermissionStore } from '@/store/usePermissionStore';
import { useUserStore } from '@/store/useUserStore';
import { buildAbsoluteAppUrl, stripAppBase } from '@/utils/core/appBase';

type NavigateFn = (to: string, options?: { replace?: boolean }) => void;

let authNavigate: NavigateFn | null = null;
let loginRedirecting = false;

export const SESSION_EXPIRED_QUERY = 'sessionExpired';

export function isSessionExpiredHandling() {
  return loginRedirecting;
}

export function resetLoginRedirectState() {
  loginRedirecting = false;
}

export function registerAuthNavigate(navigate: NavigateFn) {
  authNavigate = navigate;
}

function buildLoginPath(fromPath?: string) {
  const raw = fromPath ?? `${window.location.pathname}${window.location.search}`;
  const qIndex = raw.indexOf('?');
  const pathPart = qIndex >= 0 ? raw.slice(0, qIndex) : raw;
  const searchPart = qIndex >= 0 ? raw.slice(qIndex) : '';
  const current = `${stripAppBase(pathPart)}${searchPart}`;
  return current && current !== '/' && current !== ROUTE_PATHS.LOGIN
    ? `${ROUTE_PATHS.LOGIN}?redirect=${encodeURIComponent(current)}`
    : ROUTE_PATHS.LOGIN;
}

function appendQuery(path: string, key: string, value: string) {
  const separator = path.includes('?') ? '&' : '?';
  return `${path}${separator}${key}=${value}`;
}

function purgeSession() {
  clearAuth();
  usePermissionStore.getState().reset();
  useUserStore.setState({ userInfo: null, loading: false });
}

function hardNavigate(path: string) {
  window.location.replace(buildAbsoluteAppUrl(path));
}

function goLogin(fromPath?: string) {
  const loginPath = buildLoginPath(fromPath);

  if (authNavigate) {
    authNavigate(loginPath, { replace: true });
    return;
  }

  hardNavigate(loginPath);
}

/**
 * 会话过期：立即硬跳转登录页（等同刷新），登录页再弹提示。
 * 避免在受保护页弹窗 + AuthGuard 空白导致白屏，也避免 scroll-lock 撕裂登录表单。
 */
export function redirectToLogin(fromPath?: string) {
  if (loginRedirecting) return;
  loginRedirecting = true;

  purgeSession();

  const loginPath = appendQuery(buildLoginPath(fromPath), SESSION_EXPIRED_QUERY, '1');
  hardNavigate(loginPath);
}

/** 非会话过期场景仍可走 SPA 跳转 */
export function navigateToLogin(fromPath?: string) {
  purgeSession();
  goLogin(fromPath);
}
