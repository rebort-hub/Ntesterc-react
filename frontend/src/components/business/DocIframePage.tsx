import { useState } from 'react'
import { LoadingOverlay } from '@/components/common/LoadingSpinner'
import config from '@/config'
import { cn } from '@/lib/utils'

interface DocIframePageProps {
  docPath: string
  title: string
  className?: string
}

/** API 文档 iframe 容器 */
export default function DocIframePage({ docPath, title, className }: DocIframePageProps) {
  const [loading, setLoading] = useState(true)
  const src = `${config.apiBaseUrl}${docPath}`

  return (
    <div className={cn('relative h-[calc(100vh-8rem)] min-h-120 overflow-hidden rounded-lg border border-line', className)}>
      {loading ? <LoadingOverlay className="bg-background/70" /> : null}
      <iframe title={title} src={src} className="size-full border-0" onLoad={() => setLoading(false)} />
    </div>
  )
}
