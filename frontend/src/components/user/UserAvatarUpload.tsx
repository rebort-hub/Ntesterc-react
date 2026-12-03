import { useRef, useState } from 'react'
import { IconCamera, IconLoader2 } from '@tabler/icons-react'
import { Avatar } from '@/components/ntestercui/Avatar'
import { resolveUserAvatar } from '@/utils/modules/system/userAvatar'
import { uploadAvatarFile } from '@/utils/modules/system/uploadUserAvatar'
import { readFileAsDataUrl } from '@/utils/core/cropImage'
import { cn } from '@/lib/utils'
import AvatarCropDialog from './AvatarCropDialog'
import './UserAvatarUpload.css'

interface UserAvatarUploadProps {
  /** 当前头像 URL，空则展示默认头像 */
  value?: string
  /** 头像上传成功后的回调 */
  onChange?: (url: string) => void
  /** 自定义上传*/
  onUpload?: (file: File) => Promise<string>
  /** 展示尺寸（像素） */
  size?: number
  /** 是否禁用上传 */
  disabled?: boolean
  /** 占位（无头像时显示首字） */
  fallbackText?: string
}

export default function UserAvatarUpload({
  value,
  onChange,
  onUpload,
  size = 64,
  disabled = false,
  fallbackText = '',
}: UserAvatarUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [previewUrl, setPreviewUrl] = useState('')
  const [cropOpen, setCropOpen] = useState(false)
  const [cropSrc, setCropSrc] = useState('')

  async function uploadCroppedFile(file: File) {
    const localPreview = URL.createObjectURL(file)
    setPreviewUrl(localPreview)
    setUploading(true)
    try {
      const uploadFn = onUpload ?? uploadAvatarFile
      const url = await uploadFn(file)
      onChange?.(url)
    } finally {
      URL.revokeObjectURL(localPreview)
      setPreviewUrl('')
      setUploading(false)
    }
  }

  async function handleFileSelect(file: File) {
    const dataUrl = await readFileAsDataUrl(file)
    setCropSrc(dataUrl)
    setCropOpen(true)
  }

  const displaySrc = previewUrl || resolveUserAvatar(value)

  return (
    <>
      <button
        type="button"
        className={cn('user-avatar-upload', disabled && 'user-avatar-upload--disabled')}
        style={{ width: size, height: size }}
        disabled={disabled || uploading}
        onClick={() => inputRef.current?.click()}
      >
        <Avatar
          key={value || previewUrl || 'default'}
          src={displaySrc}
          className="user-avatar-upload-image !size-full shrink-0"
          fallback={fallbackText.slice(0, 1)}
        />
        {!disabled ? (
          <div className="user-avatar-upload-mask">
            {uploading ? <IconLoader2 size={16} className="animate-spin" /> : <IconCamera size={16} />}
          </div>
        ) : null}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        disabled={disabled || uploading}
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) void handleFileSelect(file)
          e.target.value = ''
        }}
      />
      <AvatarCropDialog
        open={cropOpen}
        imageSrc={cropSrc}
        onClose={() => {
          setCropOpen(false)
          setCropSrc('')
        }}
        onConfirm={uploadCroppedFile}
      />
    </>
  )
}
