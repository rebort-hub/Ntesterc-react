import { useNavigate } from 'react-router-dom'
import { AppAutoExecutionAPI } from '@/api/apptest'
import type { AppAutoExecution } from '@/api/apptest/types'
import toast from '@/utils/core/toast'
import { unwrapData } from '../utils'

export type AppExecutionCenterTab = 'running' | 'history' | 'recycle'

export function buildExecutionCenterPath(executionId: number, tab: AppExecutionCenterTab = 'running') {
  return `/apptest/execution?executionId=${executionId}&tab=${tab}`
}

export interface AppCaseRunPayload {
  project_id: number
  case_id: number
  device_id: number
  execution_engine?: string
  flow_data?: string
  name?: string
}

export function useAppCaseExecute() {
  const navigate = useNavigate()

  const executeAndNavigate = async (
    payload: AppCaseRunPayload,
    options?: { successMessage?: string; tab?: AppExecutionCenterTab },
  ): Promise<AppAutoExecution | null> => {
    try {
      const res = await AppAutoExecutionAPI.run(payload)
      const row = unwrapData<AppAutoExecution>(res) ?? (res as AppAutoExecution)
      toast.success(options?.successMessage ?? '执行完成')
      if (row?.id) {
        navigate(buildExecutionCenterPath(row.id, options?.tab ?? 'running'))
      }
      return row ?? null
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '执行失败')
      return null
    }
  }

  return { executeAndNavigate, navigateToExecution: (id: number, tab: AppExecutionCenterTab = 'running') => {
    navigate(buildExecutionCenterPath(id, tab))
  } }
}
