import { ApiAutoProjectAPI } from '@/api/apitest'

export interface ProjectIntegrationSettings {
  swagger_url: string
  swagger_bearer: string
  repo_path: string
  local_project_path: string
}

export interface ProjectFormWithIntegration {
  name: string
  code?: string
  description?: string
  swagger_url?: string
  swagger_bearer?: string
  repo_path?: string
  local_project_path?: string
}

const EMPTY_INTEGRATION: ProjectIntegrationSettings = {
  swagger_url: '',
  swagger_bearer: '',
  repo_path: '',
  local_project_path: '',
}

export function extractProjectIntegrationSettings(
  settings: Record<string, unknown> | null | undefined,
): ProjectIntegrationSettings {
  const s = settings && typeof settings === 'object' ? settings : {}
  return {
    swagger_url: String(s.swagger_url || s.openapi_spec || ''),
    swagger_bearer: String(s.swagger_bearer || ''),
    repo_path: String(s.repo_path || s.repo_url || s.code_path || ''),
    local_project_path: String(s.local_project_path || s.local_path || ''),
  }
}

export function buildIntegrationSettingsPayload(
  input: Partial<ProjectIntegrationSettings>,
): Record<string, string> {
  const swaggerUrl = (input.swagger_url || '').trim()
  const swaggerBearer = (input.swagger_bearer || '').trim()
  const repoPath = (input.repo_path || '').trim()
  const localPath = (input.local_project_path || '').trim()

  const payload: Record<string, string> = {}
  if (swaggerUrl) {
    payload.swagger_url = swaggerUrl
    payload.openapi_spec = swaggerUrl
  }
  if (swaggerBearer) payload.swagger_bearer = swaggerBearer
  if (repoPath) {
    payload.repo_path = repoPath
    payload.repo_url = repoPath
  }
  if (localPath) payload.local_project_path = localPath
  return payload
}

function unwrapBundleSettings(res: unknown): Record<string, unknown> {
  const root = (res as { data?: unknown })?.data ?? res
  const obj = (root && typeof root === 'object' ? root : {}) as { settings?: Record<string, unknown> }
  return obj.settings && typeof obj.settings === 'object' ? obj.settings : {}
}

export async function loadProjectIntegrationSettings(
  projectId: number,
): Promise<ProjectIntegrationSettings> {
  const res = await ApiAutoProjectAPI.getGlobalBundle(projectId)
  return extractProjectIntegrationSettings(unwrapBundleSettings(res))
}

export async function saveProjectIntegrationSettings(
  projectId: number,
  input: Partial<ProjectIntegrationSettings>,
): Promise<void> {
  const res = await ApiAutoProjectAPI.getGlobalBundle(projectId)
  const current = unwrapBundleSettings(res)
  const existing = extractProjectIntegrationSettings(current)
  const next: ProjectIntegrationSettings = {
    swagger_url: input.swagger_url !== undefined ? input.swagger_url.trim() : existing.swagger_url,
    swagger_bearer:
      input.swagger_bearer !== undefined ? input.swagger_bearer.trim() : existing.swagger_bearer,
    repo_path: input.repo_path !== undefined ? input.repo_path.trim() : existing.repo_path,
    local_project_path:
      input.local_project_path !== undefined
        ? input.local_project_path.trim()
        : existing.local_project_path,
  }
  const merged = {
    ...current,
    swagger_url: next.swagger_url,
    openapi_spec: next.swagger_url,
    swagger_bearer: next.swagger_bearer,
    repo_path: next.repo_path,
    repo_url: next.repo_path,
    local_project_path: next.local_project_path,
  }
  await ApiAutoProjectAPI.putGlobalBundle(projectId, { settings: merged })
}

export function integrationFromForm(
  values: Partial<ProjectFormWithIntegration>,
): ProjectIntegrationSettings {
  return {
    swagger_url: values.swagger_url?.trim() || '',
    swagger_bearer: values.swagger_bearer?.trim() || '',
    repo_path: values.repo_path?.trim() || '',
    local_project_path: values.local_project_path?.trim() || '',
  }
}

export function emptyIntegrationForm(): ProjectIntegrationSettings {
  return { ...EMPTY_INTEGRATION }
}
