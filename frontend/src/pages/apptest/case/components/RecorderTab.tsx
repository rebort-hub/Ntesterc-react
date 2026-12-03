import type { useAppAutomationProjectScope } from '../../hooks/useAppAutomationProjectScope'
import { AppRecorderWorkbench } from '../recorder/AppRecorderWorkbench'

type Scope = ReturnType<typeof useAppAutomationProjectScope>

interface RecorderTabProps {
  scope: Scope
}

export function RecorderTab({ scope }: RecorderTabProps) {
  if (!scope.projectId) {
    return <div className="content-card p-6 text-description">请先选择 APP 自动化项目</div>
  }

  return <AppRecorderWorkbench scope={scope} />
}
