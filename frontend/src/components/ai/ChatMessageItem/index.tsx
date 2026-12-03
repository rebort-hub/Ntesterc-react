import { useState } from 'react'
import { Avatar } from '@ntestercui/Avatar'
import { IconChevronDown, IconMessage } from '@tabler/icons-react'
import { cn } from '@/lib/utils'
import AgentCoverBadge from '@/components/ai/AgentCoverBadge'
import ChatAssistantBlocks from '@/components/ai/ChatAssistantBlocks'
import ChatMessageToolbar from '@/components/ai/ChatMessageToolbar'
import type { AssistantMessageBlock, ChatMessageMetadata } from '@/utils/modules/ai/chatSession'

export interface ChatMessageItemData {
  id: string
  role: 'user' | 'assistant'
  content: string
  blocks?: AssistantMessageBlock[]
  isStreaming?: boolean
  files?: { name: string }[]
  metadata?: ChatMessageMetadata
  /** 用户消息附带的测试范围摘要（仅展示，不发给用户看原始 XML） */
  scopeLabel?: string | null
}

interface ChatMessageItemProps {
  message: ChatMessageItemData
  userName?: string
  userAvatar?: string
  assistantName?: string
  agentCover?: string
  isAgentMode?: boolean
  onRetry?: (messageId: string) => void
  onShare?: (messageId: string) => void
}

const WELCOME_IDS = new Set(['welcome', 'welcome-welcome'])

function getAssistantCopyText(blocks: AssistantMessageBlock[], fallbackContent: string) {
  const text = blocks
    .map((block) => block.content || '')
    .filter(Boolean)
    .join('\n\n')
  return text || fallbackContent
}

function ChatMessageItem({
  message,
  userName = '用户',
  userAvatar,
  assistantName = 'AI 助手',
  agentCover,
  isAgentMode = false,
  onRetry,
  onShare,
}: ChatMessageItemProps) {
  const userInitial = (userName.charAt(0) || 'U').toUpperCase()
  const isUser = message.role === 'user'
  const displayName = isUser ? userName : assistantName

  const assistantBlocks =
    message.blocks?.length
      ? message.blocks
      : message.content
        ? [{ type: 'content' as const, content: message.content, status: 'success' as const }]
        : []

  const showToolbar =
    !isUser &&
    !WELCOME_IDS.has(message.id) &&
    !message.isStreaming &&
    (assistantBlocks.length > 0 || !!message.content.trim())

  const copyText = getAssistantCopyText(assistantBlocks, message.content)
  const [replyCollapsed, setReplyCollapsed] = useState(false)
  const canCollapseReply = !isUser && !message.isStreaming && (assistantBlocks.length > 0 || !!message.content.trim())

  return (
    <div className={`chat-message-group ${message.role}`}>
      <div className="chat-message-avatar">
        {isUser ? (
          <Avatar size="sm" src={userAvatar || undefined} fallback={userInitial} />
        ) : isAgentMode && agentCover ? (
          <AgentCoverBadge cover={agentCover} size={32} />
        ) : (
          <div className="chat-ai-avatar">
            <IconMessage size={16} />
          </div>
        )}
      </div>
      <div className="chat-message-content">
        <div className="chat-message-header">
          <strong className="chat-sender-name">{displayName}</strong>
          {canCollapseReply ? (
            <button
              type="button"
              className="chat-message-collapse-btn"
              aria-label={replyCollapsed ? '展开回复' : '折叠回复'}
              aria-expanded={!replyCollapsed}
              onClick={() => setReplyCollapsed((collapsed) => !collapsed)}
            >
              <IconChevronDown size={16} className={cn('chat-collapse-icon', !replyCollapsed && 'is-open')} />
            </button>
          ) : null}
        </div>
        {!replyCollapsed ? (
          <div className="chat-message-body">
            {isUser ? (
              <>
                {message.files?.length ? (
                  <div className="chat-message-files">
                    {message.files.map((file) => (
                      <div key={file.name} className="chat-attached-file">
                        {file.name}
                      </div>
                    ))}
                  </div>
                ) : null}
                {message.scopeLabel ? (
                  <div className="chat-message-scope-tag">{message.scopeLabel}</div>
                ) : null}
                <div className="chat-user-text">{message.content}</div>
              </>
            ) : (
              <>
                <ChatAssistantBlocks
                  blocks={assistantBlocks}
                  loading={!!message.isStreaming}
                  isStreaming={!!message.isStreaming}
                />
                {showToolbar ? (
                  <ChatMessageToolbar
                    content={copyText}
                    metadata={message.metadata}
                    onRetry={() => onRetry?.(message.id)}
                    onShare={() => onShare?.(message.id)}
                  />
                ) : null}
              </>
            )}
          </div>
        ) : null}
      </div>
    </div>
  )
}

export default ChatMessageItem
