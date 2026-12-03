import { useEffect, useState } from 'react'
import Input from '@ntestercui/Input'
import { Button } from '@ntestercui/Button'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import { SectionLoading } from '@/components/common/LoadingSpinner'
import ModelSelector from '@/components/ai/ModelSelector'
import { getSysModelsConfig, saveSysModelsConfig } from '@/api/ai/modelConfig'
import { useModelProviderStore } from '@/store/useModelProviderStore'
import toast from '@/utils/core/toast'
import type { MODEL_META, ModelType } from '@/types/model'
import './index.css'

interface SystemModelConfigDialogProps {
  visible: boolean
  onCancel: () => void
  onSuccess: () => void
}

type SysModelForm = {
  chatModel: MODEL_META | null
  embeddingModel: MODEL_META | null
  rerankModel: MODEL_META | null
  sttModel: MODEL_META | null
  ttsModel: MODEL_META | null
}

type FieldKey = keyof SysModelForm

type FieldDef = {
  key: FieldKey
  type: ModelType
  label: string
  required?: boolean
  disabled?: boolean
}

const fields: FieldDef[] = [
  { key: 'chatModel', type: 'chat', label: '系统推理模型', required: true },
  { key: 'embeddingModel', type: 'embedding', label: 'Embedding 模型' },
  { key: 'rerankModel', type: 'rerank', label: 'Rerank 模型' },
  { key: 'sttModel', type: 'stt', label: '语音转文本模型', disabled: true },
  { key: 'ttsModel', type: 'tts', label: '文本转语音模型', disabled: true },
]

function SystemModelConfigDialog({ visible, onCancel, onSuccess }: SystemModelConfigDialogProps) {
  const [form, setForm] = useState<SysModelForm>({
    chatModel: null,
    embeddingModel: null,
    rerankModel: null,
    sttModel: null,
    ttsModel: null,
  })
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [showValidation, setShowValidation] = useState(false)
  const [pickerVisible, setPickerVisible] = useState(false)
  const [pickerTitle, setPickerTitle] = useState('')
  const [pickerType, setPickerType] = useState<ModelType | null>(null)
  const [pickerField, setPickerField] = useState<FieldKey | ''>('')
  const [pickerDraft, setPickerDraft] = useState<MODEL_META | null>(null)
  const initModels = useModelProviderStore((s) => s.initModels)

  const loadConfig = async () => {
    setLoading(true)
    try {
      await initModels()
      setForm({
        chatModel: null,
        embeddingModel: null,
        rerankModel: null,
        sttModel: null,
        ttsModel: null,
      })
      setShowValidation(false)
      const config = await getSysModelsConfig()
      setForm({
        chatModel: config?.chatModel || null,
        embeddingModel: config?.embeddingModel || null,
        rerankModel: config?.rerankModel || null,
        sttModel: config?.sttModel || null,
        ttsModel: config?.ttsModel || null,
      })
    } catch {
      toast.error('加载系统模型配置失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (visible) void loadConfig()
  }, [visible])

  const openPicker = (field: FieldDef) => {
    setPickerField(field.key)
    setPickerType(field.type)
    setPickerTitle(field.label)
    setPickerDraft(form[field.key])
    setPickerVisible(true)
  }

  const clearField = (key: FieldKey) => {
    setForm((prev) => ({ ...prev, [key]: null }))
  }

  const confirmPicker = () => {
    if (pickerField) {
      setForm((prev) => ({ ...prev, [pickerField]: pickerDraft }))
    }
    setPickerVisible(false)
  }

  const handleSave = async () => {
    setShowValidation(true)
    if (!form.chatModel) {
      toast.warning('请选择系统推理模型')
      return
    }
    setSaving(true)
    try {
      await saveSysModelsConfig(form)
      toast.success('系统模型配置已保存')
      onSuccess()
      onCancel()
    } catch {
      toast.error('保存失败')
    } finally {
      setSaving(false)
    }
  }

  const displayModelName = (model: MODEL_META | null) => (model ? model.name || model.id : '')

  return (
    <>
      <Dialog
        open={visible}
        onOpenChange={(open) => {
          if (!open) onCancel()
        }}
        size="lg"
        title="系统模型配置"
        hideFooter
        footer={
          <div className="dialog-actions px-3.5 pt-3">
            <DialogClose>
              <Button colors="neutral" variant="light">
                取消
              </Button>
            </DialogClose>
            <Button disabled={saving} onClick={() => void handleSave()}>
              {saving ? '保存中…' : '保存'}
            </Button>
          </div>
        }
      >
        <div className="dialog-body-inner">
          <p className="dialog-desc">配置系统默认推理与向量模型，供对话、知识库等模块使用。</p>
          {loading ? (
            <SectionLoading />
          ) : (
            <div className="dialog-content grid grid-cols-1 gap-3 sm:grid-cols-2">
              {fields.map((field) => (
                <FormField
                  key={field.key}
                  name={field.label}
                  required={field.required}
                  showError={showValidation && field.required && !form[field.key]}
                  errorMsg={`请选择${field.label}`}
                >
                  <div className="field-picker">
                    <Input
                      value={displayModelName(form[field.key])}
                      placeholder={field.disabled ? '功能待定' : '点击选择模型'}
                      readOnly
                      disabled={field.disabled}
                      onClick={() => !field.disabled && openPicker(field)}
                    />
                    {!field.disabled ? (
                      <>
                        {form[field.key] ? (
                          <Button variant="light" colors="danger" onClick={() => clearField(field.key)}>
                            清除
                          </Button>
                        ) : null}
                        <Button onClick={() => openPicker(field)}>选择</Button>
                      </>
                    ) : null}
                  </div>
                </FormField>
              ))}
            </div>
          )}
        </div>
      </Dialog>

      <Dialog
        open={pickerVisible}
        onOpenChange={(open) => {
          if (!open) setPickerVisible(false)
        }}
        size="md"
        title={`选择${pickerTitle}`}
        hideFooter
        footer={
          <div className="flex justify-end gap-2 px-3.5 pt-3">
            <DialogClose>
              <Button colors="neutral" variant="light">
                取消
              </Button>
            </DialogClose>
            <Button onClick={confirmPicker}>确定</Button>
          </div>
        }
      >
        <ModelSelector value={pickerDraft} onChange={setPickerDraft} modelType={pickerType} />
      </Dialog>
    </>
  )
}

export default SystemModelConfigDialog
