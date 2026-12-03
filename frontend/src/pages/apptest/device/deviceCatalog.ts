import type { AppAutoDevice } from '@/api/apptest/types'

export interface AppDeviceCatalogFilters {
  brands: string[]
  os_versions: string[]
  resolutions: string[]
}

export type DeviceCatalogTab =
  | '__all__'
  | 'online'
  | 'busy'
  | 'offline'
  | 'latest'
  | 'overseas'
  | 'local'
  | 'favorite'

export interface AppDeviceCatalogFilterState {
  brand: string
  osVersion: string
  resolution: string
  catalogTab: DeviceCatalogTab
  keyword: string
}

export const CATALOG_FILTER_ALL = '__all__'

export const EMPTY_CATALOG_FILTERS: AppDeviceCatalogFilterState = {
  brand: CATALOG_FILTER_ALL,
  osVersion: CATALOG_FILTER_ALL,
  resolution: CATALOG_FILTER_ALL,
  catalogTab: CATALOG_FILTER_ALL,
  keyword: '',
}

const OVERSEAS_BRANDS = new Set(['google', 'samsung', 'SHARP', 'OnePlus'])
const FAVORITES_STORAGE_KEY = 'apptest_device_favorites'

function isActiveFilter(value: string) {
  return Boolean(value) && value !== CATALOG_FILTER_ALL
}

function isLocalDevice(device: AppAutoDevice) {
  const host = (device.host || '').trim().toLowerCase()
  return host === '127.0.0.1' || host === 'localhost' || host.startsWith('192.168.') || host.startsWith('10.')
}

function isOverseasDevice(device: AppAutoDevice) {
  const brand = (device.brand || '').trim()
  if (OVERSEAS_BRANDS.has(brand)) return true
  return !isLocalDevice(device) && hostLooksRemote(device.host)
}

function hostLooksRemote(host: string) {
  const value = host.trim().toLowerCase()
  if (!value || value === '127.0.0.1' || value === 'localhost') return false
  return true
}

export function loadDeviceFavorites(projectId: number): Set<number> {
  if (!projectId) return new Set()
  try {
    const raw = localStorage.getItem(`${FAVORITES_STORAGE_KEY}_${projectId}`)
    if (!raw) return new Set()
    const ids = JSON.parse(raw) as number[]
    return new Set(ids.filter((id) => Number.isFinite(id)))
  } catch {
    return new Set()
  }
}

export function saveDeviceFavorites(projectId: number, favorites: Set<number>) {
  if (!projectId) return
  localStorage.setItem(`${FAVORITES_STORAGE_KEY}_${projectId}`, JSON.stringify([...favorites]))
}

export function toggleDeviceFavorite(
  projectId: number,
  favorites: Set<number>,
  deviceId: number,
): Set<number> {
  const next = new Set(favorites)
  if (next.has(deviceId)) next.delete(deviceId)
  else next.add(deviceId)
  saveDeviceFavorites(projectId, next)
  return next
}

export function getDeviceResolution(device: AppAutoDevice): string {
  const display = device.device_info?.display
  return display ? String(display) : ''
}

export function getDeviceSystemLabel(device: AppAutoDevice): string {
  const version = device.os_version?.trim()
  if (!version) return '—'
  if (device.platform === 'ios') return `iOS ${version}`
  if (device.platform === 'harmonyos') return `HarmonyOS ${version}`
  return `Android ${version}`
}

export function getConnectionBadge(device: AppAutoDevice) {
  switch (device.connection_status) {
    case 'online':
      return { label: '空闲', tone: 'secondary' as const }
    case 'busy':
      return { label: '使用中', tone: 'warning' as const }
    case 'offline':
      return { label: '离线', tone: 'danger' as const }
    default:
      return { label: '未知', tone: 'primary' as const }
  }
}

function matchesCatalogTab(device: AppAutoDevice, tab: DeviceCatalogTab, favorites: Set<number>) {
  switch (tab) {
    case 'online':
    case 'busy':
    case 'offline':
      return device.connection_status === tab
    case 'overseas':
      return isOverseasDevice(device)
    case 'local':
      return isLocalDevice(device)
    case 'favorite':
      return favorites.has(device.id)
    case 'latest':
    case '__all__':
    default:
      return true
  }
}

export function listFavoriteDevices(rows: AppAutoDevice[], favorites: Set<number>): AppAutoDevice[] {
  if (!favorites.size) return []
  return rows.filter((row) => favorites.has(row.id))
}

export function summarizeConnectionStats(rows: AppAutoDevice[]) {
  const online = rows.filter((row) => row.connection_status === 'online').length
  const busy = rows.filter((row) => row.connection_status === 'busy').length
  const offline = rows.filter((row) => row.connection_status === 'offline').length
  return { total: rows.length, online, busy, offline }
}

/** 设备在目录层已不可用（离线或未绑定推流节点），不应再尝试占用会话或拉流 */
export function isAppDeviceUnavailable(device: AppAutoDevice | null | undefined): boolean {
  if (!device) return true
  if (device.connection_status === 'offline') return true
  if (!device.agent_host_id) return true
  return false
}

export function getAppDeviceUnavailableMessage(device: AppAutoDevice | null | undefined): string {
  if (!device) return '请选择设备'
  if (device.connection_status === 'offline') return '设备已离线'
  if (!device.agent_host_id) return '设备未绑定推流节点'
  return '设备不可用'
}

export function filterCatalogDevices(
  rows: AppAutoDevice[],
  filters: AppDeviceCatalogFilterState,
  favorites: Set<number> = new Set(),
): AppAutoDevice[] {
  const keyword = filters.keyword.trim().toLowerCase()
  const filtered = rows.filter((row) => {
    if (isActiveFilter(filters.brand) && row.brand !== filters.brand) return false
    if (isActiveFilter(filters.osVersion) && row.os_version !== filters.osVersion) return false
    if (isActiveFilter(filters.resolution) && getDeviceResolution(row) !== filters.resolution) return false
    if (!matchesCatalogTab(row, filters.catalogTab, favorites)) return false
    if (!keyword) return true
    const haystack = [row.name, row.device_name, row.udid, row.brand, row.code]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
    return haystack.includes(keyword)
  })

  if (filters.catalogTab === 'latest') {
    return [...filtered].sort((a, b) => b.id - a.id)
  }
  return filtered
}

export function parseDeviceInfoInput(raw: string): Record<string, unknown> | null {
  const text = raw.trim()
  if (!text) return null
  const parsed = JSON.parse(text) as unknown
  if (parsed == null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('设备规格必须是 JSON 对象')
  }
  return parsed as Record<string, unknown>
}

export function stringifyDeviceInfo(value?: Record<string, unknown> | null): string {
  if (!value || Object.keys(value).length === 0) return ''
  return JSON.stringify(value, null, 2)
}
