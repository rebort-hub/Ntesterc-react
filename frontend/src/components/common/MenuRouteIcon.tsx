import SvgIcon from '@/components/core/base/SvgIcon'
import { cn } from '@/lib/utils'

interface MenuRouteIconProps {
  icon?: string
  className?: string
  style?: React.CSSProperties
}

function MenuRouteIcon({ icon, className = '', style }: MenuRouteIconProps) {
  const trimmed = icon?.trim()
  if (!trimmed) return null
  return <SvgIcon icon={trimmed} className={cn('text-foreground', className)} style={style} size={16} />
}

export default MenuRouteIcon
