import { useCallback, useEffect, useMemo, useState } from 'react'
import { AppAutoLaunchTimeAPI } from '@/api/apptest'
import AppTableCard from '@/components/core/cards/AppTableCard'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import { AppTable, type DataColumn } from '@/components/core/tables'
import { APP_AUTOMATION_LIST_PAGE_SIZE, APP_PLATFORMS } from '@/api/apptest/constants'
import type { AppAutoLaunchTime } from '@/api/apptest/types'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { buildOpColumn, buildRowActions } from '@/utils/framework/tableHelpers'
import { AppAutomationPageShell } from '../components/AppAutomationPageShell'
import { useAppAutomationProjectScope } from '../hooks/useAppAutomationProjectScope'
import { unwrapPageItems } from '../utils'

function formatDurationMs(value?: number | null) {
  if (value == null) return '—'
  if (value >= 1000) return `${(value / 1000).toFixed(2)} s`
  return `${value} ms`
}

interface LaunchForm {
  name: string
  platform: string
  package_name: string
  cold_start_ms: string
  warm_start_ms: string
  status: string
  description: string
}

const DEFAULT_FORM: LaunchForm = {
  name: '',
  platform: 'android',
  package_name: '',
  cold_start_ms: '',
  warm_start_ms: '',
  status: '0',
  description: '',
}

export default function AppAutomationLaunchTimePage() {
  const scope = useAppAutomationProjectScope()
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState<AppAutoLaunchTime[]>([])
  const [open, setOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState<LaunchForm>(DEFAULT_FORM)

  const load = useCallback(async () => {
    if (!scope.projectId) {
      setRows([])
      return
    }
    setLoading(true)
    try {
      const res = await AppAutoLaunchTimeAPI.listRecord({
        project_id: scope.projectId,
        page_no: 1,
        page_size: APP_AUTOMATION_LIST_PAGE_SIZE,
      })
      setRows(unwrapPageItems<AppAutoLaunchTime>(res))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载启动耗时记录失败')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [scope.projectId])

  useEffect(() => {
    void load()
  }, [load])

  const openCreate = () => {
    setEditingId(null)
    setForm(DEFAULT_FORM)
    setOpen(true)
  }

  const openEdit = (row: AppAutoLaunchTime) => {
    setEditingId(row.id)
    setForm({
      name: row.name,
      platform: row.platform,
      package_name: row.package_name,
      cold_start_ms: row.cold_start_ms != null ? String(row.cold_start_ms) : '',
      warm_start_ms: row.warm_start_ms != null ? String(row.warm_start_ms) : '',
      status: row.status || '0',
      description: row.description || '',
    })
    setOpen(true)
  }

  const submit = async () => {
    if (!scope.projectId) return
    if (!form.name.trim() || !form.package_name.trim()) {
      toast.warning('请填写名称与包名')
      return
    }
    const payload = {
      project_id: scope.projectId,
      name: form.name.trim(),
      platform: form.platform,
      package_name: form.package_name.trim(),
      cold_start_ms: form.cold_start_ms.trim() ? Number(form.cold_start_ms) : null,
      warm_start_ms: form.warm_start_ms.trim() ? Number(form.warm_start_ms) : null,
      status: form.status,
      description: form.description.trim() || null,
    }
    setSubmitting(true)
    try {
      if (editingId != null) await AppAutoLaunchTimeAPI.updateRecord(editingId, payload)
      else await AppAutoLaunchTimeAPI.createRecord(payload)
      toast.success('已保存')
      setOpen(false)
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSubmitting(false)
    }
  }

  const columns = useMemo<DataColumn<AppAutoLaunchTime>[]>(
    () => [
      { title: '名称', dataIndex: 'name', ellipsis: true },
      { title: '平台', dataIndex: 'platform', width: 96 },
      { title: '包名', dataIndex: 'package_name', width: 160, ellipsis: true },
      {
        title: '冷启动',
        dataIndex: 'cold_start_ms',
        width: 100,
        render: (v?: number | null) => formatDurationMs(v),
      },
      {
        title: '热启动',
        dataIndex: 'warm_start_ms',
        width: 100,
        render: (v?: number | null) => formatDurationMs(v),
      },
      {
        title: '状态',
        dataIndex: 'status',
        width: 80,
        render: (v?: string) => (
          <Tag size="sm" bordered colors={v === '0' ? 'secondary' : 'primary'}>
            {v === '0' ? '启用' : '禁用'}
          </Tag>
        ),
      },
      {
        ...buildOpColumn(140),
        render: (_: unknown, row) =>
          buildRowActions(row, [
            { key: 'edit', label: '编辑', onClick: () => openEdit(row) },
            {
              key: 'delete',
              label: '删除',
              onClick: () => {
                confirm({
                  title: '删除记录',
                  content: `确定删除「${row.name}」？`,
                  onOk: async () => {
                    await AppAutoLaunchTimeAPI.deleteRecord([row.id])
                    toast.success('已删除')
                    await load()
                  },
                })
              },
            },
          ]),
      },
    ],
    [load],
  )

  return (
    <AppAutomationPageShell
      scope={scope}
      hint="记录并对比 APP 冷启动与热启动耗时。"
      onRefresh={() => void load()}
      primaryAction={{ label: '新建记录', onClick: openCreate }}
    >
      <AppTableCard>
        <AppTable rowKey="id" loading={loading} columns={columns} dataSource={rows} scroll={{ x: 900 }} />
      </AppTableCard>

      <Dialog hideFooter open={open} onOpenChange={setOpen}>
        <div className="module-dialog-body">
          <h3 className="text-base font-semibold">{editingId != null ? '编辑记录' : '新建启动耗时记录'}</h3>
          <FormField name="名称" required>
            <Input value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
          </FormField>
          <FormField name="平台">
            <Select
              value={form.platform}
              onValueChange={(v) => setForm((p) => ({ ...p, platform: v }))}
              items={APP_PLATFORMS.map((p) => ({ id: p.value, label: p.label, value: p.value }))}
            />
          </FormField>
          <FormField name="包名" required>
            <Input value={form.package_name} onChange={(e) => setForm((p) => ({ ...p, package_name: e.target.value }))} />
          </FormField>
          <FormField name="冷启动(ms)">
            <Input value={form.cold_start_ms} onChange={(e) => setForm((p) => ({ ...p, cold_start_ms: e.target.value }))} />
          </FormField>
          <FormField name="热启动(ms)">
            <Input value={form.warm_start_ms} onChange={(e) => setForm((p) => ({ ...p, warm_start_ms: e.target.value }))} />
          </FormField>
          <FormField name="状态">
            <Select
              value={form.status}
              onValueChange={(v) => setForm((p) => ({ ...p, status: v }))}
              items={[
                { id: '0', label: '启用', value: '0' },
                { id: '1', label: '禁用', value: '1' },
              ]}
            />
          </FormField>
          <FormField name="描述">
            <Textarea rows={3} value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <DialogClose asChild>
              <Button size="sm" variant="bordered" colors="neutral">取消</Button>
            </DialogClose>
            <Button size="sm" colors="primary" disabled={submitting} onClick={() => void submit()}>
              保存
            </Button>
          </div>
        </div>
      </Dialog>
    </AppAutomationPageShell>
  )
}
