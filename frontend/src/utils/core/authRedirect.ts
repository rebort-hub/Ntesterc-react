import { clearAuth } from '@/utils/core/auth'
import { ROUTE_PATHS } from '@/constants/app'
import { buildAppHashUrl, getCurrentHashRoute } from '@/utils/core/appBase'
import { confirm } from '@/utils/core/modal'

type NavigateFn = (
  to: string,
  options?: { replace?: boolean },
) => void

let authNavigate: NavigateFn | null = null
let sessionExpiredHandling = false

/** 在 Router 挂载后注册，供 axios 等无 Router 上下文场景跳转登录页 */
export function registerAuthNavigate(navigate: NavigateFn) {
  authNavigate = navigate
}

function navigateToLogin(fromPath?: string) {
  const current = fromPath ?? getCurrentHashRoute()
  const loginPath =
    current && current !== '/' && current !== ROUTE_PATHS.LOGIN
      ? `${ROUTE_PATHS.LOGIN}?redirect=${encodeURIComponent(current)}`
      : ROUTE_PATHS.LOGIN

  if (authNavigate) {
    authNavigate(loginPath, { replace: true })
    return
  }

  window.location.assign(buildAppHashUrl(loginPath, { absolute: true }))
}

/**
 * 认证失效时弹窗提示，用户确认后再跳转登录页
 */
export function redirectToLogin(fromPath?: string) {
  if (sessionExpiredHandling) return
  sessionExpiredHandling = true
  clearAuth()

  confirm({
    title: '提示',
    content: '登录过期，请重新登录',
    okText: '确认',
    hideCancel: true,
    hideIcon: true,
    onOk: () => {
      navigateToLogin(fromPath)
    },
    onCancel: () => {
      sessionExpiredHandling = false
    },
  })
}
