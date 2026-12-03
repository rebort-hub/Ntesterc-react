import { forwardRef, useEffect, useImperativeHandle, useState } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { Dialog } from '@ntestercui/Dialog'
import { Button } from '@ntestercui/Button'
import Switch from '@ntestercui/Switch'
import Select from '@ntestercui/Select'
import NumberInput from '@ntestercui/NumberInput'
import FormField from '@/components/business/FormField'
import toast from '@/utils/core/toast'
import type { MODEL_META, ModelConfig, ModelType } from '@/types/model'

interface ModelUserConfigDialogProps {
  visible: boolean
  onCancel: () => void
  getModel: () => MODEL_META | undefined
  onSave: (config: ModelConfig) => void
}

export interface ModelUserConfigDialogRef {
  open: (id: string) => void
}

const typeItems = [
  { id: 'chat', label: '对话 Chat', value: 'chat' },
  { id: 'embedding', label: '向量 Embedding', value: 'embedding' },
  { id: 'rerank', label: '重排序 Rerank', value: 'rerank' },
  { id: 'imageGeneration', label: '生图 Image', value: 'imageGeneration' },
]

const endpointItems = [
  { id: 'chat', label: '文本', value: 'chat' },
  { id: 'image', label: '图像', value: 'image' },
  { id: 'video', label: '视频', value: 'video' },
]

const ModelUserConfigDialog = forwardRef<ModelUserConfigDialogRef, ModelUserConfigDialogProps>(
  ({ visible, onCancel, getModel, onSave }, ref) => {
    const form = useForm<ModelConfig & { type?: ModelType }>({
      defaultValues: {
        temperature: 0.6,
        vision: false,
        functionCall: false,
        reasoning: false,
        type: 'chat',
        apiEndpoint: 'chat',
      },
    })
    const [modelId, setModelId] = useState('')

    const open = (id: string) => {
      setModelId(id)
      const m = getModel()
      form.reset({
        temperature: m?.userConfig?.temperature ?? 0.6,
        contextLength: m?.userConfig?.contextLength ?? m?.contextLength,
        maxTokens: m?.userConfig?.maxTokens ?? m?.maxTokens,
        vision: m?.userConfig?.vision ?? m?.vision ?? false,
        functionCall: m?.userConfig?.functionCall ?? m?.functionCall ?? false,
        reasoning: m?.userConfig?.reasoning ?? m?.reasoning ?? false,
        type: (m?.userConfig?.type ?? m?.type ?? 'chat') as ModelType,
        apiEndpoint: m?.userConfig?.apiEndpoint ?? 'chat',
      })
    }

    useImperativeHandle(ref, () => ({ open }))

    useEffect(() => {
      if (visible && modelId) open(modelId)
    }, [visible, modelId])

    const resetDefault = () => {
      const m = getModel()
      form.reset({
        temperature: 0.6,
        contextLength: m?.contextLength,
        maxTokens: m?.maxTokens,
        vision: m?.vision ?? false,
        functionCall: m?.functionCall ?? false,
        reasoning: m?.reasoning ?? false,
        type: (m?.type ?? 'chat') as ModelType,
        apiEndpoint: 'chat',
      })
      toast.success('已恢复默认参数')
    }

    const handleSubmit = form.handleSubmit((values) => {
      onSave({
        temperature: values.temperature,
        contextLength: values.contextLength,
        maxTokens: values.maxTokens,
        vision: values.vision,
        functionCall: values.functionCall,
        reasoning: values.reasoning,
        type: values.type,
        apiEndpoint: values.apiEndpoint,
      })
      onCancel()
    })

    return (
      <Dialog
        open={visible}
        onOpenChange={(open) => {
          if (!open) onCancel()
        }}
        size="md"
        title={`模型参数 - ${modelId}`}
        hideFooter
        footer={
          <div className="flex justify-end gap-2 px-3.5 pt-3">
            <Button colors="neutral" variant="light" onClick={onCancel}>
              取消
            </Button>
            <Button colors="neutral" variant="bordered" onClick={resetDefault}>
              恢复默认
            </Button>
            <Button onClick={() => void handleSubmit()}>保存</Button>
          </div>
        }
      >
        <div className="space-y-1">
          <FormField name="温度">
            <Controller
              control={form.control}
              name="temperature"
              render={({ field }) => (
                <NumberInput
                  min={0}
                  max={2}
                  step={0.1}
                  value={field.value}
                  onChange={(e) => field.onChange(e.target.valueAsNumber)}
                />
              )}
            />
            <p className="text-description mt-1 text-xs">越高输出越随机，常用 0–1</p>
          </FormField>
          <FormField name="上下文长度">
            <Controller
              control={form.control}
              name="contextLength"
              render={({ field }) => (
                <NumberInput
                  min={1}
                  step={1}
                  value={field.value}
                  onChange={(e) => field.onChange(e.target.valueAsNumber)}
                />
              )}
            />
          </FormField>
          <FormField name="最大输出 Token">
            <Controller
              control={form.control}
              name="maxTokens"
              render={({ field }) => (
                <NumberInput
                  min={1}
                  step={1}
                  value={field.value}
                  onChange={(e) => field.onChange(e.target.valueAsNumber)}
                />
              )}
            />
          </FormField>
          <FormField name="视觉能力">
            <Controller
              control={form.control}
              name="vision"
              render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} />}
            />
          </FormField>
          <FormField name="函数调用">
            <Controller
              control={form.control}
              name="functionCall"
              render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} />}
            />
          </FormField>
          <FormField name="推理能力">
            <Controller
              control={form.control}
              name="reasoning"
              render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} />}
            />
          </FormField>
          <FormField name="模型类型">
            <Select
              value={form.watch('type') || 'chat'}
              onValueChange={(v) => form.setValue('type', v as ModelType)}
              items={typeItems}
              className="w-full"
            />
          </FormField>
          <FormField name="生成内容接口">
            <Select
              value={form.watch('apiEndpoint') || 'chat'}
              onValueChange={(v) => form.setValue('apiEndpoint', v)}
              items={endpointItems}
              className="w-full"
            />
          </FormField>
        </div>
      </Dialog>
    )
  },
)

ModelUserConfigDialog.displayName = 'ModelUserConfigDialog'

export default ModelUserConfigDialog
