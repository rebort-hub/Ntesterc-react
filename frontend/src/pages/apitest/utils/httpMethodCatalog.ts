/** Apifox 风格：常用 + WebDAV / 扩展方法；色调用于下拉与工具栏 */

export const HTTP_METHODS_ALL: string[] = [
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'OPTIONS',
  'HEAD',
  'TRACE',
  'CONNECT',
  'COPY',
  'LINK',
  'UNLINK',
  'PURGE',
  'LOCK',
  'UNLOCK',
  'MKCOL',
  'MOVE',
  'PROPFIND',
  'PROPPATCH',
  'SEARCH',
  'REPORT',
  'MKCALENDAR',
  'VIEW',
  'ARCHIVE',
  'QUERY',
  'NOTIFY',
  'SUBSCRIBE',
  'M-SEARCH',
  'BIND',
  'REBIND',
  'UNBIND',
  'SOURCE',
  'PRIORITY',
  'ACL',
  'BASELINE-CONTROL',
  'MERGE',
  'CHECKOUT',
  'CHECKIN',
  'UNCHECKOUT',
  'VERSION-CONTROL',
  'UPDATE',
  'LABEL',
  'ORDERPATCH',
]

const SET = (xs: string[]) => new Set(xs.map((x) => x.toUpperCase()))

const GREEN = SET(['GET'])
const ORANGE = SET(['POST'])
const BLUE = SET(['PUT', 'COPY', 'MOVE', 'PROPFIND', 'REPORT', 'SEARCH', 'CHECKOUT', 'CHECKIN', 'ORDERPATCH'])
const RED = SET(['DELETE', 'UNLINK', 'PURGE'])
const PURPLE = SET([
  'PATCH',
  'MKCOL',
  'PROPPATCH',
  'LOCK',
  'UNLOCK',
  'MKCALENDAR',
  'ACL',
  'BASELINE-CONTROL',
  'MERGE',
  'VERSION-CONTROL',
  'UPDATE',
  'LABEL',
  'BIND',
  'REBIND',
  'UNBIND',
])
const CYAN = SET(['OPTIONS', 'HEAD', 'TRACE', 'M-SEARCH', 'NOTIFY', 'SUBSCRIBE', 'VIEW', 'QUERY', 'PRIORITY', 'SOURCE'])
const AMBER = SET(['CONNECT'])
const TEAL = SET(['ARCHIVE', 'UNCHECKOUT'])

export function methodToneClass(method: string): string {
  const m = String(method || 'GET')
    .trim()
    .toUpperCase()
  if (GREEN.has(m)) return 'tone-get'
  if (ORANGE.has(m)) return 'tone-post'
  if (BLUE.has(m)) return 'tone-put'
  if (RED.has(m)) return 'tone-delete'
  if (PURPLE.has(m)) return 'tone-patch'
  if (CYAN.has(m)) return 'tone-head'
  if (AMBER.has(m)) return 'tone-connect'
  if (TEAL.has(m)) return 'tone-teal'
  return 'tone-default'
}
