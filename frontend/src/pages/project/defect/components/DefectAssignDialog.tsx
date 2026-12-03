import { lazy, Suspense, useEffect, useState } from 'react'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import { Button } from '@ntestercui/Button'
import Select from '@ntestercui/Select'
import FormField from '@/components/business/FormField'
import { isWangEditorEmpty } from '@/components/common/WangEditor/utils'
import { DEFECT_STATUS_OPTIONS, labelOf } from '../../constants'
import UserSelect from '../../components/UserSelect'
import UserMultiSelect from '../../components/UserMultiSelect'

const WangEditor = lazy(() => import('@/components/common/WangEditor'))

/** 指派时按当前状态给出更合理的默认扭转目标 */
export function suggestAssignStatus(currentStatus?: string | null): string {
  const status = (currentStatus || '').trim()
  // 待验证 / 已验证：验证不通过 → 重新打开打回研发
  if (status === 'fixed' || status === 'verified') return 'reopened'
  // 新建 / 重新打开：指派后进入已指派
  if (status === 'open' || status === 'reopened') return 'confirmed'
  // 已关闭：重新打开再跟进
  if (status === 'closed') return 'reopened'
  // 已指派 / 处理中：保持原状态，仅换人
  if (status) return status
  return 'confirmed'
}

export type DefectAssignPayload = {
  assigneeId: string
  ccIds: string[]
  defectStatus: string
  remarkHtml: string
}

type Props = {
  open: boolean
  title?: string
  submitting?: boolean
  defaultAssigneeId?: string | number | null
  defaultCcIds?: Array<string | number> | null
  currentStatus?: string | null
  onOpenChange: (open: boolean) => void
  onConfirm: (payload: DefectAssignPayload) => Promise<void> | void
}

export default function DefectAssignDialog({
  open,
  title = '快捷指派',
  submitting,
  defaultAssigneeId,
  defaultCcIds,
  currentStatus,
  onOpenChange,
  onConfirm,
}: Props) {
  const [assigneeId, setAssigneeId] = useState('')
  const [ccIds, setCcIds] = useState<string[]>([])
  const [defectStatus, setDefectStatus] = useState('confirmed')
  const [remarkHtml, setRemarkHtml] = useState('')

  useEffect(() => {
    if (!open) return
    setAssigneeId(defaultAssigneeId != null && defaultAssigneeId !== '' ? String(defaultAssigneeId) : '')
    setCcIds((defaultCcIds || []).map(String).filter(Boolean))
    setDefectStatus(suggestAssignStatus(currentStatus))
    setRemarkHtml('')
  }, [open, defaultAssigneeId, defaultCcIds, currentStatus])

  const reset = () => {
    setAssigneeId('')
    setCcIds([])
    setDefectStatus('confirmed')
    setRemarkHtml('')
  }

  const currentLabel = labelOf(DEFECT_STATUS_OPTIONS, currentStatus || undefined)
  const nextLabel = labelOf(DEFECT_STATUS_OPTIONS, defectStatus)
  const statusHint =
    currentStatus && currentStatus !== defectStatus
      ? `将从「${currentLabel}」扭转为「${nextLabel}」`
      : currentStatus
        ? `保持状态「${currentLabel}」，仅变更指派人`
        : undefined

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset()
        onOpenChange(next)
      }}
      size="lg"
      title={title}
      hideFooter
      footer={
        <div className="flex justify-end gap-2 px-3.5 pt-3">
          <DialogClose>
            <Button colors="neutral" variant="light" disabled={submitting}>
              取消
            </Button>
          </DialogClose>
          <Button
            disabled={!assigneeId || !defectStatus || submitting}
            onClick={() =>
              void onConfirm({
                assigneeId,
                ccIds,
                defectStatus,
                remarkHtml: isWangEditorEmpty(remarkHtml) ? '' : remarkHtml,
              })
            }
          >
            {submitting ? '保存中…' : '保存'}
          </Button>
        </div>
      }
    >
      <div className="space-y-3 px-1 py-1">
        <FormField name="指派给" required>
          <UserSelect value={assigneeId} onValueChange={setAssigneeId} />
        </FormField>
        <FormField name="抄送给">
          <UserMultiSelect
            value={ccIds}
            onValueChange={setCcIds}
            excludeIds={assigneeId ? [assigneeId] : []}
            placeholder="可多选抄送人"
          />
        </FormField>
        <FormField name="缺陷状态" required>
          <Select
            value={defectStatus}
            onValueChange={setDefectStatus}
            items={DEFECT_STATUS_OPTIONS}
            className="w-full"
            placeholder="选择扭转后的状态"
          />
          {statusHint ? <p className="text-description mt-1 text-xs">{statusHint}</p> : null}
        </FormField>
        <FormField name="备注">
          <Suspense fallback={<div className="min-h-[220px] rounded-md border border-border/60 bg-muted/20" />}>
            {open ? (
              <WangEditor
                key={`assign-remark-${String(defaultAssigneeId ?? 'new')}`}
                value={remarkHtml}
                onChange={setRemarkHtml}
                placeholder="验证不通过可说明原因；备注将同步到评论区，可直接贴图"
                height={220}
                mode="default"
              />
            ) : null}
          </Suspense>
        </FormField>
      </div>
    </Dialog>
  )
}
