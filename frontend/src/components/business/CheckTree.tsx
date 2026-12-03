import { useMemo, useState } from 'react'
import { Checkbox } from '@ntestercui/Checkbox'
import { cn } from '@/lib/utils'

export interface CheckTreeNode {
  id: string | number
  label: React.ReactNode
  children?: CheckTreeNode[]
}

interface CheckTreeProps {
  nodes: CheckTreeNode[]
  checkedIds: Array<string | number>
  onChange: (ids: Array<string | number>) => void
  className?: string
  defaultExpandAll?: boolean
}

function collectExpandableIds(nodes: CheckTreeNode[], acc: Array<string | number> = []) {
  nodes.forEach((node) => {
    if (node.children?.length) {
      acc.push(node.id)
      collectExpandableIds(node.children, acc)
    }
  })
  return acc
}

function collectAllIds(nodes: CheckTreeNode[], acc: Array<string | number> = []) {
  nodes.forEach((node) => {
    acc.push(node.id)
    if (node.children?.length) collectAllIds(node.children, acc)
  })
  return acc
}

function CheckTreeItem({
  node,
  depth,
  checked,
  onToggle,
  expanded,
  toggleExpand,
}: {
  node: CheckTreeNode
  depth: number
  checked: Set<string>
  onToggle: (id: string | number, next: boolean) => void
  expanded: Set<string | number>
  toggleExpand: (id: string | number) => void
}) {
  const hasChildren = !!node.children?.length
  const isOpen = expanded.has(node.id)
  const idKey = String(node.id)

  return (
    <div>
      <div className="flex items-center gap-1 py-1" style={{ paddingLeft: depth * 14 }}>
        {hasChildren ? (
          <button type="button" className="text-description size-4" onClick={() => toggleExpand(node.id)}>
            {isOpen ? '▾' : '▸'}
          </button>
        ) : (
          <span className="inline-flex size-4" />
        )}
        <Checkbox checked={checked.has(idKey)} onCheckedChange={(v) => onToggle(node.id, v === true)}>
          <span className="text-sm">{node.label}</span>
        </Checkbox>
      </div>
      {hasChildren && isOpen
        ? node.children!.map((child) => (
            <CheckTreeItem
              key={child.id}
              node={child}
              depth={depth + 1}
              checked={checked}
              onToggle={onToggle}
              expanded={expanded}
              toggleExpand={toggleExpand}
            />
          ))
        : null}
    </div>
  )
}

/** 可勾选树（角色菜单/部门权限） */
export default function CheckTree({ nodes, checkedIds, onChange, className, defaultExpandAll = true }: CheckTreeProps) {
  const checked = useMemo(() => new Set(checkedIds.map(String)), [checkedIds])
  const [expanded, setExpanded] = useState(
    () => new Set<string | number>(defaultExpandAll ? collectExpandableIds(nodes) : []),
  )

  const toggleExpand = (id: string | number) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const onToggle = (id: string | number, nextChecked: boolean) => {
    const next = new Set(checked)
    const key = String(id)
    if (nextChecked) next.add(key)
    else next.delete(key)

    // 保持原始 id 类型：从树上找回
    const all = collectAllIds(nodes)
    onChange(all.filter((item) => next.has(String(item))))
  }

  return (
    <div className={cn('overflow-auto', className)}>
      {nodes.map((node) => (
        <CheckTreeItem
          key={node.id}
          node={node}
          depth={0}
          checked={checked}
          onToggle={onToggle}
          expanded={expanded}
          toggleExpand={toggleExpand}
        />
      ))}
    </div>
  )
}
