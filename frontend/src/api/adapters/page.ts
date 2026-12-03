import { MAX_PAGE_SIZE } from '@/utils/core/pagination'

export type BackendPageResult<T> = {
  items?: T[]
  total?: number
  page_no?: number
  page_size?: number
}

export type TablePageParams = {
  current?: number | null
  size?: number | null
  page_no?: number | null
  page_size?: number | null
}

export function normalizePageSize(size?: number | null) {
  const value = Number(size ?? 10)
  if (!Number.isFinite(value) || value < 1) return 10
  return Math.min(value, MAX_PAGE_SIZE)
}

/** 分页查询参数 */
export function toBackendPageParams(params?: TablePageParams & Record<string, unknown> | null) {
  const source = params ?? {}
  const { current, size, page_no, page_size, ...rest } = source
  const query: Record<string, unknown> = {
    page_no: page_no ?? current ?? 1,
    page_size: normalizePageSize(page_size ?? size),
  }

  Object.entries(rest).forEach(([key, value]) => {
    if (value !== null && value !== undefined && value !== '') {
      query[key] = value
    }
  })

  return query
}

/** 分页列表结果 */
export function adaptBackendPage<T>(
  page: BackendPageResult<T> | null | undefined,
  params?: TablePageParams | null,
) {
  return {
    current: params?.current ?? params?.page_no ?? page?.page_no ?? 1,
    records: page?.items ?? [],
    size: normalizePageSize(params?.size ?? params?.page_size ?? page?.page_size),
    total: page?.total ?? 0,
  }
}

/** 拉取全部分页数据 */
export async function fetchAllBackendPages<T>(
  fetchPage: (params: { current: number; size: number }) => Promise<BackendPageResult<T>>,
) {
  const all: T[] = []
  let current = 1
  let total = 0

  do {
    const page = await fetchPage({ current, size: MAX_PAGE_SIZE })
    all.push(...(page?.items ?? []))
    total = page?.total ?? all.length
    current += 1
  } while (all.length < total)

  return all
}
