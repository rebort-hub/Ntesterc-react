import { useEffect, useMemo, useState } from 'react'
import type { AppRecorderStep, AppRecorderStepUpdatePayload } from '@/api/apptest/types'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import FormField from '@/components/business/FormField'
import { APP_STEP_PALETTE } from '../../utils/stepCatalog'
import {
  DIRECTION_OPTIONS,
  LOCATOR_TYPE_OPTIONS,
  WAIT_MODE_OPTIONS,
} from '../../utils/appActionDefaults'

interface AppRecorderStepEditDialogProps {
  open: boolean
  step: AppRecorderStep | null
  onOpenChange: (open: boolean) => void
  onSave: (stepId: number, payload: AppRecorderStepUpdatePayload) => Promise<void>
}

export function AppRecorderStepEditDialog({
  open,
  step,
  onOpenChange,
  onSave,
}: AppRecorderStepEditDialogProps) {
  const [action, setAction] = useState('tap')
  const [value, setValue] = useState('')
  const [locator, setLocator] = useState<Record<string, unknown>>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!step) return
    setAction(step.action || 'tap')
    setValue(step.value ?? '')
    setLocator({ ...(step.locator ?? {}) })
  }, [step?.id, open])

  const actionItems = useMemo(
    () =>
      APP_STEP_PALETTE.filter((i) => i.implemented).map((i) => ({
        id: i.action,
        label: i.name,
        value: i.action,
      })),
    [],
  )

  const patchLocator = (key: string, v: unknown) => {
    setLocator((prev) => ({ ...prev, [key]: v }))
  }

  const locatorType = String(locator.locator_type ?? 'id')
  const isCoordinates = locatorType === 'coordinates' || locator.x != null

  const handleSave = async () => {
    if (!step) return
    setSaving(true)
    try {
      const nextLocator = { ...locator }
      if (action === 'tap' || action === 'long_press') {
        if (isCoordinates) {
          nextLocator.locator_type = 'coordinates'
        }
      }
      if (action === 'wait' && (locator.wait_mode ?? 'seconds') === 'seconds') {
        setValue(String(locator.seconds ?? value ?? 2))
      }
      await onSave(step.id, { action, value: value || undefined, locator: nextLocator })
      onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      hideFooter
      size="md"
      open={open}
      onOpenChange={onOpenChange}
      title="编辑录制步骤"
      footer={
        <div className="flex justify-end gap-2 px-3.5 pb-1">
          <DialogClose asChild>
            <Button size="sm" variant="bordered" colors="neutral">取消</Button>
          </DialogClose>
          <Button size="sm" colors="primary" disabled={!step || saving} onClick={() => void handleSave()}>
            保存
          </Button>
        </div>
      }
    >
      <div className="app-recorder-step-edit">
        <FormField name="动作类型">
          <Select className="w-full" size="sm" value={action} onValueChange={setAction} items={actionItems} />
        </FormField>

        {action === 'launch_app' ? (
          <FormField name="包名">
            <Input size="sm" value={value} onChange={(e) => setValue(e.target.value)} />
          </FormField>
        ) : null}

        {action === 'wait' ? (
          <>
            <FormField name="等待方式">
              <Select
                className="w-full"
                size="sm"
                value={String(locator.wait_mode ?? 'seconds')}
                onValueChange={(v) => patchLocator('wait_mode', v)}
                items={WAIT_MODE_OPTIONS.map((o) => ({ id: o.value, label: o.label, value: o.value }))}
              />
            </FormField>
            {(locator.wait_mode ?? 'seconds') === 'seconds' ? (
              <FormField name="秒数">
                <Input
                  size="sm"
                  value={String(locator.seconds ?? value ?? 2)}
                  onChange={(e) => patchLocator('seconds', Number(e.target.value) || 0)}
                />
              </FormField>
            ) : (
              <>
                <FormField name="定位方式">
                  <Select
                    className="w-full"
                    size="sm"
                    value={locatorType}
                    onValueChange={(v) => patchLocator('locator_type', v)}
                    items={LOCATOR_TYPE_OPTIONS.map((o) => ({
                      id: o.value,
                      label: o.label,
                      value: o.value,
                    }))}
                  />
                </FormField>
                <FormField name="定位值">
                  <Input
                    size="sm"
                    value={String(locator.locator_value ?? '')}
                    onChange={(e) => patchLocator('locator_value', e.target.value)}
                  />
                </FormField>
              </>
            )}
          </>
        ) : null}

        {['tap', 'input', 'find_element', 'long_press', 'get_text', 'assert'].includes(action) ? (
          <>
            <FormField name="定位方式">
              <Select
                className="w-full"
                size="sm"
                value={isCoordinates ? 'coordinates' : locatorType}
                onValueChange={(v) => patchLocator('locator_type', v)}
                items={LOCATOR_TYPE_OPTIONS.map((o) => ({
                  id: o.value,
                  label: o.label,
                  value: o.value,
                }))}
              />
            </FormField>
            {isCoordinates || locatorType === 'coordinates' ? (
              <div className="app-recorder-step-edit__grid">
                <FormField name="X">
                  <Input
                    size="sm"
                    value={String(locator.x ?? 0)}
                    onChange={(e) => patchLocator('x', Number(e.target.value) || 0)}
                  />
                </FormField>
                <FormField name="Y">
                  <Input
                    size="sm"
                    value={String(locator.y ?? 0)}
                    onChange={(e) => patchLocator('y', Number(e.target.value) || 0)}
                  />
                </FormField>
              </div>
            ) : (
              <FormField name="定位值">
                <Input
                  size="sm"
                  value={String(locator.locator_value ?? '')}
                  onChange={(e) => patchLocator('locator_value', e.target.value)}
                />
              </FormField>
            )}
          </>
        ) : null}

        {action === 'input' ? (
          <FormField name="输入文本">
            <Input size="sm" value={value} onChange={(e) => setValue(e.target.value)} />
          </FormField>
        ) : null}

        {action === 'swipe' || action === 'scroll' ? (
          <>
            <FormField name="方向">
              <Select
                className="w-full"
                size="sm"
                value={String(locator.direction ?? 'up')}
                onValueChange={(v) => patchLocator('direction', v)}
                items={DIRECTION_OPTIONS.map((o) => ({ id: o.value, label: o.label, value: o.value }))}
              />
            </FormField>
            <FormField name="距离 (px)">
              <Input
                size="sm"
                value={String(locator.distance ?? 500)}
                onChange={(e) => patchLocator('distance', Number(e.target.value) || 0)}
              />
            </FormField>
          </>
        ) : null}

        {action === 'keyevent' ? (
          <FormField name="KeyCode">
            <Input size="sm" value={value} onChange={(e) => setValue(e.target.value)} placeholder="66" />
          </FormField>
        ) : null}

        {action === 'shell' ? (
          <FormField name="Shell 命令">
            <Input size="sm" value={value} onChange={(e) => setValue(e.target.value)} />
          </FormField>
        ) : null}
      </div>
    </Dialog>
  )
}
