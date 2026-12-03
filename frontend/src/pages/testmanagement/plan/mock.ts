export const PLAN_DETAIL = {
  id: 'TP-20240521-001',
  title: '系统登录模块测试计划',
  status: '进行中',
  statusColor: 'processing',
  description:
    '验证系统登录模块的功能、性能、安全性，确保满足需求规格说明书要求。',
  project: '测试平台项目',
  creator: '张三',
  owner: '李四',
  createdAt: '2024-05-21 10:23',
  startDate: '2024-05-21',
  endDate: '2024-06-05',
  testTypes: ['功能测试', '跨端测试'],
  priority: '高',
  testMethod: '手工测试',
  execMode: '并行执行',
  riskLevel: '中',
  relatedRequirements: 8,
  relatedCases: 156,
  relatedDefects: 23,
}

export const PROGRESS = {
  percent: 65,
  segments: [
    { name: '已完成', value: 65, color: '#1677ff' },
    { name: '进行中', value: 20, color: '#52c41a' },
    { name: '未开始', value: 10, color: '#faad14' },
    { name: '已阻塞', value: 5, color: '#ff4d4f' },
  ],
  total: 125,
  completed: 81,
  remaining: 44,
}

export const MEMBERS = [
  { id: 1, name: '李四', role: '负责人', avatar: '' },
  { id: 2, name: '张三', role: '创建人', avatar: '' },
  { id: 3, name: '王五', role: '测试工程师', avatar: '' },
  { id: 4, name: '赵六', role: '测试工程师', avatar: '' },
  { id: 5, name: '钱七', role: '测试工程师', avatar: '' },
  { id: 6, name: '孙八', role: '测试工程师', avatar: '' },
]

export const TASKS = [
  {
    id: 1,
    name: '登录功能测试',
    owner: '王五',
    startDate: '2024-05-21',
    endDate: '2024-05-24',
    caseCount: 36,
    progress: 80,
    status: '进行中',
  },
  {
    id: 2,
    name: '登录跨端测试',
    owner: '赵六',
    startDate: '2024-05-22',
    endDate: '2024-05-26',
    caseCount: 28,
    progress: 45,
    status: '进行中',
  },
  {
    id: 3,
    name: '登录安全测试',
    owner: '钱七',
    startDate: '2024-05-23',
    endDate: '2024-05-28',
    caseCount: 22,
    progress: 20,
    status: '未开始',
  },
  {
    id: 4,
    name: '登录性能测试',
    owner: '孙八',
    startDate: '2024-05-25',
    endDate: '2024-05-30',
    caseCount: 18,
    progress: 0,
    status: '未开始',
  },
]

export const RISKS = [
  {
    id: 1,
    title: '登录接口性能风险',
    level: '高',
    proposer: '王五',
    date: '2024-05-20',
  },
  {
    id: 2,
    title: '第三方 OAuth 回调延迟',
    level: '中',
    proposer: '赵六',
    date: '2024-05-19',
  },
]

export const BLOCKERS = [
  {
    id: 1,
    title: '测试环境 SSL 证书未配置',
    level: '高',
    proposer: '钱七',
    date: '2024-05-21',
  },
]

export const EXEC_TREND_DATES = ['05-21', '05-22', '05-23', '05-24', '05-25', '05-26', '05-27']

export const EXEC_TREND = {
  passed: [12, 18, 25, 32, 40, 48, 55],
  failed: [2, 3, 4, 5, 6, 7, 8],
  blocked: [1, 1, 2, 2, 3, 3, 4],
}

export const DEFECT_TREND = {
  new: [3, 5, 4, 6, 5, 7, 4],
  closed: [1, 2, 4, 5, 6, 8, 9],
}

export const RELATED_INFO = [
  { key: 'requirements', label: '关联需求', count: 8 },
  { key: 'cases', label: '关联用例', count: 156 },
  { key: 'defects', label: '关联缺陷', count: 23 },
  { key: 'tasks', label: '关联任务', count: 4 },
  { key: 'env', label: '测试环境', count: 2 },
]

export const ATTACHMENTS = [
  { id: 1, name: '登录模块需求规格说明书.pdf', size: '2.4 MB', type: 'pdf' },
  { id: 2, name: '测试用例设计文档.docx', size: '856 KB', type: 'docx' },
  { id: 3, name: '测试数据清单.xlsx', size: '128 KB', type: 'xlsx' },
  { id: 4, name: '接口测试说明.md', size: '24 KB', type: 'md' },
]

export const PLAN_TABS = [
  { key: 'overview', label: '概览' },
  { key: 'scope', label: '测试范围' },
  { key: 'tasks', label: '测试任务' },
  { key: 'cases', label: '用例列表' },
  { key: 'kanban', label: '缺陷看板' },
  { key: 'env', label: '测试环境' },
  { key: 'data', label: '测试数据' },
  { key: 'attachments', label: '附件' },
  { key: 'history', label: '变更历史' },
]
