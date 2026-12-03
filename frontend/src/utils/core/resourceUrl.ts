import config from '@/config';

const API_PREFIX = (config.apiBaseUrl || '/api/v1').replace(/\/$/, '');

function toBackendStaticPath(pathname: string): string {
  if (pathname.startsWith(`${API_PREFIX}/static/`)) {
    return pathname;
  }
  if (pathname.startsWith('/static/')) {
    return `${API_PREFIX}${pathname}`;
  }
  return pathname;
}

/**
 * 将后端返回的资源地址转为当前环境可访问的路径。
 * 本地 static 资源补全 /api/v1 前缀；云存储等外链保持原样。
 */
export function resolveResourceUrl(url?: string): string {
  if (!url?.trim()) return '';

  const value = url.trim();

  if (/^https?:\/\//i.test(value)) {
    try {
      const pathname = new URL(value).pathname;
      const staticPath = toBackendStaticPath(pathname);
      if (staticPath !== pathname) {
        return staticPath;
      }
      return value;
    } catch {
      return '';
    }
  }

  return toBackendStaticPath(value.startsWith('/') ? value : `/${value}`);
}

export default resolveResourceUrl;
