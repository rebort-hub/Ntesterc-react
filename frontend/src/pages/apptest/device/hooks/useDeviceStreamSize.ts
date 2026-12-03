import { useEffect, useRef, useState, type RefObject } from 'react'
import type { AppAutoDevice } from '@/api/apptest/types'

export function parseDisplaySize(
  device: AppAutoDevice | null,
  resolution?: string,
): { w: number; h: number } {
  if (resolution) {
    const [w, h] = resolution.split(/[x×*]/i).map((v) => Number(v.trim()))
    if (w > 0 && h > 0) return { w, h }
  }
  const display = device?.device_info?.display
  if (typeof display === 'string') {
    const [w, h] = display.split(/[x×*]/i).map((v) => Number(v.trim()))
    if (w > 0 && h > 0) return { w, h }
  }
  return { w: 1080, h: 1920 }
}


export function normalizePortraitShellSize(
  device: AppAutoDevice | null,
  resolution?: string,
): { w: number; h: number } {
  const { w, h } = parseDisplaySize(device, resolution)
  if (w <= 0 || h <= 0) return { w: 1080, h: 1920 }
  if (w > h) return { w: h, h: w }
  return { w, h }
}

function readStreamDimensions(
  streamMode: string,
  h264Decoder: string,
  videoRef: RefObject<HTMLVideoElement | null>,
  canvasRef: RefObject<HTMLCanvasElement | null>,
): { w: number; h: number } | null {
  if (streamMode === 'h264') {
    if (h264Decoder === 'mse' && videoRef.current) {
      const w = videoRef.current.videoWidth
      const h = videoRef.current.videoHeight
      if (w > 0 && h > 0) return { w, h }
    }
    if (canvasRef.current) {
      const w = canvasRef.current.width
      const h = canvasRef.current.height
      if (w > 0 && h > 0) return { w, h }
    }
    return null
  }
  return null
}

export function useDeviceStreamSize(
  device: AppAutoDevice | null,
  resolution: string | undefined,
  hasFrame: boolean,
  streamMode: string,
  h264Decoder: string,
  frameUrl: string,
  videoRef: RefObject<HTMLVideoElement | null>,
  canvasRef: RefObject<HTMLCanvasElement | null>,
  rotateTick = 0,
) {
  const fallback = parseDisplaySize(device, resolution)
  const [size, setSize] = useState(fallback)
  const burstUntilRef = useRef(0)

  useEffect(() => {
    setSize(parseDisplaySize(device, resolution))
  }, [device?.id, resolution])

  useEffect(() => {
    if (hasFrame) return
    setSize(parseDisplaySize(device, resolution))
  }, [device, hasFrame, resolution])

  useEffect(() => {
    if (!rotateTick) return
    setSize((prev) => ({ w: prev.h, h: prev.w }))
    burstUntilRef.current = Date.now() + 6000
  }, [rotateTick])

  useEffect(() => {
    if (!hasFrame) return

    const applySize = (next: { w: number; h: number } | null) => {
      if (!next) return
      setSize((prev) => (prev.w === next.w && prev.h === next.h ? prev : next))
    }

    const readH264 = () => {
      applySize(readStreamDimensions(streamMode, h264Decoder, videoRef, canvasRef))
    }

    readH264()
    const video = videoRef.current
    const canvas = canvasRef.current
    const onVideoMeta = () => readH264()
    video?.addEventListener('resize', readH264)
    video?.addEventListener('loadedmetadata', onVideoMeta)

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => readH264())
        : null
    if (ro) {
      if (video) ro.observe(video)
      if (canvas) ro.observe(canvas)
    }

    const timer = window.setInterval(() => {
      readH264()
      if (Date.now() > burstUntilRef.current && burstUntilRef.current > 0) {
        burstUntilRef.current = 0
      }
    }, 80)

    const burstTimer = window.setInterval(() => {
      if (Date.now() < burstUntilRef.current) readH264()
    }, 50)

    return () => {
      video?.removeEventListener('resize', readH264)
      video?.removeEventListener('loadedmetadata', onVideoMeta)
      ro?.disconnect()
      window.clearInterval(timer)
      window.clearInterval(burstTimer)
    }
  }, [hasFrame, streamMode, h264Decoder, videoRef, canvasRef, rotateTick])

  useEffect(() => {
    if (!hasFrame || streamMode !== 'jpeg' || !frameUrl) return
    const img = new Image()
    img.onload = () => {
      const w = img.naturalWidth
      const h = img.naturalHeight
      if (w > 0 && h > 0) setSize({ w, h })
    }
    img.src = frameUrl
  }, [hasFrame, streamMode, frameUrl])

  return size
}
