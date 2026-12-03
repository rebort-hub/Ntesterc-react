import { useCallback, useEffect, useMemo, useState } from 'react'
import { Drawer } from '@ntestercui/Drawer'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import { Button } from '@ntestercui/Button'
import { Checkbox } from '@ntestercui/Checkbox'
import { IconArrowsMaximize, IconArrowsMinimize, IconInfoCircle } from '@tabler/icons-react'
import CheckTree, { type CheckTreeNode } from '@/components/business/CheckTree'
import { SectionLoading } from '@/components/common/LoadingSpinner'
import { listDeptTreeApi } from '@/api/system/dept'
import { listMenuTreeApi } from '@/api/system/menu'
import { getRoleDetailApi, setRolePermissionApi } from '@/api/system/role'
import { useUserStore } from '@/store/useUserStore'
import { collectTreeIds, toPanelTreeData } from '@/utils/core/tree'
import toast from '@/utils/core/toast'
import { expandMenuIdsWithAncestors } from '../utils/permission'
import '../role-permission.css'

const DATA_SCOPE_OPTIONS = [
  { id: '1', value: '1', label: '仅本人数据权限' },
  { id: '2', value: '2', label: '本部门数据权限' },
  { id: '3', value: '3', label: '本部门及以下数据权限' },
  { id: '4', value: '4', label: '全部数据权限' },
  { id: '5', value: '5', label: '自定义数据权限' },
]

interface RolePermissionDrawerProps {
  open?: boolean
  roleId?: number
  roleName?: string
  onClose?: () => void
  onSaved?: () => void
}

function filterNodes(nodes: CheckTreeNode[], keyword: string): CheckTreeNode[] {
  if (!keyword.trim()) return nodes
  const q = keyword.trim().toLowerCase()
  const walk = (list: CheckTreeNode[]): CheckTreeNode[] =>
    list
      .map((node) => {
        const children = node.children?.length ? walk(node.children) : []
        const matched = String(node.label || '')
          .toLowerCase()
          .includes(q)
        if (matched || children.length) {
          return { ...node, children: children.length ? children : undefined }
        }
        return null
      })
      .filter(Boolean) as CheckTreeNode[]
  return walk(nodes)
}

