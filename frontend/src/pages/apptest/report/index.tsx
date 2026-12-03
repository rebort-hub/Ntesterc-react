import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AppAutomationPageShell } from '../components/AppAutomationPageShell'
import { useAppAutomationProjectScope } from '../hooks/useAppAutomationProjectScope'
import { AppReportWorkbench } from './AppReportWorkbench'

export default function AppAutomationReportPage() {
  const scope = useAppAutomationProjectScope()
  const [searchParams, setSearchParams] = useSearchParams()
  const [reloadToken, setReloadToken] = useState(0)
  const [initialReportId, setInitialReportId] = useState<number | null>(null)
  const [initialExecutionId, setInitialExecutionId] = useState<number | null>(null)

  useEffect(() => {
    const reportId = searchParams.get('reportId')
    if (reportId) {
      const id = Number(reportId)
      if (!Number.isNaN(id)) setInitialReportId(id)
    }
    const executionId = searchParams.get('executionId')
    if (executionId) {
      const id = Number(executionId)
      if (!Number.isNaN(id)) setInitialExecutionId(id)
    }
  }, [searchParams])

  return (
    <AppAutomationPageShell
      scope={scope}
      hint="查看 APP 自动化测试报告，支持概览统计、步骤明细与执行日志。"
      onRefresh={() => setReloadToken((v) => v + 1)}
    >
      <AppReportWorkbench
        projectId={scope.projectId}
        reloadToken={reloadToken}
        initialReportId={initialReportId}
        initialExecutionId={initialExecutionId}
        onConsumedInitialReportId={() => {
          setInitialReportId(null)
          setInitialExecutionId(null)
          setSearchParams({}, { replace: true })
        }}
      />
    </AppAutomationPageShell>
  )
}
