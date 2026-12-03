import type { BackendPageResult } from '@/api/adapters/page'
import { adaptBackendPage, toBackendPageParams } from '@/api/adapters/page'
import { request } from '@/api/request'

export function createProjectCrudApi<T = Record<string, unknown>, F = Record<string, unknown>>(basePath: string) {
  const list = async (params?: Record<string, unknown>) => {
    const page = await request<BackendPageResult<T>>({
      method: 'get',
      url: `${basePath}/list`,
      params: toBackendPageParams(params),
    })
    return adaptBackendPage(page, params ?? {})
  }

  const detail = (id: number) =>
    request<T>({
      method: 'get',
      url: `${basePath}/detail/${id}`,
    })

  const create = (data: F) =>
    request<T>({
      method: 'post',
      url: `${basePath}/create`,
      data,
    })

  const update = (id: number, data: F) =>
    request<T>({
      method: 'put',
      url: `${basePath}/update/${id}`,
      data,
    })

  const remove = (ids: number[]) =>
    request<void>({
      method: 'delete',
      url: `${basePath}/delete`,
      data: ids,
    })

  const patchStatus = (data: { ids: number[]; status: string }) =>
    request<void>({
      method: 'patch',
      url: `${basePath}/available/setting`,
      data,
    })

  return { list, detail, create, update, remove, patchStatus }
}
