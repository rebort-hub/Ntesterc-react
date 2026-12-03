import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface AppTableCardProps {
  children: ReactNode
  className?: string
  header?: ReactNode
  toolbar?: ReactNode
  bodyClassName?: string
}

function AppTableCard({ children, className, header, toolbar, bodyClassName }: AppTableCardProps) {
  return (
    <div className={cn('content-card flex min-h-0 flex-1 flex-col overflow-hidden !p-0', className)}>
      {header ? <div className="flex-shrink-0">{header}</div> : null}
      {toolbar ? (
        <div className="border-line flex flex-shrink-0 flex-wrap items-center gap-2 border-b px-3 py-2.5">
          {toolbar}
        </div>
      ) : null}
      <div className={cn('app-table-card__body', bodyClassName)}>{children}</div>
    </div>
  )
}

export default AppTableCard
