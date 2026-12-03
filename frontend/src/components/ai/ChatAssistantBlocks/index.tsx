import Collapsible from '@ntestercui/Collapsible'
import { IconChevronDown, IconTool } from '@tabler/icons-react'
import ChatMarkdown from '@/components/ai/ChatMarkdown'
import ChatTypingIndicator from '@/components/ai/ChatTypingIndicator'
import type { AssistantMessageBlock } from '@/utils/modules/ai/chatSession'

interface ChatAssistantBlocksProps {
  blocks: AssistantMessageBlock[]
  loading?: boolean
  isStreaming?: boolean
}

function formatToolBlockText(raw: string): string {
  const text = String(raw || '').trim()
  if (!text) return ''
  try {
    return JSON.stringify(JSON.parse(text), null, 2)
  } catch {
    return text
      .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex: string) =>
        String.fromCharCode(Number.parseInt(hex, 16)),
      )
      .replace(/\\n/g, '\n')
  }
}

function ChatAssistantBlocks({ blocks, loading = false, isStreaming = false }: ChatAssistantBlocksProps) {
  if (loading && !blocks.length) {
    return <ChatTypingIndicator />
  }

  return (
    <div className="chat-assistant-blocks">
      {blocks.map((block, index) => {
        const key = `${block.type}-${block.toolCallId || index}`

        if (block.type === 'content') {
          const isLastBlock = index === blocks.length - 1
          return (
            <ChatMarkdown
              key={key}
              content={block.content}
              isStreaming={isStreaming && isLastBlock}
            />
          )
        }

        if (block.type === 'reasoning_content') {
          const isLastBlock = index === blocks.length - 1
          return (
            <Collapsible
              key={key}
              defaultOpen={isStreaming && isLastBlock}
              rootClassName="chat-block-reasoning"
              trigger={
                <button type="button" className="flex w-full items-center justify-between px-3 py-2 text-sm font-medium">
                  思考过程
                  <IconChevronDown size={16} className="chat-collapse-icon" />
                </button>
              }
            >
              <div className="chat-reasoning-text px-3 pb-3 text-sm">{block.content}</div>
            </Collapsible>
          )
        }

        if (block.type === 'tool_call') {
          const running = block.status === 'loading'
          const displayText = formatToolBlockText(block.content)
          return (
            <Collapsible
              key={key}
              defaultOpen={false}
              rootClassName={`chat-block-tool${running ? ' is-running' : ''}`}
              trigger={
                <button type="button" className="flex w-full items-center justify-between gap-2 px-3 py-2 text-sm font-medium">
                  <span className="flex min-w-0 items-center gap-2">
                    <IconTool size={14} className="shrink-0" />
                    <span className="truncate">{block.toolName || '工具调用'}</span>
                    <span className="chat-block-tool__status">{running ? '执行中' : '已完成'}</span>
                  </span>
                  <IconChevronDown size={16} className="chat-collapse-icon shrink-0" />
                </button>
              }
            >
              {displayText ? (
                <pre className="chat-block-tool__body px-3 pb-3 text-xs whitespace-pre-wrap break-all">{displayText}</pre>
              ) : (
                <div className="chat-block-tool__body px-3 pb-3 text-xs opacity-60">等待结果…</div>
              )}
            </Collapsible>
          )
        }

        if (block.type === 'error') {
          return (
            <div key={key} className="bg-danger/10 text-danger rounded-md px-3 py-2 text-sm">
              {block.content || '发生错误'}
            </div>
          )
        }

        if (block.type === 'search') {
          return (
            <div key={key} className="chat-block-search">
              <span>{block.content || '正在搜索...'}</span>
            </div>
          )
        }

        return block.content ? (
          <div key={key} className="chat-block-fallback">
            {block.content}
          </div>
        ) : null
      })}
    </div>
  )
}

export default ChatAssistantBlocks
