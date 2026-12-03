import SvgIcon from '@/components/core/base/SvgIcon'

interface ButtonTableProps {
  /** 按钮类型 */
  type?: 'add' | 'edit' | 'delete' | 'more' | 'view'
  /** 按钮图标 */
  icon?: string
  /** 按钮样式类 */
  className?: string
  /** icon 颜色 */
  iconColor?: string
  /** 按钮背景色 */
  buttonBgColor?: string
  /** 点击回调 */
  onClick?: () => void
  /** 自定义样式 */
  style?: React.CSSProperties
}

function ButtonTable({
  type = 'more',
  icon,
  className = '',
  iconColor,
  buttonBgColor,
  onClick,
  style,
}: ButtonTableProps) {
  // 默认按钮配置
  const defaultButtons = {
    add: { icon: 'ri:add-fill', class: 'bg-blue-100 text-blue-600' },
    edit: { icon: 'ri:pencil-line', class: 'bg-purple-100 text-purple-600' },
    delete: { icon: 'ri:delete-bin-5-line', class: 'bg-red-100 text-red-600' },
    view: { icon: 'ri:eye-line', class: 'bg-cyan-100 text-cyan-600' },
    more: { icon: 'ri:more-2-fill', class: 'bg-gray-100 text-gray-600' },
  }

  const buttonConfig = defaultButtons[type] || defaultButtons.more
  const iconContent = icon || buttonConfig.icon
  const buttonClass = className || buttonConfig.class

  const handleClick = () => {
    onClick?.()
  }

  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center min-w-8 h-8 px-2.5 mr-2.5 text-sm rounded-md align-middle transition-all hover:opacity-80 ${buttonClass}`}
      style={{ backgroundColor: buttonBgColor, color: iconColor, ...style }}
      onClick={handleClick}
    >
      <SvgIcon icon={iconContent} size={16} />
    </button>
  )
}

export default ButtonTable
