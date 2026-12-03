import { useMemo } from 'react'
import type { UiCaseSuiteTreeNode } from '@/api/uitest/types'
import { UiFolderTreeAside, type UiFolderTreeNode } from './UiFolderTreeAside'

export { UI_FOLDER_TREE_ALL_KEY as UI_SUITE_TREE_ALL_KEY } from './UiFolderTreeAside'

function mapSuiteTree(nodes: UiCaseSuiteTreeNode[]): UiFolderTreeNode[] {
  return nodes.map((node) => ({
    id: node.id,
    name: node.name,
    count: node.case_count,
    children: node.children?.length ? mapSuiteTree(node.children) : undefined,
  }))
}

interface UiSuiteTreeAsideProps {
  title: string
  allLabel: string
  allCount: number
  suiteTree: UiCaseSuiteTreeNode[]
  selectedId?: number
  onSelect: (id: number | undefined) => void
  onAdd?: () => void
  addTitle?: string
  emptyText?: string
}

export function UiSuiteTreeAside({
  title,
  allLabel,
  allCount,
  suiteTree,
  selectedId,
  onSelect,
  onAdd,
  addTitle,
  emptyText,
}: UiSuiteTreeAsideProps) {
  const tree = useMemo(() => mapSuiteTree(suiteTree), [suiteTree])

  return (
    <UiFolderTreeAside
      title={title}
      allLabel={allLabel}
      allCount={allCount}
      tree={tree}
      selectedId={selectedId}
      onSelect={onSelect}
      onAdd={onAdd}
      addTitle={addTitle}
      emptyText={emptyText}
    />
  )
}
