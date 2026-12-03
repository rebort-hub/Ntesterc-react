import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiAutoExtensionActionAPI } from '@/api/apitest'

import { Controller, useForm } from 'react-hook-form'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import Select from '@ntestercui/Select'
import Switch from '@ntestercui/Switch'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import Tag from '@ntestercui/Tag'
import FormField from '@/components/business/FormField'
import { AppTable, type DataColumn } from '@/components/core/tables'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { buildOpColumn, buildRowActions } from '@/utils/framework/tableHelpers'
import { collectionStatusLabel, collectionStatusTone } from '../../constants'
import { unwrapArray } from '../../utils'
import { StudioTabPage } from './WorkbenchShell'

interface ExtensionRow {
  id: number
  name: string
  action_type: string
  action_status?: string
  description?: string | null
}

interface ExtensionForm {
  name: string
  action_type: string
  script: string
  description: string
  enabled: boolean
}

const DEFAULT_FORM: ExtensionForm = {
  name: '',
  action_type: 'python',
  script: '',
  description: '',
  enabled: true,
}

const ACTION_TYPE_ITEMS = [
  { id: 'python', label: 'Python', value: 'python' },
  { id: 'http_template', label: 'HTTP 模板', value: 'http_template' },
]

export function ExtensionPanel({
  projectId,
  reloadToken,
}: {
  projectId: number
  reloadToken: number
}) {
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState<ExtensionRow[]>([])
  const [open, setOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const form = useForm<ExtensionForm>({ defaultValues: DEFAULT_FORM })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await ApiAutoExtensionActionAPI.listExtensionAction(projectId)
      setRows(unwrapArray<ExtensionRow>(res))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载失败')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    void load()
  }, [load, projectId, reloadToken])

  const openCreate = () => {
    setEditingId(null)
    form.reset(DEFAULT_FORM)
    setOpen(true)
  }

  const openEdit = useCallback(async (row: ExtensionRow) => {
    setEditingId(row.id)
    try {
      const detail = (await ApiAutoExtensionActionAPI.detailExtensionAction(row.id)) as ExtensionRow & {
        script?: string
      }
      form.reset({
        name: detail.name,
        action_type: detail.action_type || 'python',
        script: detail.script || '',
        description: detail.description || '',
        enabled: (detail.action_status || 'active') === 'active',
      })
      setOpen(true)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载详情失败')
    }
  }, [form])

  const submit = form.handleSubmit(async (values) => {
    if (!values.name.trim()) {
      toast.warning('请输入名称')
      return
    }
    setSubmitting(true)
    try {
      const payload = {
        project_id: projectId,
        name: values.name.trim(),
        action_type: values.action_type,
        script: values.script,
        description: values.description.trim() || null,
        action_status: values.enabled ? 'active' : 'disabled',
      }
      if (editingId != null) {
        await ApiAutoExtensionActionAPI.updateExtensionAction(editingId, payload)
      } else {
        await ApiAutoExtensionActionAPI.createExtensionAction(payload)
      }
      toast.success('已保存')
      setOpen(false)
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSubmitting(false)
    }
  })

  const handleDelete = useCallback(
    (row: ExtensionRow) => {
      confirm({
        title: '删除扩展动作',
        content: `确定删除「${row.name}」？`,
        onOk: async () => {
          try {
            await ApiAutoExtensionActionAPI.deleteExtensionAction([row.id])
            toast.success('已删除')
            await load()
          } catch (error) {
            toast.error(error instanceof Error ? error.message : '删除失败')
          }
        },
      })
    },
    [load],
  )

  const columns = useMemo<DataColumn<ExtensionRow>[]>(
    () => [
      { title: '名称', dataIndex: 'name', ellipsis: true },
      { title: '类型', dataIndex: 'action_type', width: 120 },
      {
        title: '状态',
        dataIndex: 'action_status',
        width: 96,
        render: (v: string) => (
          <Tag size="sm" bordered colors={collectionStatusTone(v)}>
            {collectionStatusLabel(v)}
          </Tag>
        ),
      },
      { title: '描述', dataIndex: 'description', ellipsis: true },
      {
        ...buildOpColumn(120),
        render: (_: unknown, row: ExtensionRow) =>
          buildRowActions(row, [
            { key: 'edit', label: '编辑', onClick: () => void openEdit(row) },
            { key: 'delete', label: '删除', danger: true, onClick: () => handleDelete(row) },
          ]),
      },
    ],
    [handleDelete, openEdit],
  )

  return (
    <StudioTabPage
      toolbar={
        <>
          <div className="api-auto-page__label">扩展动作</div>
          <div className="studio-tab-page__toolbar-actions">
            <Button size="sm" colors="primary" onClick={openCreate}>
              新建扩展
            </Button>
            <Button size="sm" variant="bordered" colors="neutral" loading={loading} onClick={() => void load()}>
              刷新
            </Button>
          </div>
        </>
      }
    >
      <AppTable
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 900, y: 520 }}
        pagination={false}
      />

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={editingId != null ? '编辑扩展动作' : '新建扩展动作'}
        size="lg"
        footer={
          <div className="flex justify-end gap-3 px-3.5 pt-4">
            <DialogClose>
              <Button variant="bordered" colors="neutral">
                取消
              </Button>
            </DialogClose>
            <Button colors="primary" loading={submitting} onClick={() => void submit()}>
              保存
            </Button>
          </div>
        }
      >
        <form className="api-workbench__form" onSubmit={(e) => void submit(e)}>
          <FormField name="名称" required>
            <Input {...form.register('name', { required: true })} />
          </FormField>
          <FormField name="类型">
            <Controller
              control={form.control}
              name="action_type"
              render={({ field }) => (
                <Select
                  size="sm"
                  value={field.value}
                  onValueChange={field.onChange}
                  items={ACTION_TYPE_ITEMS}
                  className="w-full"
                />
              )}
            />
          </FormField>
          <FormField name="脚本 / 配置">
            <Textarea
              {...form.register('script')}
              rows={10}
              placeholder="Python: 可读写 ctx['variables']；关键字用例通过 run_extension 调用"
            />
          </FormField>
          <FormField name="描述">
            <Input {...form.register('description')} />
          </FormField>
          <FormField name="启用">
            <Controller
              control={form.control}
              name="enabled"
              render={({ field }) => (
                <Switch checked={field.value} onCheckedChange={field.onChange} />
              )}
            />
          </FormField>
        </form>
      </Dialog>
    </StudioTabPage>
  )
}
