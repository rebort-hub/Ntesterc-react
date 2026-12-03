import { Component, lazy, Suspense, type ErrorInfo, type ReactNode } from 'react'
import 'markstream-react/index.css'

interface ChatMarkdownProps {
  content: string
  isStreaming?: boolean
}

const MarkdownRender = lazy(() => import('markstream-react'))

const MARKSTREAM_THEMES = ['vitesse-dark', 'vitesse-light'] as const
const MARKSTREAM_CODE_BLOCK_PROPS = {
  isDark: true,
  darkTheme: 'vitesse-dark',
  lightTheme: 'vitesse-light',
} as const

/** markstream 在未完成 markdown 上偶发抛错时，避免整页崩溃（不会中断 fetch 流） */
class MarkdownErrorBoundary extends Component<
  { content: string; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    /* swallow render errors from incomplete stream markdown */
  }

  componentDidUpdate(prevProps: { content: string }) {
    if (prevProps.content !== this.props.content && this.state.hasError) {
      this.setState({ hasError: false })
    }
  }

  render() {
    if (this.state.hasError) {
      return <div className="chat-markdown-fallback whitespace-pre-wrap">{this.props.content}</div>
    }
    return this.props.children
  }
}

function ChatMarkdown({ content, isStreaming = false }: ChatMarkdownProps) {
  return (
    <div className="chat-markstream">
      <MarkdownErrorBoundary content={content}>
        <Suspense fallback={<div className="chat-markdown-fallback whitespace-pre-wrap">{content}</div>}>
          <MarkdownRender
            content={content}
            final={!isStreaming}
            fade={false}
            isDark
            codeBlockStream
            themes={[...MARKSTREAM_THEMES]}
            codeBlockDarkTheme="vitesse-dark"
            codeBlockLightTheme="vitesse-light"
            codeBlockProps={MARKSTREAM_CODE_BLOCK_PROPS}
          />
        </Suspense>
      </MarkdownErrorBoundary>
    </div>
  )
}

export default ChatMarkdown
