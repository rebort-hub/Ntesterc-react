import { useCallback, useEffect, useMemo, useRef, useState } from 'react'import { ApiAutoProjectAPI } from '@/api/apitest'

import type { ApiAutoProject } from '@/api/apitest/types'
import toast from '@/utils/core/toast'
import { PROJECT_ID_STORAGE_KEY } from '../constants'
import { unwrapArray } from '../utils'

interface UseApiAutoProjectScopeOptions {
  preferredProjectId?: number
}

function readStoredProjectId(): number | undefined {
  const stored = Number(sessionStorage.getItem(PROJECT_ID_STORAGE_KEY) || '')
  return Number.isFinite(stored) && stored > 0 ? stored : undefined
}

function pickProjectId(
  list: ApiAutoProject[],
  preferredProjectId?: number,
  currentId?: number,
): number | undefined {
  if (preferredProjectId && list.some((p) => p.id === preferredProjectId)) {
    return preferredProjectId
  }
  if (currentId != null && list.some((p) => p.id === currentId)) {
    return currentId
  }
  const stored = readStoredProjectId()
  if (stored && list.some((p) => p.id === stored)) return stored
  return list[0]?.id
}

export function useApiAutoProjectScope(options: UseApiAutoProjectScopeOptions = {}) {
  const preferredRef = useRef(options.preferredProjectId)
  preferredRef.current = options.preferredProjectId

  const [projects, setProjects] = useState<ApiAutoProject[]>([])
  const [projectId, setProjectIdState] = useState<number | undefined>(
    () => options.preferredProjectId ?? readStoredProjectId(),
  )
  const [loadingProjects, setLoadingProjects] = useState(false)

  const projectIdRef = useRef(projectId)
  projectIdRef.current = projectId
  const inFlightRef = useRef<Promise<ApiAutoProject[]> | null>(null)
  const initialLoadedRef = useRef(false)

  const commitProjectId = useCallback((id: number | undefined) => {
    if (projectIdRef.current === id) return
    projectIdRef.current = id
    if (id != null) sessionStorage.setItem(PROJECT_ID_STORAGE_KEY, String(id))
    else sessionStorage.removeItem(PROJECT_ID_STORAGE_KEY)
    setProjectIdState(id)
  }, [])

  const setProjectId = useCallback(
    (id: number | undefined) => {
      commitProjectId(id)
    },
    [commitProjectId],
  )

  const loadProjects = useCallback(async () => {
    if (inFlightRef.current) return inFlightRef.current

    const task = (async () => {
      setLoadingProjects(true)
      try {
        const list = unwrapArray<ApiAutoProject>(await ApiAutoProjectAPI.listProject())
        setProjects(list)
        const nextId = pickProjectId(list, preferredRef.current, projectIdRef.current)
        commitProjectId(nextId)
        return list
      } catch (error) {
        toast.error(error instanceof Error ? error.message : '加载项目失败')
        setProjects([])
        return [] as ApiAutoProject[]
      } finally {
        setLoadingProjects(false)
        inFlightRef.current = null
      }
    })()

    inFlightRef.current = task
    return task
  }, [commitProjectId])

  useEffect(() => {
    if (initialLoadedRef.current) return
    initialLoadedRef.current = true
    void loadProjects()
  }, [loadProjects])

  /** 浏览器前进/后退时按 URL 切换选中项，不重新拉列表 */
  useEffect(() => {
    const preferred = options.preferredProjectId
    if (preferred == null || !projects.length) return
    if (!projects.some((p) => p.id === preferred)) return
    commitProjectId(preferred)
  }, [commitProjectId, options.preferredProjectId, projects])

  const currentProject = useMemo(
    () => projects.find((p) => p.id === projectId),
    [projectId, projects],
  )

  const projectItems = useMemo(
    () => projects.map((p) => ({ id: String(p.id), label: p.name, value: String(p.id) })),
    [projects],
  )

  return {
    projects,
    projectItems,
    projectId,
    setProjectId,
    currentProject,
    loadingProjects,
    loadProjects,
  }
}
