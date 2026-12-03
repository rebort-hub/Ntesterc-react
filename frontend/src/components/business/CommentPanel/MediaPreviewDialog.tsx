import { Dialog, DialogClose } from '@ntestercui/Dialog'
import { Button } from '@ntestercui/Button'

export type MediaPreview = {
  kind: 'image' | 'video'
  src: string
  title?: string
} | null

type Props = {
  preview: MediaPreview
  onClose: () => void
}

export default function MediaPreviewDialog({ preview, onClose }: Props) {
  return (
    <Dialog
      open={!!preview}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      size="lg"
      title={preview?.title || (preview?.kind === 'video' ? '视频播放' : '图片预览')}
      hideFooter
      footer={
        <div className="flex justify-end gap-2 px-3.5 pt-3">
          {preview?.src ? (
            <a href={preview.src} target="_blank" rel="noreferrer">
              <Button colors="neutral" variant="light">
                新窗口打开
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
          <img src={preview.src} alt={preview.title || '图片预览'} className="max-h-[66vh] max-w-full object-contain" />
        </div>
      ) : null}
      {preview?.kind === 'video' ? (
        <div className="flex max-h-[75vh] items-center justify-center bg-black/90 p-2">
          <video key={preview.src} src={preview.src} controls autoPlay className="max-h-[70vh] w-full max-w-full" />
        </div>
      ) : null}
    </Dialog>
  )
}
