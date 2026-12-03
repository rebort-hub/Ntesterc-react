export const PAGINATION_KEYS = {
  pageNo: 'page_no',
  pageSize: 'page_size',
} as const

export function buildPageParams(page = 1, pageSize = 10) {
  return {
    [PAGINATION_KEYS.pageNo]: page,
    [PAGINATION_KEYS.pageSize]: pageSize,
  }
}

interface PageResult {
  items: any[]
  total: number
  page_no: number
  page_size: number
}

interface NormalizePageResultDefaults {
  page?: number
  pageSize?: number
}

/** 将接口分页响应规范为统一结构 */
export function normalizePageResult(raw: any, defaults: NormalizePageResultDefaults = {}): PageResult {
  const source = raw?.data && typeof raw.data === 'object' ? raw.data : raw
  const fallbackPage = defaults.page ?? 1
  const fallbackSize = defaults.pageSize ?? 10

  if (!source || typeof source !== 'object') {
    return {
      items: [],
      total: 0,
      page_no: fallbackPage,
      page_size: fallbackSize,
    }
  }

  const items =
    (Array.isArray(source.items) && source.items) ||
    (Array.isArray(source.records) && source.records) ||
    (Array.isArray(source.list) && source.list) ||
    []

  const totalRaw = source.total
  const total =
    typeof totalRaw === 'number'
      ? totalRaw
      : typeof totalRaw === 'string'
        ? Number(totalRaw)
        : items.length

  const pageNoRaw = source.page_no ?? source.pageNo ?? source.current ?? source.page
  const page_no = Number(pageNoRaw)
  const page_size = Number(
    source.page_size ?? source.pageSize ?? source.size ?? source.limit ?? fallbackSize,
  )

  return {
    items,
    total: Number.isFinite(total) ? total : 0,
    page_no: Number.isFinite(page_no) ? page_no : fallbackPage,
    page_size: Number.isFinite(page_size) ? page_size : fallbackSize,
  }
}

export const MAX_PAGE_SIZE = 100

/** 按页拉取并合并全部列表项（单页不超过 MAX_PAGE_SIZE） */
export async function fetchAllPages<T = any>(
  listApi: (params: { page_no: number; page_size: number }) => Promise<any>,
  pageSize = MAX_PAGE_SIZE,
): Promise<T[]> {
  const items: T[] = []
  let pageNo = 1
  let total = Infinity

  while (items.length < total) {
    const res = await listApi({ page_no: pageNo, page_size: pageSize })
    const normalized = normalizePageResult(res, { page: pageNo, pageSize })
    items.push(...(normalized.items as T[]))
    total = normalized.total
    if (!normalized.items.length || items.length >= total) break
    pageNo += 1
  }

  return items
}

export default normalizePageResult
