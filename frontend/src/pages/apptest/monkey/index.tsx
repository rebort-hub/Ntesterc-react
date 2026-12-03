import { useCallback, useEffect, useMemo, useState } from 'react'
import { AppAutoDeviceAPI, AppAutoMonkeyAPI } from '@/api/apptest'
import AppTableCard from '@/components/core/cards/AppTableCard'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import { AppTable, type DataColumn } from '@/components/core/tables'
import { APP_AUTOMATION_LIST_PAGE_SIZE, APP_PLATFORMS } from '@/api/apptest/constants'
import type { AppAutoDevice, AppMonkeyTask } from '@/api/apptest/types'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { buildOpColumn, buildRowActions } from '@/utils/framework/tableHelpers'
import { AppAutomationPageShell } from '../components/AppAutomationPageShell'
import { useAppAutomationProjectScope } from '../hooks/useAppAutomationProjectScope'
import { appTaskStatusLabel, runStatusTone, unwrapPageItems } from '../utils'

interface MonkeyForm {
  name: string
  code: string
  platform: string
  device_id: string | undefined
  package_name: string
  event_count: string
  throttle_ms: string
  seed: string
}

const DEFAULT_FORM: MonkeyForm = {
  name: '',
  code: '',
  platform: 'android',
  device_id: undefined,
  package_name: '',
  event_count: '1000',
  throttle_ms: '300',
  seed: '',
}

