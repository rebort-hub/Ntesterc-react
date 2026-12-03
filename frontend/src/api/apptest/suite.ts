import { request } from '@/api/request'
import { createFlatCrudMethods } from '@/api/shared/crudApi'
import { APP_AUTOMATION_BASE } from './constants'

const API_PATH = `${APP_AUTOMATION_BASE}/suite`
const crud = createFlatCrudMethods(API_PATH)

export function fetchListAppSuite(query?: Record<string, unknown>) {
  return crud.list(query)
}

export function fetchDetailAppSuite(id: number) {
  return crud.detail(id)
}

export function fetchCreateAppSuite(data: Record<string, unknown>) {
  return crud.create(data)
}

export function fetchUpdateAppSuite(id: number, data: Record<string, unknown>) {
  return crud.update(id, data)
}

export function fetchDeleteAppSuite(ids: number[]) {
  return crud.delete(ids)
}

export function fetchTreeAppSuite(projectId: number) {
  return request({
    method: 'get',
    params: { project_id: projectId },
    url: `${API_PATH}/tree`,
  })
}

const AppAutoSuiteAPI = {
  listSuite: fetchListAppSuite,
  detailSuite: fetchDetailAppSuite,
  createSuite: fetchCreateAppSuite,
  updateSuite: fetchUpdateAppSuite,
  deleteSuite: fetchDeleteAppSuite,
  treeSuite: fetchTreeAppSuite,
}

export default AppAutoSuiteAPI
