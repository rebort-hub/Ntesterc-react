import SvgIcon from '@/components/core/base/SvgIcon'

interface StatsCardProps {
  /** 盒子样式 */
  boxStyle?: string
  /** 图标 */
  icon?: string
  /** 图标样式 */
  iconStyle?: string
  /** 标题 */
  title?: string
  /** 数值 */
  count?: number
  /** 小数位 */
  decimals?: number
  /** 描述 */
  description?: string
  /** 文本颜色 */
  textColor?: string
  /** 是否显示箭头 */
  showArrow?: boolean
  /** 自定义样式 */
  className?: string
  /** 自定义样式 */
  style?: React.CSSProperties
}

function StatsCard({
  boxStyle = '',
  icon,
  iconStyle = 'bg-blue-500',
  title,
  count,
  decimals = 0,
  description,
  textColor = 'rgba(0, 0, 0, 0.88)',
  showArrow = false,
  className = '',
  style,
}: StatsCardProps) {
  const formatCount = (value: number) => {
    return value.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })
  }

  return (
    <div
      className={`app-card h-32 flex items-center px-5 transition-transform duration-200 hover:-translate-y-0.5 ${boxStyle} ${className}`}
      style={style}
    >
      {icon && (
        <div className={`mr-4 flex h-11 w-11 items-center justify-center rounded-lg text-xl text-white ${iconStyle}`}>
          <SvgIcon icon={icon} size={20} />
        </div>
      )}
      <div className="flex-1">
        {title && (
          <p className="m-0 text-lg font-medium" style={{ color: textColor }}>
            {title}
          </p>
        )}
        {count !== undefined && (
          <p className="m-0 text-2xl font-medium" style={{ color: textColor }}>
            {formatCount(count)}
          </p>
        )}
        {description && (
          <p className="mt-1 text-sm opacity-90" style={{ color: textColor }}>
            {description}
          </p>
        )}
      </div>
      {showArrow && (
        <div>
          <SvgIcon icon="ri:arrow-right-s-line" size={20} className="text-gray-500" />
        </div>
      )}
    </div>
  )
}

export default StatsCard
