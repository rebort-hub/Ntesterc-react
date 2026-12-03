import { request } from '@/api/request'

interface CrudMethods {
  create: (body: any) => Promise<any>
  delete: (ids: any) => Promise<any>
  detail: (id: any) => Promise<any>
  export: (body: any) => Promise<any>
  list: (query?: any) => Promise<any>
  patchStatus: (body: any) => Promise<any>
  update: (id: any, body: any) => Promise<any>
}

/** 扁平列表 CRUD */
export function createFlatCrudMethods(apiPath: string): CrudMethods {
  return {
    list: (query) => request({ method: 'get', params: query, url: `${apiPath}/list` }),
    detail: (id) => request({ method: 'get', url: `${apiPath}/detail/${id}` }),
    create: (body) => request({ data: body, method: 'post', url: `${apiPath}/create` }),
    update: (id, body) => request({ data: body, method: 'put', url: `${apiPath}/update/${id}` }),
    delete: (ids) => request({ data: ids, method: 'delete', url: `${apiPath}/delete` }),
    patchStatus: (body) => request({ data: body, method: 'patch', url: `${apiPath}/available/setting` }),
    export: (body) =>
      request({ data: body, method: 'post', responseType: 'blob' as const, url: `${apiPath}/export` }),
  }
}

/** 树形 CRUD */
export function createTreeCrudMethods(apiPath: string): Omit<CrudMethods, 'export'> {
  return {
    list: (query) => request({ method: 'get', params: query, url: `${apiPath}/tree` }),
    detail: (id) => request({ method: 'get', url: `${apiPath}/detail/${id}` }),
    create: (body) => request({ data: body, method: 'post', url: `${apiPath}/create` }),
    update: (id, body) => request({ data: body, method: 'put', url: `${apiPath}/update/${id}` }),
    delete: (ids) => request({ data: ids, method: 'delete', url: `${apiPath}/delete` }),
    patchStatus: (body) => request({ data: body, method: 'patch', url: `${apiPath}/available/setting` }),
  }
}
