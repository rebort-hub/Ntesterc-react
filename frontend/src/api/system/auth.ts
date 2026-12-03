import type { BackendCaptcha, BackendLoginToken } from '@/api/adapters/auth'
import { mapBackendCaptcha, mapBackendLoginToken } from '@/api/adapters/auth'
import { setToken, getToken } from '@/lib/auth'
import { STORAGE_KEYS } from '@/constants/app'
import storage from '@/lib/storage'
import { request } from '@/api/request'
import { NO_AUTH_HEADER } from '@/api/shared/invoke'
import { fetchGetCurrentUserInfo, fetchRegisterUser } from './user'

export type OAuthProvider = 'wechat' | 'qq' | 'github' | 'gitee'

interface LoginBody {
  username?: string
  password?: string
  captcha_key?: string
  captcha?: string
  login_type?: string
}

function buildLoginBody(data: LoginBody = {}): URLSearchParams {
  const params = new URLSearchParams()
  params.append('username', data.username ?? '')
  params.append('password', data.password ?? '')
  params.append('grant_type', 'password')
  params.append('login_type', data.login_type || 'PC端')
  if (data.captcha_key) params.append('captcha_key', data.captcha_key)
  if (data.captcha) params.append('captcha', data.captcha)
  return params
}

const CAPTCHA_DISABLED = {
  enable: false,
  img_base: '',
  key: '',
}

/** 用户登录 */
export async function fetchLogin(body: LoginBody) {
  const data = await request<BackendLoginToken>({
    method: 'post',
    url: '/system/auth/login',
    data: buildLoginBody(body),
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      ...NO_AUTH_HEADER,
    },
  })

  return mapBackendLoginToken(data)
}

/** 刷新 Token */
export async function fetchRefreshToken(body: { refresh_token: string }) {
  const data = await request<BackendLoginToken>({
    method: 'post',
    url: '/system/auth/token/refresh',
    data: body,
  })

  return mapBackendLoginToken(data)
}

/** 获取验证码 */
export async function fetchGetCaptcha() {
  try {
    const data = await request<BackendCaptcha>({
      method: 'get',
      url: '/system/auth/captcha/get',
      headers: NO_AUTH_HEADER,
      skipErrorToast: true,
    })

    return mapBackendCaptcha(data)
  } catch {
    return CAPTCHA_DISABLED
  }
}

/** 退出登录 */
export function fetchLogout(body?: unknown) {
  return request({
    method: 'post',
    url: '/system/auth/logout',
    data: body ?? { token: getToken() },
  })
}

/** 获取自动登录用户列表 */
export function fetchGetAutoLoginUsers() {
  return request({ 
    method: 'get', 
    url: '/system/auth/auto-login/users', 
    headers: NO_AUTH_HEADER 
  })
}

/** 获取自动登录 Token */
export function fetchGetAutoLoginToken(userId: unknown) {
  return request({
    method: 'post',
    url: '/system/auth/auto-login/token',
    params: { user_id: userId },
    headers: NO_AUTH_HEADER,
  })
}

/** 自动登录 */
export function fetchAutoLogin(token: string) {
  return request({
    method: 'post',
    url: '/system/auth/auto-login',
    params: { token },
    headers: NO_AUTH_HEADER,
  })
}

/** OAuth 登录跳转地址 */
export function getOAuthLoginUrl(provider: OAuthProvider) {
  const apiBase =
    import.meta.env.DEV && import.meta.env.VITE_HTTP_PROXY === 'Y'
      ? `${window.location.origin}/proxy-default`
      : (import.meta.env.VITE_SERVICE_BASE_URL || '').replace(/\/$/, '')

  const redirectUri =
    `${window.location.origin}${import.meta.env.VITE_BASE_URL || '/'}`.replace(/\/$/, '') + '/login'

  return `${apiBase}/system/auth/oauth/${provider}/login?redirect_uri=${encodeURIComponent(redirectUri)}`
}

/** 忘记密码 - 校验邮箱是否绑定用户 */
export function fetchForgetPasswordCheckEmail(email: string) {
  return request<{ email: string; username: string; bound: boolean }>({
    method: 'post',
    url: '/system/auth/forget-password/email/check',
    data: { email },
    headers: NO_AUTH_HEADER,
  })
}

/** 忘记密码 - 发送邮箱验证码 */
export function fetchForgetPasswordSendCode(email: string) {
  return request<{ email: string; expire_seconds: number; resend_interval_seconds: number }>({
    method: 'post',
    url: '/system/auth/forget-password/code/send',
    data: { email },
    headers: NO_AUTH_HEADER,
  })
}

/** 忘记密码 - 校验邮箱验证码 */
export function fetchForgetPasswordVerifyCode(email: string, code: string) {
  return request<{ reset_token: string; expire_seconds: number }>({
    method: 'post',
    url: '/system/auth/forget-password/code/verify',
    data: { email, code },
    headers: NO_AUTH_HEADER,
  })
}

/** 忘记密码 - 重置密码 */
export function fetchForgetPasswordReset(data: {
  reset_token: string
  new_password: string
  confirm_password: string
}) {
  return request<{ username: string }>({
    method: 'post',
    url: '/system/auth/forget-password/reset',
    data,
    headers: NO_AUTH_HEADER,
  })
}

const AuthAPI = {
  login: fetchLogin,
  refreshToken: fetchRefreshToken,
  getCaptcha: fetchGetCaptcha,
  logout: fetchLogout,
  getAutoLoginUsers: fetchGetAutoLoginUsers,
  getAutoLoginToken: fetchGetAutoLoginToken,
  autoLogin: fetchAutoLogin,
}

export default AuthAPI

export const loginApi = async (data: LoginBody) => {
  const res = await fetchLogin({
    username: data.username,
    password: data.password,
    captcha_key: data.captcha_key,
    captcha: data.captcha,
    login_type: data.login_type || 'PC端',
  })

  if (res?.access_token) setToken(res.access_token)
  if (res?.refresh_token) storage.set(STORAGE_KEYS.REFRESH_TOKEN, res.refresh_token)
  return res
}

export const logoutApi = fetchLogout
export const getCaptchaApi = fetchGetCaptcha
export const refreshTokenApi = fetchRefreshToken
export const getAutoLoginUsersApi = fetchGetAutoLoginUsers
export const getAutoLoginTokenApi = fetchGetAutoLoginToken
export const autoLoginApi = fetchAutoLogin
export const registerApi = fetchRegisterUser
export const forgetPasswordCheckEmailApi = fetchForgetPasswordCheckEmail
export const forgetPasswordSendCodeApi = fetchForgetPasswordSendCode
export const forgetPasswordVerifyCodeApi = fetchForgetPasswordVerifyCode
export const forgetPasswordResetApi = fetchForgetPasswordReset
export const getUserInfoApi = fetchGetCurrentUserInfo
