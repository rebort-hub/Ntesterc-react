export interface ProjectTestCaseModuleTreeNode {
  id: number
  project_id: number
  parent_id?: number | null
  name: string
  sort_order?: number
  case_count?: number
  children?: ProjectTestCaseModuleTreeNode[]
}

export interface ProjectTestCaseModuleTreeSummary {
  tree: ProjectTestCaseModuleTreeNode[]
  total_cases: number
  ungrouped_cases: number
}

export interface ProjectTestCaseModule {
  id: number
  project_id: number
  parent_id?: number | null
  name: string
  sort_order?: number
  case_count?: number
  status?: string
  description?: string | null
}
