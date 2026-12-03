interface TreeNode {
  id?: any
  type?: number
  children?: TreeNode[]
  [key: string]: any
}

interface FieldNames {
  title?: string
  value?: string
  key?: string
  label?: string
}

/** 过滤可作为父级的节点（目录、菜单） */
export function filterParentMenuNodes(nodes: TreeNode[] = []): TreeNode[] {
  return nodes
    .filter((node) => node.type === 1 || node.type === 2)
    .map((node) => ({
      ...node,
      children: node.children?.length ? filterParentMenuNodes(node.children) : [],
    }))
}

/** 转为面板树节点 */
export function toPanelTreeData(
  nodes: TreeNode[] = [],
  fieldNames: FieldNames = { title: 'name', key: 'id' },
): Array<{ id: any; label: any; children?: any[] }> {
  return nodes.map((node) => ({
    id: node[fieldNames.key || 'id'],
    label: node[fieldNames.title || 'name'],
    children: node.children?.length ? toPanelTreeData(node.children, fieldNames) : undefined,
  }))
}

/** 扁平化为 Select items（带缩进） */
export function flattenTreeSelectItems(
  nodes: TreeNode[] = [],
  fieldNames: FieldNames = { label: 'name', value: 'id' },
  depth = 0,
): Array<{ id: string; label: string; value: string }> {
  const labelKey = fieldNames.label || fieldNames.title || 'name'
  const valueKey = fieldNames.value || 'id'
  const result: Array<{ id: string; label: string; value: string }> = []

  nodes.forEach((node) => {
    const value = String(node[valueKey])
    result.push({
      id: value,
      value,
      label: `${'\u3000'.repeat(depth)}${node[labelKey] ?? ''}`,
    })
    if (node.children?.length) {
      result.push(...flattenTreeSelectItems(node.children, fieldNames, depth + 1))
    }
  })

  return result
}

export function findTreeNodeById(id: any, nodes: TreeNode[] = []): TreeNode | null {
  if (id == null) return null
  for (const node of nodes) {
    if (node.id === id) return node
    if (node.children?.length) {
      const found = findTreeNodeById(id, node.children)
      if (found) return found
    }
  }
  return null
}

export function collectTreeIds(nodes: TreeNode[] = []): any[] {
  const ids: any[] = []
  const walk = (rows: TreeNode[]) => {
    rows.forEach((row) => {
      ids.push(row.id)
      if (row.children?.length) walk(row.children)
    })
  }
  walk(nodes)
  return ids
}

export function collectExpandableKeys(nodes: TreeNode[] = []): any[] {
  const keys: any[] = []
  const walk = (rows: TreeNode[]) => {
    rows.forEach((row) => {
      if (row.children?.length) {
        keys.push(row.id)
        walk(row.children)
      }
    })
  }
  walk(nodes)
  return keys
}
