import { useEffect, useRef, useState, type ReactNode } from 'react'

export function LazyWhenVisible({
  children,
  fallback = null,
  minHeight = '120px',
  rootMargin = '160px 0px',
  className = '',
  onVisible,
}: {
  children: ReactNode
  fallback?: ReactNode
  minHeight?: string
  rootMargin?: string
  className?: string
  onVisible?: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  const onVisibleRef = useRef(onVisible)
  onVisibleRef.current = onVisible

  useEffect(() => {
    const el = ref.current
    if (!el || visible) return

    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true)
      onVisibleRef.current?.()
      return
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true)
          onVisibleRef.current?.()
          observer.disconnect()
        }
      },
      { rootMargin },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [rootMargin, visible])

  return (
    <div ref={ref} className={className} style={visible ? undefined : { minHeight }}>
      {visible ? children : fallback}
    </div>
  )
}
