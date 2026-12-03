import { toast as sonnerToast } from 'sonner'
import { isAuthFailure } from '@/lib/auth-error'
import { isSessionExpiredHandling } from '@/lib/auth-redirect'
import { extractErrorMessage } from '@/lib/error-message'

const DEFAULT_DURATION = 3000

let lastErrorMessage = ''
let lastErrorAt = 0

function normalizeContent(content: string | Error | unknown): string {
  if (typeof content === 'string') return content
  return extractErrorMessage(content)
}

interface MessageOptions {
  duration?: number
}

/** 全局*/
export const toast = {
  success: (content: string | Error | unknown, options?: MessageOptions) =>
    sonnerToast.success(normalizeContent(content), { duration: options?.duration ?? DEFAULT_DURATION }),
  error: (content: string | Error | unknown, options?: MessageOptions) => {
    if (isSessionExpiredHandling() || isAuthFailure(content)) return
    const message = normalizeContent(content)
    const now = Date.now()
    if (message === lastErrorMessage && now - lastErrorAt < 2000) return
    lastErrorMessage = message
    lastErrorAt = now
    sonnerToast.error(message, { duration: options?.duration ?? DEFAULT_DURATION, id: `error:${message}` })
  },
  warning: (content: string | Error | unknown, options?: MessageOptions) =>
    sonnerToast.warning(normalizeContent(content), { duration: options?.duration ?? DEFAULT_DURATION }),
  info: (content: string | Error | unknown, options?: MessageOptions) =>
    sonnerToast.info(normalizeContent(content), { duration: options?.duration ?? DEFAULT_DURATION }),
  loading: (content: string | Error | unknown, options?: MessageOptions) =>
    sonnerToast.loading(normalizeContent(content), { duration: options?.duration ?? DEFAULT_DURATION }),
  dismiss: (id?: string | number) => sonnerToast.dismiss(id),
  destroy: (id?: string | number) => sonnerToast.dismiss(id),
}

export function showSuccess(msg: string | Error | unknown, show = true): void {
  if (show) toast.success(msg)
}


export function showError(error: string | Error | unknown, show = true): void {
  if (!show) return
  toast.error(error)
}

export default toast
