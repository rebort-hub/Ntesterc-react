import { createFlatCrudMethods } from '@/api/shared/crudApi'
import { APP_AUTOMATION_BASE } from './constants'

const API_PATH = `${APP_AUTOMATION_BASE}/launch-time`
const crud = createFlatCrudMethods(API_PATH)

/** 启动耗时记录列表 */
export function fetchListAppLaunchTimeRecord(query?: Record<string, unknown>) {
  return crud.list(query)
}

/** 启动耗时记录详情 */
export function fetchDetailAppLaunchTimeRecord(id: number) {
  return crud.detail(id)
}

/** 创建启动耗时记录 */
export function fetchCreateAppLaunchTimeRecord(data: Record<string, unknown>) {
  return crud.create(data)
}

/** 更新启动耗时记录 */
export function fetchUpdateAppLaunchTimeRecord(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

/** 删除启动耗时记录 */
export function fetchDeleteAppLaunchTimeRecord(ids: number[]) {
  return crud.delete(ids)
}

const AppAutoLaunchTimeAPI = {
  listRecord: fetchListAppLaunchTimeRecord,
  detailRecord: fetchDetailAppLaunchTimeRecord,
  createRecord: fetchCreateAppLaunchTimeRecord,
  updateRecord: fetchUpdateAppLaunchTimeRecord,
  deleteRecord: fetchDeleteAppLaunchTimeRecord,
}

export default AppAutoLaunchTimeAPI

export const listAppLaunchTimeRecordApi = fetchListAppLaunchTimeRecord
export const detailAppLaunchTimeRecordApi = fetchDetailAppLaunchTimeRecord
export const createAppLaunchTimeRecordApi = fetchCreateAppLaunchTimeRecord
export const updateAppLaunchTimeRecordApi = fetchUpdateAppLaunchTimeRecord
export const deleteAppLaunchTimeRecordApi = fetchDeleteAppLaunchTimeRecord
