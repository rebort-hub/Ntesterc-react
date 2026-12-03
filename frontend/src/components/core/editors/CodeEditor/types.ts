export type CodeEditorLanguage =
  | 'json'
  | 'python'
  | 'typescript'
  | 'javascript'
  | 'plaintext'
  | 'markdown'
  | 'html'

export type CodeEditorTheme = 'tokyo-night' | 'one-dark-pro' | 'vitesse-dark'

export interface CodeEditorProps {
  value: string
  language?: CodeEditorLanguage
  readOnly?: boolean
  height?: string | number
  minHeight?: string | number
  className?: string
  theme?: CodeEditorTheme
  wordWrap?: boolean
  onChange?: (value: string) => void
}
