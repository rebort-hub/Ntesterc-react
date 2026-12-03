import { useState, useEffect, useRef } from 'react'
import SvgIcon from '@/components/core/base/SvgIcon'

interface TextScrollProps {
  text?: string
  direction?: 'left' | 'right' | 'up' | 'down'
  speed?: number
  width?: string
  height?: string
  pauseOnHover?: boolean
  showClose?: boolean
  alwaysScroll?: boolean
  onClose?: () => void
  className?: string
  style?: React.CSSProperties
}

function TextScroll({
  text = '',
  direction = 'left',
  speed = 80,
  width = '100%',
  height = '36px',
  pauseOnHover = true,
  showClose = false,
  alwaysScroll = true,
  onClose,
  className = '',
  style,
}: TextScrollProps) {
  const [position, setPosition] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const [isReady, setIsReady] = useState(false)
  const [shouldClone, setShouldClone] = useState(false)
  
  const containerRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const textRef = useRef<HTMLSpanElement>(null)
  
  const animationRef = useRef<number | null>(null)
  const lastTimestampRef = useRef<number>(0)

  const isHorizontal = direction === 'left' || direction === 'right'
  const isReverse = direction === 'right' || direction === 'down'

  const measureSizes = () => {
    if (!containerRef.current || !textRef.current) return

    const container = containerRef.current
    const textElement = textRef.current

    let containerSize: number
    let textSize: number

    if (isHorizontal) {
      containerSize = container.offsetWidth
      textSize = textElement.offsetWidth
    } else {
      containerSize = container.offsetHeight
      textSize = textElement.offsetHeight
    }

    const isOverflow = textSize > containerSize
    setShouldClone(isOverflow)

    // Center the text initially
    setPosition((containerSize - textSize) / 2)
    setIsReady(true)
  }

  const animate = (timestamp: number) => {
    if (!lastTimestampRef.current) {
      lastTimestampRef.current = timestamp
    }

    if (!isPaused) {
      const delta = (timestamp - lastTimestampRef.current) / 1000
      const distance = speed * delta

      setPosition((prev) => {
        const container = containerRef.current
        const textElement = textRef.current
        if (!container || !textElement) return prev

        let containerSize: number
        let textSize: number

        if (isHorizontal) {
          containerSize = container.offsetWidth
          textSize = textElement.offsetWidth
        } else {
          containerSize = container.offsetHeight
          textSize = textElement.offsetHeight
        }

        const spacing = textSize * 0.1
        let newPosition = isReverse ? prev + distance : prev - distance

        // Loop boundary detection
        if (isReverse) {
          if (newPosition > containerSize) {
            newPosition = -(textSize + spacing)
          }
        } else {
          if (newPosition < -(textSize + spacing)) {
            newPosition = containerSize
          }
        }

        return newPosition
      })
    }

    lastTimestampRef.current = timestamp
    animationRef.current = requestAnimationFrame(animate)
  }

  const handleMouseEnter = () => {
    if (pauseOnHover) {
      setIsPaused(true)
    }
  }

  const handleMouseLeave = () => {
    if (pauseOnHover) {
      setIsPaused(false)
    }
  }

  const handleClose = () => {
    onClose?.()
  }

  useEffect(() => {
    measureSizes()
    const resizeObserver = new ResizeObserver(() => {
      measureSizes()
    })
    
    if (containerRef.current) {
      resizeObserver.observe(containerRef.current)
    }

    return () => {
      resizeObserver.disconnect()
    }
  }, [text, direction])

  useEffect(() => {
    if (isReady && (!alwaysScroll || shouldClone)) {
      animationRef.current = requestAnimationFrame(animate)
    }

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }
  }, [isReady, shouldClone, alwaysScroll])

  const containerStyle: React.CSSProperties = {
    width,
    height,
    position: 'relative',
    overflow: 'hidden',
    borderRadius: '4px',
    border: '1px solid #e5e7eb',
    display: 'flex',
    alignItems: 'center',
    boxSizing: 'border-box',
    fontSize: '14px',
    ...style,
  }

  const contentStyle: React.CSSProperties = {
    position: 'absolute',
    whiteSpace: 'nowrap',
    transition: 'opacity 0.6s',
    opacity: isReady ? 1 : 0,
    transform: isHorizontal ? `translateX(${position}px)` : `translateY(${position}px)`,
    willChange: 'transform',
  }

  const cloneStyle: React.CSSProperties = {
    marginLeft: isHorizontal ? '2em' : 0,
    marginTop: isHorizontal ? 0 : '2em',
  }

  return (
    <div
      ref={containerRef}
      className={`text-scroll-container ${className}`}
      style={containerStyle}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* Left icon */}
      <div className="absolute left-0 h-9 w-9 flex items-center justify-center bg-gray-100 z-10">
        <SvgIcon icon="ri:volume-down-line" size={18} />
      </div>

      {/* Content */}
      <div ref={contentRef} className="px-9" style={contentStyle}>
        <span ref={textRef} className="inline-block">
          {text}
        </span>
        {shouldClone && (
          <span className="inline-block" style={cloneStyle}>
            {text}
          </span>
        )}
      </div>

      {/* Close button */}
      {showClose && (
        <div
          className="absolute right-0 h-9 w-9 flex items-center justify-center bg-gray-100 cursor-pointer"
          onClick={handleClose}
        >
          <SvgIcon icon="ri:close-fill" size={18} />
        </div>
      )}
    </div>
  )
}

export default TextScroll
