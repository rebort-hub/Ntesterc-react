const HTTP_STATUS_HINTS: Record<number, string> = {
  400: '请求参数错误',
  401: '登录已过期，请重新登录',
  403: '暂无权限访问',
  404: '请求的资源不存在',
  408: '请求超时，请稍后重试',
  429: '请求过于频繁，请稍后再试',
  500: '服务器内部错误，请稍后重试',
  502: '网关错误，请稍后重试',
  503: '服务暂不可用，请稍后重试',
}

function readDetailMessage(detail: any): string {
  if (typeof detail === 'string' && detail.trim()) return detail
  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) => {
        if (typeof item === 'string') return item
        if (item && typeof item === 'object') {
          return item.msg || item.message || item.detail
        }
        return ''
      })
      .filter(Boolean)
    if (messages.length) return messages.join('；')
  }
  return ''
}

/** 从后端/axios 错误中提取可读提示 */
export function extractErrorMessage(error: any, fallback = '操作失败'): string {
  if (!error) return fallback
  if (typeof error === 'string' && error.trim()) return error

  const data = error.response?.data
  if (data && typeof data === 'object') {
    if (typeof data.msg === 'string' && data.msg.trim()) return data.msg
    if (typeof data.message === 'string' && data.message.trim()) return data.message
    const detailMsg = readDetailMessage(data.detail)
    if (detailMsg) return detailMsg
  }

  if (error.message && !/^Request failed with status code \d+$/i.test(error.message)) {
    return error.message
  }

  const status = error.response?.status
  if (status && HTTP_STATUS_HINTS[status]) return HTTP_STATUS_HINTS[status]

  return status ? `请求失败（${status}）` : fallback
}

export default extractErrorMessage
