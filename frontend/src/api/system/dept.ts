import { request } from '@/api/request'

type DeptSearchParams = Api.SystemModule.DeptSearchParams

function toDeptQueryParams(params?: DeptSearchParams) {
  const query: Record<string, unknown> = {}

  Object.entries(params ?? {}).forEach(([key, value]) => {
    if (value !== null && value !== undefined && value !== '') {
      query[key] = value
    }
  })

  return query
}

/** 部门树 */
export function fetchGetDeptTree(params?: DeptSearchParams) {
  return request<Api.SystemModule.Dept[]>({
    method: 'get',
    params: toDeptQueryParams(params),
    url: '/system/dept/tree',
  })
}

/** 部门详情 */
export function fetchGetDeptDetail(id: number) {
  return request<Api.SystemModule.Dept>({
    method: 'get',
    url: `/system/dept/detail/${id}`,
  })
}

/** 创建部门 */
export function fetchCreateDept(data: Api.SystemModule.DeptForm) {
  return request<Api.SystemModule.Dept>({
    method: 'post',
    url: '/system/dept/create',
    data,
  })
}

/** 更新部门 */
export function fetchUpdateDept(id: number, data: Api.SystemModule.DeptForm) {
  return request<Api.SystemModule.Dept>({
    method: 'put',
    url: `/system/dept/update/${id}`,
    data,
  })
}

/** 删除部门（支持批量） */
export function fetchDeleteDept(ids: number[]) {
  return request<void>({
    method: 'delete',
    url: '/system/dept/delete',
    data: ids,
  })
}

/** 批量修改部门状态 */
export function fetchBatchSetDeptStatus(data: Api.SystemModule.BatchSetAvailable) {
  return request<void>({
    method: 'patch',
    url: '/system/dept/available/setting',
    data,
  })
}

const DeptAPI = {
  listDept: fetchGetDeptTree,
  detailDept: fetchGetDeptDetail,
  createDept: fetchCreateDept,
  updateDept: fetchUpdateDept,
  deleteDept: fetchDeleteDept,
  batchDept: fetchBatchSetDeptStatus,
}

export default DeptAPI

export const listDeptTreeApi = fetchGetDeptTree
export const getDeptDetailApi = fetchGetDeptDetail
export const createDeptApi = fetchCreateDept
export const updateDeptApi = fetchUpdateDept
export const deleteDeptApi = fetchDeleteDept
export const batchDeptApi = fetchBatchSetDeptStatus
