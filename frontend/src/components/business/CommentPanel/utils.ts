import type { CommentAttachment } from '@/api/comment'
import { resolveResourceUrl } from '@/utils/core/resourceUrl'

const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.svg', '.ico'])
const VIDEO_EXT = new Set(['.mp4', '.webm', '.mov'])

export function escapeHtml(text: string) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}


export function plainTextToHtml(text: string) {
  const normalized = text.replace(/\r\n/g, '\n').trimEnd()
  if (!normalized.trim()) return ''
  return normalized
    .split('\n')
    .map((line) => `<p>${escapeHtml(line) || '<br>'}</p>`)
    .join('')
}


export function htmlToPlainText(html?: string | null) {
  if (!html) return ''
  return html
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/\s*p\s*>/gi, '\n')
    .replace(/<\s*p[^>]*>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function formatFileSize(bytes?: number | null) {
  if (bytes == null || !Number.isFinite(bytes) || bytes < 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function getAttachmentExt(file: Pick<CommentAttachment, 'origin_name' | 'name' | 'content_type'>) {
  const name = file.origin_name || file.name || ''
  const idx = name.lastIndexOf('.')
  if (idx >= 0) return name.slice(idx).toLowerCase()
  if (file.content_type?.startsWith('image/')) {
    const sub = file.content_type.split('/')[1]
    return sub ? `.${sub.replace('jpeg', 'jpg')}` : ''
  }
  if (file.content_type?.startsWith('video/')) {
    const sub = file.content_type.split('/')[1]
    return sub ? `.${sub}` : ''
  }
  return ''
}

export function isImageAttachment(file: CommentAttachment) {
  if (file.content_type?.startsWith('image/')) return true
  return IMAGE_EXT.has(getAttachmentExt(file))
}

export function isVideoAttachment(file: CommentAttachment) {
  if (file.content_type?.startsWith('video/')) return true
  return VIDEO_EXT.has(getAttachmentExt(file))
}


export function resolveAttachmentUrl(file: CommentAttachment) {
  const candidates = [file.url, file.path].filter(Boolean) as string[]
  for (const raw of candidates) {
    const normalized = raw.replace(/\\/g, '/')
    const matched = normalized.match(/\/?static\/.+$/i)
    if (matched) {
      const staticPath = (matched[0].startsWith('/') ? matched[0] : `/${matched[0]}`).replace(
        /\/{2,}/g,
        '/',
      )
      return resolveResourceUrl(staticPath)
    }
    const resolved = resolveResourceUrl(normalized)
    if (resolved) return resolved
  }
  return ''
}


export function resolveCommentHtml(html?: string | null) {
  if (!html) return ''
  return html.replace(
    /(<img\b[^>]*\bsrc=["']|<video\b[^>]*\bsrc=["']|<source\b[^>]*\bsrc=["'])([^"']+)(["'])/gi,
    (_match, prefix: string, src: string, suffix: string) => {
      const resolved = resolveResourceUrl(src.replace(/\\/g, '/'))
      return `${prefix}${resolved || src}${suffix}`
    },
  )
}

export function authorInitial(name?: string | null) {
  const text = (name || '?').trim()
  return text.slice(0, 1).toUpperCase()
}


export function clipboardImageToFile(file: File, index = 0) {
  if (file.name && file.name !== 'image.png') return file
  const ext = (file.type.split('/')[1] || 'png').replace('jpeg', 'jpg')
  const stamp = new Date().toISOString().replace(/[:.]/g, '').slice(0, 15)
  return new File([file], `paste-${stamp}-${index}.${ext}`, { type: file.type || 'image/png' })
}
