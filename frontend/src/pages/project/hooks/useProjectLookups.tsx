import { useCallback, useEffect, useState } from 'react'
import { Avatar } from '@ntestercui/Avatar'
import {
  listIterationApi,
  listProjectApi,
  listRequirementApi,
  listTestCaseApi,
  listVersionApi,
} from '@/api/project'
import { getUserDetailApi, listUserApi } from '@/api/system/user'
import { resolveUserAvatar } from '@/utils/modules/system/userAvatar'
import { SELECT_OPTIONS_PAGE_SIZE } from '../constants'

export type ProjectLookup = { id: number; name: string; code: string }
export type UserLookup = { id: number; name: string; username: string; avatar?: string }
export type VersionLookup = { id: number; name: string; code: string }
export type RequirementLookup = { id: number; title: string; code: string }
export type IterationLookup = { id: number; name: string; code: string }
export type TestCaseLookup = { id: number; title: string; code: string }

type LookupState = {
  projects: Map<number, ProjectLookup>
  users: Map<number, UserLookup>
  versions: Map<number, VersionLookup>
  requirements: Map<number, RequirementLookup>
  iterations: Map<number, IterationLookup>
  testCases: Map<number, TestCaseLookup>
  loading: boolean
}

let sharedCache: LookupState | null = null
let sharedPromise: Promise<LookupState> | null = null
const listeners = new Set<(state: LookupState) => void>()

function notify(state: LookupState) {
  sharedCache = state
  listeners.forEach((fn) => fn(state))
}

async function loadLookups(force = false): Promise<LookupState> {
  if (!force && sharedCache && !sharedCache.loading) return sharedCache
  if (!force && sharedPromise) return sharedPromise

  notify({
    projects: sharedCache?.projects ?? new Map(),
    users: sharedCache?.users ?? new Map(),
    versions: sharedCache?.versions ?? new Map(),
    requirements: sharedCache?.requirements ?? new Map(),
    iterations: sharedCache?.iterations ?? new Map(),
    testCases: sharedCache?.testCases ?? new Map(),
    loading: true,
  })

  sharedPromise = Promise.all([
    listProjectApi({ page_no: 1, page_size: SELECT_OPTIONS_PAGE_SIZE }),
    listUserApi({ page_no: 1, page_size: SELECT_OPTIONS_PAGE_SIZE, status: '0' }),
    listVersionApi({ page_no: 1, page_size: SELECT_OPTIONS_PAGE_SIZE }),
    listRequirementApi({ page_no: 1, page_size: SELECT_OPTIONS_PAGE_SIZE }),
    listIterationApi({ page_no: 1, page_size: SELECT_OPTIONS_PAGE_SIZE }),
    listTestCaseApi({ page_no: 1, page_size: SELECT_OPTIONS_PAGE_SIZE }),
  ])
    .then(([projectPage, userPage, versionPage, requirementPage, iterationPage, testCasePage]) => {
      const projects = new Map<number, ProjectLookup>()
      for (const item of projectPage.records ?? []) {
        const id = Number(item.id)
        if (!Number.isFinite(id)) continue
        projects.set(id, { id, name: item.name || '', code: item.code || '' })
      }

      const users = new Map<number, UserLookup>()
      for (const item of userPage.records ?? []) {
        const id = Number(item.id)
        if (!Number.isFinite(id)) continue
        users.set(id, {
          id,
          name: item.name || '',
          username: item.username || '',
          avatar: typeof item.avatar === 'string' ? item.avatar : undefined,
        })
      }

      const versions = new Map<number, VersionLookup>()
      for (const item of versionPage.records ?? []) {
        const id = Number(item.id)
        if (!Number.isFinite(id)) continue
        versions.set(id, { id, name: item.name || '', code: item.code || '' })
      }

      const requirements = new Map<number, RequirementLookup>()
      for (const item of requirementPage.records ?? []) {
        const id = Number(item.id)
        if (!Number.isFinite(id)) continue
        requirements.set(id, { id, title: item.title || '', code: item.code || '' })
      }

      const iterations = new Map<number, IterationLookup>()
      for (const item of iterationPage.records ?? []) {
        const id = Number(item.id)
        if (!Number.isFinite(id)) continue
        iterations.set(id, { id, name: item.name || '', code: item.code || '' })
      }

      const testCases = new Map<number, TestCaseLookup>()
      for (const item of testCasePage.records ?? []) {
        const id = Number(item.id)
        if (!Number.isFinite(id)) continue
        testCases.set(id, { id, title: item.title || '', code: item.code || '' })
      }

      const next = {
        projects,
        users,
        versions,
        requirements,
        iterations,
        testCases,
        loading: false,
      }
      notify(next)
      return next
    })
    .catch((error) => {
      const fallback = {
        projects: sharedCache?.projects ?? new Map(),
        users: sharedCache?.users ?? new Map(),
        versions: sharedCache?.versions ?? new Map(),
        requirements: sharedCache?.requirements ?? new Map(),
        iterations: sharedCache?.iterations ?? new Map(),
        testCases: sharedCache?.testCases ?? new Map(),
        loading: false,
      }
      notify(fallback)
      throw error
    })
    .finally(() => {
      sharedPromise = null
    })

  return sharedPromise
}

export function invalidateProjectLookups() {
  sharedCache = null
  sharedPromise = null
}


export function rememberProjectUser(user: UserLookup) {
  const base: LookupState = sharedCache ?? {
    projects: new Map(),
    users: new Map(),
    versions: new Map(),
    requirements: new Map(),
    iterations: new Map(),
    testCases: new Map(),
    loading: false,
  }
  const users = new Map(base.users)
  users.set(user.id, user)
  notify({ ...base, users, loading: false })
}

