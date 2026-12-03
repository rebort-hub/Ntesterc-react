export type AppCardSize = 'default' | 'sm' | 'xs'

interface AppCardProps {
  title?: React.ReactNode
  subtitle?: React.ReactNode
  size?: AppCardSize
  children: React.ReactNode
  className?: string
}

function resolveSizeClass(size: AppCardSize) {
  if (size === 'sm') return 'app-card-sm'
  if (size === 'xs') return 'app-card-xs'
  return 'app-card p-5'
}

function AppCard({
  title,
  subtitle,
  size = 'default',
  children,
  className = '',
}: AppCardProps) {
  const hasHeader = Boolean(title || subtitle)

  return (
    <div className={`${resolveSizeClass(size)} ${className}`.trim()}>
      {hasHeader ? (
        <div className="app-card-header mb-3">
          <div className="title">
            {title ? (typeof title === 'string' ? <h4>{title}</h4> : title) : null}
            {subtitle
              ? typeof subtitle === 'string'
                ? <p>{subtitle}</p>
                : subtitle
              : null}
          </div>
        </div>
      ) : null}
      {children}
    </div>
  )
}

export default AppCard
