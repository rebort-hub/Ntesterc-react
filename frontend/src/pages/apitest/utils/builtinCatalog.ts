/** 内置函数分类与文档（与后端 ``{{$name}}`` / ``{{var}}`` 模板一致） */

export type BuiltinCategoryKey =
  | 'all'
  | 'var-env'
  | 'string'
  | 'number'
  | 'datetime'
  | 'crypto'
  | 'tools'
  | 'assertion'
  | 'custom'

export interface BuiltinParamDoc {
  name: string
  type: string
  required: boolean
  description: string
}

export interface BuiltinCatalogItem {
  id: string
  name: string
  /** 表格「函数名」列，如 {{$md5}} */
  displayName: string
  format: string
  category: BuiltinCategoryKey
  categoryLabel: string
  description: string
  params: BuiltinParamDoc[]
  returnType: string
  returnDesc: string
  exampleRequest: string
  exampleScript: string
  related: string[]
  /** 是否已在服务端 builtins.py 实现 */
  implemented: boolean
  keywords?: string[]
}

export const BUILTIN_CATEGORY_OPTIONS: { key: BuiltinCategoryKey; label: string }[] = [
  { key: 'all', label: '全部函数' },
  { key: 'var-env', label: '变量与环境' },
  { key: 'string', label: '字符串' },
  { key: 'number', label: '数字与数学' },
  { key: 'datetime', label: '日期与时间' },
  { key: 'crypto', label: '加密与签名' },
  { key: 'tools', label: '常用工具' },
  { key: 'assertion', label: '断言相关' },
  { key: 'custom', label: '自定义函数' },
]

export function categoryLabel(key: BuiltinCategoryKey): string {
  return BUILTIN_CATEGORY_OPTIONS.find((c) => c.key === key)?.label ?? key
}

export function categoryTagColor(
  key: BuiltinCategoryKey,
): 'primary' | 'secondary' | 'warning' | 'neutral' {
  if (key === 'var-env') return 'secondary'
  if (key === 'crypto') return 'warning'
  if (key === 'custom') return 'primary'
  return 'neutral'
}

