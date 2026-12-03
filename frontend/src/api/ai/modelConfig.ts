import {
  fetchCreateParam,
  fetchGetParamByKey,
  fetchGetParamList,
  fetchUpdateParam,
} from '@/api/system/param'

const CONFIG_KEYS = {
  models: 'aisaas_models',
  sysmodel: 'aisaas_sysmodel',
} as const

function unwrapParamRow(res: any) {
  if (!res || typeof res !== 'object') return null
  if (res.config_value != null || res.config_key != null) return res
  if (res.data && typeof res.data === 'object') return res.data
  return res
}

async function findParamRow(configKey: string) {
  try {
    const res = await fetchGetParamByKey(configKey)
    const row = unwrapParamRow(res)
    if (row?.id) return row
  } catch {
    /* fallback to list */
  }

  const res = await fetchGetParamList({ page_no: 1, page_size: 50, config_key: configKey })
  const records = Array.isArray((res as any)?.records) ? (res as any).records : []
  return records.find((item: any) => item?.config_key === configKey) ?? null
}

function parseConfigValue<T>(value: unknown, fallback: T = [] as T): T {
  if (value == null || value === '') return fallback
  if (typeof value === 'object') return value as T
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as T
    } catch {
      return fallback
    }
  }
  return fallback
}

function buildPayload(configKey: string, configValue: string) {
  return {
    config_name: configKey,
    config_key: configKey,
    config_value: configValue,
    config_type: true,
  }
}

async function saveConfigRow(configKey: string, configValue: string) {
  const payload = buildPayload(configKey, configValue)
  const row = await findParamRow(configKey)
  if (row?.id) {
    return fetchUpdateParam(Number(row.id), payload)
  }
  return fetchCreateParam(payload)
}

export function resetModelsConfigCache() {

}

export async function getModelsConfig(): Promise<any[]> {
  const row = await findParamRow(CONFIG_KEYS.models)
  if (!row?.id) return []
  return parseConfigValue<any[]>(row.config_value, [])
}

export async function saveModelsConfig(data: any[]) {
  return saveConfigRow(CONFIG_KEYS.models, JSON.stringify(data))
}

export async function getSysModelsConfig(): Promise<Record<string, any>> {
  const row = await findParamRow(CONFIG_KEYS.sysmodel)
  if (!row?.id) return {}
  return parseConfigValue<Record<string, any>>(row.config_value, {})
}

export async function saveSysModelsConfig(data: Record<string, any>) {
  return saveConfigRow(CONFIG_KEYS.sysmodel, JSON.stringify(data))
}
