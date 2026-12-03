import { request } from '@/api/request'
import { createFlatCrudMethods } from '@/api/shared/crudApi'
import { APP_AUTOMATION_BASE } from './constants'

const API_PATH = `${APP_AUTOMATION_BASE}/monkey`
const crud = createFlatCrudMethods(API_PATH)

/** Monkey 测试任务列表 */
export function fetchListAppMonkeyTask(query?: Record<string, unknown>) {
  return crud.list(query)
}

/** Monkey 测试任务详情 */
export function fetchDetailAppMonkeyTask(id: number) {
  return crud.detail(id)
}

/** 创建 Monkey 测试任务 */
export function fetchCreateAppMonkeyTask(data: Record<string, unknown>) {
  return crud.create(data)
}

/** 更新 Monkey 测试任务 */
export function fetchUpdateAppMonkeyTask(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

/** 删除 Monkey 测试任务 */
export function fetchDeleteAppMonkeyTask(ids: number[]) {
  return crud.delete(ids)
}

/** 启动 Monkey 测试 */
export function fetchStartAppMonkeyTask(id: number) {
  return request({ 
    method: 'post', 
    url: `${API_PATH}/start/${id}` 
  })
}

/** 停止 Monkey 测试 */
export function fetchStopAppMonkeyTask(id: number) {
  return request({ 
    method: 'post', 
    url: `${API_PATH}/stop/${id}` 
  })
}

/** 获取 Monkey 测试状态 */
export function fetchAppMonkeyTaskStatus(id: number) {
  return request({ 
    method: 'get', 
    url: `${API_PATH}/status/${id}` 
  })
}

const AppAutoMonkeyAPI = {
  listTask: fetchListAppMonkeyTask,
  detailTask: fetchDetailAppMonkeyTask,
  createTask: fetchCreateAppMonkeyTask,
  updateTask: fetchUpdateAppMonkeyTask,
  deleteTask: fetchDeleteAppMonkeyTask,
  start: fetchStartAppMonkeyTask,
  stop: fetchStopAppMonkeyTask,
  status: fetchAppMonkeyTaskStatus,
}

export default AppAutoMonkeyAPI

export const listAppMonkeyTaskApi = fetchListAppMonkeyTask
export const detailAppMonkeyTaskApi = fetchDetailAppMonkeyTask
export const createAppMonkeyTaskApi = fetchCreateAppMonkeyTask
export const updateAppMonkeyTaskApi = fetchUpdateAppMonkeyTask
export const deleteAppMonkeyTaskApi = fetchDeleteAppMonkeyTask
export const startAppMonkeyTaskApi = fetchStartAppMonkeyTask
export const stopAppMonkeyTaskApi = fetchStopAppMonkeyTask
export const appMonkeyTaskStatusApi = fetchAppMonkeyTaskStatus
