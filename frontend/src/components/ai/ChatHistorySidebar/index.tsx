import { useMemo } from 'react'
import Input from '@ntestercui/Input'
import { Button } from '@ntestercui/Button'
import { Avatar } from '@ntestercui/Avatar'
import { IconPlus, IconSearch, IconTrash } from '@tabler/icons-react'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { useChatPageStore } from '@/store/useChatPageStore'
import { getAssistantTextFromBlocks } from '@/utils/modules/ai/chatSession'
import type { ChatMessageItemData } from '@/components/ai/ChatMessageItem'

const WELCOME_MESSAGE_ID = 'welcome-welcome'

export interface ChatHistorySession {
  id: string
  raw: Record<string, unknown>
}

interface ChatHistorySidebarProps {
  sessions: ChatHistorySession[]
  activeId: string
  loading: boolean
  search: string
  userAvatar?: string
  userName: string
  onSearchChange: (value: string) => void
  onCreate: () => void
  onSelect: (sessionId: string) => void
  onDelete: (sessionId: string) => void
}

function truncateText(text: string, max = 36) {
  const normalized = text.replace(/\s+/g, ' ').trim()
  if (!normalized) return ''
  return normalized.length > max ? `${normalized.slice(0, max)}…` : normalized
}

function getMessageText(message: ChatMessageItemData) {
  if (message.role === 'user') {
    return message.content?.trim() || ''
  }
  return getAssistantTextFromBlocks(message.blocks || []) || message.content?.trim() || ''
}

export function getSessionLastMessageText(sessionId: string): string {
  const messages = useChatPageStore.getState().getChatMessages(sessionId)
  const realMessages = messages.filter((item) => item.id !== WELCOME_MESSAGE_ID)
  for (let index = realMessages.length - 1; index >= 0; index -= 1) {
    const text = getMessageText(realMessages[index])
    if (text) return text
  }
  return ''
}

export function resolveSessionTitle(sessionId: string, fallbackTitle?: string) {
  const fromMessages = getSessionLastMessageText(sessionId)
  if (fromMessages) return truncateText(fromMessages, 36)
  const title = String(fallbackTitle || '').trim()
  return title ? truncateText(title, 36) : '新对话'
}

function formatSessionTime(dateStr?: string) {
  if (!dateStr) return ''
  return new Date(dateStr).toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

function ChatHistorySidebar({
  sessions,
  activeId,
  loading,
  search,
  userAvatar,
  userName,
  onSearchChange,
  onCreate,
  onSelect,
  onDelete,
}: ChatHistorySidebarProps) {
  const filteredSessions = useMemo(() => {
    const keyword = search.trim().toLowerCase()
    if (!keyword) return sessions
    return sessions.filter((session) => {
      const title = resolveSessionTitle(session.id, String(session.raw.title || ''))
      const preview = getSessionLastMessageText(session.id)
      return `${title} ${preview}`.toLowerCase().includes(keyword)
    })
  }, [search, sessions])

  return (
    <aside className="chat-sidebar">
      <div className="chat-sidebar__toolbar">
        <div className="chat-sidebar__search">
          <IconSearch size={16} className="chat-sidebar__search-icon" />
          <Input
            value={search}
            placeholder="搜索对话"
            className="chat-sidebar__search-input"
            onChange={(event) => onSearchChange(event.target.value)}
          />
        </div>
        <Button asIcon variant="light" colors="neutral" title="新建对话" onClick={onCreate}>
          <IconPlus size={18} />
        </Button>
      </div>

      <Button className="chat-sidebar__create" onClick={onCreate}>
        <IconPlus size={16} />
        新建对话
      </Button>

      <div className="chat-sidebar__list">
        {loading ? (
          <div className="chat-sidebar__loading">
            <LoadingSpinner />
          </div>
        ) : filteredSessions.length ? (
          filteredSessions.map((session) => {
            const title = resolveSessionTitle(session.id, String(session.raw.title || ''))
            const preview = getSessionLastMessageText(session.id) || '暂无消息'
            const time = formatSessionTime(
              String(session.raw.updated_time || session.raw.created_time || ''),
            )
            const active = session.id === activeId

            return (
              <div
                key={session.id}
                className={`chat-history-item${active ? ' is-active' : ''}`}
                onClick={() => onSelect(session.id)}
              >
                <Avatar size="sm" src={userAvatar} fallback={userName.slice(0, 1) || 'U'} />
                <div className="chat-history-item__body">
                  <div className="chat-history-item__row">
                    <span className="chat-history-item__title">{title}</span>
                    <span className="chat-history-item__time">{time}</span>
                  </div>
                  <div className="chat-history-item__preview">{truncateText(preview, 48)}</div>
                </div>
                <Button
                  asIcon
                  size="sm"
                  variant="light"
                  colors="danger"
                  className="chat-history-item__delete"
                  title="删除对话"
                  onClick={(event) => {
                    event.stopPropagation()
                    onDelete(session.id)
                  }}
                >
                  <IconTrash size={14} />
                </Button>
              </div>
            )
          })
        ) : (
          <div className="chat-sidebar__empty">暂无历史对话</div>
        )}
      </div>
    </aside>
  )
}

export default ChatHistorySidebar
