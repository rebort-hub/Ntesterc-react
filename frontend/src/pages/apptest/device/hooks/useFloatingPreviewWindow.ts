import { useCallback, useEffect, useRef, useState } from 'react'

export const FLOAT_ZOOM_LEVELS = [0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 3.5, 4] as const

const MIN_W = 360
const MIN_H = 280

interface UseFloatingPreviewWindowOptions {
  open: boolean
  defaultSize?: { w: number; h: number }
  defaultZoomIndex?: number
}

export function useFloatingPreviewWindow({
  open,
  defaultSize = { w: 820, h: 620 },
  defaultZoomIndex = 3,
}: UseFloatingPreviewWindowOptions) {
  const [pos, setPos] = useState({ x: 80, y: 72 })
  const [size, setSize] = useState(defaultSize)
  const [minimized, setMinimized] = useState(false)
  const [zoomIndex, setZoomIndex] = useState(defaultZoomIndex)
  const [fitMode, setFitMode] = useState(true)
  const dragRef = useRef<{ startX: number; startY: number; originX: number; originY: number } | null>(null)
  const resizeRef = useRef<{ startX: number; startY: number; originW: number; originH: number } | null>(null)

  useEffect(() => {
    if (!open) return
    const vw = window.innerWidth
    const vh = window.innerHeight
    setPos({
      x: Math.max(24, Math.round((vw - defaultSize.w) / 2)),
      y: Math.max(48, Math.round((vh - defaultSize.h) / 2)),
    })
    setMinimized(false)
  }, [open, defaultSize.w, defaultSize.h])

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (dragRef.current) {
        const d = dragRef.current
        setPos({
          x: Math.max(0, d.originX + (e.clientX - d.startX)),
          y: Math.max(0, d.originY + (e.clientY - d.startY)),
        })
      }
      if (resizeRef.current) {
        const r = resizeRef.current
        setSize({
          w: Math.max(MIN_W, r.originW + (e.clientX - r.startX)),
          h: Math.max(MIN_H, r.originH + (e.clientY - r.startY)),
        })
        setFitMode(false)
      }
    }
    const onUp = () => {
      dragRef.current = null
      resizeRef.current = null
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
  }, [])

  const zoomIn = useCallback(() => {
    setFitMode(false)
    setZoomIndex((i) => Math.min(FLOAT_ZOOM_LEVELS.length - 1, i + 1))
  }, [])

  const zoomOut = useCallback(() => {
    setFitMode(false)
    setZoomIndex((i) => Math.max(0, i - 1))
  }, [])

  const zoomFit = useCallback(() => {
    setFitMode(true)
    setZoomIndex(defaultZoomIndex)
  }, [defaultZoomIndex])

  const startDrag = useCallback(
    (clientX: number, clientY: number) => {
      dragRef.current = {
        startX: clientX,
        startY: clientY,
        originX: pos.x,
        originY: pos.y,
      }
    },
    [pos.x, pos.y],
  )

  const startResize = useCallback(
    (clientX: number, clientY: number) => {
      resizeRef.current = {
        startX: clientX,
        startY: clientY,
        originW: size.w,
        originH: size.h,
      }
    },
    [size.h, size.w],
  )

  const zoom = FLOAT_ZOOM_LEVELS[zoomIndex]

  return {
    pos,
    size,
    minimized,
    setMinimized,
    fitMode,
    zoom,
    zoomIn,
    zoomOut,
    zoomFit,
    startDrag,
    startResize,
  }
}
