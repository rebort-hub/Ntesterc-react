import { request } from '@/api/request'
import { createProjectCrudApi } from './createCrudApi'
import type { ProjectTestCaseModule, ProjectTestCaseModuleTreeSummary } from './types'

const projectCrud = createProjectCrudApi<Api.ProjectModule.Project>('/project/project')
const requirementCrud = createProjectCrudApi<Api.ProjectModule.Requirement>('/project/requirement')
const iterationCrud = createProjectCrudApi<Api.ProjectModule.Iteration>('/project/iteration')
const taskCrud = createProjectCrudApi<Api.ProjectModule.Task>('/project/task')
const versionCrud = createProjectCrudApi<Api.ProjectModule.Version>('/project/version')
const defectCrud = createProjectCrudApi<Api.ProjectModule.Defect>('/project/defect')
const testCaseCrud = createProjectCrudApi<Api.ProjectModule.TestCase>('/project/test-case')
const testPlanCrud = createProjectCrudApi<Api.ProjectModule.TestPlan>('/project/test-plan')

export const listProjectApi = projectCrud.list
export const getProjectDetailApi = projectCrud.detail
export const createProjectApi = projectCrud.create
export const updateProjectApi = projectCrud.update
export const deleteProjectApi = projectCrud.remove

export const listRequirementApi = requirementCrud.list
export const getRequirementDetailApi = requirementCrud.detail
export const createRequirementApi = requirementCrud.create
export const updateRequirementApi = requirementCrud.update
export const deleteRequirementApi = requirementCrud.remove

export const listIterationApi = iterationCrud.list
export const getIterationDetailApi = iterationCrud.detail
export const createIterationApi = iterationCrud.create
export const updateIterationApi = iterationCrud.update
export const deleteIterationApi = iterationCrud.remove

export const listProjectTaskApi = taskCrud.list
export const getProjectTaskDetailApi = taskCrud.detail
export const createProjectTaskApi = taskCrud.create
export const updateProjectTaskApi = taskCrud.update
export const deleteProjectTaskApi = taskCrud.remove

export const listVersionApi = versionCrud.list
export const getVersionDetailApi = versionCrud.detail
export const createVersionApi = versionCrud.create
export const updateVersionApi = versionCrud.update
export const deleteVersionApi = versionCrud.remove

export const listDefectApi = defectCrud.list
export const getDefectDetailApi = defectCrud.detail
export const createDefectApi = defectCrud.create
export const updateDefectApi = defectCrud.update
export const deleteDefectApi = defectCrud.remove

export type DefectStatMetric = {
  key: string
  label: string
  count: number
  delta: number
  statuses: string[]
}

export type DefectStats = {
  total: DefectStatMetric
  pending: DefectStatMetric
  in_progress: DefectStatMetric
  pending_verify: DefectStatMetric
  closed: DefectStatMetric
  reopened: DefectStatMetric
}

export function getDefectStatsApi(params?: { project_id?: number | string }) {
  return request<DefectStats>({
    method: 'get',
    url: '/project/defect/stats',
    params,
  })
}

export const listTestCaseApi = testCaseCrud.list
export const getTestCaseDetailApi = testCaseCrud.detail
export const createTestCaseApi = testCaseCrud.create
export const updateTestCaseApi = testCaseCrud.update
export const deleteTestCaseApi = testCaseCrud.remove

const testCaseModuleCrud = createProjectCrudApi<ProjectTestCaseModule>('/project/test-case-module')

export const listTestCaseModuleApi = testCaseModuleCrud.list
export const getTestCaseModuleDetailApi = testCaseModuleCrud.detail
export const createTestCaseModuleApi = testCaseModuleCrud.create
export const updateTestCaseModuleApi = testCaseModuleCrud.update
export const deleteTestCaseModuleApi = testCaseModuleCrud.remove

export function getTestCaseModuleTreeApi(projectId: number) {
  return request<ProjectTestCaseModuleTreeSummary>({
    method: 'get',
    url: '/project/test-case-module/tree',
    params: { project_id: projectId },
  })
}

export const listTestPlanApi = testPlanCrud.list
export const getTestPlanDetailApi = testPlanCrud.detail
export const createTestPlanApi = testPlanCrud.create
export const updateTestPlanApi = testPlanCrud.update
export const deleteTestPlanApi = testPlanCrud.remove

export function listTestPlanCasesApi(id: number) {
  return request<Api.ProjectModule.TestCase[]>({
    method: 'get',
    url: `/project/test-plan/cases/${id}`,
  })
}

export function listTestPlanDefectsApi(id: number) {
  return request<Api.ProjectModule.Defect[]>({
    method: 'get',
    url: `/project/test-plan/defects/${id}`,
  })
}

export function bindTestPlanCasesApi(id: number, testCaseIds: number[]) {
  return request<void>({
    method: 'post',
    url: `/project/test-plan/bind-cases/${id}`,
    data: { test_case_ids: testCaseIds },
  })
}

export function unbindTestPlanCasesApi(id: number, testCaseIds: number[]) {
  return request<void>({
    method: 'post',
    url: `/project/test-plan/unbind-cases/${id}`,
    data: { test_case_ids: testCaseIds },
  })
}

export { getProjectDashboardOverviewApi } from './dashboard'
