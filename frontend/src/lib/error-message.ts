const HTTP_STATUS_HINTS: Record<number, string> = {
  400: '请求参数错误',
  401: '登录已过期，请重新登录',
  403: '暂无权限访问',
  404: '请求的资源不存在',
  500: '服务器内部错误，请稍后重试'
};

function readDetailMessage(detail: unknown): string {
  if (typeof detail === 'string' && detail.trim()) return detail;
  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object') {
          const record = item as Record<string, string>;
          return record.msg || record.message || record.detail;
        }
        return '';
      })
      .filter(Boolean);
    if (messages.length) return messages.join('；');
  }
  return '';
}

export function extractErrorMessage(error: unknown, fallback = '操作失败'): string {
  if (!error) return fallback;
  if (typeof error === 'string' && error.trim()) return error;

  const err = error as { response?: { data?: Record<string, unknown>; status?: number }; message?: string };
  const data = err.response?.data;
  if (data && typeof data === 'object') {
    if (typeof data.msg === 'string' && data.msg.trim()) return data.msg;
    if (typeof data.message === 'string' && data.message.trim()) return data.message;
    const detailMsg = readDetailMessage(data.detail);
    if (detailMsg) return detailMsg;
  }

  if (err.message && !/^Request failed with status code \d+$/i.test(err.message)) {
    return err.message;
  }

  const status = err.response?.status;
  if (status && HTTP_STATUS_HINTS[status]) return HTTP_STATUS_HINTS[status];
  return status ? `请求失败（${status}）` : fallback;
}
