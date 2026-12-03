import { useState } from 'react'
import { cn } from '@/lib/utils'

export interface TreePanelNode {
  id: string | number
  label: React.ReactNode
  children?: TreePanelNode[]
}

interface TreePanelProps {
  nodes: TreePanelNode[]
  selectedId?: string | number | null
  onSelect?: (id: string | number | null) => void
  className?: string
  defaultExpandAll?: boolean
  scrollable?: boolean
}

function collectExpandableIds(nodes: TreePanelNode[], acc: Array<string | number> = []) {
  nodes.forEach((node) => {
    if (node.children?.length) {
      acc.push(node.id)
      collectExpandableIds(node.children, acc)
    }
  })
  return acc
}

function TreeNodeItem({
  node,
  depth,
  selectedId,
  onSelect,
  expanded,
  toggle,
}: {
  node: TreePanelNode
  depth: number
  selectedId?: string | number | null
  onSelect?: (id: string | number | null) => void
  expanded: Set<string | number>
  toggle: (id: string | number) => void
}) {
  const hasChildren = !!node.children?.length
  const isOpen = expanded.has(node.id)
  const active = selectedId === node.id

  return (
    <div>
      <button
        type="button"
        className={cn(
          'flex w-full items-center gap-1 rounded-md px-2 py-1.5 text-left text-sm transition-colors',
          active ? 'state-tint-primary font-medium' : 'hover:bg-surface-hover',
        )}
        style={{ paddingLeft: 8 + depth * 14 }}
        onClick={() => onSelect?.(node.id)}
      >
        {hasChildren ? (
          <span
            className="text-description inline-flex size-4 items-center justify-center"
            onClick={(e) => {
              e.stopPropagation()
              toggle(node.id)
            }}
          >
            {isOpen ? '▾' : '▸'}
          </span>
        ) : (
          <span className="inline-flex size-4" />
        )}
        <span className="truncate">{node.label}</span>
      </button>
      {hasChildren && isOpen
        ? node.children!.map((child) => (
            <TreeNodeItem
              key={child.id}
              node={child}
              depth={depth + 1}
              selectedId={selectedId}
              onSelect={onSelect}
              expanded={expanded}
              toggle={toggle}
            />
          ))
        : null}
    </div>
  )
}

/** 轻量树 */
export default function TreePanel({
  nodes,
  selectedId,
  onSelect,
  className,
  defaultExpandAll = true,
  scrollable = true,
}: TreePanelProps) {
  const [expanded, setExpanded] = useState(() => new Set<string | number>(defaultExpandAll ? collectExpandableIds(nodes) : []))

  const toggle = (id: string | number) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <div className={cn(scrollable && 'overflow-auto', className)}>
      {nodes.map((node) => (
        <TreeNodeItem
          key={node.id}
          node={node}
          depth={0}
          selectedId={selectedId}
          onSelect={onSelect}
          expanded={expanded}
          toggle={toggle}
        />
      ))}
    </div>
  )
}
