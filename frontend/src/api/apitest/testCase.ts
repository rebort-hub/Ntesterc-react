import { request } from '@/api/request'
import { createFlatCrudMethods } from '@/api/shared/crudApi'
import { API_AUTOMATION_BASE } from './constants'

const API_PATH = `${API_AUTOMATION_BASE}/test-case`
const crud = createFlatCrudMethods(API_PATH)

/** 测试用例列表 */
export function fetchListApiAutoTestCase(query?: Record<string, unknown>) {
  return crud.list(query)
}

/** 测试用例详情 */
export function fetchDetailApiAutoTestCase(id: number) {
  return crud.detail(id)
}

/** 创建测试用例 */
export function fetchCreateApiAutoTestCase(data: Record<string, unknown>) {
  return crud.create(data)
}

/** 更新测试用例 */
export function fetchUpdateApiAutoTestCase(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

/** 删除测试用例 */
export function fetchDeleteApiAutoTestCase(ids: number[]) {
  return crud.delete(ids)
}

/** 测试用例树统计 */
export function fetchTreeStatsApiAutoTestCase(projectId: number) {
  return request({ 
    method: 'get', 
    params: { project_id: projectId }, 
    url: `${API_PATH}/tree-stats` 
  })
}

/** 测试用例高级查询 */
export function fetchQueryApiAutoTestCase(params: Record<string, unknown>) {
  return request({ 
    method: 'get', 
    params, 
    url: `${API_PATH}/query` 
  })
}

/** 运行测试用例 */
export function fetchRunApiAutoTestCase(id: number, data: Record<string, unknown>) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/run/${id}` 
  })
}

const ApiAutoTestCaseAPI = {
  listTestCase: fetchListApiAutoTestCase,
  detailTestCase: fetchDetailApiAutoTestCase,
  createTestCase: fetchCreateApiAutoTestCase,
  updateTestCase: fetchUpdateApiAutoTestCase,
  deleteTestCase: fetchDeleteApiAutoTestCase,
  treeStatsTestCase: fetchTreeStatsApiAutoTestCase,
  queryTestCase: fetchQueryApiAutoTestCase,
  runTestCase: fetchRunApiAutoTestCase,
}

export default ApiAutoTestCaseAPI

export const listApiAutoTestCaseApi = fetchListApiAutoTestCase
export const detailApiAutoTestCaseApi = fetchDetailApiAutoTestCase
export const createApiAutoTestCaseApi = fetchCreateApiAutoTestCase
export const updateApiAutoTestCaseApi = fetchUpdateApiAutoTestCase
export const deleteApiAutoTestCaseApi = fetchDeleteApiAutoTestCase
export const treeStatsApiAutoTestCaseApi = fetchTreeStatsApiAutoTestCase
export const runApiAutoTestCaseApi = fetchRunApiAutoTestCase
