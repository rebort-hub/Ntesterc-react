import { useState } from 'react'
import {
  IconDownload,
  IconFile,
  IconFileText,
  IconFileZip,
  IconPhoto,
  IconPlayerPlay,
  IconVideo,
  IconX,
} from '@tabler/icons-react'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import { Button } from '@ntestercui/Button'
import type { CommentAttachment } from '@/api/comment'
import {
  formatFileSize,
  getAttachmentExt,
  isImageAttachment,
  isVideoAttachment,
  resolveAttachmentUrl,
} from './utils'

type Props = {
  items: CommentAttachment[]
  editable?: boolean
  onRemove?: (index: number) => void
}

type PreviewState = { file: CommentAttachment; kind: 'image' | 'video' } | null

function fileIcon(file: CommentAttachment) {
  const ext = getAttachmentExt(file)
  if (isVideoAttachment(file)) return IconVideo
  if (['.zip', '.rar', '.7z', '.tar', '.gz'].includes(ext)) return IconFileZip
  if (['.txt', '.md', '.doc', '.docx', '.pdf', '.xls', '.xlsx', '.csv'].includes(ext)) return IconFileText
  if (isImageAttachment(file)) return IconPhoto
  return IconFile
}

export default function AttachmentThumbs({ items, editable, onRemove }: Props) {
  const [preview, setPreview] = useState<PreviewState>(null)

  if (!items.length) return null

  return (
    <>
      <div className="comment-attach-grid">
        {items.map((file, index) => {
          const url = resolveAttachmentUrl(file)
          const image = isImageAttachment(file)
          const video = isVideoAttachment(file)
          const Icon = fileIcon(file)
          const sizeLabel = formatFileSize(file.size)

          return (
            <div key={`${file.url}-${index}`} className="comment-attach-item group">
              {image ? (
                <button
                  type="button"
                  className="comment-attach-thumb"
                  onClick={() => setPreview({ file, kind: 'image' })}
                  title={file.origin_name}
                >
                  <img src={url} alt={file.origin_name} loading="lazy" />
                </button>
              ) : video ? (
                <button
                  type="button"
                  className="comment-attach-thumb is-video"
                  onClick={() => setPreview({ file, kind: 'video' })}
                  title={`播放 ${file.origin_name}`}
                >
                  <video src={url} muted preload="metadata" className="comment-attach-video-cover" />
                  <span className="comment-attach-play">
                    <IconPlayerPlay size={16} />
                  </span>
                </button>
              ) : (
                <a
                  className="comment-attach-file"
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  title={file.origin_name}
                >
                  <Icon size={18} stroke={1.5} />
                  <span className="comment-attach-name">{file.origin_name}</span>
                  {sizeLabel ? <span className="comment-attach-size">{sizeLabel}</span> : null}
                </a>
              )}

              {editable ? (
                <button
                  type="button"
                  className="comment-attach-remove"
                  onClick={() => onRemove?.(index)}
                  aria-label="移除附件"
                >
                  <IconX size={12} />
                </button>
              ) : image || video ? (
                <a
                  className="comment-attach-dl opacity-0 transition-opacity group-hover:opacity-100"
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  download={file.origin_name}
                  title="下载"
                >
                  <IconDownload size={12} />
                </a>
              ) : null}
            </div>
          )
        })}
      </div>

      <Dialog
        open={!!preview}
        onOpenChange={(open) => {
          if (!open) setPreview(null)
        }}
        size="lg"
        title={preview?.file.origin_name || (preview?.kind === 'video' ? '视频播放' : '图片预览')}
        hideFooter
        footer={
          <div className="flex justify-end gap-2 px-3.5 pt-3">
            {preview ? (
              <a
                href={resolveAttachmentUrl(preview.file)}
                target="_blank"
                rel="noreferrer"
                download={preview.file.origin_name}
              >
                <Button colors="neutral" variant="light">
                  下载
                </Button>
              </a>
            ) : null}
            <DialogClose>
              <Button colors="neutral" variant="light">
                关闭
              </Button>
            </DialogClose>
          </div>
        }
      >
        {preview?.kind === 'image' ? (
          <div className="flex max-h-[70vh] items-center justify-center overflow-auto bg-muted/30 p-2">
            <img
              src={resolveAttachmentUrl(preview.file)}
              alt={preview.file.origin_name}
              className="max-h-[66vh] max-w-full object-contain"
            />
          </div>
        ) : null}
        {preview?.kind === 'video' ? (
          <div className="flex max-h-[75vh] items-center justify-center bg-black/90 p-2">
            <video
              key={resolveAttachmentUrl(preview.file)}
              src={resolveAttachmentUrl(preview.file)}
              controls
              autoPlay
              className="max-h-[70vh] w-full max-w-full"
            />
          </div>
        ) : null}
      </Dialog>
    </>
  )
}
