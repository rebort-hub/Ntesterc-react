import { useCallback, useEffect, useState } from 'react'
import { useAppCaseExecute } from '@/pages/apptest/hooks/useAppCaseExecute'
import { Button } from '@ntestercui/Button'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import toast from '@/utils/core/toast'
import { APP_AUTOMATION_LIST_PAGE_SIZE } from '@/api/apptest/constants'
import AppAutoCaseAPI from '@/api/apptest/case'
import AppAutoExecutionAPI from '@/api/apptest/execution'
import type { AppAutoCase, AppAutoExecution } from '@/api/apptest/types'
import { unwrapPageItems } from '@/pages/apptest/utils'

interface DeviceCloudAutoTabProps {
  deviceId: number | null
  projectId: number
  ready: boolean
  platform: string
}

export default function DeviceCloudAutoTab({ deviceId, projectId, ready, platform }: DeviceCloudAutoTabProps) {
  const { executeAndNavigate } = useAppCaseExecute()
  const [cases, setCases] = useState<AppAutoCase[]>([])
  const [executions, setExecutions] = useState<AppAutoExecution[]>([])
  const [caseId, setCaseId] = useState<string>('')
  const [loading, setLoading] = useState(false)
  const [running, setRunning] = useState(false)

  const load = useCallback(async () => {
    if (!projectId) return
    setLoading(true)
    try {
      const [caseRes, execRes] = await Promise.all([
        AppAutoCaseAPI.listCase({ project_id: projectId, page_no: 1, page_size: APP_AUTOMATION_LIST_PAGE_SIZE }),
        AppAutoExecutionAPI.listExecution({
          project_id: projectId,
          device_id: deviceId ?? undefined,
          page_no: 1,
          page_size: 20,
        }),
      ])
      const caseRows = unwrapPageItems<AppAutoCase>(caseRes).filter((c) => c.platform === platform)
      setCases(caseRows)
      setExecutions(unwrapPageItems<AppAutoExecution>(execRes))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }, [deviceId, platform, projectId])

  useEffect(() => {
    if (!caseId && cases.length) setCaseId(String(cases[0].id))
  }, [caseId, cases])

  useEffect(() => {
    void load()
  }, [load])

  const run = async () => {
    if (!deviceId || !ready || !projectId || !caseId) return
    setRunning(true)
    try {
      await executeAndNavigate(
        {
          project_id: projectId,
          case_id: Number(caseId),
          device_id: deviceId,
        },
        { successMessage: '执行任务已提交', tab: 'running' },
      )
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '执行失败')
    } finally {
      setRunning(false)
    }
  }

  const caseItems = cases.map((c) => ({ id: String(c.id), label: c.name, value: String(c.id) }))

  return (
    <div className="device-cloud-side__auto">
      <div className="device-cloud-side__auto-form">
        <Select
          value={caseId}
          disabled={!ready || loading || !caseItems.length}
          placeholder="选择用例"
          items={caseItems}
          onValueChange={(v) => setCaseId(String(v))}
        />
        <Button size="sm" colors="primary" disabled={!ready || running || !caseId} onClick={() => void run()}>
          {running ? '提交中…' : '执行用例'}
        </Button>
        <Button size="sm" variant="bordered" colors="secondary" disabled={loading} onClick={() => void load()}>
          刷新
        </Button>
      </div>
      {!ready ? (
        <div className="device-cloud-side__hint">请先建立云真机会话</div>
      ) : !caseItems.length ? (
        <div className="device-cloud-side__hint">当前项目暂无匹配平台的用例</div>
      ) : null}

      <h4 className="device-cloud-side__section-title">本设备执行记录</h4>
      {executions.length === 0 ? (
        <div className="device-cloud-side__empty">
          <span>暂无执行记录</span>
        </div>
      ) : (
        <ul className="device-cloud-side__exec-list">
          {executions.map((row) => (
            <li key={row.id} className="device-cloud-side__exec-item">
              <div>
                <strong>{row.name}</strong>
                <span className="device-cloud-side__exec-meta">
                  {row.started_at || '—'} · 进度 {row.progress}%
                </span>
              </div>
              <Tag size="sm" colors={row.run_status === 'success' ? 'secondary' : row.run_status === 'failed' ? 'danger' : 'primary'}>
                {row.run_status}
              </Tag>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