const CATALOG: BuiltinCatalogItem[] = [
  {
    id: 'env-var',
    name: 'envVar',
    displayName: '{{变量名}}',
    format: '{{token}}、{{baseUrl}}',
    category: 'var-env',
    categoryLabel: '变量与环境',
    description: '展开环境变量、全局参数或运行时变量；在 {{$...}} 内置函数展开之后执行。',
    params: [
      { name: 'key', type: 'string', required: true, description: '变量 Key，与环境/全局参数配置一致' },
    ],
    returnType: 'string',
    returnDesc: '变量当前值；不存在时为空字符串',
    exampleRequest: `GET /user/info?token={{token}}
Header: Authorization: Bearer {{token}}`,
    exampleScript: `// 脚本中通过 ctx 访问，模板仍写 {{userId}}
const uid = ctx.userId`,
    related: ['{{$uuid}}', '{{$timestampMs}}'],
    implemented: true,
    keywords: ['环境', '变量', 'global'],
  },
  {
    id: 'builtin-order',
    name: 'expandOrder',
    displayName: '展开顺序',
    format: '先 {{$...}} 再 {{var}}',
    category: 'var-env',
    categoryLabel: '变量与环境',
    description: '请求 URL、Query、Header、Body 中先替换内置函数模板，再替换 {{变量名}}。',
    params: [],
    returnType: '-',
    returnDesc: '—',
    exampleRequest: `POST /order/create?id={{$uuid}}
Body: {"ts": "{{$timestampMs}}", "sign": "{{$md5 secret}}", "uid": "{{userId}}"}`,
    exampleScript: '同上；前置脚本写入的变量也可被 {{key}} 引用',
    related: ['{{$md5}}', '{{token}}'],
    implemented: true,
  },
  {
    id: 'md5',
    name: 'md5',
    displayName: '{{$md5}}',
    format: '{{$md5 原文}}',
    category: 'crypto',
    categoryLabel: '加密与签名',
    description: '对原文做 MD5，返回 32 位小写十六进制。',
    params: [{ name: 'text', type: 'string', required: true, description: '待加密原文' }],
    returnType: 'string',
    returnDesc: 'MD5 十六进制字符串',
    exampleRequest: 'POST /login\nBody: {"password": "{{$md5 myPassword}}"}',
    exampleScript: 'ctx.passwordHash = "{{$md5 myPassword}}"',
    related: ['{{$sha256}}', '{{$sha512}}'],
    implemented: true,
  },
  {
    id: 'sha256',
    name: 'sha256',
    displayName: '{{$sha256}}',
    format: '{{$sha256 原文}}',
    category: 'crypto',
    categoryLabel: '加密与签名',
    description: 'SHA-256 摘要（十六进制）。',
    params: [{ name: 'text', type: 'string', required: true, description: '待摘要原文' }],
    returnType: 'string',
    returnDesc: 'SHA-256 十六进制',
    exampleRequest: 'Header: X-Sign: {{$sha256 appId+secret+{{$timestampMs}}}}',
    exampleScript: 'ctx.sign = "{{$sha256 payload}}"',
    related: ['{{$md5}}', '{{$sha512}}'],
    implemented: true,
  },
  {
    id: 'sha512',
    name: 'sha512',
    displayName: '{{$sha512}}',
    format: '{{$sha512 原文}}',
    category: 'crypto',
    categoryLabel: '加密与签名',
    description: 'SHA-512 摘要（十六进制）。',
    params: [{ name: 'text', type: 'string', required: true, description: '待摘要原文' }],
    returnType: 'string',
    returnDesc: 'SHA-512 十六进制',
    exampleRequest: 'Body: {"hash": "{{$sha512 content}}"}',
    exampleScript: 'ctx.hash512 = "{{$sha512 content}}"',
    related: ['{{$sha256}}'],
    implemented: true,
  },
  {
    id: 'uuid',
    name: 'uuid',
    displayName: '{{$uuid}}',
    format: '{{$uuid}}',
    category: 'string',
    categoryLabel: '字符串',
    description: '生成 UUID v4。',
    params: [],
    returnType: 'string',
    returnDesc: '标准 UUID 字符串',
    exampleRequest: 'POST /resource\nBody: {"requestId": "{{$uuid}}"}',
    exampleScript: 'ctx.requestId = "{{$uuid}}"',
    related: ['{{$randomInt}}', '{{$timestampMs}}'],
    implemented: true,
  },
  {
    id: 'upper',
    name: 'upper',
    displayName: '{{$upper}}',
    format: '{{$upper 文本}}',
    category: 'string',
    categoryLabel: '字符串',
    description: '将文本转为大写（服务端内置）。',
    params: [{ name: 'text', type: 'string', required: true, description: '源文本' }],
    returnType: 'string',
    returnDesc: '大写字符串',
    exampleRequest: 'Query: code={{$upper abc}}',
    exampleScript: 'ctx.code = "{{$upper abc}}"',
    related: ['{{$lower}}'],
    implemented: true,
  },
  {
    id: 'lower',
    name: 'lower',
    displayName: '{{$lower}}',
    format: '{{$lower 文本}}',
    category: 'string',
    categoryLabel: '字符串',
    description: '将文本转为小写。',
    params: [{ name: 'text', type: 'string', required: true, description: '源文本' }],
    returnType: 'string',
    returnDesc: '小写字符串',
    exampleRequest: 'Query: email={{$lower User@Mail.com}}',
    exampleScript: 'ctx.email = "{{$lower User@Mail.com}}"',
    related: ['{{$upper}}'],
    implemented: true,
  },
  {
    id: 'base64encode',
    name: 'base64encode',
    displayName: '{{$base64encode}}',
    format: '{{$base64encode 文本}}',
    category: 'string',
    categoryLabel: '字符串',
    description: 'UTF-8 文本 Base64 编码。',
    params: [{ name: 'text', type: 'string', required: true, description: '原文' }],
    returnType: 'string',
    returnDesc: 'Base64 字符串',
    exampleRequest: 'Header: Authorization: Basic {{$base64encode user:pass}}',
    exampleScript: 'ctx.b64 = "{{$base64encode payload}}"',
    related: ['{{$base64decode}}'],
    implemented: true,
  },
  {
    id: 'base64decode',
    name: 'base64decode',
    displayName: '{{$base64decode}}',
    format: '{{$base64decode Base64}}',
    category: 'string',
    categoryLabel: '字符串',
    description: 'Base64 解码为 UTF-8 文本。',
    params: [{ name: 'text', type: 'string', required: true, description: 'Base64 串' }],
    returnType: 'string',
    returnDesc: '解码后的文本',
    exampleRequest: 'Body: {"raw": "{{$base64decode dGVzdA==}}"}',
    exampleScript: 'ctx.raw = "{{$base64decode dGVzdA==}}"',
    related: ['{{$base64encode}}'],
    implemented: true,
  },
  {
    id: 'randomInt',
    name: 'randomInt',
    displayName: '{{$randomInt}}',
    format: '{{$randomInt min max}}',
    category: 'number',
    categoryLabel: '数字与数学',
    description: '生成 [min, max] 闭区间内的随机整数。',
    params: [
      { name: 'min', type: 'number', required: false, description: '下限，默认 0' },
      { name: 'max', type: 'number', required: false, description: '上限，默认 2^31-1' },
    ],
    returnType: 'string',
    returnDesc: '十进制整数字符串',
    exampleRequest: 'GET /lottery?n={{$randomInt 1 100}}',
    exampleScript: 'ctx.lucky = "{{$randomInt 1 100}}"',
    related: ['{{$randomDigits}}', '{{$uuid}}'],
    implemented: true,
  },
  {
    id: 'randomDigits',
    name: 'randomDigits',
    displayName: '{{$randomDigits}}',
    format: '{{$randomDigits 位数}}',
    category: 'number',
    categoryLabel: '数字与数学',
    description: '生成指定位数的随机数字串（1–32 位）。',
    params: [{ name: 'length', type: 'number', required: false, description: '位数，默认 6' }],
    returnType: 'string',
    returnDesc: '数字字符串',
    exampleRequest: 'Body: {"smsCode": "{{$randomDigits 6}}"}',
    exampleScript: 'ctx.code = "{{$randomDigits 6}}"',
    related: ['{{$randomInt}}'],
    implemented: true,
  },
  {
    id: 'timestampMs',
    name: 'timestampMs',
    displayName: '{{$timestampMs}}',
    format: '{{$timestampMs}}',
    category: 'datetime',
    categoryLabel: '日期与时间',
    description: '当前时间戳（毫秒）。',
    params: [],
    returnType: 'string',
    returnDesc: '毫秒时间戳',
    exampleRequest: 'Query: _t={{$timestampMs}}',
    exampleScript: 'ctx.ts = "{{$timestampMs}}"',
    related: ['{{$timestampSec}}', '{{$nowIso}}'],
    implemented: true,
  },
  {
    id: 'timestampSec',
    name: 'timestampSec',
    displayName: '{{$timestampSec}}',
    format: '{{$timestampSec}}',
    category: 'datetime',
    categoryLabel: '日期与时间',
    description: '当前时间戳（秒）。',
    params: [],
    returnType: 'string',
    returnDesc: '秒级时间戳',
    exampleRequest: 'Header: X-Timestamp: {{$timestampSec}}',
    exampleScript: 'ctx.tsSec = "{{$timestampSec}}"',
    related: ['{{$timestampMs}}'],
    implemented: true,
  },
  {
    id: 'nowIso',
    name: 'nowIso',
    displayName: '{{$nowIso}}',
    format: '{{$nowIso}}',
    category: 'datetime',
    categoryLabel: '日期与时间',
    description: '当前时间的 ISO 8601 字符串。',
    params: [],
    returnType: 'string',
    returnDesc: 'ISO 时间',
    exampleRequest: 'Body: {"createdAt": "{{$nowIso}}"}',
    exampleScript: 'ctx.now = "{{$nowIso}}"',
    related: ['{{$nowFormat}}'],
    implemented: true,
  },
  {
    id: 'nowFormat',
    name: 'nowFormat',
    displayName: '{{$nowFormat}}',
    format: '{{$nowFormat %Y-%m-%d %H:%M:%S}}',
    category: 'datetime',
    categoryLabel: '日期与时间',
    description: '按 strftime 格式输出当前时间；未传参时默认 %Y-%m-%d %H:%M:%S。',
    params: [{ name: 'format', type: 'string', required: false, description: 'Python strftime 格式' }],
    returnType: 'string',
    returnDesc: '格式化时间',
    exampleRequest: 'Body: {"date": "{{$nowFormat %Y-%m-%d}}"}',
    exampleScript: 'ctx.today = "{{$nowFormat %Y-%m-%d}}"',
    related: ['{{$nowIso}}', '{{$timestampMs}}'],
    implemented: true,
  },
  {
    id: 'randomIdCard',
    name: 'randomIdCard',
    displayName: '{{$randomIdCard}}',
    format: '{{$randomIdCard}}',
    category: 'tools',
    categoryLabel: '常用工具',
    description: '生成符合校验规则的随机 18 位身份证号（测试数据）。',
    params: [],
    returnType: 'string',
    returnDesc: '18 位身份证号',
    exampleRequest: 'Body: {"idNo": "{{$randomIdCard}}"}',
    exampleScript: 'ctx.idNo = "{{$randomIdCard}}"',
    related: ['{{$validateIdCard}}'],
    implemented: true,
  },
  {
    id: 'validateIdCard',
    name: 'validateIdCard',
    displayName: '{{$validateIdCard}}',
    format: '{{$validateIdCard 身份证号}}',
    category: 'tools',
    categoryLabel: '常用工具',
    description: '校验身份证号格式与校验位，返回 true / false 字符串。',
    params: [{ name: 'id', type: 'string', required: true, description: '18 位身份证号' }],
    returnType: 'string',
    returnDesc: '"true" 或 "false"',
    exampleRequest: 'Query: ok={{$validateIdCard 110101199003077617}}',
    exampleScript: 'ctx.ok = "{{$validateIdCard 110101199003077617}}"',
    related: ['{{$randomIdCard}}'],
    implemented: true,
  },
  {
    id: 'assert-status',
    name: 'assertStatus',
    displayName: '断言：状态码',
    format: '用例步骤 / 集合断言',
    category: 'assertion',
    categoryLabel: '断言相关',
    description: '在接口用例或集合步骤中配置 HTTP 状态码断言；可与模板变量组合校验动态接口。',
    params: [{ name: 'expected', type: 'number', required: true, description: '期望状态码，如 200' }],
    returnType: 'boolean',
    returnDesc: '步骤通过与否',
    exampleRequest: '（在「接口用例」步骤面板配置，非模板函数）',
    exampleScript: '（集合运行器执行断言，见执行记录）',
    related: ['{{$timestampMs}}', '{{token}}'],
    implemented: true,
    keywords: ['assert', 'status'],
  },
  {
    id: 'assert-body',
    name: 'assertBody',
    displayName: '断言：响应体',
    format: 'JSONPath / 包含文本',
    category: 'assertion',
    categoryLabel: '断言相关',
    description: '对响应 JSON 使用 JSONPath 提取后断言；复杂提取可配合工作台「JSONPath」工具页。',
    params: [{ name: 'path', type: 'string', required: true, description: '如 $.data.code' }],
    returnType: 'boolean',
    returnDesc: '断言结果',
    exampleRequest: '期望 $.code = 0',
    exampleScript: '—',
    related: ['JSONPath 工具'],
    implemented: true,
    keywords: ['jsonpath', 'assert'],
  },
]

