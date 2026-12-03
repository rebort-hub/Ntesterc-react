import '@/styles/core/page-loading.css'
import { cn } from '@/lib/utils'

interface FourDotsSpinnerProps {
  size?: number
  className?: string
}

/** 框架统一四点加载动画 */
function FourDotsSpinner({ size = 40, className }: FourDotsSpinnerProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 40 40"
      className={cn('four-dots-spinner', className)}
      aria-hidden
    >
      <g className="four-dots-spinner__ring">
        <circle className="four-dots-spinner__dot" cx="20" cy="8" r="4" />
        <circle className="four-dots-spinner__dot" cx="32" cy="20" r="4" />
        <circle className="four-dots-spinner__dot" cx="20" cy="32" r="4" />
        <circle className="four-dots-spinner__dot" cx="8" cy="20" r="4" />
      </g>
    </svg>
  )
}

export default FourDotsSpinner
