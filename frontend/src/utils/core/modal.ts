export interface ConfirmOptions {
  title?: React.ReactNode
  content?: React.ReactNode
  okText?: string
  cancelText?: string
  okType?: 'danger' | 'primary'
  hideCancel?: boolean
  hideIcon?: boolean
  onOk?: () => void | Promise<void>
  onCancel?: () => void
}

type ConfirmHandler = (options: ConfirmOptions) => void

let confirmHandler: ConfirmHandler | null = null

/** 由 ConfirmHost 注入 */
export function bindConfirmHandler(handler: ConfirmHandler | null): void {
  confirmHandler = handler
}

/** 命令式确认框（@ntestercui AlertDialog） */
export function confirm(options: ConfirmOptions): void {
  if (confirmHandler) {
    confirmHandler(options)
    return
  }
  const message = [options.title, options.content].filter(Boolean).join('\n')
  if (window.confirm(String(message))) {
    void options.onOk?.()
  } else {
    options.onCancel?.()
  }
}

export default { confirm }
