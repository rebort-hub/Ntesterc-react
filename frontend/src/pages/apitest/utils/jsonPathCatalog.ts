/** JSONPath 工具：语法导航、示例与速查（jsonpath-ng 语法子集） */

export interface JsonPathSyntaxNode {
  key: string
  symbol: string
  label: string
  description: string
  example?: string
}

export interface JsonPathExample {
  id: string
  title: string
  path: string
  resultHint?: string
  keywords?: string[]
}

export interface JsonPathCheatRow {
  expression: string
  description: string
}

export interface JsonPathFunctionDoc {
  name: string
  signature: string
  description: string
}

export const DEFAULT_SAMPLE_JSON = `{
  "code": 0,
  "message": "success",
  "data": {
    "user": {
      "id": 10001,
      "name": "张三",
      "gender": "male",
      "age": 28,
      "email": "zhangsan@example.com"
    },
    "orders": [
      {
        "orderId": "ORD001",
        "amount": 199.5,
        "status": "paid",
        "items": [
          { "sku": "SKU-A", "qty": 1 },
          { "sku": "SKU-B", "qty": 2 }
        ]
      },
      {
        "orderId": "ORD002",
        "amount": 88,
        "status": "pending",
        "items": [{ "sku": "SKU-C", "qty": 1 }]
      }
    ]
  }
}`

export const BASIC_SYNTAX_NODES: JsonPathSyntaxNode[] = [
  { key: 'root', symbol: '$', label: '根节点', description: 'JSON 文档根对象' },
  { key: 'child', symbol: '.', label: '子节点', description: '访问子字段，如 $.data.user' },
  { key: 'deep', symbol: '..', label: '递归扫描', description: '深度搜索字段，如 $..price' },
  { key: 'wildcard', symbol: '*', label: '通配符', description: '匹配当前层所有子节点' },
  { key: 'index', symbol: '[]', label: '下标', description: '数组下标，如 $.orders[0]' },
  { key: 'slice', symbol: '[start:end]', label: '切片', description: '数组切片（视引擎支持）' },
  { key: 'filter', symbol: '[?()]', label: '过滤', description: '条件过滤，如 [?(@.price<10)]' },
  { key: 'script', symbol: '[()]', label: '脚本', description: '部分引擎支持的脚本表达式' },
  { key: 'multi', symbol: '[,]', label: '多选', description: '一次选取多个路径结果' },
  { key: 'union', symbol: '|', label: '联合', description: '路径联合（视引擎支持）' },
]

export const COMMON_EXAMPLES: JsonPathExample[] = [
  {
    id: 'user-name',
    title: '获取用户姓名',
    path: '$.data.user.name',
    resultHint: '"张三"',
    keywords: ['user', 'name'],
  },
  {
    id: 'order-ids',
    title: '获取全部订单号',
    path: '$.data.orders[*].orderId',
    resultHint: '["ORD001","ORD002"]',
    keywords: ['orders', 'orderId'],
  },
  {
    id: 'first-order',
    title: '获取第一个订单',
    path: '$.data.orders[0]',
    keywords: ['orders', '0'],
  },
  {
    id: 'paid-orders',
    title: '已支付订单金额',
    path: '$.data.orders[?(@.status=="paid")].amount',
    keywords: ['filter', 'paid'],
  },
  {
    id: 'all-skus',
    title: '所有商品 SKU',
    path: '$.data.orders[*].items[*].sku',
    keywords: ['items', 'sku'],
  },
  {
    id: 'user-id',
    title: '用户 ID',
    path: '$.data.user.id',
    resultHint: '10001',
    keywords: ['id'],
  },
  {
    id: 'code',
    title: '响应 code',
    path: '$.code',
    resultHint: '0',
    keywords: ['code'],
  },
  {
    id: 'deep-email',
    title: '深度查找 email',
    path: '$..email',
    keywords: ['deep', 'email'],
  },
]

export const BUILTIN_JP_FUNCTIONS: JsonPathFunctionDoc[] = [
  { name: 'length', signature: 'length(@)', description: '数组或字符串长度' },
  { name: 'min', signature: 'min(@)', description: '数值最小值' },
  { name: 'max', signature: 'max(@)', description: '数值最大值' },
  { name: 'sum', signature: 'sum(@)', description: '数值求和' },
  { name: 'avg', signature: 'avg(@)', description: '数值平均值' },
  { name: 'toUpperCase', signature: 'toUpperCase(@)', description: '字符串转大写' },
  { name: 'toLowerCase', signature: 'toLowerCase(@)', description: '字符串转小写' },
]

export function buildPathExplanation(jsonPath: string): { segment: string; description: string }[] {
  const p = (jsonPath || '').trim()
  if (!p) return []
  const rows: { segment: string; description: string }[] = []
  rows.push({ segment: '$', description: '根节点（Root）' })

  if (p === '$') return rows

  let rest = p.startsWith('$') ? p.slice(1) : p
  let acc = '$'

  const parts: string[] = []
  let buf = ''
  let i = 0
  while (i < rest.length) {
    const ch = rest[i]
    if (ch === '.' && rest[i + 1] === '.') {
      if (buf) parts.push(buf)
      parts.push('..')
      buf = ''
      i += 2
      continue
    }
    if (ch === '.' || ch === '[') {
      if (buf) parts.push(buf)
      buf = ''
      if (ch === '[') {
        let j = i
        let depth = 0
        do {
          if (rest[j] === '[') depth++
          if (rest[j] === ']') depth--
          j++
        } while (j < rest.length && depth > 0)
        parts.push(rest.slice(i, j))
        i = j
        continue
      }
      i++
      continue
    }
    buf += ch
    i++
  }
  if (buf) parts.push(buf)

  for (const part of parts) {
    if (!part) continue
    if (part === '..') {
      acc += '..'
      rows.push({ segment: acc, description: '递归扫描子树（..）' })
      continue
    }
    if (part.startsWith('[')) {
      acc += part
      if (part.includes('?')) {
        rows.push({ segment: acc, description: '过滤表达式' })
      } else if (part === '[*]') {
        rows.push({ segment: acc, description: '当前层全部元素（通配）' })
      } else {
        rows.push({ segment: acc, description: `数组/下标访问 ${part}` })
      }
      continue
    }
    acc += `.${part}`
    rows.push({ segment: acc, description: `字段「${part}」` })
  }
  return rows
}
