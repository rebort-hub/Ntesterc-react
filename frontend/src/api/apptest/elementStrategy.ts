import { createFlatCrudMethods } from '@/api/shared/crudApi'
import { APP_AUTOMATION_BASE } from './constants'

const API_PATH = `${APP_AUTOMATION_BASE}/element-strategy`
const crud = createFlatCrudMethods(API_PATH)

/** 元素定位策略列表 */
export function fetchListAppElementStrategy(query?: Record<string, unknown>) {
  return crud.list(query)
}

/** 元素定位策略详情 */
export function fetchDetailAppElementStrategy(id: number) {
  return crud.detail(id)
}

/** 创建元素定位策略 */
export function fetchCreateAppElementStrategy(data: Record<string, unknown>) {
  return crud.create(data)
}

/** 更新元素定位策略 */
export function fetchUpdateAppElementStrategy(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

/** 删除元素定位策略 */
export function fetchDeleteAppElementStrategy(ids: number[]) {
  return crud.delete(ids)
}

const AppAutoElementStrategyAPI = {
  listStrategy: fetchListAppElementStrategy,
  detailStrategy: fetchDetailAppElementStrategy,
  createStrategy: fetchCreateAppElementStrategy,
  updateStrategy: fetchUpdateAppElementStrategy,
  deleteStrategy: fetchDeleteAppElementStrategy,
}

export default AppAutoElementStrategyAPI

export const listAppElementStrategyApi = fetchListAppElementStrategy
export const detailAppElementStrategyApi = fetchDetailAppElementStrategy
export const createAppElementStrategyApi = fetchCreateAppElementStrategy
export const updateAppElementStrategyApi = fetchUpdateAppElementStrategy
export const deleteAppElementStrategyApi = fetchDeleteAppElementStrategy
