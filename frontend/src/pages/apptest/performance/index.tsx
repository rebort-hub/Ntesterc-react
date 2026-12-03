import { useCallback, useEffect, useMemo, useState } from 'react'
import { AppAutoDeviceAPI, AppAutoPerformanceAPI } from '@/api/apptest'
import AppTableCard from '@/components/core/cards/AppTableCard'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import { AppTable, type DataColumn } from '@/components/core/tables'
import { APP_AUTOMATION_LIST_PAGE_SIZE, APP_PLATFORMS } from '@/api/apptest/constants'
import type { AppAutoDevice, AppAutoPerformance } from '@/api/apptest/types'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { buildOpColumn, buildRowActions } from '@/utils/framework/tableHelpers'
import { AppAutomationPageShell } from '../components/AppAutomationPageShell'
import { useAppAutomationProjectScope } from '../hooks/useAppAutomationProjectScope'
import { appSessionStatusLabel, runStatusTone, unwrapPageItems } from '../utils'

interface PerfForm {
  name: string
  platform: string
  device_id: string | undefined
  package_name: string
  sample_seconds: string
}

const DEFAULT_FORM: PerfForm = {
  name: '',
  platform: 'android',
  device_id: undefined,
  package_name: '',
  sample_seconds: '30',
}

export default function AppAutomationPerformancePage() {
  const scope = useAppAutomationProjectScope()
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState<AppAutoPerformance[]>([])
  const [devices, setDevices] = useState<AppAutoDevice[]>([])
  const [open, setOpen] = useState(false)
  const [metricsOpen, setMetricsOpen] = useState(false)
  const [metricsText, setMetricsText] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState<PerfForm>(DEFAULT_FORM)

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
      const res = await AppAutoPerformanceAPI.listSession({
        project_id: scope.projectId,
        page_no: 1,
        page_size: APP_AUTOMATION_LIST_PAGE_SIZE,
      })
      setRows(unwrapPageItems<AppAutoPerformance>(res))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载性能会话失败')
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

  const openEdit = (row: AppAutoPerformance) => {
    setEditingId(row.id)
    setForm({
      name: row.name,
      platform: row.platform,
      device_id: row.device_id != null ? String(row.device_id) : undefined,
      package_name: row.package_name || '',
      sample_seconds: String(row.sample_seconds),
    })
    setOpen(true)
  }

  const submit = async () => {
    if (!scope.projectId) return
    if (!form.name.trim()) {
      toast.warning('请填写会话名称')
      return
    }
    const payload = {
      project_id: scope.projectId,
      name: form.name.trim(),
      platform: form.platform,
      device_id: form.device_id ? Number(form.device_id) : null,
      package_name: form.package_name.trim() || null,
      sample_seconds: Number(form.sample_seconds) || 30,
    }
    setSubmitting(true)
    try {
      if (editingId != null) await AppAutoPerformanceAPI.updateSession(editingId, payload)
      else await AppAutoPerformanceAPI.createSession(payload)
      toast.success('已保存')
      setOpen(false)
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSubmitting(false)
    }
  }

  const columns = useMemo<DataColumn<AppAutoPerformance>[]>(
    () => [
      { title: '名称', dataIndex: 'name', ellipsis: true },
      { title: '平台', dataIndex: 'platform', width: 96 },
      { title: '包名', dataIndex: 'package_name', ellipsis: true },
      { title: '采样间隔(秒)s)', dataIndex: 'sample_seconds', width: 110 },
      {
        title: '状态',
        dataIndex: 'session_status',
        width: 96,
        render: (v: string) => (
          <Tag size="sm" bordered colors={runStatusTone(v)}>{appSessionStatusLabel(v)}</Tag>
        ),
      },
      {
        ...buildOpColumn(280),
        render: (_: unknown, row) =>
          buildRowActions(row, [
            {
              key: 'start',
              label: '开始',
              onClick: async () => {
                try {
                  await AppAutoPerformanceAPI.start(row.id)
                  toast.success('性能监控已开始')
                  await load()
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : '启动失败')
                }
              },
            },
            {
              key: 'sample',
              label: '采样',
              onClick: async () => {
                try {
                  const res = await AppAutoPerformanceAPI.sample(row.id)
                  const sample = (res as { sample?: unknown })?.sample ?? res
                  toast.success(`采样成功: ${JSON.stringify(sample)}`)
                  await load()
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : '采样失败')
                }
              },
            },
            {
              key: 'stop',
              label: '停止',
              onClick: async () => {
                try {
                  await AppAutoPerformanceAPI.stop(row.id)
                  toast.success('性能监控已停止')
                  await load()
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : '停止失败')
                }
              },
            },
            {
              key: 'metrics',
              label: '指标',
              onClick: () => {
                setMetricsText(row.metrics_json || '暂无指标数据')
                setMetricsOpen(true)
              },
            },
            { key: 'edit', label: '编辑', onClick: () => openEdit(row) },
            {
              key: 'delete',
              label: '删除',
              onClick: () => {
                confirm({
                  title: '删除性能会话',
                  content: `确定删除「${row.name}」？`,
                  onOk: async () => {
                    await AppAutoPerformanceAPI.deleteSession([row.id])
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
      hint="创建性能监控会话，采集 CPU、内存等指标。"
      onRefresh={() => {
        void loadDevices()
        void load()
      }}
      primaryAction={{ label: '新建会话', onClick: openCreate }}
    >
      <AppTableCard>
        <AppTable rowKey="id" loading={loading} columns={columns} dataSource={rows} scroll={{ x: 1100 }} />
      </AppTableCard>

      <Dialog hideFooter open={open} onOpenChange={setOpen}>
        <div className="module-dialog-body">
          <h3 className="text-base font-semibold">{editingId != null ? '编辑会话' : '新建性能会话'}</h3>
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
          <FormField name="包名">
            <Input value={form.package_name} onChange={(e) => setForm((p) => ({ ...p, package_name: e.target.value }))} />
          </FormField>
          <FormField name="采样间隔(秒)">
            <Input value={form.sample_seconds} onChange={(e) => setForm((p) => ({ ...p, sample_seconds: e.target.value }))} />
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

      <Dialog hideFooter open={metricsOpen} onOpenChange={setMetricsOpen}>
        <div className="module-dialog-body">
          <h3 className="text-base font-semibold">性能指标</h3>
          <pre className="app-auto-page__pre">{metricsText}</pre>
          <div className="flex justify-end">
            <DialogClose asChild>
              <Button size="sm" variant="bordered" colors="neutral">关闭</Button>
            </DialogClose>
          </div>
        </div>
      </Dialog>
    </AppAutomationPageShell>
  )
}
