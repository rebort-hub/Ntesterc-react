import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import FormField from '@/components/business/FormField'
import type { ModelType } from '@/types/model'

interface ModelAddDialogProps {
  visible: boolean
  onCancel: () => void
  onConfirm: (payload: { id: string; type: ModelType; isCustom: boolean }) => void
  existingIds?: string[]
}

const typeItems = [
  { id: 'chat', label: '对话 (Chat)', value: 'chat' },
  { id: 'embedding', label: '向量 (Embedding)', value: 'embedding' },
  { id: 'rerank', label: '重排序 (Rerank)', value: 'rerank' },
  { id: 'imageGeneration', label: '生图 (Image)', value: 'imageGeneration' },
]

function ModelAddDialog({ visible, onCancel, onConfirm, existingIds = [] }: ModelAddDialogProps) {
  const form = useForm({ defaultValues: { id: '', type: 'chat' as ModelType } })
  const [error, setError] = useState('')

  useEffect(() => {
    if (visible) {
      form.reset({ id: '', type: 'chat' })
      setError('')
    }
  }, [visible, form])

  const handleSubmit = form.handleSubmit((values) => {
    const id = values.id.trim()
    if (!id) return
    if (existingIds.includes(id)) {
      setError('该模型 ID 已存在')
      return
    }
    onConfirm({ id, type: values.type, isCustom: true })
    onCancel()
  })

  return (
    <Dialog
      open={visible}
      onOpenChange={(open) => {
        if (!open) onCancel()
      }}
      size="sm"
      title="添加自定义模型"
      hideFooter
      footer={
        <div className="flex justify-end gap-2 px-3.5 pt-3">
          <DialogClose>
            <Button colors="neutral" variant="light">
              取消
            </Button>
          </DialogClose>
          <Button disabled={!form.watch('id')?.trim()} onClick={() => void handleSubmit()}>
            确定
          </Button>
        </div>
      }
    >
      <div className="space-y-1">
        <FormField name="模型 ID" required errorMsg={error} showError={!!error}>
          <Input placeholder="如 gpt-4o-mini" {...form.register('id', { required: true })} />
        </FormField>
        <FormField name="模型类型">
          <Select
            value={form.watch('type')}
            onValueChange={(v) => form.setValue('type', v as ModelType)}
            items={typeItems}
            className="w-full"
          />
        </FormField>
      </div>
    </Dialog>
  )
}

export default ModelAddDialog
