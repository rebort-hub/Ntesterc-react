import { JsonCodeEditor } from '@/components/core/editors/CodeEditor'
import type { AppRecorderDebugExecuteResult, AppRecorderStep } from '@/api/apptest/types'
import Tag from '@ntestercui/Tag'
import { appRecorderActionLabel, describeAppRecorderStep } from './recorderStepDisplay'

interface AppRecorderDebugResultsProps {
  steps: AppRecorderStep[]
  results: Record<number, AppRecorderDebugExecuteResult>
  selectedStepId: number | null
  onSelectStep: (id: number) => void
}

export function AppRecorderDebugResults({
  steps,
  results,
  selectedStepId,
  onSelectStep,
}: AppRecorderDebugResultsProps) {
  const sorted = [...steps].sort((a, b) => a.step_order - b.step_order)
  const withResults = sorted.filter((s) => results[s.id])

  return (
    <aside className="app-recorder-debug__results-panel">
      <div className="app-recorder-debug__results-head">
        <h4>执行结果</h4>
        <span className="text-description text-xs">{withResults.length} / {sorted.length} 步</span>
      </div>
      <div className="app-recorder-debug__results-scroll">
        {!withResults.length ? (
          <p className="text-description text-sm">执行步骤后，每步的 JSON 结果将显示在这里</p>
        ) : (
          withResults.map((step) => {
            const result = results[step.id]
            if (!result) return null
            const index = sorted.findIndex((s) => s.id === step.id)
            const active = selectedStepId === step.id
            const statusClass = result.ok ? 'is-success' : 'is-failure'
            return (
              <div
                key={step.id}
                role="button"
                tabIndex={0}
                className={`app-recorder-debug__result-card ${statusClass}${active ? ' is-active' : ''}`}
                onClick={() => onSelectStep(step.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onSelectStep(step.id)
                  }
                }}
              >
                <div className="app-recorder-debug__result-card-head">
                  <span className="app-recorder-workbench__step-order">{index + 1}</span>
                  <span className="app-recorder-workbench__step-type">{appRecorderActionLabel(step.action)}</span>
                  <Tag size="sm" colors={result.ok ? 'success' : 'danger'} bordered>
                    {result.ok ? '成功' : '失败'}
                  </Tag>
                </div>
                <p className="app-recorder-debug__result-card-desc">{describeAppRecorderStep(step)}</p>
                {result.detail ? (
                  <p className="app-recorder-debug__result-card-detail">{result.detail}</p>
                ) : null}
                {result.result ? (
                  <div
                    className="app-recorder-debug__result-editor"
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => e.stopPropagation()}
                  >
                    <JsonCodeEditor
                      key={`result-${step.id}-${result.ok}`}
                      readOnly
                      value={JSON.stringify(result.result, null, 2)}
                      minHeight={140}
                      className="app-recorder-debug__json-editor"
                    />
                  </div>
                ) : null}
              </div>
            )
          })
        )}
      </div>
    </aside>
  )
}
