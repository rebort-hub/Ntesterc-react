import { useEffect, useMemo, useRef } from 'react'
import { cn } from '@/lib/utils'
import { ensureMonacoWorkers, useMonaco, type MonacoLanguage, type MonacoTheme } from 'stream-monaco'
import type { CodeEditorProps, CodeEditorTheme } from './types'

export type { CodeEditorLanguage, CodeEditorProps, CodeEditorTheme } from './types'
export { guessCodeLanguage } from './guessLanguage'

const DEFAULT_THEME: CodeEditorTheme = 'tokyo-night'
const EDITOR_THEMES: MonacoTheme[] = ['tokyo-night', 'one-dark-pro', 'vitesse-dark']

function toMonacoLanguage(language: NonNullable<CodeEditorProps['language']>): MonacoLanguage {
  if (language === 'plaintext') return 'plaintext'
  if (language === 'markdown') return 'markdown'
  if (language === 'html') return 'html'
  return language
}

export default function CodeEditor({
  value,
  language = 'plaintext',
  readOnly = false,
  height = '100%',
  minHeight = 240,
  className,
  theme = DEFAULT_THEME,
  wordWrap = true,
  onChange,
}: CodeEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const changeRef = useRef(onChange)
  const monacoLanguage = useMemo(() => toMonacoLanguage(language), [language])
  const workersReadyRef = useRef(false)

  const { createEditor, cleanupEditor, updateCode, getEditorView } = useMonaco({
    readOnly,
    themes: EDITOR_THEMES,
    languages: ['json', 'python', 'typescript', 'javascript', 'plaintext', 'markdown', 'html'],
    theme,
    automaticLayout: true,
  })

  changeRef.current = onChange

  useEffect(() => {
    const container = containerRef.current
    if (!container) return undefined

    let disposed = false
    let contentDisposable: { dispose: () => void } | undefined

    if (!workersReadyRef.current) {
      ensureMonacoWorkers()
      workersReadyRef.current = true
    }

    void createEditor(container, value || '', monacoLanguage).then((editor) => {
      if (disposed) return
      editor.updateOptions({
        readOnly,
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        wordWrap: wordWrap ? 'on' : 'off',
        lineNumbers: 'on',
        fontSize: 13,
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
        padding: { top: 12, bottom: 12 },
      })
      contentDisposable = editor.onDidChangeModelContent(() => {
        if (readOnly) return
        changeRef.current?.(editor.getValue())
      })
    })

    return () => {
      disposed = true
      contentDisposable?.dispose()
      cleanupEditor()
    }
  }, [cleanupEditor, createEditor, monacoLanguage, readOnly, wordWrap])

  useEffect(() => {
    updateCode(value || '', monacoLanguage)
  }, [monacoLanguage, updateCode, value])

  useEffect(() => {
    getEditorView()?.updateOptions({ readOnly, wordWrap: wordWrap ? 'on' : 'off' })
  }, [getEditorView, readOnly, wordWrap])

  return (
    <div
      ref={containerRef}
      className={cn('app-code-editor', className)}
      style={{ height, minHeight }}
    />
  )
}

export function JsonCodeEditor(props: Omit<CodeEditorProps, 'language'>) {
  return <CodeEditor language="json" {...props} />
}
