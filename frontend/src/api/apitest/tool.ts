import { request } from '@/api/request'
import { API_AUTOMATION_BASE } from './constants'

const API_PATH = `${API_AUTOMATION_BASE}/tool`

/** 工具服务探活 */
export function fetchPingApiAutoTool() {
  return request({ 
    method: 'get', 
    url: `${API_PATH}/ping` 
  })
}

/** 内置函数列表 */
export function fetchApiAutoToolBuiltins() {
  return request({ 
    method: 'get', 
    url: `${API_PATH}/builtins` 
  })
}

/** JSONPath 提取 */
export function fetchApiAutoToolJsonPath(data: { payload: unknown; json_path: string }) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/json-path` 
  })
}

/** HTTP 请求预览 */
export function fetchApiAutoToolHttpPreview(data: Record<string, unknown>) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/http-preview` 
  })
}

/** 协议请求预览 */
export function fetchApiAutoToolProtocolPreview(data: Record<string, unknown>) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/protocol-preview` 
  })
}

/** 导入 OpenAPI */
export function fetchImportApiAutoOpenapi(data: Record<string, unknown>) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/import/openapi` 
  })
}

/** 导入 Postman */
export function fetchImportApiAutoPostman(data: Record<string, unknown>) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/import/postman` 
  })
}

/** 导入 Swagger URL */
export function fetchImportApiAutoSwaggerUrl(data: Record<string, unknown>) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/import/swagger-url` 
  })
}

/** 通用导入 */
export function fetchImportApiAutoGeneric(data: Record<string, unknown>) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/import/generic` 
  })
}

/** 导入 cURL */
export function fetchImportApiAutoCurl(data: Record<string, unknown>) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/import/curl` 
  })
}

/** 导入 HAR */
export function fetchImportApiAutoHar(data: Record<string, unknown>) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/import/har` 
  })
}

/** 导入 HTTP 日志 */
export function fetchImportApiAutoHttpLog(data: Record<string, unknown>) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/import/http-log` 
  })
}

/** 导入 Dubbo 日志 */
export function fetchImportApiAutoDubboLog(data: Record<string, unknown>) {
  return request({ 
    data, 
    method: 'post', 
    url: `${API_PATH}/import/dubbo-log` 
  })
}

const ApiAutoToolAPI = {
  ping: fetchPingApiAutoTool,
  builtins: fetchApiAutoToolBuiltins,
  jsonPath: fetchApiAutoToolJsonPath,
  httpPreview: fetchApiAutoToolHttpPreview,
  protocolPreview: fetchApiAutoToolProtocolPreview,
  importOpenapi: fetchImportApiAutoOpenapi,
  importPostman: fetchImportApiAutoPostman,
  importSwaggerUrl: fetchImportApiAutoSwaggerUrl,
  importGeneric: fetchImportApiAutoGeneric,
  importCurl: fetchImportApiAutoCurl,
  importHar: fetchImportApiAutoHar,
  importHttpLog: fetchImportApiAutoHttpLog,
  importDubboLog: fetchImportApiAutoDubboLog,
}

export default ApiAutoToolAPI

export const pingApiAutoToolApi = fetchPingApiAutoTool
export const builtinsApiAutoToolApi = fetchApiAutoToolBuiltins
