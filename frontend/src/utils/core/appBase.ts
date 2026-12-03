/** Vite `base` */
export function getViteBaseUrl(): string {
  const base = import.meta.env.BASE_URL || '/'
  if (base === '/') return '/'
  return base.endsWith('/') ? base : `${base}/`
}

/**
 * React Router basename。
 * 例：`/web/` → `/web`
 */
export function getRouterBasename(): string | undefined {
  const base = getViteBaseUrl().replace(/\/+$/, '')
  return base && base !== '/' ? base : undefined
}

/**
 * 构建 Hash 路由地址
 * 例：`/web/#/dashboard` 或 `http://host/web/#/login`
 */
export function buildAppHashUrl(
  path: string,
  options?: { absolute?: boolean },
): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const base = getViteBaseUrl()
  const relative = `${base}#${normalizedPath}`
  if (options?.absolute) {
    return `${window.location.origin}${relative}`
  }
  return relative
}

/** 从 pathname 中剥离部署前缀（Hash 模式下通常已是 `/dashboard` 等形式） */
export function stripAppBase(pathname: string): string {
  const base = getViteBaseUrl()
  if (base === '/') return pathname
  const basename = base.replace(/\/+$/, '')
  if (pathname === basename) return '/'
  if (pathname.startsWith(`${basename}/`)) {
    return pathname.slice(basename.length) || '/'
  }
  return pathname
}

/** 构建 Browser 路由绝对地址（含部署 base 前缀） */
export function buildAbsoluteAppUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const base = getViteBaseUrl()
  if (base === '/') {
    return `${window.location.origin}${normalizedPath}`
  }
  const basePath = base.replace(/\/$/, '')
  return `${window.location.origin}${basePath}${normalizedPath}`
}

/** 读取当前 Hash 路由路径（不含 `#`，含 query） */
export function getCurrentHashRoute(): string {
  const hash = window.location.hash.replace(/^#/, '')
  return hash.startsWith('/') ? hash : hash ? `/${hash}` : '/'
}
