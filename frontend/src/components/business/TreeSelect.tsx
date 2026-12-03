import { useMemo, useState } from 'react'
import { Popover } from 'radix-ui'
import { IconChevronDown, IconX } from '@tabler/icons-react'
import { cn } from '@/lib/utils'
import TreePanel, { type TreePanelNode } from './TreePanel'
import { SELECT_PANEL_SCROLL_CLASS, stopScrollBubble } from './selectPanel'

function findTreeLabel(nodes: TreePanelNode[], id?: string | number | null): string {
  if (id === null || id === undefined || id === '') return ''
  for (const node of nodes) {
    if (String(node.id) === String(id)) return String(node.label ?? '')
    if (node.children?.length) {
      const found = findTreeLabel(node.children, id)
      if (found) return found
    }
  }
  return ''
}

interface TreeSelectProps {
  nodes: TreePanelNode[]
  value?: string | number | null
  onChange?: (value: string | number | '') => void
  placeholder?: string
  className?: string
  disabled?: boolean
}

/** 树形单选下拉（固定面板高度 + 内部滚动） */
export default function TreeSelect({
  nodes,
  value,
  onChange,
  placeholder = '请选择',
  className,
  disabled,
}: TreeSelectProps) {
  const [open, setOpen] = useState(false)
  const label = useMemo(() => findTreeLabel(nodes, value), [nodes, value])

  return (
    <Popover.Root open={open} onOpenChange={setOpen} modal={false}>
      <Popover.Trigger asChild disabled={disabled}>
        <button
          type="button"
          className={cn(
            'border-line bg-background flex min-h-9 w-full items-center justify-between gap-2 rounded-md border px-2 text-left text-sm outline-none focus:border-primary',
            disabled && 'cursor-not-allowed opacity-50',
            className,
          )}
        >
          <span className={cn('truncate', !label && 'text-description')}>{label || placeholder}</span>
          <span className="flex items-center gap-1">
            {label ? (
              <IconX
                size={14}
                className="text-description hover:text-foreground"
                onClick={(e) => {
                  e.stopPropagation()
                  onChange?.('')
                }}
              />
            ) : null}
            <IconChevronDown size={14} className="text-description" />
          </span>
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          className="border-line bg-background z-(--popup) w-(--radix-popover-trigger-width) rounded-md border p-0 shadow-md"
          onWheel={stopScrollBubble}
          onTouchMove={stopScrollBubble}
        >
          <div
            className={cn(SELECT_PANEL_SCROLL_CLASS, 'p-1')}
            onWheel={stopScrollBubble}
            onTouchMove={stopScrollBubble}
          >
            {nodes.length ? (
              <TreePanel
                nodes={nodes}
                selectedId={value ?? null}
                scrollable={false}
                onSelect={(id) => {
                  if (id == null) return
                  onChange?.(id)
                  setOpen(false)
                }}
              />
            ) : (
              <div className="text-description px-2 py-3 text-sm">暂无选项</div>
            )}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
