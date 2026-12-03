import FourDotsSpinner from '@/components/common/FourDotsSpinner'
import { cn } from '@/lib/utils'

interface LoadingSpinnerProps {
  size?: number
  className?: string
}

/** 内联加载指示器 */
export function LoadingSpinner({ size = 40, className }: LoadingSpinnerProps) {
  return (
    <div className={cn('inline-flex items-center justify-center', className)} role="status" aria-label="加载中">
      <FourDotsSpinner size={size} />
    </div>
  )
}

/** 区块居中加载（弹窗、卡片、侧栏等局部区域） */
export function SectionLoading({ size = 40, className }: LoadingSpinnerProps) {
  return (
    <div className={cn('flex justify-center py-12', className)} role="status" aria-label="加载中">
      <FourDotsSpinner size={size} />
    </div>
  )
}

/**
 * 内容区居中加载（页面首屏 / 路由 Suspense）
 * 在 .page-content 内垂直水平居中，不盖住侧栏与顶栏
 */
export function ContentLoading({ size = 40, className }: LoadingSpinnerProps) {
  return (
    <div
      className={cn(
        'relative flex min-h-[min(60vh,480px)] w-full flex-1 items-center justify-center',
        className,
      )}
      role="status"
      aria-label="加载中"
    >
      <FourDotsSpinner size={size} />
    </div>
  )
}

/** 容器遮罩加载（表格、面板；默认相对容器居中） */
export function LoadingOverlay({ size = 32, className }: LoadingSpinnerProps) {
  return (
    <div
      className={cn('bg-background/60 absolute inset-0 z-10 flex items-center justify-center', className)}
      role="status"
      aria-label="加载中"
    >
      <FourDotsSpinner size={size} />
    </div>
  )
}

export default LoadingSpinner
