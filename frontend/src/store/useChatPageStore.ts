import { create } from 'zustand'
import type { ChatMessageItemData } from '@/components/ai/ChatMessageItem'

export type ChatPageMessage = ChatMessageItemData

interface ChatPageStore {
  messagesByChat: Record<string, ChatPageMessage[]>
  sendingChatId: string | null
  activeConversationByAgent: Record<string, string>
  getChatMessages: (chatId: string) => ChatPageMessage[]
  getActiveConversation: (agentId: string) => string
  setChatMessages: (
    chatId: string,
    messages: ChatPageMessage[] | ((prev: ChatPageMessage[]) => ChatPageMessage[]),
  ) => void
  setSendingChatId: (chatId: string | null) => void
  setActiveConversation: (agentId: string, conversationId: string) => void
  clearChatMessages: (chatId: string) => void
}

export const useChatPageStore = create<ChatPageStore>((set, get) => ({
  messagesByChat: {},
  sendingChatId: null,
  activeConversationByAgent: {},
  getChatMessages: (chatId) => get().messagesByChat[chatId] ?? [],
  getActiveConversation: (agentId) => get().activeConversationByAgent[agentId] ?? '',
  setChatMessages: (chatId, updater) => {
    set((state) => {
      const prev = state.messagesByChat[chatId] ?? []
      const next = typeof updater === 'function' ? updater(prev) : updater
      return {
        messagesByChat: {
          ...state.messagesByChat,
          [chatId]: next,
        },
      }
    })
  },
  setSendingChatId: (chatId) => set({ sendingChatId: chatId }),
  setActiveConversation: (agentId, conversationId) => {
    if (!conversationId) return
    set((state) => ({
      activeConversationByAgent: {
        ...state.activeConversationByAgent,
        [agentId]: conversationId,
      },
    }))
  },
  clearChatMessages: (chatId) => {
    set((state) => {
      const next = { ...state.messagesByChat }
      delete next[chatId]
      return { messagesByChat: next }
    })
  },
}))

let activeStreamAbortController: AbortController | null = null

export function attachStreamAbortController(controller: AbortController) {
  activeStreamAbortController = controller
}

/** 组件卸载时调用：不中断后台流式请求 */
export function detachStreamAbortController() {
  activeStreamAbortController = null
}

export function abortActiveStream() {
  activeStreamAbortController?.abort()
  activeStreamAbortController = null
}

export function getActiveStreamAbortController() {
  return activeStreamAbortController
}
