/** 测试管理模块路由 */
export const TEST_MANAGEMENT_PATHS = {
  PLAN: '/testmanagement/plan',
  CASE: '/testmanagement/case',
  EXECUTION: '/testmanagement/execution',
  DEFECT: '/testmanagement/defect',
  REPORT: '/testmanagement/report',
} as const

export const TEST_MANAGEMENT_MENU = {
  key: 'testmanagement',
  label: '测试管理',
} as const
