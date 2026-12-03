import { useState, useEffect, useRef } from 'react'

interface CountToProps {
  target: number
  duration?: number
  autoStart?: boolean
  decimals?: number
  decimal?: string
  separator?: string
  prefix?: string
  suffix?: string
  disabled?: boolean
  className?: string
  style?: React.CSSProperties
}

function CountTo({
  target,
  duration = 2000,
  autoStart = true,
  decimals = 0,
  decimal = '.',
  separator = '',
  prefix = '',
  suffix = '',
  disabled = false,
  className = '',
  style,
}: CountToProps) {
  const [currentValue, setCurrentValue] = useState(0)
  const [isRunning, setIsRunning] = useState(false)
  const animationRef = useRef<number | null>(null)
  const startTimeRef = useRef<number | null>(null)
  const startValueRef = useRef(0)

  const formatNumber = (value: number): string => {
    let result = decimals > 0 ? value.toFixed(decimals) : Math.floor(value).toString()

    if (decimal !== '.' && result.includes('.')) {
      result = result.replace('.', decimal)
    }

    if (separator) {
      const parts = result.split(decimal)
      parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, separator)
      result = parts.join(decimal)
    }

    return result
  }

  const animate = (timestamp: number) => {
    if (!startTimeRef.current) {
      startTimeRef.current = timestamp
    }

    const elapsed = timestamp - startTimeRef.current
    const progress = Math.min(elapsed / duration, 1)
    
    // Easing function (easeOutExpo)
    const easeOutExpo = (t: number): number => {
      return t === 1 ? 1 : 1 - Math.pow(2, -10 * t)
    }

    const easedProgress = easeOutExpo(progress)
    const newValue = startValueRef.current + (target - startValueRef.current) * easedProgress

    setCurrentValue(newValue)

    if (progress < 1) {
      animationRef.current = requestAnimationFrame(animate)
    } else {
      setCurrentValue(target)
      setIsRunning(false)
    }
  }

  const start = () => {
    if (disabled) return

    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current)
    }

    startValueRef.current = currentValue
    startTimeRef.current = null
    setIsRunning(true)
    animationRef.current = requestAnimationFrame(animate)
  }

  const pause = () => {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current)
      animationRef.current = null
    }
    setIsRunning(false)
  }

  useEffect(() => {
    if (autoStart && !disabled) {
      start()
    }

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }
  }, [target, autoStart, disabled])

  useEffect(() => {
    if (disabled && isRunning) {
      pause()
    }
  }, [disabled])

  return (
    <span className={`tabular-nums ${className}`} style={style}>
      {prefix}{formatNumber(currentValue)}{suffix}
    </span>
  )
}

export default CountTo
