import { useCallback, useState } from 'react'
import { useForm, type DefaultValues, type FieldValues, type UseFormReturn } from 'react-hook-form'
import toast from '@/utils/core/toast'

const MODE_TITLE = {
  create: '新增',
  edit: '编辑',
  detail: '详情',
} as const

type ModalMode = keyof typeof MODE_TITLE

interface UseCrudModalOptions<T extends FieldValues> {
  entityLabel: string
  defaultForm?: DefaultValues<T>
  getDetailApi: (id: any) => Promise<any>
  createApi: (values: T) => Promise<any>
  updateApi: (id: any, values: T) => Promise<any>
  mapDetailToForm?: (data: any) => DefaultValues<T> | Record<string, unknown>
  onSuccess?: () => Promise<void> | void
}

export function useCrudModal<T extends FieldValues>(
  {
    entityLabel,
    defaultForm,
    getDetailApi,
    createApi,
    updateApi,
    mapDetailToForm,
    onSuccess,
  }: UseCrudModalOptions<T> & { defaultForm: DefaultValues<T> },
) {
  const form = useForm<T>({ defaultValues: defaultForm })
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<ModalMode>('create')
  const [detail, setDetail] = useState<any>({})
  const [editingId, setEditingId] = useState<any>(null)
  const [submitLoading, setSubmitLoading] = useState(false)

  const title = `${MODE_TITLE[mode] || ''}${entityLabel}`

  const closeModal = useCallback(() => {
    setOpen(false)
    form.reset(defaultForm)
    setDetail({})
    setEditingId(null)
  }, [defaultForm, form])

  const openModal = useCallback(
    async (nextMode: ModalMode, record: any = null) => {
      setMode(nextMode)
      setEditingId(record?.id ?? null)

      if (nextMode === 'create') {
        form.reset(defaultForm)
        setDetail({})
        setOpen(true)
        return
      }

      try {
        const data = await getDetailApi(record.id)
        setDetail(data)
        if (nextMode === 'edit') {
          form.reset((mapDetailToForm ? mapDetailToForm(data) : data) as DefaultValues<T>)
        }
        setOpen(true)
      } catch {
        // 错误提示由 request 拦截器统一处理
      }
    },
    [defaultForm, form, getDetailApi, mapDetailToForm],
  )

  const submitModal = form.handleSubmit(async (values) => {
    setSubmitLoading(true)
    try {
      if (mode === 'create') {
        await createApi(values)
        toast.success('新增成功')
      } else {
        await updateApi(editingId, values)
        toast.success('更新成功')
      }
      closeModal()
      await onSuccess?.()
    } catch {
      // 业务错误由 request 拦截器统一处理
    } finally {
      setSubmitLoading(false)
    }
  })

  return {
    form: form as UseFormReturn<T>,
    open,
    mode,
    title,
    detail,
    submitLoading,
    openModal,
    closeModal,
    submitModal,
  }
}

export default useCrudModal
