const urlModules = import.meta.glob('../assets/images/svg/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>

const rawModules = import.meta.glob('../assets/images/svg/*.svg', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>

const urlByName = new Map<string, string>()
const rawByName = new Map<string, string>()

function basenameFromPath(fullPath: string) {
  const normalized = fullPath.replace(/\\/g, '/')
  const match = normalized.match(/\/([^/]+)\.svg$/i)
  return match?.[1]
}

Object.entries(urlModules).forEach(([fullPath, url]) => {
  const name = basenameFromPath(fullPath)
  if (name) urlByName.set(name, url)
})

Object.entries(rawModules).forEach(([fullPath, raw]) => {
  const name = basenameFromPath(fullPath)
  if (name && typeof raw === 'string') rawByName.set(name, raw)
})

/** 不适合作为菜单小图标的资源（插画 / 登录背景 / 重复副本） */
function isPickerExcluded(name: string) {
  if (/\scopy$/i.test(name) || name.toLowerCase().endsWith(' copy')) return true
  return /^(login-bg|login-bg\d*|401|403|404|500)$/i.test(name)
}

function findByName<T>(map: Map<string, T>, key: string): T | undefined {
  if (map.has(key)) return map.get(key)
  const lower = key.toLowerCase()
  for (const [name, value] of map.entries()) {
    if (name.toLowerCase() === lower) return value
  }
  return undefined
}

export function resolveLocalIconUrl(basename?: string): string | undefined {
  const key = basename?.trim()
  if (!key) return undefined
  return findByName(urlByName, key)
}

export function resolveLocalIconRaw(basename?: string): string | undefined {
  const key = basename?.trim()
  if (!key) return undefined
  return findByName(rawByName, key)
}

/** 将本地 SVG 处理成可内联的小图标 */
export function prepareInlineSvg(raw: string): string {
  let svg = raw.replace(/^\uFEFF/, '').replace(/<\?xml[^>]*\?>/i, '').trim()

  svg = svg.replace(/<svg\b([^>]*)>/i, (_match, attrs: string) => {
    let next = String(attrs)
      .replace(/\s(width|height)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/\sstyle\s*=\s*("[^"]*"|'[^']*')/gi, '')
    return `<svg${next} width="100%" height="100%" focusable="false" aria-hidden="true">`
  })

  return svg
}

export function listLocalIconBasenames(): string[] {
  return [...urlByName.keys()]
    .filter((name) => !isPickerExcluded(name))
    .sort((a, b) => a.localeCompare(b))
}

export function hasLocalIconUrl(basename?: string): boolean {
  return !!resolveLocalIconUrl(basename)
}
