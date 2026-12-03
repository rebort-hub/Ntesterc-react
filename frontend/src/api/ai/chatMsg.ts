import type { BackendPageResult } from '@/api/adapters/page'
import { adaptBackendPage, toBackendPageParams } from '@/api/adapters/page'
import { request } from '@/api/request'

type ChatMsgSearchParams = Api.Common.CommonSearchParams & Record<string, unknown>

/** 聊天消息分页列表 */
export async function fetchGetChatMsgList(params?: ChatMsgSearchParams) {
  const page = await request<BackendPageResult<Record<string, unknown>>>({
    method: 'get',
    params: toBackendPageParams(params),
    url: '/ai/ai_chat_msg/list',
  })

  return adaptBackendPage(page, params ?? {})
}

const ChatMsgAPI = {
  listChatMsg: fetchGetChatMsgList,
}

export default ChatMsgAPI

export const listChatMsgApi = fetchGetChatMsgList
