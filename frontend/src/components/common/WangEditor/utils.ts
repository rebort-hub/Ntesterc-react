/** 轻量工具：不依赖 @wangeditor 运行时 */
export function isWangEditorEmpty(html?: string) {
  if (!html?.trim()) return true
  // 仅有图片/视频时也算有内容（工具栏上传插入后常见）
  if (/<(img|video|iframe)\b/i.test(html)) return false
  const text = html
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .trim()
  return !text
}
