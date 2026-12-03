import { useEffect, useMemo, useState } from 'react'
import { cn } from '@/lib/utils'

interface WatermarkProps {
  content?: string | string[]
  visible?: boolean
  fontSize?: number
  fontColor?: string
  fontFamily?: string
  rotate?: number
  gapX?: number
  gapY?: number
  zIndex?: number
  className?: string
  style?: React.CSSProperties
}

function toLines(content?: string | string[]) {
  if (!content) return []
  return (Array.isArray(content) ? content : [content]).map((item) => String(item).trim()).filter(Boolean)
}

function Watermark({
  content = 'Watermark',
  visible = true,
  fontSize = 16,
  fontColor = 'rgba(0, 0, 0, 0.1)',
  fontFamily = 'sans-serif',
  rotate = -22,
  gapX = 180,
  gapY = 140,
  zIndex = 55,
  className = '',
  style,
}: WatermarkProps) {
  const lines = useMemo(() => toLines(content), [content])
  const [pattern, setPattern] = useState<{ image: string; width: number; height: number } | null>(null)

  useEffect(() => {
    if (!visible || !lines.length) {
      setPattern(null)
      return
    }

    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const font = `${fontSize}px ${fontFamily}`
    ctx.font = font
    const lineHeight = fontSize * 1.45
    const textWidth = Math.max(...lines.map((line) => ctx.measureText(line).width), 0)
    const textHeight = lineHeight * lines.length

    const tileWidth = Math.ceil(textWidth + gapX)
    const tileHeight = Math.ceil(textHeight + gapY)
    canvas.width = Math.max(1, Math.floor(tileWidth * dpr))
    canvas.height = Math.max(1, Math.floor(tileHeight * dpr))
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    ctx.clearRect(0, 0, tileWidth, tileHeight)
    ctx.font = font
    ctx.fillStyle = fontColor
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.translate(tileWidth / 2, tileHeight / 2)
    ctx.rotate((Math.PI / 180) * rotate)

    lines.forEach((line, index) => {
      const y = (index - (lines.length - 1) / 2) * lineHeight
      ctx.fillText(line, 0, y)
    })

    setPattern({
      image: `url(${canvas.toDataURL('image/png')})`,
      width: tileWidth,
      height: tileHeight,
    })
  }, [visible, lines, fontSize, fontColor, fontFamily, rotate, gapX, gapY])

  if (!visible || !lines.length || !pattern) return null

  return (
    <div
      aria-hidden
      className={cn('app-watermark pointer-events-none fixed inset-0', className)}
      style={{
        zIndex,
        backgroundImage: pattern.image,
        backgroundRepeat: 'repeat',
        backgroundSize: `${pattern.width}px ${pattern.height}px`,
        backgroundColor: 'transparent',
        ...style,
      }}
    />
  )
}

export default Watermark
