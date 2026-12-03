import type { BackendPageResult } from '@/api/adapters/page'
import { adaptBackendPage, fetchAllBackendPages, toBackendPageParams } from '@/api/adapters/page'
import { request } from '@/api/request'

type RoleSearchParams = Api.SystemModule.RoleSearchParams

/** 角色分页列表 */
export async function fetchGetRoleList(params?: RoleSearchParams) {
  const page = await request<BackendPageResult<Api.SystemModule.Role>>({
    method: 'get',
    params: toBackendPageParams(params),
    url: '/system/role/list',
  })

  return adaptBackendPage(page, params ?? {})
}

/** 角色详情 */
export function fetchGetRoleDetail(id: number) {
  return request<Api.SystemModule.Role>({
    method: 'get',
    url: `/system/role/detail/${id}`,
  })
}

/** 创建角色 */
export function fetchCreateRole(data: Api.SystemModule.RoleForm) {
  return request<Api.SystemModule.Role>({
    method: 'post',
    url: '/system/role/create',
    data,
  })
}

/** 更新角色 */
export function fetchUpdateRole(id: number, data: Api.SystemModule.RoleForm) {
  return request<Api.SystemModule.Role>({
    method: 'put',
    url: `/system/role/update/${id}`,
    data,
  })
}

/** 删除角色（支持批量） */
export function fetchDeleteRole(ids: number[]) {
  return request<void>({
    method: 'delete',
    url: '/system/role/delete',
    data: ids,
  })
}

/** 批量修改角色状态 */
export function fetchBatchSetRoleStatus(data: Api.SystemModule.BatchSetAvailable) {
  return request<void>({
    method: 'patch',
    url: '/system/role/available/setting',
    data,
  })
}

/** 导出角色 */
export function fetchExportRole(data?: unknown) {
  return request<Blob>({
    method: 'post',
    url: '/system/role/export',
    data,
    responseType: 'blob',
  })
}

/** 设置角色权限 */
export function fetchSetRolePermission(data: Api.SystemModule.RolePermissionSetting) {
  return request<void>({
    method: 'patch',
    url: '/system/role/permission/setting',
    data,
  })
}

/** 角色下拉选项（仅启用） */
export async function fetchGetRoleOptions() {
  return fetchAllBackendPages<Api.SystemModule.IdNameItem & { status?: string }>(async ({ current, size }) => {
    return request<BackendPageResult<Api.SystemModule.IdNameItem & { status?: string }>>({
      method: 'get',
      params: { page_no: current, page_size: size, status: '0' },
      url: '/system/role/list',
    })
  })
}

/** 扁平化菜单树 ID */
export function flattenMenuIds(menus: Api.SystemModule.Menu[] = []): number[] {
  const ids: number[] = []

  function walk(items: Api.SystemModule.Menu[]) {
    items.forEach((item) => {
      ids.push(item.id)
      if (item.children?.length) walk(item.children)
    })
  }

  walk(menus)
  return ids
}

/** 按菜单类型收集 ID */
export function collectMenuIdsByTypes(
  menus: Api.SystemModule.Menu[],
  types: Api.SystemModule.MenuType[],
): number[] {
  const ids: number[] = []

  function walk(items: Api.SystemModule.Menu[]) {
    items.forEach((item) => {
      if (types.includes(item.type)) ids.push(item.id)
      if (item.children?.length) walk(item.children)
    })
  }

  walk(menus)
  return ids
}

/** 按菜单类型过滤树 */
export function filterMenuTreeByTypes(
  menus: Api.SystemModule.Menu[],
  types: Api.SystemModule.MenuType[],
): Api.SystemModule.Menu[] {
  const result: Api.SystemModule.Menu[] = []

  menus.forEach((menu) => {
    const children = menu.children?.length ? filterMenuTreeByTypes(menu.children, types) : []
    const matched = types.includes(menu.type)

    if (matched || children.length) {
      result.push({ ...menu, children: children.length ? children : menu.children })
    }
  })

  return result
}

const RoleAPI = {
  listRole: fetchGetRoleList,
  detailRole: fetchGetRoleDetail,
  createRole: fetchCreateRole,
  updateRole: fetchUpdateRole,
  deleteRole: fetchDeleteRole,
  batchRole: fetchBatchSetRoleStatus,
  exportRole: fetchExportRole,
  setPermission: fetchSetRolePermission,
}

export default RoleAPI

export const listRoleApi = fetchGetRoleList
export const getRoleDetailApi = fetchGetRoleDetail
export const createRoleApi = fetchCreateRole
export const updateRoleApi = fetchUpdateRole
export const deleteRoleApi = fetchDeleteRole
export const batchRoleApi = fetchBatchSetRoleStatus
export const exportRoleApi = fetchExportRole
export const setRolePermissionApi = fetchSetRolePermission
