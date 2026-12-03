const config = {
  appName: import.meta.env.VITE_APP_NAME || 'Ntesterc',
  appTitle: import.meta.env.VITE_APP_TITLE || 'Ntesterc企业平台',
  appEnv: import.meta.env.VITE_APP_ENV || 'development',
  version: import.meta.env.VITE_VERSION || '1.0.0',
  apiBaseUrl: import.meta.env.VITE_APP_BASE_API || '/api/v1',
  apiTimeout: Number(import.meta.env.VITE_API_TIMEOUT) || 30000,
  withCredentials: import.meta.env.VITE_WITH_CREDENTIALS === 'true',
  proxyTarget: import.meta.env.VITE_PROXY_TARGET || 'http://127.0.0.1:8001',
  saasSecretKey: import.meta.env.VITE_SAAS_SECRET_KEY || 'ntesterc-saas-secret'
} as const;

export default config;
