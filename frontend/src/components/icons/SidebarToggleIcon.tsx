import { cn } from '@/lib/utils'

interface SidebarIconProps {
  size?: number
  className?: string
}

function SidebarIconFrame({ size = 18, className, children }: SidebarIconProps & { children: React.ReactNode }) {
  return (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center overflow-hidden', className)}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 20 20"
        fill="none"
        className="block size-full"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden
      >
        {children}
      </svg>
    </span>
  )
}

/** 侧栏展开态：收起菜单（中间线向左箭头） */
export function SidebarCollapseIcon({ size = 18, className }: SidebarIconProps) {
  return (
    <SidebarIconFrame size={size} className={className}>
      <path d="M3.75 6H16.25" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path
        d="M13.75 10H16.25M3.75 10H9.25M3.75 8.75L5.75 10L3.75 11.25"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M3.75 14H16.25" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </SidebarIconFrame>
  )
}

/** 侧栏收起态：展开菜单（中间线向右箭头） */
export function SidebarExpandIcon({ size = 18, className }: SidebarIconProps) {
  return (
    <SidebarIconFrame size={size} className={className}>
      <path d="M3.75 6H16.25" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path
        d="M3.75 10H10.75M13.75 10H16.25M16.25 8.75L14.25 10L16.25 11.25"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M3.75 14H16.25" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </SidebarIconFrame>
  )
}

/** 侧栏布局示意：圆角外框 + 左侧填充条（用于移动端菜单入口等） */
export function SidebarPanelIcon({ size = 18, className }: SidebarIconProps) {
  return (
    <SidebarIconFrame size={size} className={className}>
      <rect x="3" y="4" width="14" height="12" rx="2.5" stroke="currentColor" strokeWidth="1.4" />
      <rect x="3" y="4" width="5" height="12" rx="2.5" fill="currentColor" />
    </SidebarIconFrame>
  )
}

interface SidebarToggleIconProps extends SidebarIconProps {
  /** true 表示侧栏已收起 */
  collapsed?: boolean
}

export default function SidebarToggleIcon({ collapsed = false, size = 18, className }: SidebarToggleIconProps) {
  if (collapsed) {
    return <SidebarExpandIcon size={size} className={className} />
  }
  return <SidebarCollapseIcon size={size} className={className} />
}
