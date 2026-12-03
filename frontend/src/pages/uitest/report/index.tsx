import { useState } from 'react'
import { UiAutomationPageShell } from '../components/UiAutomationPageShell'
import { useUiAutomationProjectScope } from '../hooks/useUiAutomationProjectScope'
import { UiReportWorkbench } from './UiReportWorkbench'

export default function UiAutomationReportPage() {
  const scope = useUiAutomationProjectScope()
  const [reloadToken, setReloadToken] = useState(0)

  return (
    <UiAutomationPageShell
      scope={scope}
      hint="查看 UI 自动化测试报告，支持概览统计、用例详情与日志附件。"
      onRefresh={() => setReloadToken((value) => value + 1)}
    >
      <UiReportWorkbench projectId={scope.projectId} reloadToken={reloadToken} />
    </UiAutomationPageShell>
  )
}