export function getBuiltinCatalog(): BuiltinCatalogItem[] {
  return CATALOG.map((x) => ({ ...x, categoryLabel: categoryLabel(x.category) }))
}

/** 用接口返回的 name/syntax/example 覆盖已实现项 */
export function mergeApiBuiltins(
  catalog: BuiltinCatalogItem[],
  apiRows: Array<{ name: string; syntax: string; example: string }>,
): BuiltinCatalogItem[] {
  const byName = new Map(apiRows.map((r) => [r.name.toLowerCase(), r]))
  return catalog.map((item) => {
    if (!item.implemented || item.category === 'var-env' || item.category === 'assertion') return item
    const api = byName.get(item.name.toLowerCase())
    if (!api) return item
    return {
      ...item,
      format: api.syntax || item.format,
      exampleRequest: api.example || item.exampleRequest,
      displayName: api.syntax?.match(/\{\{\s*\$[^}\s]+/)?.[0] ?? item.displayName,
    }
  })
}

export function customToCatalogItem(row: {
  id: string
  name: string
  format: string
  description: string
}): BuiltinCatalogItem {
  return {
    id: row.id,
    name: row.name,
    displayName: row.format.split(/\s/)[0] || row.name,
    format: row.format,
    category: 'custom',
    categoryLabel: '自定义函数',
    description: row.description,
    params: [],
    returnType: 'any',
    returnDesc: '由自定义逻辑决定',
    exampleRequest: row.format,
    exampleScript: row.format,
    related: [],
    implemented: false,
  }
}
