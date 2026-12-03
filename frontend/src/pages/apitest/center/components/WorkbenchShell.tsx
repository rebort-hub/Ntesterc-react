import type { ReactNode } from 'react'

/** 表格类 Tab 统一壳 */
export function StudioTabPage({
  toolbar,
  footer,
  children,
  className = '',
}: {
  toolbar?: ReactNode
  footer?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <div className={`studio-tab-page${className ? ` ${className}` : ''}`}>
      {toolbar ? <div className="studio-tab-page__toolbar">{toolbar}</div> : null}
      <div className="api-workbench-table-host">{children}</div>
      {footer ? <div className="studio-tab-page__footer">{footer}</div> : null}
    </div>
  )
}

/** 执行记录 / 分布式 / 覆盖率等 Card+表 壳 */
export function FsRunsPage({
  toolbar,
  hint,
  children,
}: {
  toolbar?: ReactNode
  hint?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="api-auto-fs-runs">
      <div className="api-workbench-tab-placeholder__card studio-tab-page">
        {toolbar ? <div className="studio-tab-page__toolbar">{toolbar}</div> : null}
        {hint ? <div className="tab-hint">{hint}</div> : null}
        <div className="api-workbench-table-host">{children}</div>
      </div>
    </div>
  )
}
