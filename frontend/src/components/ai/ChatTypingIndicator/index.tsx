interface ChatTypingIndicatorProps {
  label?: string
}

function ChatTypingIndicator({ label }: ChatTypingIndicatorProps) {
  return (
    <div className="chat-typing-indicator" aria-label={label || '正在回复'} role="status">
      <span />
      <span />
      <span />
      {label ? <span className="chat-typing-label">{label}</span> : null}
    </div>
  )
}

export default ChatTypingIndicator
