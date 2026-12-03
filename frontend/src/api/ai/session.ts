import type { BackendPageResult } from '@/api/adapters/page'
import { adaptBackendPage, toBackendPageParams } from '@/api/adapters/page'
import { request } from '@/api/request'
import { getToken } from '@/utils/core/auth'
import config from '@/config'

export interface AiChatStats {
  statistical_time: string
  user_count: number
  dept_count: number
  role_count: number
  agent_count: number
  chat_count: number
  msg_count: number
  position_count?: number
  mcp_count?: number
  total_tokens?: number
}

/** 会话分页列表 */
export async function fetchGetSessionList(params?: Api.Common.CommonSearchParams & Record<string, unknown>) {
  const page = await request<BackendPageResult<Record<string, unknown>>>({
    method: 'get',
    params: toBackendPageParams(params),
    url: '/ai/ai_chat/list',
  })

  return adaptBackendPage(page, params ?? {})
}

/** 会话统计 */
export function fetchGetSessionStats(forceRefresh?: boolean) {
  return request({
    method: 'get',
    url: '/ai/ai_chat/stats',
    params: forceRefresh !== undefined ? { force_refresh: forceRefresh } : undefined,
  })
}

/** 创建会话 */
export function fetchCreateSession(body: unknown) {
  return request({ 
    method: 'post', 
    url: '/ai/ai_chat/create', 
    data: body 
  })
}

/** 更新会话 */
export function fetchUpdateSession(id: number | string, body: unknown) {
  return request({ 
    method: 'put', 
    url: `/ai/ai_chat/update/${id}`, 
    data: body 
  })
}

/** 删除会话 */
export function fetchDeleteSession(ids: string | number | Array<string | number>) {
  const list = Array.isArray(ids) ? ids : [ids]
  return request({ 
    method: 'delete', 
    url: '/ai/ai_chat/delete', 
    data: list 
  })
}

/** 会话详情 */
export function fetchGetSessionDetail(sessionId: number | string) {
  return request({ 
    method: 'get', 
    url: `/ai/ai_chat/detail/${sessionId}` 
  })
}

/** 保存聊天补全记录 */
export function fetchSaveChatCompletions(body: {
  conversation_id: number
  role: string
  content: string
  token_count?: number
  input_tokens?: number
  output_tokens?: number
  cached_tokens?: number
}) {
  return request({ 
    method: 'post', 
    url: '/ai/ai_chat/chat/completions/save', 
    data: body 
  })
}

/** AI 聊天 */
export function fetchChat(body: unknown) {
  return request({ 
    method: 'post', 
    url: '/ai/ai_chat/ai-chat', 
    data: body 
  })
}

const SessionAPI = {
  getSessionList: fetchGetSessionList,
  getStats: fetchGetSessionStats,
  createSession: fetchCreateSession,
  updateSession: fetchUpdateSession,
  deleteSession: fetchDeleteSession,
  getSessionDetail: fetchGetSessionDetail,
  saveChatCompletions: fetchSaveChatCompletions,
  chat: fetchChat,

  chatCompletions: async (
    body: any,
    onChunk: (chunk: string) => void,
    signal?: AbortSignal,
    files?: File[]
  ) => {
    const token = getToken()

    const formData = new FormData()
    formData.append('body', JSON.stringify(body))

    if (files && files.length > 0) {
      files.forEach((file) => {
        formData.append('files', file, file.name)
      })
    }

    const headers: Record<string, string> = {}
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }

    const response = await fetch(config.apiBaseUrl + '/ai/ai_chat/chat/completions', {
      method: 'POST',
      signal,
      headers,
      body: formData,
    })

    if (!response.ok) {
      let message = '请求失败'
      try {
        const errJson = await response.json()
        message = errJson?.msg || errJson?.message || message
      } catch {
        /* ignore */
      }
      throw new Error(message)
    }

    const reader = response.body?.getReader()
    if (!reader) {
      throw new Error('响应流不可用')
    }

    const decoder = new TextDecoder('utf-8')
    let done = false

    while (!done) {
      const { value, done: readerDone } = await reader.read()
      done = readerDone
      if (value) {
        const chunk = decoder.decode(value, { stream: true })
        onChunk(chunk)
      }
    }
  },
}

export default SessionAPI

export const listSessionApi = SessionAPI.getSessionList
export const createSessionApi = SessionAPI.createSession
export const updateSessionApi = SessionAPI.updateSession
export const deleteSessionApi = SessionAPI.deleteSession
export const getSessionDetailApi = SessionAPI.getSessionDetail
export const saveChatCompletionsApi = SessionAPI.saveChatCompletions
export const chatApi = SessionAPI.chat
export const chatCompletionsApi = SessionAPI.chatCompletions
export const getChatStatsApi = SessionAPI.getStats