function RolePermissionDrawer({ open, roleId, roleName, onClose, onSaved }: RolePermissionDrawerProps) {
  const fetchUserInfo = useUserStore((s) => s.fetchUserInfo)
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [dataScope, setDataScope] = useState(1)
  const [deptTreeRaw, setDeptTreeRaw] = useState<any[]>([])
  const [menuTreeRaw, setMenuTreeRaw] = useState<any[]>([])
  const [deptCheckedIds, setDeptCheckedIds] = useState<Array<string | number>>([])
  const [menuCheckedIds, setMenuCheckedIds] = useState<Array<string | number>>([])
  const [deptFilterText, setDeptFilterText] = useState('')
  const [menuFilterText, setMenuFilterText] = useState('')
  const [parentChildLinked, setParentChildLinked] = useState(true)

  const deptNodes = useMemo(() => toPanelTreeData(deptTreeRaw) as CheckTreeNode[], [deptTreeRaw])
  const menuNodes = useMemo(() => toPanelTreeData(menuTreeRaw) as CheckTreeNode[], [menuTreeRaw])
  const filteredDeptNodes = useMemo(() => filterNodes(deptNodes, deptFilterText), [deptNodes, deptFilterText])
  const filteredMenuNodes = useMemo(() => filterNodes(menuNodes, menuFilterText), [menuNodes, menuFilterText])

  const init = useCallback(async () => {
    if (!roleId) return
    setLoading(true)
    try {
      const [deptTree, menuTree, roleDetail] = await Promise.all([
        listDeptTreeApi(),
        listMenuTreeApi({ menu_client: 'pc' }),
        getRoleDetailApi(roleId),
      ])
      setDeptTreeRaw(Array.isArray(deptTree) ? deptTree : [])
      setMenuTreeRaw(Array.isArray(menuTree) ? menuTree : [])
      setDataScope(roleDetail?.data_scope || 1)
      setMenuCheckedIds(roleDetail?.menus?.map((menu: any) => menu.id) || [])
      setDeptCheckedIds(roleDetail?.depts?.map((dept: any) => dept.id) || [])
      setDeptFilterText('')
      setMenuFilterText('')
      setParentChildLinked(true)
    } catch (error: any) {
      toast.error(error)
      onClose?.()
    } finally {
      setLoading(false)
    }
  }, [roleId, onClose])

  useEffect(() => {
    if (open && roleId) void init()
  }, [open, roleId, init])

  const handleSelectAllMenus = (checked: boolean) => {
    setMenuCheckedIds(checked ? collectTreeIds(menuTreeRaw) : [])
  }

  const handleSubmit = async () => {
    if (roleId === 1) {
      toast.warning('系统默认角色，不可操作')
      return
    }
    if (!roleId) return
    setSubmitting(true)
    try {
      const rawMenuIds = menuCheckedIds.map(Number)
      const menuIds = parentChildLinked ? expandMenuIdsWithAncestors(rawMenuIds, menuTreeRaw) : rawMenuIds
      const deptIds = dataScope === 5 ? deptCheckedIds.map(Number) : []
      await setRolePermissionApi({
        role_ids: [roleId],
        menu_ids: menuIds,
        data_scope: dataScope,
        dept_ids: deptIds,
      })
      await fetchUserInfo().catch(() => {})
      toast.success('权限设置成功')
      onSaved?.()
      onClose?.()
    } catch (error: any) {
      toast.error(error)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Drawer open={!!open} onOpenChange={(next) => !next && onClose?.()} placement="right" width="52rem">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">【{roleName || ''}】权限分配</h3>
          <p className="text-description mt-1 text-sm">配置菜单权限与数据范围</p>
        </div>
        <div className="flex gap-2">
          <Button colors="neutral" variant="light" onClick={onClose}>
            取消
          </Button>
          <Button disabled={submitting || loading} onClick={() => void handleSubmit()}>
            {submitting ? '提交中…' : '确定'}
          </Button>
        </div>
      </div>

      {loading ? (
        <SectionLoading className="min-h-80 py-0" />
      ) : (
        <div className="role-perm-drawer__layout">
          <aside className="role-perm-drawer__data">
            <div className="role-perm-drawer__section-title">
              数据授权
              <IconInfoCircle size={14} className="text-description" />
            </div>
            <Select
              className="w-full"
              value={String(dataScope)}
              onValueChange={(v) => setDataScope(Number(v))}
              items={DATA_SCOPE_OPTIONS}
            />
            {dataScope === 5 && deptNodes.length ? (
              <div className="role-perm-drawer__tree-box mt-3">
                <Input
                  placeholder="部门名称"
                  value={deptFilterText}
                  onChange={(e) => setDeptFilterText(e.target.value)}
                />
                <CheckTree
                  className="mt-2 max-h-[52vh]"
                  nodes={filteredDeptNodes}
                  checkedIds={deptCheckedIds}
                  onChange={setDeptCheckedIds}
                />
              </div>
            ) : null}
          </aside>

          <main className="role-perm-drawer__menu">
            <div className="role-perm-drawer__section-title">
              菜单授权
              <IconInfoCircle size={14} className="text-description" />
            </div>
            <div className="role-perm-drawer__toolbar">
              <Input
                className="role-perm-drawer__toolbar-input"
                placeholder="菜单名称"
                value={menuFilterText}
                onChange={(e) => setMenuFilterText(e.target.value)}
              />
              <div className="role-perm-drawer__toolbar-actions">
                <Button
                  size="sm"
                  variant="bordered"
                  colors="neutral"
                  onClick={() => handleSelectAllMenus(menuCheckedIds.length < collectTreeIds(menuTreeRaw).length)}
                >
                  {menuCheckedIds.length < collectTreeIds(menuTreeRaw).length ? (
                    <IconArrowsMaximize size={14} />
                  ) : (
                    <IconArrowsMinimize size={14} />
                  )}
                  {menuCheckedIds.length < collectTreeIds(menuTreeRaw).length ? '全选' : '清空'}
                </Button>
                <Checkbox
                  checked={parentChildLinked}
                  onCheckedChange={(v) => setParentChildLinked(v === true)}
                >
                  提交时补齐父级
                </Checkbox>
              </div>
            </div>
            <div className="role-perm-drawer__tree-box role-perm-drawer__menu-tree-box">
              <CheckTree
                className="max-h-[60vh]"
                nodes={filteredMenuNodes}
                checkedIds={menuCheckedIds}
                onChange={setMenuCheckedIds}
              />
            </div>
          </main>
        </div>
      )}
    </Drawer>
  )
}

export default RolePermissionDrawer
