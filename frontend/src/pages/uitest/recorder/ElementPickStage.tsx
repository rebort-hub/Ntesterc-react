import { useMemo, useState, type MouseEvent } from 'react'
import type { CapturedPageElement } from './recorderStepIo'

interface ElementPickStageProps {
  screenshot: string
  elements: CapturedPageElement[]
  viewport: { width: number; height: number; dpr?: number }
  onSelect?: (element: CapturedPageElement) => void
}

export function ElementPickStage({ screenshot, elements, viewport, onSelect }: ElementPickStageProps) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null)
  const active = activeIdx != null ? elements[activeIdx] : null

  const boxStyle = useMemo(() => {
    if (!active?.rect) return null
    const vw = viewport.width || 1
    const vh = viewport.height || 1
    const [l, t, r, b] = active.rect
    return {
      left: `${(l / vw) * 100}%`,
      top: `${(t / vh) * 100}%`,
      width: `${((r - l) / vw) * 100}%`,
      height: `${((b - t) / vh) * 100}%`,
    }
  }, [active, viewport])

  const handleClick = (event: MouseEvent<HTMLImageElement>) => {
    const img = event.currentTarget
    const rect = img.getBoundingClientRect()
    const vw = viewport.width || img.naturalWidth || rect.width
    const vh = viewport.height || img.naturalHeight || rect.height
    const px = (event.clientX - rect.left) * (vw / rect.width)
    const py = (event.clientY - rect.top) * (vh / rect.height)
    const hits = elements.filter((el) => {
      const b = el.rect
      if (!b) return false
      return px >= b[0] && px <= b[2] && py >= b[1] && py <= b[3]
    })
    if (!hits.length) return
    hits.sort((a, b) => {
      const areaA = (a.rect![2] - a.rect![0]) * (a.rect![3] - a.rect![1])
      const areaB = (b.rect![2] - b.rect![0]) * (b.rect![3] - b.rect![1])
      return areaA - areaB
    })
    const picked = hits[0]
    const idx = elements.indexOf(picked)
    setActiveIdx(idx)
    onSelect?.(picked)
  }

  return (
    <div className="ui-element-pick">
      <p className="ui-auto-page__hint">点击图片上的元素进行高亮拾取（共 {elements.length} 个可交互元素）</p>
      <div className="ui-element-pick__stage">
        <img src={screenshot} alt="拾取画面" onClick={handleClick} draggable={false} />
        {boxStyle ? (
          <div className="ui-element-pick__box" style={boxStyle}>
            <span>{active?.by}:{active?.selector}</span>
          </div>
        ) : null}
      </div>
      {active ? (
        <div className="ui-element-pick__detail">
          <strong>{active.tag}</strong> {active.text || active.accessible_name || ''}
          <code>{active.by}={active.selector}{active.role_name ? ` [${active.role_name}]` : ''}</code>
        </div>
      ) : null}
    </div>
  )
}
