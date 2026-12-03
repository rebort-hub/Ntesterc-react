import { useMemo } from 'react'
import type { AppCaseSuiteTreeNode } from '@/api/apptest/types'
import { UiFolderTreeAside, type UiFolderTreeNode } from '@/pages/uitest/components/UiFolderTreeAside'

export { UI_FOLDER_TREE_ALL_KEY as APP_SUITE_TREE_ALL_KEY } from '@/pages/uitest/components/UiFolderTreeAside'

function mapSuiteTree(nodes: AppCaseSuiteTreeNode[]): UiFolderTreeNode[] {
  return nodes.map((node) => ({
    id: node.id,
    name: node.name,
    count: node.case_count,
    children: node.children?.length ? mapSuiteTree(node.children) : undefined,
  }))
}

interface AppSuiteTreeAsideProps {
  title: string
  allLabel: string
  allCount: number
  suiteTree: AppCaseSuiteTreeNode[]
  selectedId?: number
  onSelect: (id: number | undefined) => void
  onAdd?: () => void
  addTitle?: string
  emptyText?: string
}

export function AppSuiteTreeAside({
  title,
  allLabel,
  allCount,
  suiteTree,
  selectedId,
  onSelect,
  onAdd,
  addTitle,
  emptyText,
}: AppSuiteTreeAsideProps) {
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
