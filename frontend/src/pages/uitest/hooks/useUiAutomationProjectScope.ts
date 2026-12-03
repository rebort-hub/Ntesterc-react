import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { UiAutoProjectAPI } from '@/api/uitest'

import { UI_AUTOMATION_LIST_PAGE_SIZE } from '@/api/uitest/constants'
import type { UiAutoProject } from '@/api/uitest/types'
import toast from '@/utils/core/toast'
import { UI_PROJECT_ID_STORAGE_KEY } from '../constants'
import { unwrapPageItems } from '../utils'

export interface UiProjectFormValues {
  name: string
  code: string
  description: string
  base_url: string
  local_path: string
}

export const emptyUiProjectForm = (): UiProjectFormValues => ({
  name: '',
  code: '',
  description: '',
  base_url: '',
  local_path: '',
})

function readStoredProjectId(): number | undefined {
  const stored = Number(sessionStorage.getItem(UI_PROJECT_ID_STORAGE_KEY) || '')
  return Number.isFinite(stored) && stored > 0 ? stored : undefined
}

function unwrapProjectDetail(res: unknown): UiAutoProject | null {
  const root = (res as { data?: unknown })?.data ?? res
  if (!root || typeof root !== 'object') return null
  return root as UiAutoProject
}

function projectToForm(project: UiAutoProject): UiProjectFormValues {
  return {
    name: project.name || '',
    code: project.code || '',
    description: project.description || '',
    base_url: project.base_url || '',
    local_path: project.local_path || '',
  }
}

export function useUiAutomationProjectScope() {
  const [projects, setProjects] = useState<UiAutoProject[]>([])
  const [projectId, setProjectIdState] = useState<number | undefined>(readStoredProjectId)
  const [loadingProjects, setLoadingProjects] = useState(false)

  const projectIdRef = useRef(projectId)
  projectIdRef.current = projectId

  const commitProjectId = useCallback((id: number | undefined) => {
    if (projectIdRef.current === id) return
    projectIdRef.current = id
    if (id != null) sessionStorage.setItem(UI_PROJECT_ID_STORAGE_KEY, String(id))
    else sessionStorage.removeItem(UI_PROJECT_ID_STORAGE_KEY)
    setProjectIdState(id)
  }, [])

  const setProjectId = useCallback(
    (id: number | undefined) => {
      commitProjectId(id)
    },
    [commitProjectId],
  )

  const loadProjects = useCallback(async () => {
    setLoadingProjects(true)
    try {
      const res = await UiAutoProjectAPI.listProject({
        page_no: 1,
        page_size: UI_AUTOMATION_LIST_PAGE_SIZE,
      })
      const list = unwrapPageItems<UiAutoProject>(res)
      setProjects(list)
      const stored = readStoredProjectId()
      const nextId =
        list.some((p) => p.id === projectIdRef.current)
          ? projectIdRef.current
          : list.some((p) => p.id === stored)
            ? stored
            : list[0]?.id
      commitProjectId(nextId)
      return list
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载项目失败')
      setProjects([])
      return [] as UiAutoProject[]
    } finally {
      setLoadingProjects(false)
    }
  }, [commitProjectId])

  const onProjectChange = useCallback(
    (id: number) => {
      commitProjectId(id)
    },
    [commitProjectId],
  )

  const loadProjectDetail = useCallback(async (id: number) => {
    const res = await UiAutoProjectAPI.detailProject(id)
    const detail = unwrapProjectDetail(res)
    if (!detail) throw new Error('加载项目详情失败')
    return detail
  }, [])

  const createProject = useCallback(
    async (values: UiProjectFormValues) => {
      const name = values.name.trim()
      if (!name) return false
      await UiAutoProjectAPI.createProject({
        name,
        code: values.code.trim() || `UI-${Date.now()}`,
        description: values.description.trim() || undefined,
        base_url: values.base_url.trim() || undefined,
        local_path: values.local_path.trim() || undefined,
      })
      await loadProjects()
      return true
    },
    [loadProjects],
  )

  const updateProject = useCallback(
    async (id: number, values: UiProjectFormValues) => {
      const name = values.name.trim()
      const code = values.code.trim()
      if (!name) {
        toast.warning('请输入项目名称')
        return false
      }
      if (!code) {
        toast.warning('项目编码缺失')
        return false
      }
      await UiAutoProjectAPI.updateProject(id, {
        name,
        code,
        description: values.description.trim() || undefined,
        base_url: values.base_url.trim() || undefined,
        local_path: values.local_path.trim() || undefined,
      })
      await loadProjects()
      return true
    },
    [loadProjects],
  )

  const deleteProject = useCallback(
    async (id: number) => {
      await UiAutoProjectAPI.deleteProject([id])
      const list = await loadProjects()
      if (projectIdRef.current === id) {
        commitProjectId(list[0]?.id)
      }
      return true
    },
    [commitProjectId, loadProjects],
  )

  useEffect(() => {
    void loadProjects()
  }, [loadProjects])

  const currentProject = useMemo(
    () => projects.find((p) => p.id === projectId),
    [projectId, projects],
  )

  const currentProjectName = currentProject?.name ?? ''

  const projectItems = useMemo(
    () => projects.map((p) => ({ id: String(p.id), label: p.name, value: String(p.id) })),
    [projects],
  )

  return {
    projects,
    projectId,
    setProjectId,
    onProjectChange,
    loadingProjects,
    currentProject,
    currentProjectName,
    loadProjects,
    loadProjectDetail,
    createProject,
    updateProject,
    deleteProject,
    projectToForm,
    projectItems,
  }
}
