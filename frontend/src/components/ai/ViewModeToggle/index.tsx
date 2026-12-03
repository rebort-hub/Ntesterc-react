import { IconLayoutGrid, IconList } from '@tabler/icons-react'
import { ToolbarFilterButton } from '@/components/core/toolbar'
import type { ViewMode } from './types'

export type { ViewMode }

interface ViewModeToggleProps {
  value: ViewMode
  onChange: (mode: ViewMode) => void
}

export default function ViewModeToggle({ value, onChange }: ViewModeToggleProps) {
  return (
    <div className="border-line inline-flex overflow-hidden rounded-md border">
      <ToolbarFilterButton
        active={value === 'card'}
        className="rounded-none"
        onClick={() => onChange('card')}
      >
        <IconLayoutGrid size={16} />
        卡片
      </ToolbarFilterButton>
      <ToolbarFilterButton
        active={value === 'table'}
        className="rounded-none"
        onClick={() => onChange('table')}
      >
        <IconList size={16} />
        列表
      </ToolbarFilterButton>
    </div>
  )
}
