import { useState, useRef, useEffect } from 'react'
import SvgIcon from '@/components/core/base/SvgIcon'

interface DragVerifyProps {
  value: boolean
  onChange?: (value: boolean) => void
  width?: number | string
  height?: number
  text?: string
  successText?: string
  background?: string
  progressBarBg?: string
  completedBg?: string
  circle?: boolean
  radius?: string
  handlerIcon?: string
  successIcon?: string
  handlerBg?: string
  textSize?: string
  textColor?: string
  className?: string
  style?: React.CSSProperties
}

function DragVerify({
  value = false,
  onChange,
  width = '100%',
  height = 40,
  text = '按住滑块拖动',
  successText = '验证成功',
  background = '#eee',
  progressBarBg = '#1385FF',
  completedBg = '#57D187',
  circle = false,
  radius = '4px',
  handlerIcon = 'ri:arrow-right-s-line',
  successIcon = 'ri:check-line',
  handlerBg = '#fff',
  textSize = '13px',
  textColor = '#333',
  className = '',
  style,
}: DragVerifyProps) {
  const [isMoving, setIsMoving] = useState(false)
  const [x, setX] = useState(0)
  const [isVerified, setIsVerified] = useState(value)
  const [isSuccess, setIsSuccess] = useState(value)
  
  const dragVerifyRef = useRef<HTMLDivElement>(null)
  const handlerRef = useRef<HTMLDivElement>(null)
  const progressBarRef = useRef<HTMLDivElement>(null)
  const messageRef = useRef<HTMLDivElement>(null)

  const startXRef = useRef(0)
  const containerWidthRef = useRef(0)

  useEffect(() => {
    if (dragVerifyRef.current) {
      containerWidthRef.current = dragVerifyRef.current.offsetWidth
    }
  }, [width])

  useEffect(() => {
    setIsVerified(value)
    setIsSuccess(value)
  }, [value])

  const handleDragStart = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isVerified) {
      setIsMoving(true)
      const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX
      startXRef.current = clientX - x
    }
  }

  const handleDragMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (isMoving && !isVerified) {
      const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX
      const newX = clientX - startXRef.current
      const maxX = containerWidthRef.current - height

      if (newX >= 0 && newX <= maxX) {
        setX(newX)
      } else if (newX > maxX) {
        setX(maxX)
        handleVerify()
      }
    }
  }

  const handleDragEnd = () => {
    if (isMoving && !isVerified) {
      const maxX = containerWidthRef.current - height
      
      if (x < maxX) {
        // Reset to start
        setX(0)
      } else {
        handleVerify()
      }
      setIsMoving(false)
    }
  }

  const handleVerify = () => {
    setIsVerified(true)
    setIsSuccess(true)
    onChange?.(true)
  }

  const progressWidth = x + height / 2

  return (
    <div
      ref={dragVerifyRef}
      className={`drag-verify ${circle ? 'circle' : ''} ${className}`}
      style={{
        width,
        height,
        background,
        borderRadius: circle ? '50%' : radius,
        position: 'relative',
        overflow: 'hidden',
        textAlign: 'center',
        border: '1px solid #e5e7eb',
        ...style,
      }}
      onMouseMove={handleDragMove}
      onMouseUp={handleDragEnd}
      onMouseLeave={handleDragEnd}
      onTouchMove={handleDragMove}
      onTouchEnd={handleDragEnd}
    >
      <div
        ref={progressBarRef}
        className="progress-bar"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          height: '100%',
          width: progressWidth,
          background: isSuccess ? completedBg : progressBarBg,
          transition: isMoving ? 'none' : 'all 0.2s',
        }}
      />
      <div
        ref={messageRef}
        className="message"
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: textColor,
          fontSize: textSize,
          userSelect: 'none',
          pointerEvents: 'none',
        }}
      >
        {isSuccess ? successText : text}
      </div>
      <div
        ref={handlerRef}
        className="handler"
        style={{
          position: 'absolute',
          top: 0,
          left: x,
          width: height,
          height: height,
          background: handlerBg,
          borderRadius: circle ? '50%' : radius,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'move',
          transition: isMoving ? 'none' : 'all 0.2s',
        }}
        onMouseDown={handleDragStart}
        onTouchStart={handleDragStart}
      >
        <SvgIcon icon={isSuccess ? successIcon : handlerIcon} size={14} />
      </div>
    </div>
  )
}

export default DragVerify
