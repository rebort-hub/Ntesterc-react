import type { ReactNode } from 'react'

export interface StudioSubTabItem {
  key: string
  label: ReactNode
}

interface StudioSubTabsProps {
  items: StudioSubTabItem[]
  active?: string
  activeKey?: string
  onChange: (key: string) => void
  className?: string
  tabClassName?: string
}

export default function StudioSubTabs({
  items,
  active,
  activeKey,
  onChange,
  className = 'studio-sub-tabs',
  tabClassName = 'studio-sub-tab',
}: StudioSubTabsProps) {
  const current = active ?? activeKey ?? ''

  return (
    <div className={className} role="tablist">
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          role="tab"
          aria-selected={current === item.key}
          className={`${tabClassName}${current === item.key ? ' active' : ''}`}
          onClick={() => onChange(item.key)}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}
