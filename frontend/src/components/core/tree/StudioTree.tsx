import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { IconChevronDown, IconChevronRight } from '@tabler/icons-react'

export interface StudioTreeNodeBase {
  key: string
  children?: StudioTreeNodeBase[]
}

function collectExpandableKeys<T extends StudioTreeNodeBase>(nodes: T[]): string[] {
  const keys: string[] = []
  const walk = (list: T[]) => {
    for (const node of list) {
      if (node.children?.length) {
        keys.push(node.key)
        walk(node.children as T[])
      }
    }
  }
  walk(nodes)
  return keys
}

export interface StudioTreeProps<T extends StudioTreeNodeBase> {
  nodes: T[]
  selectedKey?: string
  onSelect: (node: T) => void
  renderNode: (node: T) => ReactNode
  renderActions?: (node: T) => ReactNode
  defaultExpandAll?: boolean
  /** 搜索等场景下强制展开的节点 key */
  autoExpandKeys?: string[]
}

export default function StudioTree<T extends StudioTreeNodeBase>({
  nodes,
  selectedKey,
  onSelect,
  renderNode,
  renderActions,
  defaultExpandAll = true,
  autoExpandKeys,
}: StudioTreeProps<T>) {
  const expandableKeys = useMemo(() => collectExpandableKeys(nodes), [nodes])
  const expandableKeySet = useMemo(() => new Set(expandableKeys), [expandableKeys])

  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() =>
    defaultExpandAll ? new Set(expandableKeys) : new Set(),
  )

  useEffect(() => {
    setExpandedKeys((prev) => {
      const next = new Set<string>()
      for (const key of prev) {
        if (expandableKeySet.has(key)) next.add(key)
      }
      if (defaultExpandAll) {
        for (const key of expandableKeys) next.add(key)
      }
      if (next.size === prev.size && [...next].every((key) => prev.has(key))) return prev
      return next
    })
  }, [defaultExpandAll, expandableKeySet, expandableKeys])

  useEffect(() => {
    if (!autoExpandKeys?.length) return
    setExpandedKeys((prev) => {
      const next = new Set(prev)
      let changed = false
      for (const key of autoExpandKeys) {
        if (!next.has(key)) {
          next.add(key)
          changed = true
        }
      }
      return changed ? next : prev
    })
  }, [autoExpandKeys])

  const toggleExpand = useCallback((key: string, event: React.MouseEvent) => {
    event.stopPropagation()
    setExpandedKeys((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }, [])

  const renderList = (list: T[]) => (
    <ul className="studio-tree-list">
      {list.map((node) => {
        const hasChildren = Boolean(node.children?.length)
        const expanded = hasChildren && expandedKeys.has(node.key)
        return (
          <li key={node.key}>
            <div className={`tree-node-row${selectedKey === node.key ? ' is-selected' : ''}`}>
              <button
                type="button"
                className={`tree-node-row__toggle${hasChildren ? '' : ' is-placeholder'}`}
                aria-label={expanded ? '折叠' : '展开'}
                aria-expanded={hasChildren ? expanded : undefined}
                tabIndex={hasChildren ? 0 : -1}
                disabled={!hasChildren}
                onClick={(event) => {
                  if (hasChildren) toggleExpand(node.key, event)
                }}
              >
                {hasChildren ? (
                  expanded ? <IconChevronDown size={14} /> : <IconChevronRight size={14} />
                ) : null}
              </button>
              <button type="button" className="tree-node-row__main" onClick={() => onSelect(node)}>
                {renderNode(node)}
              </button>
              {renderActions?.(node)}
            </div>
            {hasChildren && expanded ? (
              <div className="tree-node-children">{renderList(node.children as T[])}</div>
            ) : null}
          </li>
        )
      })}
    </ul>
  )

  return renderList(nodes)
}
