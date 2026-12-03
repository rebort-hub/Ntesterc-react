import { useCallback, useRef, useState } from 'react'
import type { PreviewPointerEvent } from '../components/AgentPreviewPanel'

interface UsePreviewPointerMapOptions {
  viewportWidth?: number | null
  viewportHeight?: number | null
  onPointer?: (event: PreviewPointerEvent) => void
}

export function usePreviewPointerMap({
  viewportWidth,
  viewportHeight,
  onPointer,
}: UsePreviewPointerMapOptions) {
  const imgRef = useRef<HTMLImageElement>(null)
  const [naturalSize, setNaturalSize] = useState({ w: 0, h: 0 })

  const mapClick = useCallback(
    (clientX: number, clientY: number) => {
      const img = imgRef.current
      if (!img || !onPointer) return
      const rect = img.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return
      const relX = (clientX - rect.left) / rect.width
      const relY = (clientY - rect.top) / rect.height
      if (relX < 0 || relX > 1 || relY < 0 || relY > 1) return
      const vw = viewportWidth || naturalSize.w || rect.width
      const vh = viewportHeight || naturalSize.h || rect.height
      onPointer({
        x: Math.round(relX * vw),
        y: Math.round(relY * vh),
        viewportWidth: vw,
        viewportHeight: vh,
      })
    },
    [naturalSize.h, naturalSize.w, onPointer, viewportHeight, viewportWidth],
  )

  const onImageLoad = useCallback((el: HTMLImageElement) => {
    setNaturalSize({ w: el.naturalWidth || 0, h: el.naturalHeight || 0 })
  }, [])

  return { imgRef, mapClick, onImageLoad, naturalSize }
}