export function getProjectName(id?: number | string | null, projects?: Map<number, ProjectLookup>) {
  if (id === null || id === undefined || id === '') return '-'
  const key = Number(id)
  const item = (projects ?? sharedCache?.projects)?.get(key)
  if (!item) return String(id)
  return item.name || item.code || String(id)
}

export function getVersionName(id?: number | string | null, versions?: Map<number, VersionLookup>) {
  if (id === null || id === undefined || id === '') return '-'
  const key = Number(id)
  const item = (versions ?? sharedCache?.versions)?.get(key)
  if (!item) return String(id)
  return item.name || item.code || String(id)
}

export function getRequirementName(
  id?: number | string | null,
  requirements?: Map<number, RequirementLookup>,
) {
  if (id === null || id === undefined || id === '') return '-'
  const key = Number(id)
  const item = (requirements ?? sharedCache?.requirements)?.get(key)
  if (!item) return String(id)
  return item.title || item.code || String(id)
}

export function getIterationName(id?: number | string | null, iterations?: Map<number, IterationLookup>) {
  if (id === null || id === undefined || id === '') return '-'
  const key = Number(id)
  const item = (iterations ?? sharedCache?.iterations)?.get(key)
  if (!item) return String(id)
  return item.name || item.code || String(id)
}

export function getTestCaseName(id?: number | string | null, testCases?: Map<number, TestCaseLookup>) {
  if (id === null || id === undefined || id === '') return '-'
  const key = Number(id)
  const item = (testCases ?? sharedCache?.testCases)?.get(key)
  if (!item) return String(id)
  return item.title || item.code || String(id)
}

export function getUserLookup(id?: number | string | null, users?: Map<number, UserLookup>) {
  if (id === null || id === undefined || id === '') return null
  const key = Number(id)
  return (users ?? sharedCache?.users)?.get(key) ?? null
}

export function UserAvatarCell({
  id,
  user,
}: {
  id?: number | string | null
  user?: UserLookup | null
}) {
  const cached = user ?? getUserLookup(id)
  const [fetched, setFetched] = useState<UserLookup | null>(null)
  const [triedId, setTriedId] = useState<number | null>(null)

  useEffect(() => {
    if (id === null || id === undefined || id === '') return
    const numericId = Number(id)
    if (!Number.isFinite(numericId)) return
    if (triedId === numericId) return
    if (cached?.name && cached.avatar) return
    let alive = true
    getUserDetailApi(numericId)
      .then((item) => {
        if (!alive || !item?.id) return
        const lookup: UserLookup = {
          id: Number(item.id),
          name: item.name || '',
          username: item.username || '',
          avatar: typeof item.avatar === 'string' ? item.avatar : undefined,
        }
        rememberProjectUser(lookup)
        setFetched(lookup)
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setTriedId(numericId)
      })
    return () => {
      alive = false
    }
  }, [cached, id, triedId])

  const resolved = cached ?? fetched
  if (!resolved) {
    if (id === null || id === undefined || id === '') return <span>-</span>
    return <span>{String(id)}</span>
  }
  const displayName = resolved.name || resolved.username || '-'
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Avatar
        size="sm"
        className="shrink-0"
        src={resolveUserAvatar(resolved.avatar)}
        fallback={displayName.slice(0, 1)}
      />
      <span className="truncate">{displayName}</span>
    </div>
  )
}

export function useProjectLookups() {
  const [state, setState] = useState<LookupState>(
    () =>
      sharedCache ?? {
        projects: new Map(),
        users: new Map(),
        versions: new Map(),
        requirements: new Map(),
        iterations: new Map(),
        testCases: new Map(),
        loading: true,
      },
  )

  useEffect(() => {
    const listener = (next: LookupState) => setState(next)
    listeners.add(listener)
    void loadLookups().catch(() => {})
    return () => {
      listeners.delete(listener)
    }
  }, [])

  const resolveProjectName = useCallback(
    (id?: number | string | null) => getProjectName(id, state.projects),
    [state.projects],
  )

  const resolveVersionName = useCallback(
    (id?: number | string | null) => getVersionName(id, state.versions),
    [state.versions],
  )

  const resolveRequirementName = useCallback(
    (id?: number | string | null) => getRequirementName(id, state.requirements),
    [state.requirements],
  )

  const resolveIterationName = useCallback(
    (id?: number | string | null) => getIterationName(id, state.iterations),
    [state.iterations],
  )

  const resolveTestCaseName = useCallback(
    (id?: number | string | null) => getTestCaseName(id, state.testCases),
    [state.testCases],
  )

  const resolveUser = useCallback(
    (id?: number | string | null) => getUserLookup(id, state.users),
    [state.users],
  )

  const renderUser = useCallback(
    (id?: number | string | null) => <UserAvatarCell id={id} user={resolveUser(id)} />,
    [resolveUser],
  )

  return {
    loading: state.loading,
    projects: state.projects,
    users: state.users,
    versions: state.versions,
    requirements: state.requirements,
    iterations: state.iterations,
    testCases: state.testCases,
    getProjectName: resolveProjectName,
    getVersionName: resolveVersionName,
    getRequirementName: resolveRequirementName,
    getIterationName: resolveIterationName,
    getTestCaseName: resolveTestCaseName,
    getUser: resolveUser,
    renderUser,
    reload: () => loadLookups(true),
  }
}

export default useProjectLookups
