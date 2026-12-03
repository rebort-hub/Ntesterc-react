/// <reference types="vite/client" />

declare module '*.svg' {
  const src: string
  export default src
}

declare module '*.png' {
  const src: string
  export default src
}

interface ImportMetaEnv {
  readonly VITE_APP_NAME: string;
  readonly VITE_APP_TITLE: string;
  readonly VITE_APP_ENV: string;
  readonly VITE_VERSION: string;
  readonly VITE_PORT: string;
  readonly VITE_BASE_URL: string;
  readonly VITE_ACCESS_MODE: 'frontend' | 'backend' | 'mixed';
  readonly VITE_APP_BASE_API: string;
  readonly VITE_API_TIMEOUT: string;
  readonly VITE_WITH_CREDENTIALS: string;
  readonly VITE_PROXY_TARGET: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
