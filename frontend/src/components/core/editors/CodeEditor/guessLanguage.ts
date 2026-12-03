import type { CodeEditorLanguage } from './types'

/** 轻量语言猜测，不依赖 monaco，可单独被业务引用 */
export function guessCodeLanguage(
  value: string,
  fallback: CodeEditorLanguage = 'plaintext',
): CodeEditorLanguage {
  const text = value.trim()
  if (!text) return fallback
  if (text.startsWith('{') || text.startsWith('[')) {
    try {
      JSON.parse(text)
      return 'json'
    } catch {
      return fallback
    }
  }
  if (text.includes('def ') || text.includes('import ') || text.includes('pytest')) return 'python'
  if (text.includes('function ') || text.includes('const ') || text.includes('=>')) return 'javascript'
  return fallback
}
