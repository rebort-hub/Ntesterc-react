import { resolveLocalIconUrl } from '@/utils/framework/localIcons'

export function isIconifyId(name?: string): boolean {
  return !!name?.trim() && name.includes(':')
}

export function isAntDesignIconName(name?: string): boolean {
  return !!name?.trim() && /(Outlined|Filled|TwoTone)$/.test(name)
}

export function isStoredElementIcon(name?: string): boolean {
  return !!name?.trim() && name.startsWith('el-icon')
}

function antDesignIconToIconify(name: string): string {
  const match = name.match(/^(.+?)(Outlined|Filled|TwoTone)$/)
  if (!match) return ''
  const [, base, suffix] = match
  const kebab = base
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')
    .toLowerCase()
  const suffixMap: Record<string, string> = {
    Outlined: '-outlined',
    Filled: '-filled',
    TwoTone: '-twotone',
  }
  return `ant-design:${kebab}${suffixMap[suffix]}`
}

const REMIX_BY_NAME: Record<string, string> = {
  ai: 'ri:robot-2-line',
  menu: 'ri:menu-line',
  'menu-home': 'ri:home-4-line',
  'menu-system': 'ri:settings-3-line',
  'menu-table': 'ri:table-line',
  setting: 'ri:settings-3-line',
  settings: 'ri:settings-3-line',
  system: 'ri:settings-2-line',
  user: 'ri:user-line',
  role: 'ri:admin-line',
  monitor: 'ri:computer-line',
  search: 'ri:search-line',
  document: 'ri:file-text-line',
  table: 'ri:table-line',
  tree: 'ri:node-tree',
  homepage: 'ri:home-4-line',
  'help-circle': 'ri:question-line',
  wechat: 'ri:wechat-fill',
  qq: 'ri:qq-fill',
  github: 'ri:github-fill',
  gitee: 'ri:git-branch-line',
}

export function localSvgNameToRemixIcon(name?: string): string {
  const raw = name?.trim()
  if (!raw) return 'ri:apps-line'
  if (REMIX_BY_NAME[raw]) return REMIX_BY_NAME[raw]
  const lower = raw.toLowerCase()
  if (REMIX_BY_NAME[lower]) return REMIX_BY_NAME[lower]
  if (lower.startsWith('menu-')) return REMIX_BY_NAME[lower] || 'ri:menu-add-line'
  if (lower.startsWith('file-')) return 'ri:file-text-line'
  return 'ri:apps-line'
}

export function resolveIconifyId(stored?: string): string {
  const value = stored?.trim()
  if (!value) return ''
  if (isIconifyId(value)) return value
  if (resolveLocalIconUrl(value)) return ''
  if (isAntDesignIconName(value)) {
    const antIcon = antDesignIconToIconify(value)
    if (antIcon) return antIcon
  }
  if (isStoredElementIcon(value)) {
    const body = value.replace(/^el-icon-?/i, '').trim()
    const kebab = body.replace(/([a-z\d])([A-Z])/g, '$1-$2').toLowerCase()
    return kebab ? `ep:${kebab}` : 'ep:menu'
  }
  return localSvgNameToRemixIcon(value)
}

export function getIconifyUrl(iconifyId?: string): string {
  if (!iconifyId?.includes(':')) return ''
  const [collection, iconName] = iconifyId.split(':')
  return `https://api.iconify.design/${collection}/${iconName}.svg`
}
