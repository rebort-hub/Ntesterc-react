
export const MenuType = {
  DIRECTORY: 1,
  MENU: 2,
  BUTTON: 3,
  EXTERNAL: 4
} as const;


export const COMPONENT_PATH_ALIAS: Record<string, string> = {};


export const BACKEND_ROUTE_COMPONENT_ALIAS: Record<string, string> = {
  '/ai/models': 'ai/provider/index',
  '/ai/agent-square': 'ai/agent/index',
  '/system/portal': 'application/portal/index',
  '/case-generation/workbench': 'case-generation/workbench/index',
};


export const ROUTE_PATH_ALIAS: Record<string, string> = {
  '/home': '/dashboard',
};


export const ROUTE_TAB_LABELS: Record<string, string> = {
  '/uitest/orchestrator': '用例编排',
};
