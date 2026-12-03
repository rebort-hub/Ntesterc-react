import type { TFunction } from 'i18next'

type MenuMetaLike = {
  name?: string
  label?: string
}

function readDefaultFromObject(value: unknown): string {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return ''
  const def = (value as Record<string, unknown>).DEFAULT
  return typeof def === 'string' ? def : ''
}

function translateMenuKey(t: TFunction, rawKey: string): string {
  const key = rawKey.startsWith('menus.') ? rawKey : `menus.${rawKey}`
  // Dynamic menu keys are not in the typed catalog
  const value = (t as (k: string, o?: object) => unknown)(key, { returnObjects: true })

  if (typeof value === 'string') {
    if (!value || value === key || value === rawKey) return ''
    return value
  }

  const fromObject = readDefaultFromObject(value)
  if (fromObject) return fromObject

  const defaultKey = `${key}.DEFAULT`
  const defaultValue = (t as (k: string) => unknown)(defaultKey)
  if (typeof defaultValue === 'string' && defaultValue && defaultValue !== defaultKey) {
    return defaultValue
  }

  return ''
}

export function resolveMenuTitle(t: TFunction, meta?: MenuMetaLike | string | null): string {
  if (!meta) return ''

  if (typeof meta === 'string') {
    return translateMenuKey(t, meta) || meta.replace(/^menus\./, '')
  }

  if (meta.label) return meta.label
  if (!meta.name) return ''
  return translateMenuKey(t, meta.name) || meta.name
}
