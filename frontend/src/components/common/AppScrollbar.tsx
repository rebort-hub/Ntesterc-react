interface AppScrollbarProps {
  className?: string
  style?: React.CSSProperties
  maxHeight?: string | number
  maxWidth?: string | number
  axis?: 'x' | 'y'
  overlay?: boolean
  children?: React.ReactNode
}

/**
 * web ElScrollbar：限定高度/宽度，仅在溢出时滚动，滚动条样式走 scrollbar.css
 */
function AppScrollbar({
  className = '',
  style,
  maxHeight,
  maxWidth,
  axis = 'y',
  overlay = false,
  children,
}: AppScrollbarProps) {
  const classes = [
    'app-scrollbar',
    axis === 'y' ? 'app-scrollbar--y' : '',
    overlay ? 'app-scrollbar--overlay' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={classes} style={{ maxHeight, maxWidth, ...style }}>
      {children}
    </div>
  )
}

export default AppScrollbar
