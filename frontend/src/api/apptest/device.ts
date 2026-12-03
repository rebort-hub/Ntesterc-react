import { request } from '@/api/request'
import { createFlatCrudMethods } from '@/api/shared/crudApi'
import { APP_AUTOMATION_BASE } from './constants'

const API_PATH = `${APP_AUTOMATION_BASE}/device`
const crud = createFlatCrudMethods(API_PATH)

/** App 自动化设备列表 */
export function fetchListAppDevice(query?: Record<string, unknown>) {
  return crud.list(query)
}

/** App 自动化设备详情 */
export function fetchDetailAppDevice(id: number) {
  return crud.detail(id)
}

/** 创建 App 自动化设备 */
export function fetchCreateAppDevice(data: Record<string, unknown>) {
  return crud.create(data)
}

/** 更新 App 自动化设备 */
export function fetchUpdateAppDevice(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

/** 删除 App 自动化设备 */
export function fetchDeleteAppDevice(ids: number[]) {
  return crud.delete(ids)
}

/** 发现设备 */
export function fetchDiscoverAppDevice(data: { project_id: number; platforms?: string[]; auto_register?: boolean }) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/discover` 
  })
}

/** 刷新设备状态 */
export function fetchRefreshAppDevice(id: number) {
  return request({ 
    method: 'post', 
    url: `${API_PATH}/refresh/${id}` 
  })
}

/** 释放设备 */
export function fetchReleaseAppDevice(id: number) {
  return request({ 
    method: 'post', 
    url: `${API_PATH}/release/${id}` 
  })
}

/** 测试 Appium / AiTest / Hypium 驱动连通性 */
export function fetchProbeAppDeviceDriver(data: {
  platform: string
  device_id?: number
  execution_engine?: string
  driver_transport?: string
  appium_server?: string
  aitest_server?: string
  hypium_server?: string
}) {
  return request({
    data,
    method: 'post',
    url: `${API_PATH}/driver-probe`,
  })
}

/** 设备库筛选项 */
export function fetchAppDeviceCatalogFilters(projectId: number) {
  return request({
    method: 'get',
    url: `${API_PATH}/catalog/filters`,
    params: { project_id: projectId },
  })
}

const AppAutoDeviceAPI = {
  listDevice: fetchListAppDevice,
  detailDevice: fetchDetailAppDevice,
  createDevice: fetchCreateAppDevice,
  updateDevice: fetchUpdateAppDevice,
  deleteDevice: fetchDeleteAppDevice,
  discover: fetchDiscoverAppDevice,
  refresh: fetchRefreshAppDevice,
  release: fetchReleaseAppDevice,
  catalogFilters: fetchAppDeviceCatalogFilters,
  probeDriver: fetchProbeAppDeviceDriver,
}

export default AppAutoDeviceAPI

export const listAppDeviceApi = fetchListAppDevice
export const detailAppDeviceApi = fetchDetailAppDevice
export const createAppDeviceApi = fetchCreateAppDevice
export const updateAppDeviceApi = fetchUpdateAppDevice
export const deleteAppDeviceApi = fetchDeleteAppDevice
export const discoverAppDeviceApi = fetchDiscoverAppDevice
export const refreshAppDeviceApi = fetchRefreshAppDevice
export const releaseAppDeviceApi = fetchReleaseAppDevice
export const catalogFiltersAppDeviceApi = fetchAppDeviceCatalogFilters
