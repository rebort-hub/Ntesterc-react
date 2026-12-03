import { useEffect, useState } from 'react'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Switch from '@ntestercui/Switch'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import toast from '@/utils/core/toast'
import {
  DEFAULT_RECORDER_SETTINGS,
  loadRecorderSettings,
  saveRecorderSettings,
  type RecorderSettings,
} from './recorderSettings'

export type RecorderSettingsTab = 'record' | 'playback'

interface RecorderSettingsDialogProps {
  open: boolean
  projectId?: number | null
  initialTab?: RecorderSettingsTab
  onOpenChange: (open: boolean) => void
  onSaved?: (settings: RecorderSettings) => void
}

/** 编辑中允许空串，保存时再钳制为合法数字 */
type SettingsDraft = {
  record: Omit<RecorderSettings['record'], 'syncIntervalSec'> & { syncIntervalSec: string }
  playback: Omit<RecorderSettings['playback'], 'stepDelayMs'> & { stepDelayMs: string }
}

function toDraft(settings: RecorderSettings): SettingsDraft {
  return {
    record: {
      ...settings.record,
      syncIntervalSec: String(settings.record.syncIntervalSec),
    },
    playback: {
      ...settings.playback,
      stepDelayMs: String(settings.playback.stepDelayMs),
    },
  }
}

function sanitizeDigits(raw: string): string {
  return raw.replace(/[^\d]/g, '')
}

export function RecorderSettingsDialog({
  open,
  projectId,
  initialTab = 'record',
  onOpenChange,
  onSaved,
}: RecorderSettingsDialogProps) {
  const [tab, setTab] = useState<RecorderSettingsTab>(initialTab)
  const [draft, setDraft] = useState<SettingsDraft>(() => toDraft(DEFAULT_RECORDER_SETTINGS))

  useEffect(() => {
    if (!open) return
    setTab(initialTab)
    setDraft(toDraft(loadRecorderSettings(projectId)))
  }, [open, initialTab, projectId])

  const save = () => {
    const syncSec = Math.min(30, Math.max(1, Number(draft.record.syncIntervalSec) || 3))
    const stepDelay = Math.min(5000, Math.max(0, Number(draft.playback.stepDelayMs) || 0))
    const next: RecorderSettings = {
      record: {
        syncIntervalSec: syncSec,
        captureScreenshot: draft.record.captureScreenshot,
        dedupeSteps: draft.record.dedupeSteps,
      },
      playback: {
        defaultHeaded: draft.playback.defaultHeaded,
        stepDelayMs: stepDelay,
        stopOnFailure: draft.playback.stopOnFailure,
      },
    }
    saveRecorderSettings(projectId, next)
    onSaved?.(next)
    toast.success('录制偏好已保存')
    onOpenChange(false)
  }

  return (
    <Dialog hideFooter open={open} onOpenChange={onOpenChange}>
      <div className="module-dialog-body ui-recorder-settings-dialog">
        <h3 className="text-base font-semibold">录制偏好</h3>
        <p className="ui-auto-page__hint ui-recorder-settings-dialog__intro">
          录制设置影响步骤采集与同步；回放设置影响调试执行与单步回放。二者作用于当前项目的录制会话。
        </p>

        <div className="ui-recorder-settings-dialog__tabs">
          <button
            type="button"
            className={`ui-recorder-settings-dialog__tab${tab === 'record' ? ' is-active' : ''}`}
            onClick={() => setTab('record')}
          >
            录制设置
          </button>
          <button
            type="button"
            className={`ui-recorder-settings-dialog__tab${tab === 'playback' ? ' is-active' : ''}`}
            onClick={() => setTab('playback')}
          >
            回放设置
          </button>
        </div>

        {tab === 'record' ? (
          <div className="ui-recorder-settings-dialog__panel">
            <FormField name="步骤同步间隔（秒）">
              <p className="ui-auto-page__hint ui-recorder-settings-dialog__field-hint">
                Chrome 扩展 / 服务端注入轮询拉取新步骤的频率（1–30，保存时校验）
              </p>
              <Input
                inputMode="numeric"
                placeholder="例如 3"
                value={draft.record.syncIntervalSec}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    record: { ...p.record, syncIntervalSec: sanitizeDigits(e.target.value) },
                  }))
                }
              />
            </FormField>
            <FormField name="步骤截图">
              <Switch
                checked={draft.record.captureScreenshot}
                onCheckedChange={(v) =>
                  setDraft((p) => ({
                    ...p,
                    record: { ...p.record, captureScreenshot: !!v },
                  }))
                }
              />
            </FormField>
            <FormField name="合并重复操作">
              <Switch
                checked={draft.record.dedupeSteps}
                onCheckedChange={(v) =>
                  setDraft((p) => ({
                    ...p,
                    record: { ...p.record, dedupeSteps: !!v },
                  }))
                }
              />
            </FormField>
          </div>
        ) : (
          <div className="ui-recorder-settings-dialog__panel">
            <FormField name="调试默认有头模式">
              <Switch
                checked={draft.playback.defaultHeaded}
                onCheckedChange={(v) =>
                  setDraft((p) => ({
                    ...p,
                    playback: { ...p.playback, defaultHeaded: !!v },
                  }))
                }
              />
            </FormField>
            <FormField name="单步间隔（毫秒）">
              <p className="ui-auto-page__hint ui-recorder-settings-dialog__field-hint">
                调试回放时每步之间的等待时间（0–5000，保存时校验）
              </p>
              <Input
                inputMode="numeric"
                placeholder="例如 500"
                value={draft.playback.stepDelayMs}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    playback: { ...p.playback, stepDelayMs: sanitizeDigits(e.target.value) },
                  }))
                }
              />
            </FormField>
            <FormField name="失败即停止">
              <Switch
                checked={draft.playback.stopOnFailure}
                onCheckedChange={(v) =>
                  setDraft((p) => ({
                    ...p,
                    playback: { ...p.playback, stopOnFailure: !!v },
                  }))
                }
              />
            </FormField>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <DialogClose asChild>
            <Button size="sm" variant="bordered" colors="primary">取消</Button>
          </DialogClose>
          <Button size="sm" colors="primary" onClick={save}>保存</Button>
        </div>
      </div>
    </Dialog>
  )
}
