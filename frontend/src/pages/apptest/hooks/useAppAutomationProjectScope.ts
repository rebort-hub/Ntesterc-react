import { useCallback, useEffect, useMemo, useRef, useState } from 'react'import { AppAutoProjectAPI } from '@/api/apptest'

import { APP_AUTOMATION_LIST_PAGE_SIZE } from '@/api/apptest/constants'
import type { AppAutoProject } from '@/api/apptest/types'
import toast from '@/utils/core/toast'
import { APP_PROJECT_ID_STORAGE_KEY } from '../constants'
import { unwrapPageItems } from '../utils'

function readStoredProjectId(): number | undefined {
  const stored = Number(sessionStorage.getItem(APP_PROJECT_ID_STORAGE_KEY) || '')
  return Number.isFinite(stored) && stored > 0 ? stored : undefined
}

export function useAppAutomationProjectScope() {
  const [projects, setProjects] = useState<AppAutoProject[]>([])
  const [projectId, setProjectIdState] = useState<number | undefined>(readStoredProjectId)
  const [loadingProjects, setLoadingProjects] = useState(false)

  const projectIdRef = useRef(projectId)
  projectIdRef.current = projectId

  const commitProjectId = useCallback((id: number | undefined) => {
    if (projectIdRef.current === id) return
    projectIdRef.current = id
    if (id != null) sessionStorage.setItem(APP_PROJECT_ID_STORAGE_KEY, String(id))
    else sessionStorage.removeItem(APP_PROJECT_ID_STORAGE_KEY)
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
      const res = await AppAutoProjectAPI.listProject({
        page_no: 1,
        page_size: APP_AUTOMATION_LIST_PAGE_SIZE,
      })
      const list = unwrapPageItems<AppAutoProject>(res)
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
      return [] as AppAutoProject[]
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

  const createProject = useCallback(
    async (name: string) => {
      const trimmed = name.trim()
      if (!trimmed) return false
      await AppAutoProjectAPI.createProject({
        name: trimmed,
        code: `APP-${Date.now()}`,
      })
      await loadProjects()
      return true
    },
    [loadProjects],
  )

  useEffect(() => {
    void loadProjects()
  }, [loadProjects])

  const currentProjectName = useMemo(
    () => projects.find((p) => p.id === projectId)?.name ?? '',
    [projectId, projects],
  )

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
    currentProjectName,
    loadProjects,
    createProject,
    projectItems,
  }
}
