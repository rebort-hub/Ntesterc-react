import { request } from '@/api/request'

/** 菜单树 */
export function fetchGetMenuTree(params?: Record<string, unknown>) {
  return request<Api.SystemModule.Menu[]>({
    method: 'get',
    url: '/system/menu/tree',
    params,
  })
}

/** 菜单详情 */
export function fetchGetMenuDetail(id: number) {
  return request<Api.SystemModule.Menu>({
    method: 'get',
    url: `/system/menu/detail/${id}`,
  })
}

/** 创建菜单 */
export function fetchCreateMenu(data: unknown) {
  return request({ 
    method: 'post', 
    url: '/system/menu/create', 
    data 
  })
}

/** 更新菜单 */
export function fetchUpdateMenu(id: number, data: unknown) {
  return request({ 
    method: 'put', 
    url: `/system/menu/update/${id}`, 
    data 
  })
}

/** 删除菜单（支持批量） */
export function fetchDeleteMenu(ids: number[]) {
  return request<void>({
    method: 'delete',
    url: '/system/menu/delete',
    data: ids,
  })
}

/** 批量修改菜单状态 */
export function fetchBatchSetMenuStatus(data: Api.SystemModule.BatchSetAvailable) {
  return request<void>({
    method: 'patch',
    url: '/system/menu/available/setting',
    data,
  })
}

const MenuAPI = {
  listMenuTree: fetchGetMenuTree,
  detailMenu: fetchGetMenuDetail,
  createMenu: fetchCreateMenu,
  updateMenu: fetchUpdateMenu,
  deleteMenu: fetchDeleteMenu,
  batchMenu: fetchBatchSetMenuStatus,
}

export default MenuAPI

export const listMenuTreeApi = fetchGetMenuTree
export const getMenuDetailApi = fetchGetMenuDetail
export const createMenuApi = fetchCreateMenu
export const updateMenuApi = fetchUpdateMenu
export const deleteMenuApi = fetchDeleteMenu
export const batchMenuApi = fetchBatchSetMenuStatus
export const batchUpdateMenuStatusApi = fetchBatchSetMenuStatus