export default function AppAutomationMonkeyPage() {
  const scope = useAppAutomationProjectScope()
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState<AppMonkeyTask[]>([])
  const [devices, setDevices] = useState<AppAutoDevice[]>([])
  const [open, setOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState<MonkeyForm>(DEFAULT_FORM)

  const loadDevices = useCallback(async () => {
    if (!scope.projectId) {
      setDevices([])
      return
    }
    try {
      const res = await AppAutoDeviceAPI.listDevice({
        project_id: scope.projectId,
        page_no: 1,
        page_size: APP_AUTOMATION_LIST_PAGE_SIZE,
      })
      setDevices(unwrapPageItems<AppAutoDevice>(res))
    } catch {
      setDevices([])
    }
  }, [scope.projectId])

  const load = useCallback(async () => {
    if (!scope.projectId) {
      setRows([])
      return
    }
    setLoading(true)
    try {
      const res = await AppAutoMonkeyAPI.listTask({
        project_id: scope.projectId,
        page_no: 1,
        page_size: APP_AUTOMATION_LIST_PAGE_SIZE,
      })
      setRows(unwrapPageItems<AppMonkeyTask>(res))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载任务失败')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [scope.projectId])

  useEffect(() => {
    void loadDevices()
    void load()
  }, [load, loadDevices])

  const openCreate = () => {
    setEditingId(null)
    setForm({
      ...DEFAULT_FORM,
      device_id: devices[0] ? String(devices[0].id) : undefined,
    })
    setOpen(true)
  }

  const openEdit = (row: AppMonkeyTask) => {
    setEditingId(row.id)
    setForm({
      name: row.name,
      code: row.code,
      platform: row.platform,
      device_id: row.device_id != null ? String(row.device_id) : undefined,
      package_name: row.package_name,
      event_count: String(row.event_count),
      throttle_ms: String(row.throttle_ms),
      seed: row.seed != null ? String(row.seed) : '',
    })
    setOpen(true)
  }

  const submit = async () => {
    if (!scope.projectId) return
    if (!form.name.trim() || !form.code.trim() || !form.package_name.trim()) {
      toast.warning('请填写名称、编码与包名')
      return
    }
    const payload = {
      project_id: scope.projectId,
      name: form.name.trim(),
      code: form.code.trim(),
      platform: form.platform,
      device_id: form.device_id ? Number(form.device_id) : null,
      package_name: form.package_name.trim(),
      event_count: Number(form.event_count) || 1000,
      throttle_ms: Number(form.throttle_ms) || 300,
      seed: form.seed.trim() ? Number(form.seed) : null,
    }
    setSubmitting(true)
    try {
      if (editingId != null) await AppAutoMonkeyAPI.updateTask(editingId, payload)
      else await AppAutoMonkeyAPI.createTask(payload)
      toast.success('已保存')
      setOpen(false)
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSubmitting(false)
    }
  }

  const columns = useMemo<DataColumn<AppMonkeyTask>[]>(
    () => [
      { title: '名称', dataIndex: 'name', ellipsis: true },
      { title: '包名', dataIndex: 'package_name', width: 160, ellipsis: true },
      { title: '事件数', dataIndex: 'event_count', width: 80 },
      {
        title: '状态',
        dataIndex: 'task_status',
        width: 96,
        render: (v: string) => (
          <Tag size="sm" bordered colors={runStatusTone(v)}>{appTaskStatusLabel(v)}</Tag>
        ),
      },
      { title: '进度', dataIndex: 'progress', width: 72, render: (v: number) => `${v}%` },
      {
        ...buildOpColumn(200),
        render: (_: unknown, row) =>
          buildRowActions(row, [
            {
              key: 'start',
              label: '启动',
              onClick: async () => {
                try {
                  await AppAutoMonkeyAPI.start(row.id)
                  toast.success('Monkey 已启动')
                  await load()
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : '启动失败')
                }
              },
            },
            {
              key: 'stop',
              label: '停止',
              onClick: async () => {
                try {
                  await AppAutoMonkeyAPI.stop(row.id)
                  toast.success('Monkey 已停止')
                  await load()
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : '停止失败')
                }
              },
            },
            { key: 'edit', label: '编辑', onClick: () => openEdit(row) },
            {
              key: 'delete',
              label: '删除',
              onClick: () => {
                confirm({
                  title: '删除 Monkey 任务',
                  content: `确定删除「${row.name}」？`,
                  onOk: async () => {
                    await AppAutoMonkeyAPI.deleteTask([row.id])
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
      hint="配置 Monkey 随机事件任务，在真机或模拟器上执行稳定性测试。"
      onRefresh={() => {
        void loadDevices()
        void load()
      }}
      primaryAction={{ label: '新建任务', onClick: openCreate }}
    >
      <AppTableCard>
        <AppTable rowKey="id" loading={loading} columns={columns} dataSource={rows} scroll={{ x: 1000 }} />
      </AppTableCard>

      <Dialog hideFooter open={open} onOpenChange={setOpen}>
        <div className="module-dialog-body">
          <h3 className="text-base font-semibold">{editingId != null ? '编辑任务' : '新建 Monkey 任务'}</h3>
          <FormField name="名称" required>
            <Input value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
          </FormField>
          <FormField name="编码" required>
            <Input value={form.code} onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))} />
          </FormField>
          <FormField name="平台">
            <Select
              value={form.platform}
              onValueChange={(v) => setForm((p) => ({ ...p, platform: v }))}
              items={APP_PLATFORMS.map((p) => ({ id: p.value, label: p.label, value: p.value }))}
            />
          </FormField>
          <FormField name="设备">
            <Select
              placeholder="选择设备"
              value={form.device_id}
              onValueChange={(v) => setForm((p) => ({ ...p, device_id: v }))}
              items={devices.map((d) => ({
                id: String(d.id),
                label: `${d.name} · ${d.udid}`,
                value: String(d.id),
              }))}
            />
          </FormField>
          <FormField name="包名" required>
            <Input value={form.package_name} onChange={(e) => setForm((p) => ({ ...p, package_name: e.target.value }))} />
          </FormField>
          <FormField name="事件">
            <Input value={form.event_count} onChange={(e) => setForm((p) => ({ ...p, event_count: e.target.value }))} />
          </FormField>
          <FormField name="节流(ms)">
            <Input value={form.throttle_ms} onChange={(e) => setForm((p) => ({ ...p, throttle_ms: e.target.value }))} />
          </FormField>
          <FormField name="随机种子（可选）">
            <Input value={form.seed} onChange={(e) => setForm((p) => ({ ...p, seed: e.target.value }))} />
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
