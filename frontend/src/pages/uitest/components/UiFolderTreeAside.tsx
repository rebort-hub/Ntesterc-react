import { useMemo } from 'react'
import { IconFolder, IconFolderOpen, IconPlus } from '@tabler/icons-react'
import { StudioTree } from '@/components/core/tree'
import '@/styles/modules/apitest/studio-layout.css'

export const UI_FOLDER_TREE_ALL_KEY = '__all__'
export const UI_FOLDER_TREE_UNGROUPED_KEY = '__ungrouped__'

export interface UiFolderTreeNode {
  id: number
  name: string
  count?: number
  children?: UiFolderTreeNode[]
}

interface UiFolderStudioNode {
  key: string
  id: number
  name: string
  count?: number
  children?: UiFolderStudioNode[]
}

function mapFolderTree(nodes: UiFolderTreeNode[]): UiFolderStudioNode[] {
  return nodes.map((node) => ({
    key: `n-${node.id}`,
    id: node.id,
    name: node.name,
    count: node.count,
    children: node.children?.length ? mapFolderTree(node.children) : undefined,
  }))
}

interface UiFolderTreeAsideProps {
  title: string
  allLabel: string
  allCount: number
  tree: UiFolderTreeNode[]
  selectedId?: number
  onSelect: (id: number | undefined) => void
  ungroupedLabel?: string
  ungroupedCount?: number
  ungroupedSelected?: boolean
  onSelectUngrouped?: () => void
  onAdd?: () => void
  addTitle?: string
  emptyText?: string
}

export function UiFolderTreeAside({
  title,
  allLabel,
  allCount,
  tree,
  selectedId,
  onSelect,
  ungroupedLabel,
  ungroupedCount = 0,
  ungroupedSelected = false,
  onSelectUngrouped,
  onAdd,
  addTitle = '新建',
  emptyText,
}: UiFolderTreeAsideProps) {
  const treeNodes = useMemo(() => mapFolderTree(tree), [tree])
  const selectedKey = ungroupedSelected
    ? UI_FOLDER_TREE_UNGROUPED_KEY
    : selectedId == null
      ? UI_FOLDER_TREE_ALL_KEY
      : `n-${selectedId}`

  return (
    <aside className="ui-folder-tree-aside content-card">
      <div className="aside-head">
        <IconFolderOpen size={18} className="aside-head__icon" />
        <span className="aside-head__title">{title}</span>
        {onAdd ? (
          <div className="aside-head__actions">
            <button type="button" className="aside-head__add" title={addTitle} aria-label={addTitle} onClick={onAdd}>
              <IconPlus size={14} stroke={2.5} />
            </button>
          </div>
        ) : null}
      </div>
      <div className="aside-scroll">
        <ul className="studio-tree-list">
          <li>
            <div className={`tree-node-row${selectedKey === UI_FOLDER_TREE_ALL_KEY ? ' is-selected' : ''}`}>
              <button
                type="button"
                className="tree-node-row__toggle is-placeholder"
                disabled
                aria-hidden
                tabIndex={-1}
              />
              <button
                type="button"
                className="tree-node-row__main"
                onClick={() => {
                  onSelect(undefined)
                }}
              >
                <span className="tree-node">
                  <IconFolder size={14} className="tree-node__ico tree-node__ico--folder" />
                  <span className="tree-node__text">{allLabel} ({allCount})</span>
                </span>
              </button>
            </div>
          </li>
          {ungroupedLabel && onSelectUngrouped ? (
            <li>
              <div
                className={`tree-node-row${selectedKey === UI_FOLDER_TREE_UNGROUPED_KEY ? ' is-selected' : ''}`}
              >
                <button
                  type="button"
                  className="tree-node-row__toggle is-placeholder"
                  disabled
                  aria-hidden
                  tabIndex={-1}
                />
                <button type="button" className="tree-node-row__main" onClick={onSelectUngrouped}>
                  <span className="tree-node">
                    <IconFolder size={14} className="tree-node__ico tree-node__ico--folder" />
                    <span className="tree-node__text">{ungroupedLabel} ({ungroupedCount})</span>
                  </span>
                </button>
              </div>
            </li>
          ) : null}
        </ul>
        {treeNodes.length ? (
          <StudioTree
            nodes={treeNodes}
            selectedKey={selectedKey}
            onSelect={(node) => onSelect(node.id)}
            renderNode={(node) => (
              <span className="tree-node">
                <IconFolder size={14} className="tree-node__ico tree-node__ico--folder" />
                <span className="tree-node__text">
                  {node.name}
                  {node.count ? ` (${node.count})` : ''}
                </span>
              </span>
            )}
          />
        ) : emptyText ? (
          <p className="tree-dm-hint">{emptyText}</p>
        ) : null}
      </div>
    </aside>
  )
}
