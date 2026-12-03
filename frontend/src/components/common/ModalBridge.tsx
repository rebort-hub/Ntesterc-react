import { useEffect } from 'react'

/** Antd ModalBridge 已废弃，保留空壳避免旧引用报错 */
function ModalBridge({ children }: { children?: React.ReactNode }) {
  useEffect(() => {}, [])
  return <>{children}</>
}

export default ModalBridge
