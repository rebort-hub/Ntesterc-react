import { useCallback, useState } from 'react'
import Cropper from 'react-easy-crop'
import type { Area } from 'react-easy-crop'
import { Dialog } from '@ntestercui/Dialog'
import { Button } from '@ntestercui/Button'
import { getCroppedAvatarFile } from '@/utils/core/cropImage'
import './AvatarCropDialog.css'

interface AvatarCropDialogProps {
  open: boolean
  imageSrc: string
  onClose: () => void
  onConfirm: (file: File) => void | Promise<void>
}

export default function AvatarCropDialog({ open, imageSrc, onClose, onConfirm }: AvatarCropDialogProps) {
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const handleCropComplete = useCallback((_area: Area, areaPixels: Area) => {
    setCroppedAreaPixels(areaPixels)
  }, [])

  const handleConfirm = async () => {
    if (!imageSrc || !croppedAreaPixels) return
    setSubmitting(true)
    try {
      const file = await getCroppedAvatarFile(imageSrc, croppedAreaPixels)
      await onConfirm(file)
      onClose()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title="裁剪头像"
      description="拖动和缩放图片，选择头像显示区域"
      size="md"
      hideFooter
      className="avatar-crop-dialog"
    >
      <div className="avatar-crop-dialog__body">
        <div className="avatar-crop-dialog__preview">
          <Cropper
            image={imageSrc}
            crop={crop}
            zoom={zoom}
            aspect={1}
            cropShape="round"
            showGrid={false}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={handleCropComplete}
          />
        </div>
        <div className="avatar-crop-dialog__zoom">
          <span className="avatar-crop-dialog__zoom-label">缩放</span>
          <input
            type="range"
            min={1}
            max={3}
            step={0.05}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
          />
        </div>
        <div className="avatar-crop-dialog__footer">
          <Button type="button" variant="light" colors="neutral" onClick={onClose}>
            取消
          </Button>
          <Button type="button" disabled={submitting || !croppedAreaPixels} onClick={() => void handleConfirm()}>
            {submitting ? '上传中…' : '确认裁剪'}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
