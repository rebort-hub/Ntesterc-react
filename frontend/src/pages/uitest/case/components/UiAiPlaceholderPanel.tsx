interface UiAiPlaceholderPanelProps {
  title: string
  description: string
}

export function UiAiPlaceholderPanel({ title, description }: UiAiPlaceholderPanelProps) {
  return (
    <div className="content-card ui-ai-placeholder">
      <h3 className="ui-ai-placeholder__title">{title}</h3>
      <p className="ui-ai-placeholder__desc">{description}</p>
      <p className="ui-ai-placeholder__hint">该功能将在后续阶段开放，请先使用「AI 编排」进行对话式测试。</p>
    </div>
  )
}
