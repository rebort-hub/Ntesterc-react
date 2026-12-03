import { lazy, Suspense, useEffect, useState } from 'react'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import { Button } from '@ntestercui/Button'
import FormField from '@/components/business/FormField'
import { isWangEditorEmpty } from '@/components/common/WangEditor/utils'
import VersionSelect from '../../components/VersionSelect'
import UserSelect from '../../components/UserSelect'

const WangEditor = lazy(() => import('@/components/common/WangEditor'))

export type DefectResolvePayload = {
  resolutionHtml: string
  fixedVersionId: string
  assigneeId: string
}

type Props = {
  open: boolean
  title?: string
  submitting?: boolean
  projectId?: string | number | null
  defaultFixedVersionId?: string | number | null
  /** 解决后指派给谁验证，默认建议报告人 */
  defaultAssigneeId?: string | number | null
  onOpenChange: (open: boolean) => void
  onConfirm: (payload: DefectResolvePayload) => Promise<void> | void
}

export default function DefectResolveDialog({
  open,
  title = '解决缺陷',
  submitting,
  projectId,
  defaultFixedVersionId,
  defaultAssigneeId,
  onOpenChange,
  onConfirm,
}: Props) {
  const [resolutionHtml, setResolutionHtml] = useState('')
  const [fixedVersionId, setFixedVersionId] = useState('')
  const [assigneeId, setAssigneeId] = useState('')

  useEffect(() => {
    if (!open) return
    setResolutionHtml('')
    setFixedVersionId(
      defaultFixedVersionId != null && defaultFixedVersionId !== ''
        ? String(defaultFixedVersionId)
        : '',
    )
    setAssigneeId(
      defaultAssigneeId != null && defaultAssigneeId !== '' ? String(defaultAssigneeId) : '',
    )
  }, [open, defaultFixedVersionId, defaultAssigneeId])

  const reset = () => {
    setResolutionHtml('')
    setFixedVersionId('')
    setAssigneeId('')
  }

  const canSubmit = !isWangEditorEmpty(resolutionHtml) && !submitting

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
            disabled={!canSubmit}
            onClick={() =>
              void onConfirm({
                resolutionHtml: isWangEditorEmpty(resolutionHtml) ? '' : resolutionHtml,
                fixedVersionId,
                assigneeId,
              })
            }
          >
            {submitting ? '提交中…' : '解决'}
          </Button>
        </div>
      }
    >
      <div className="space-y-3 px-1 py-1">
        <FormField name="解决方案" required>
          <Suspense fallback={<div className="min-h-[240px] rounded-md border border-border/60 bg-muted/20" />}>
            {open ? (
              <WangEditor
                key={`resolve-remark-${String(defaultAssigneeId ?? 'new')}`}
                value={resolutionHtml}
                onChange={setResolutionHtml}
                placeholder="描述如何解决该缺陷，可直接贴图；内容将写入解决方案并同步到评论区"
                height={240}
                mode="default"
              />
            ) : null}
          </Suspense>
        </FormField>
        <FormField name="修复版本">
          <VersionSelect projectId={projectId} value={fixedVersionId} onValueChange={setFixedVersionId} />
        </FormField>
        <FormField name="解决后指派给">
          <UserSelect value={assigneeId} onValueChange={setAssigneeId} />
        </FormField>
      </div>
    </Dialog>
  )
}
