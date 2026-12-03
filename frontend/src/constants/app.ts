export const APP_NAME = 'Ntesterc'
export const APP_TITLE = 'Ntesterc企业平台'
export const APP_VERSION = 'v1.0.0'

export const STORAGE_KEYS = {
  TOKEN: 'n_tester_token',
  REFRESH_TOKEN: 'n_tester_refresh_token',
  USER_INFO: 'n_tester_user_info',
  THEME: 'n_tester_theme',
  LOCALE: 'n_tester_locale',
  REMEMBER: 'n_tester_remember',
  TABLE: 'n_tester_table',
  NOTICE_READ: 'n_tester_notice_read',
} as const

export const HTTP_STATUS = {
  OK: 200,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  SERVER_ERROR: 500,
} as const

export const ROUTE_PATHS = {
  LOGIN: '/login',
  HOME: '/home',
  DASHBOARD: '/dashboard',
  SETTINGS: '/settings',
  AI_PROVIDER: '/ai/models',
  NOT_FOUND: '/404',
} as const
