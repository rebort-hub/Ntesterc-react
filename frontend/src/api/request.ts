import type { AxiosRequestConfig } from 'axios'
import http from '@/lib/request'

export type ServiceMethod = 'get' | 'post' | 'put' | 'patch' | 'delete'

export interface ServiceRequestConfig extends Omit<AxiosRequestConfig, 'method' | 'url'> {
  url: string
  method?: ServiceMethod
  data?: unknown
  params?: unknown
  skipErrorToast?: boolean
}

export function request<T = unknown>(config: ServiceRequestConfig): Promise<T> {
  const { url, method = 'get', data, params, ...rest } = config
  const verb = method.toLowerCase() as ServiceMethod

  if (verb === 'get') {
    return http.get<T>(url, { params, ...rest })
  }
  if (verb === 'delete') {
    return http.delete<T>(url, { data, params, ...rest })
  }
  if (verb === 'post') {
    return http.post<T>(url, data, { params, ...rest })
  }
  if (verb === 'put') {
    return http.put<T>(url, data, { params, ...rest })
  }
  return http.patch<T>(url, data, { params, ...rest })
}

export default request
