import { useMemo } from 'react'
import type { ProjectTestCaseModuleTreeNode } from '@/api/project/types'
import { UiFolderTreeAside, type UiFolderTreeNode } from '@/pages/uitest/components/UiFolderTreeAside'

export type ProjectTestCaseModuleScope = 'all' | 'ungrouped' | number

function mapModuleTree(nodes: ProjectTestCaseModuleTreeNode[]): UiFolderTreeNode[] {
  return nodes.map((node) => ({
    id: node.id,
    name: node.name,
    count: node.case_count,
    children: node.children?.length ? mapModuleTree(node.children) : undefined,
  }))
}

interface ProjectTestCaseModuleAsideProps {
  tree: ProjectTestCaseModuleTreeNode[]
  totalCases: number
  ungroupedCases: number
  scope: ProjectTestCaseModuleScope
  onScopeChange: (scope: ProjectTestCaseModuleScope) => void
  onAdd?: () => void
  emptyText?: string
}

export function ProjectTestCaseModuleAside({
  tree,
  totalCases,
  ungroupedCases,
  scope,
  onScopeChange,
  onAdd,
  emptyText,
}: ProjectTestCaseModuleAsideProps) {
  const folderTree = useMemo(() => mapModuleTree(tree), [tree])
  const selectedId = typeof scope === 'number' ? scope : undefined
  const ungroupedSelected = scope === 'ungrouped'

  return (
    <UiFolderTreeAside
      title="用例分组"
      allLabel="全部用例"
      allCount={totalCases}
      tree={folderTree}
      selectedId={selectedId}
      ungroupedLabel="未分组"
      ungroupedCount={ungroupedCases}
      ungroupedSelected={ungroupedSelected}
      onSelect={(id) => onScopeChange(id == null ? 'all' : id)}
      onSelectUngrouped={() => onScopeChange('ungrouped')}
      onAdd={onAdd}
      addTitle="新建分组"
      emptyText={emptyText}
    />
  )
}
