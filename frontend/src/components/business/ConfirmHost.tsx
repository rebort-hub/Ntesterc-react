import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertDialog, AlertDialogCancel } from '@ntestercui/AlertDialog'
import { Button } from '@ntestercui/Button'
import { IconAlertSquareRoundedFilled } from '@tabler/icons-react'
import { bindConfirmHandler, type ConfirmOptions } from '@/utils/core/modal'
import { releaseBodyScrollLock } from '@/lib/scroll-lock'

export default function ConfirmHost() {
  const [open, setOpen] = useState(false)
  const [options, setOptions] = useState<ConfirmOptions>({})
  const [loading, setLoading] = useState(false)
  const confirmFlowRef = useRef(false)

  const show = useCallback((next: ConfirmOptions) => {
    setOptions(next)
    setOpen(true)
  }, [])

  useEffect(() => {
    bindConfirmHandler(show)
    return () => bindConfirmHandler(null)
  }, [show])

  const handleConfirm = () => {
    confirmFlowRef.current = true
    setLoading(true)
    setOpen(false)
    releaseBodyScrollLock()

    // 受控模式下 setOpen(false) 不会触发 onOpenChange，必须在此直接执行 onOk
    void Promise.resolve(options.onOk?.()).finally(() => {
      confirmFlowRef.current = false
      setLoading(false)
    })
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setOpen(true)
          return
        }

        setOpen(false)

        if (confirmFlowRef.current) {
          return
        }

        if (loading) return
        releaseBodyScrollLock()
        options.onCancel?.()
      }}
      size="sm"
      title={
        <div className="flex items-center gap-1.5">
          {!options.hideIcon ? (
            <IconAlertSquareRoundedFilled className="text-danger mt-0.5" size={24} />
          ) : null}
          <span>{options.title || '确认'}</span>
        </div>
      }
      description={options.content}
      footer={
        <div className="flex items-center justify-end gap-2 px-3.5 pt-2">
          {!options.hideCancel ? (
            <AlertDialogCancel>
              <Button colors="neutral" variant="light" disabled={loading}>
                {options.cancelText || '取消'}
              </Button>
            </AlertDialogCancel>
          ) : null}
          <Button colors={options.okType === 'danger' ? 'danger' : 'primary'} disabled={loading} onClick={handleConfirm}>
            {loading ? '处理中…' : options.okText || '确定'}
          </Button>
        </div>
      }
    />
  )
}
