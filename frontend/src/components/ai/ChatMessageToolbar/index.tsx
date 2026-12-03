import { useState } from 'react'
import {
  IconArrowDown,
  IconArrowUp,
  IconChartBar,
  IconCheck,
  IconCopy,
  IconDownload,
  IconRefresh,
  IconShare,
} from '@tabler/icons-react'
import { Button } from '@ntestercui/Button'
import ToolTip from '@ntestercui/Tooltip'
import toast from '@/utils/core/toast'
import type { ChatMessageMetadata } from '@/utils/modules/ai/chatSession'

interface ChatMessageToolbarProps {
  content: string
  metadata?: ChatMessageMetadata
  onRetry?: () => void
  onShare?: () => void
}

function ChatMessageToolbar({ content, metadata, onRetry, onShare }: ChatMessageToolbarProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    if (!content.trim()) return
    try {
      await navigator.clipboard.writeText(content)
      setCopied(true)
      toast.success('已复制到剪贴板')
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('复制失败')
    }
  }

  const handleDownload = () => {
    if (!content.trim()) return
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `ai-reply-${Date.now()}.md`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="chat-message-toolbar">
      <ToolTip trigger={<Button asIcon size="sm" variant="light" colors="neutral" onClick={() => void handleCopy()}>{copied ? <IconCheck size={16} /> : <IconCopy size={16} />}</Button>} hiddenArrow>
        复制
      </ToolTip>
      <ToolTip trigger={<Button asIcon size="sm" variant="light" colors="neutral" onClick={onRetry}><IconRefresh size={16} /></Button>} hiddenArrow>
        重新生成
      </ToolTip>
      <ToolTip trigger={<Button asIcon size="sm" variant="light" colors="neutral" onClick={onShare}><IconShare size={16} /></Button>} hiddenArrow>
        分享
      </ToolTip>
      <ToolTip trigger={<Button asIcon size="sm" variant="light" colors="neutral" onClick={handleDownload}><IconDownload size={16} /></Button>} hiddenArrow>
        下载
      </ToolTip>
      <div className="chat-message-token-stats">
        <span className="chat-token-stat" title="输出 Tokens">
          <IconArrowUp size={14} />
          {metadata?.outputTokens ?? 0}
        </span>
        <span className="chat-token-stat" title="输入 Tokens">
          <IconArrowDown size={14} />
          {metadata?.inputTokens ?? 0}
        </span>
        <span className="chat-token-stat" title="总 Tokens">
          <IconChartBar size={14} />
          {metadata?.totalTokens ?? 0}
        </span>
      </div>
    </div>
  )
}

export default ChatMessageToolbar
