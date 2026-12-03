import type { ReactNode } from 'react'
import { IconChevronDown, IconChevronRight } from '@tabler/icons-react'
import Tag from '@ntestercui/Tag'

interface AiWorkspaceShellProps {
  title: string
  description: string
  headerExtra?: ReactNode
  className?: string
  children: ReactNode
}

export function AiWorkspaceShell({
  title,
  description,
  headerExtra,
  className = 'api-ai-page',
  children,
}: AiWorkspaceShellProps) {
  return (
    <div className={className}>
      <header className="api-ai-page__head">
        <div>
          <div className="api-ai-page__title-row">
            <h2 className="api-ai-page__title">{title}</h2>
            <Tag size="sm" bordered colors="warning" className="api-ai-beta">N-Ai</Tag>
          </div>
          <p className="api-ai-page__desc">{description}</p>
        </div>
        {headerExtra}
      </header>
      <div className="api-ai-page__scroll">{children}</div>
    </div>
  )
}

interface AiFlowStepsProps {
  steps: string[]
  active: number
  className?: string
}

export function AiFlowSteps({ steps, active, className = 'api-ai-flow-steps' }: AiFlowStepsProps) {
  return (
    <div className={className}>
      {steps.map((title, index) => (
        <div
          key={title}
          className={`api-ai-flow-step${index <= active ? ' is-active' : ''}${index < active ? ' is-done' : ''}`}
        >
          <span className="api-ai-flow-step__dot">{index + 1}</span>
          <span className="api-ai-flow-step__label">{title}</span>
        </div>
      ))}
    </div>
  )
}

interface AiVerticalStepsProps {
  steps: string[]
  active: number
}

export function AiStackCardCap({
  title,
  collapsed,
  onToggle,
  extra,
}: {
  title: string
  collapsed: boolean
  onToggle: () => void
  extra?: ReactNode
}) {
  return (
    <div className="api-ai-stack-cap">
      <h3 className="api-ai-stack-cap__title">{title}</h3>
      <div className="api-ai-stack-cap__actions">
        {extra}
        <button
          type="button"
          className="api-ai-stack-cap__fold"
          onClick={onToggle}
          aria-expanded={!collapsed}
          aria-label={collapsed ? '展开' : '折叠'}
        >
          {collapsed ? <IconChevronRight size={16} /> : <IconChevronDown size={16} />}
        </button>
      </div>
    </div>
  )
}

/** @deprecated 使用 AiStackCardCap */
export function AiPanelCollapseHeader(props: Parameters<typeof AiStackCardCap>[0]) {
  return <AiStackCardCap {...props} />
}

export function AiVerticalSteps({ steps, active }: AiVerticalStepsProps) {
  return (
    <aside className="api-ai-stepper-side">
      <ol className="api-ai-vertical-steps">
        {steps.map((title, index) => (
          <li
            key={title}
            className={`api-ai-vertical-step${index <= active ? ' is-active' : ''}${index < active ? ' is-done' : ''}`}
          >
            <span className="api-ai-vertical-step__dot">{index + 1}</span>
            <span className="api-ai-vertical-step__label">{title}</span>
          </li>
        ))}
      </ol>
    </aside>
  )
}
