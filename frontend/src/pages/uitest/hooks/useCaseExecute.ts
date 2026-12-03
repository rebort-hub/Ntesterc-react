import { useCallback, useState } from 'react'
import { UiAutoJobAPI } from '@/api/uitest'

import { useNavigate } from 'react-router-dom'
import toast from '@/utils/core/toast'
import type { CaseExecuteOptions } from '../components/CaseExecuteDialog'
import { unwrapData } from '../utils'

interface ExecuteCaseParams {
  projectId: number
  name: string
  caseIds: number[]
  description?: string
}

export function useCaseExecute() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)

  const executeCases = useCallback(
    async (params: ExecuteCaseParams, options: CaseExecuteOptions) => {
      setLoading(true)
      try {
        const res = await UiAutoJobAPI.executeJob({
          project_id: params.projectId,
          name: params.name,
          case_ids: params.caseIds,
          target: options.target,
          browsers: options.browsers,
          browser_run_mode: options.browserType,
          browser_instance_ids: options.browserInstanceIds,
          browser_remote_ids: options.browserRemoteIds,
          description: params.description,
        })
        const job = unwrapData<{ id: number }>(res) ?? (res as { id: number })
        toast.success('已创建执行任务')
        void navigate(`/uitest/execution?jobId=${job.id}`)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : '执行失败')
        throw error
      } finally {
        setLoading(false)
      }
    },
    [navigate],
  )

  return { loading, executeCases }
}
