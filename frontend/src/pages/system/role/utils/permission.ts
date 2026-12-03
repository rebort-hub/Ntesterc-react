interface TreeNode {
  id?: string | number
  value?: string | number
  children?: TreeNode[]
}

function treeNodeId(node: TreeNode): number {
  return Number(node.id ?? node.value)
}

export function checkParentChildLinked(menuIds: number[] = [], menuTree: TreeNode[] = []): boolean {
  if (!menuIds.length || !menuTree.length) return false

  const menuMap = new Map<number, TreeNode>()
  const buildMenuMap = (menus: TreeNode[]) => {
    menus.forEach((menu) => {
      menuMap.set(treeNodeId(menu), menu)
      if (menu.children?.length) buildMenuMap(menu.children)
    })
  }
  buildMenuMap(menuTree)

  for (const menuId of menuIds) {
    const menu = menuMap.get(menuId)
    if (!menu) continue

    if (menu.children?.length) {
      const hasUnselectedChildren = menu.children.some(
        (child) => !menuIds.includes(treeNodeId(child)),
      )
      if (hasUnselectedChildren) return false
    }

    const parentMenu = findParentMenu(menuId, menuTree)
    if (parentMenu && !menuIds.includes(treeNodeId(parentMenu))) {
      return false
    }
  }

  return true
}

export function findParentMenu(menuId: number, menuTree: TreeNode[] = []): TreeNode | null {
  for (const menu of menuTree) {
    if (menu.children) {
      for (const child of menu.children) {
        if (treeNodeId(child) === menuId) return menu
        const found = findParentMenu(menuId, [child])
        if (found) return found
      }
    }
  }
  return null
}

/** 为已选菜单补齐所有祖先 id */
export function expandMenuIdsWithAncestors(checkedIds: number[] = [], roots: TreeNode[] = []): number[] {
  const parentById = new Map<number, number | undefined>()
  const walk = (nodes: TreeNode[], parent: number | undefined) => {
    for (const node of nodes) {
      const id = treeNodeId(node)
      parentById.set(id, parent)
      if (node.children?.length) walk(node.children, id)
    }
  }
  walk(roots, undefined)

  const out = new Set<number>()
  for (const id of checkedIds) {
    let cur: number | undefined = id
    while (cur !== undefined) {
      out.add(cur)
      cur = parentById.get(cur)
    }
  }
  return [...out]
}

export function normalizeCheckedKeys(checkedKeys: any): number[] {
  if (Array.isArray(checkedKeys)) {
    return checkedKeys.map((key) => Number(key))
  }
  return (checkedKeys?.checked || []).map((key: any) => Number(key))
}
