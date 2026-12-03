import SvgIcon from '@/components/core/base/SvgIcon'

interface IconButtonProps {
  icon: string
  circle?: boolean
  onClick?: () => void
  className?: string
  style?: React.CSSProperties
  children?: React.ReactNode
}

function IconButton({ icon, circle = false, onClick, className = '', style, children }: IconButtonProps) {
  return (
    <div
      className={`size-8.5 inline-flex items-center justify-center cursor-pointer text-gray-600 dark:text-gray-800 text-xl rounded transition-all duration-300 hover:bg-gray-100 dark:hover:bg-gray-700 ${circle ? 'rounded-full' : ''} ${className}`}
      style={style}
      onClick={onClick}
    >
      <SvgIcon icon={icon} />
      {children}
    </div>
  )
}

export default IconButton
