import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from '@ntestercui/Button'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import FormField from '@/components/business/FormField'
import { JsonCodeEditor } from '@/components/core/editors/CodeEditor'
import { cn } from '@/lib/utils'
import toast from '@/utils/core/toast'
import type { UiRecorderStep } from '@/api/uitest/types'
import {
  formatLocatorSummary,
  listLocatorCandidates,
  promoteLocatorCandidate,
  RECORDER_STEP_ACTION_OPTIONS,
  stripLocatorCandidates,
} from './recorderStepDisplay'

interface RecorderStepEditDialogProps {
  open: boolean
  step: UiRecorderStep | null
  saving?: boolean
  onOpenChange: (open: boolean) => void
  onSave: (payload: { action: string; selectorJson: string; value: string }) => void
}

function LocatorCodeBlock({ value, className }: { value: string; className?: string }) {
  return (
    <pre className={cn('ui-recorder-step-edit__code-block', className)}>
      <code>{value}</code>
    </pre>
  )
}

export function RecorderStepEditDialog({
  open,
  step,
  saving,
  onOpenChange,
  onSave,
}: RecorderStepEditDialogProps) {
  const [action, setAction] = useState('')
  const [value, setValue] = useState('')
  const [selector, setSelector] = useState<Record<string, unknown>>({})
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [selectorJson, setSelectorJson] = useState('{}')

  useEffect(() => {
    if (!open || !step) return
    setAction(step.action || 'click')
    setValue(step.value || '')
    const sel = (step.selector && typeof step.selector === 'object' ? step.selector : {}) as Record<string, unknown>
    setSelector({ ...sel })
    try {
      setSelectorJson(JSON.stringify(sel, null, 2))
    } catch {
      setSelectorJson('{}')
    }
    setShowAdvanced(false)
  }, [open, step?.id])

  const primaryLocator = useMemo(() => stripLocatorCandidates(selector), [selector])
  const candidateLocators = useMemo(() => listLocatorCandidates(selector), [selector])

  const syncSelectorJson = useCallback((next: Record<string, unknown>) => {
    setSelectorJson(JSON.stringify(next, null, 2))
  }, [])

  const applySelectorJson = useCallback(() => {
    try {
      const parsed = JSON.parse(selectorJson) as Record<string, unknown>
      setSelector(parsed)
      syncSelectorJson(parsed)
      toast.success('已应用 JSON 到表单')
      return true
    } catch {
      toast.error('JSON 格式无效，请检查语法')
      return false
    }
  }, [selectorJson, syncSelectorJson])

  const handleSave = () => {
    let payloadSelector = selector
    if (showAdvanced) {
      try {
        payloadSelector = JSON.parse(selectorJson) as Record<string, unknown>
      } catch {
        toast.error('定位器 JSON 格式不正确')
        return
      }
    }
    onSave({ action, selectorJson: JSON.stringify(payloadSelector), value })
  }

  const setPrimaryFromCandidate = (index: number) => {
    const next = promoteLocatorCandidate(selector, index)
    setSelector(next)
    syncSelectorJson(next)
    toast.success('已设为主定位')
  }

  return (
    <Dialog hideFooter hideCloseButton open={open} onOpenChange={onOpenChange}>
      <div className="module-dialog-body ui-recorder-step-edit">
        <div className="ui-recorder-step-edit__head">
          <div>
            <h3 className="text-base font-semibold">
              录制步骤详情 {step ? `#${step.step_order}` : ''}
            </h3>
            <p className="ui-auto-page__hint ui-recorder-step-edit__subtitle">
              可切换自愈备选定位，保存后更新该录制操作
            </p>
          </div>
        </div>

        <FormField name="类型">
          <Select
            value={action}
            onValueChange={setAction}
            items={RECORDER_STEP_ACTION_OPTIONS.map((opt) => ({
              id: opt.value,
              label: opt.label,
              value: opt.value,
            }))}
            placeholder="选择操作类型"
          />
        </FormField>

        <FormField name="值 / 参数">
          <Input value={value} onChange={(e) => setValue(e.target.value)} placeholder="URL、输入文本、按键等" />
        </FormField>

        {Object.keys(primaryLocator).length ? (
          <FormField name="主定位">
            <LocatorCodeBlock value={formatLocatorSummary(primaryLocator)} />
          </FormField>
        ) : null}

        {candidateLocators.length ? (
          <div className="ui-recorder-step-edit__candidates">
            <h4 className="ui-recorder-step-edit__candidates-title">自愈备选定位</h4>
            <ul className="ui-recorder-step-edit__candidates-list">
              {candidateLocators.map((loc, index) => (
                <li key={index} className="ui-recorder-step-edit__candidate-row">
                  <div className="ui-recorder-step-edit__candidate-card">
                    <button
                      type="button"
                      className="ui-recorder-step-edit__promote"
                      onClick={() => setPrimaryFromCandidate(index)}
                    >
                      设为主定位
                    </button>
                    <LocatorCodeBlock
                      value={formatLocatorSummary(loc)}
                      className="ui-recorder-step-edit__code-block--candidate"
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="ui-auto-page__hint ui-recorder-step-edit__no-candidates">
            暂无备选定位；服务端注入录制会自动采集多条定位策略。
          </p>
        )}

        <details
          className="ui-recorder-step-edit__advanced"
          open={showAdvanced}
          onToggle={(e) => setShowAdvanced(e.currentTarget.open)}
        >
          <summary>高级 · 定位器 JSON</summary>
          {showAdvanced ? (
            <>
              <JsonCodeEditor
                key={step?.id ?? 'new'}
                value={selectorJson}
                onChange={setSelectorJson}
                minHeight={220}
                className="ui-recorder-step-edit__editor"
              />
              <Button
                size="sm"
                variant="bordered"
                colors="primary"
                type="button"
                onClick={applySelectorJson}
              >
                应用 JSON 到表单
              </Button>
            </>
          ) : null}
        </details>

        <div className="flex justify-end gap-2 pt-2">
          <DialogClose asChild>
            <Button size="sm" variant="bordered" colors="primary">
              取消
            </Button>
          </DialogClose>
          <Button size="sm" colors="primary" disabled={saving} onClick={handleSave}>
            保存更新
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
