import config from '@/config'
import { ROUTE_PATHS } from '@/constants/app'
import { getViteBaseUrl, stripAppBase } from '@/utils/core/appBase'
import type { OAuthProvider } from '@/api/system/auth'

/** 构造 BrowserRouter 下的绝对登录回调地址 */
export function buildOAuthRedirectUri(): string {
  const base = getViteBaseUrl().replace(/\/$/, '')
  const path = `${base}${ROUTE_PATHS.LOGIN}` || ROUTE_PATHS.LOGIN
  return `${window.location.origin}${path.startsWith('/') ? path : `/${path}`}`
}

/** 跳转至后端 OAuth 入口，授权完成后回到前端登录页 */
export function startOAuthLogin(provider: OAuthProvider): void {
  const apiBase = config.apiBaseUrl.replace(/\/$/, '')
  const redirectUri = buildOAuthRedirectUri()
  window.location.href = `${apiBase}/system/auth/oauth/${provider}/login?redirect_uri=${encodeURIComponent(redirectUri)}`
}

/** 解析 OAuth 回调后的跳转目标，仅允许站内相对路径 */
export function resolveOAuthRedirectTarget(redirect: string | null): string {
  const defaultPath = ROUTE_PATHS.HOME
  if (!redirect) return defaultPath

  const normalized = stripAppBase(redirect.startsWith('/') ? redirect : `/${redirect}`)
  if (!normalized.startsWith('/') || normalized.startsWith('//')) return defaultPath
  if (normalized === ROUTE_PATHS.LOGIN) return defaultPath
  return normalized
}

export interface OAuthCallbackParams {
  oauthError: string | null
  accessToken: string | null
  refreshToken: string | null
  redirect: string | null
}

export function parseOAuthCallbackParams(searchParams: URLSearchParams): OAuthCallbackParams {
  return {
    oauthError: searchParams.get('oauth_error'),
    accessToken: searchParams.get('access_token'),
    refreshToken: searchParams.get('refresh_token'),
    redirect: searchParams.get('redirect'),
  }
}

/** 清除 URL 中的 OAuth 回调参数 */
export function stripOAuthCallbackParams(searchParams: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(searchParams)
  next.delete('oauth_error')
  next.delete('access_token')
  next.delete('refresh_token')
  next.delete('token_type')
  return next
}
