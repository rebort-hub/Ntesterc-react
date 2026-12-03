import { useLayoutEffect, useRef, useState } from 'react'
import hljs from 'highlight.js'
import 'highlight.js/styles/github.css'
import { cn } from '@/lib/utils'
import '@/components/common/WangEditor/view.css'
import { resolveCommentHtml } from './utils'
import MediaPreviewDialog, { type MediaPreview } from './MediaPreviewDialog'

type Props = {
  html?: string | null
  className?: string
}

function mediaSrc(node: HTMLImageElement | HTMLVideoElement) {
  if (node instanceof HTMLVideoElement) {
    const source = node.querySelector('source')
    return node.currentSrc || node.getAttribute('src') || source?.getAttribute('src') || source?.src || ''
  }
  return node.currentSrc || node.getAttribute('src') || node.src || ''
}

export default function RichHtml({ html, className }: Props) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [preview, setPreview] = useState<MediaPreview>(null)
  const content = resolveCommentHtml(html)

  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    root.querySelectorAll('pre code').forEach((block) => {
      if (!(block instanceof HTMLElement)) return
      if (block.dataset.highlighted) return
      hljs.highlightElement(block)
    })
  }, [content])

  if (!content) return null

  return (
    <>
      <div
        ref={rootRef}
        className={cn('wang-html', className)}
        dangerouslySetInnerHTML={{ __html: content }}
        onClick={(event) => {
          const target = event.target
          if (!(target instanceof Element)) return
          const image = target.closest('img')
          const video =
            target.closest('video') ||
            target.closest('[data-w-e-type="video"]')?.querySelector('video') ||
            null
          const media = image instanceof HTMLImageElement ? image : video
          if (!(media instanceof HTMLImageElement || media instanceof HTMLVideoElement)) return
          const src = mediaSrc(media)
          if (!src) return
          event.preventDefault()
          event.stopPropagation()
          if (media instanceof HTMLVideoElement) media.pause()
          setPreview({
            kind: media instanceof HTMLVideoElement ? 'video' : 'image',
            src,
            title: media instanceof HTMLImageElement ? media.alt || '图片预览' : '视频播放',
          })
        }}
      />
      <MediaPreviewDialog preview={preview} onClose={() => setPreview(null)} />
    </>
  )
}
