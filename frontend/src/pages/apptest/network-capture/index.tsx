import { useCallback, useEffect, useMemo, useState } from 'react'
import { AppAutoDeviceAPI, AppAutoNetworkCaptureAPI } from '@/api/apptest'
import AppTableCard from '@/components/core/cards/AppTableCard'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import { AppTable, type DataColumn } from '@/components/core/tables'
import { APP_AUTOMATION_LIST_PAGE_SIZE, APP_PLATFORMS } from '@/api/apptest/constants'
import type { AppAutoDevice, AppAutoNetworkCapture } from '@/api/apptest/types'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { buildOpColumn, buildRowActions } from '@/utils/framework/tableHelpers'
import { AppAutomationPageShell } from '../components/AppAutomationPageShell'
import { useAppAutomationProjectScope } from '../hooks/useAppAutomationProjectScope'
import { appSessionStatusLabel, runStatusTone, unwrapPageItems } from '../utils'

interface CaptureForm {
  name: string
  platform: string
  device_id: string | undefined
  package_name: string
  filter_host: string
}

const DEFAULT_FORM: CaptureForm = {
  name: '',
  platform: 'android',
  device_id: undefined,
  package_name: '',
  filter_host: '',
}

export default function AppAutomationNetworkCapturePage() {
  const scope = useAppAutomationProjectScope()
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState<AppAutoNetworkCapture[]>([])
  const [devices, setDevices] = useState<AppAutoDevice[]>([])
  const [open, setOpen] = useState(false)
  const [summaryOpen, setSummaryOpen] = useState(false)
  const [summaryText, setSummaryText] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState<CaptureForm>(DEFAULT_FORM)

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
      const res = await AppAutoNetworkCaptureAPI.listSession({
        project_id: scope.projectId,
        page_no: 1,
        page_size: APP_AUTOMATION_LIST_PAGE_SIZE,
      })
      setRows(unwrapPageItems<AppAutoNetworkCapture>(res))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载抓包会话失败')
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

  const openEdit = (row: AppAutoNetworkCapture) => {
    setEditingId(row.id)
    setForm({
      name: row.name,
      platform: row.platform,
      device_id: row.device_id != null ? String(row.device_id) : undefined,
      package_name: row.package_name || '',
      filter_host: row.filter_host || '',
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
      filter_host: form.filter_host.trim() || null,
    }
    setSubmitting(true)
    try {
      if (editingId != null) await AppAutoNetworkCaptureAPI.updateSession(editingId, payload)
      else await AppAutoNetworkCaptureAPI.createSession(payload)
      toast.success('已保存')
      setOpen(false)
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSubmitting(false)
    }
  }

  const columns = useMemo<DataColumn<AppAutoNetworkCapture>[]>(
    () => [
      { title: '名称', dataIndex: 'name', ellipsis: true },
      { title: '平台', dataIndex: 'platform', width: 96 },
      { title: 'Host过滤', dataIndex: 'filter_host', ellipsis: true },
      { title: '命中数', dataIndex: 'request_count', width: 80 },
      {
        title: '状态',
        dataIndex: 'capture_status',
        width: 96,
        render: (v: string) => (
          <Tag size="sm" bordered colors={runStatusTone(v)}>{appSessionStatusLabel(v)}</Tag>
        ),
      },
      {
        ...buildOpColumn(220),
        render: (_: unknown, row) =>
          buildRowActions(row, [
            {
              key: 'start',
              label: '开始',
              onClick: async () => {
                try {
                  await AppAutoNetworkCaptureAPI.start(row.id)
                  toast.success('抓包已开始')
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
                  await AppAutoNetworkCaptureAPI.stop(row.id)
                  toast.success('抓包已停止')
                  await load()
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : '停止失败')
                }
              },
            },
            {
              key: 'summary',
              label: '摘要',
              onClick: () => {
                setSummaryText(row.summary_json || '暂无抓包摘要')
                setSummaryOpen(true)
              },
            },
            { key: 'edit', label: '编辑', onClick: () => openEdit(row) },
            {
              key: 'delete',
              label: '删除',
              onClick: () => {
                confirm({
                  title: '删除抓包会话',
                  content: `确定删除「${row.name}」？`,
                  onOk: async () => {
                    await AppAutoNetworkCaptureAPI.deleteSession([row.id])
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
      hint="在设备上抓取网络请求，支持 Host 过滤。"
      onRefresh={() => {
        void loadDevices()
        void load()
      }}
      primaryAction={{ label: '新建会话', onClick: openCreate }}
    >
      <AppTableCard>
        <AppTable rowKey="id" loading={loading} columns={columns} dataSource={rows} scroll={{ x: 1000 }} />
      </AppTableCard>

      <Dialog hideFooter open={open} onOpenChange={setOpen}>
        <div className="module-dialog-body">
          <h3 className="text-base font-semibold">{editingId != null ? '编辑会话' : '新建抓包会话'}</h3>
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
          <FormField name="Host 过滤">
            <Input value={form.filter_host} onChange={(e) => setForm((p) => ({ ...p, filter_host: e.target.value }))} />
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

      <Dialog hideFooter open={summaryOpen} onOpenChange={setSummaryOpen}>
        <div className="module-dialog-body">
          <h3 className="text-base font-semibold">抓包摘要</h3>
          <pre className="app-auto-page__pre">{summaryText}</pre>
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
