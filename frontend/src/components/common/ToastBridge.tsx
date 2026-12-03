import { useEffect } from 'react'

/** Antd ToastBridge 已废弃，保留空壳避免旧引用报错 */
function ToastBridge({ children }: { children?: React.ReactNode }) {
  useEffect(() => {}, [])
  return <>{children}</>
}

export default ToastBridge
