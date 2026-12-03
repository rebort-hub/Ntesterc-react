import { useCallback, useEffect, useMemo, useState } from 'react'
import { AppAutoElementStrategyAPI } from '@/api/apptest'
import AppTableCard from '@/components/core/cards/AppTableCard'
import { ToolbarButton } from '@/components/core/toolbar'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import { AppTable, type DataColumn } from '@/components/core/tables'
import { APP_AUTOMATION_LIST_PAGE_SIZE, APP_PLATFORMS } from '@/api/apptest/constants'
import type { AppAutoElementStrategy } from '@/api/apptest/types'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { buildOpColumn, buildRowActions } from '@/utils/framework/tableHelpers'
import type { useAppAutomationProjectScope } from '../../hooks/useAppAutomationProjectScope'
import { appStrategyStatusLabel, runStatusTone, unwrapPageItems } from '../../utils'

const LOCATOR_TYPES = [
  { value: 'xpath', label: 'XPath' },
  { value: 'id', label: 'Resource ID' },
  { value: 'accessibility_id', label: 'Accessibility ID' },
  { value: 'class_name', label: 'Class Name' },
  { value: 'text', label: 'Text' },
]

interface StrategyForm {
  name: string
  code: string
  platform: string
  page_name: string
  locator_type: string
  locator_value: string
  timeout_ms: string
  strategy_status: string
}

const DEFAULT_FORM: StrategyForm = {
  name: '',
  code: '',
  platform: 'android',
  page_name: '',
  locator_type: 'xpath',
  locator_value: '',
  timeout_ms: '5000',
  strategy_status: 'active',
}

type Scope = ReturnType<typeof useAppAutomationProjectScope>

interface ElementLibraryTabProps {
  scope: Scope
  reloadToken: number
}

export function ElementLibraryTab({ scope, reloadToken }: ElementLibraryTabProps) {
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState<AppAutoElementStrategy[]>([])
  const [open, setOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState<StrategyForm>(DEFAULT_FORM)

  const load = useCallback(async () => {
    if (!scope.projectId) {
      setRows([])
      return
    }
    setLoading(true)
    try {
      const res = await AppAutoElementStrategyAPI.listStrategy({
        project_id: scope.projectId,
        page_no: 1,
        page_size: APP_AUTOMATION_LIST_PAGE_SIZE,
      })
      setRows(unwrapPageItems<AppAutoElementStrategy>(res))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载元素库失败')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [scope.projectId])

  useEffect(() => {
    void load()
  }, [load, reloadToken])

  const openCreate = () => {
    setEditingId(null)
    setForm(DEFAULT_FORM)
    setOpen(true)
  }

  const openEdit = (row: AppAutoElementStrategy) => {
    setEditingId(row.id)
    setForm({
      name: row.name,
      code: row.code,
      platform: row.platform,
      page_name: row.page_name || '',
      locator_type: row.locator_type,
      locator_value: row.locator_value || '',
      timeout_ms: String(row.timeout_ms),
      strategy_status: row.strategy_status,
    })
    setOpen(true)
  }

  const submit = async () => {
    if (!scope.projectId) return
    if (!form.name.trim() || !form.code.trim()) {
      toast.warning('请填写名称与编码')
      return
    }
    const payload = {
      project_id: scope.projectId,
      name: form.name.trim(),
      code: form.code.trim(),
      platform: form.platform,
      page_name: form.page_name.trim() || null,
      locator_type: form.locator_type,
      locator_value: form.locator_value.trim() || null,
      timeout_ms: Number(form.timeout_ms) || 5000,
      strategy_status: form.strategy_status,
    }
    setSubmitting(true)
    try {
      if (editingId != null) await AppAutoElementStrategyAPI.updateStrategy(editingId, payload)
      else await AppAutoElementStrategyAPI.createStrategy(payload)
      toast.success('已保存')
      setOpen(false)
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSubmitting(false)
    }
  }

  const columns = useMemo<DataColumn<AppAutoElementStrategy>[]>(
    () => [
      { title: '名称', dataIndex: 'name', ellipsis: true },
      { title: '页面', dataIndex: 'page_name', width: 120, ellipsis: true },
      { title: '定位类型', dataIndex: 'locator_type', width: 120 },
      { title: '定位值', dataIndex: 'locator_value', ellipsis: true },
      { title: '超时(ms)', dataIndex: 'timeout_ms', width: 88 },
      {
        title: '状态',
        dataIndex: 'strategy_status',
        width: 96,
        render: (v: string) => (
          <Tag size="sm" bordered colors={runStatusTone(v)}>{appStrategyStatusLabel(v)}</Tag>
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
                  title: '删除元素',
                  content: `确定删除「${row.name}」？`,
                  onOk: async () => {
                    await AppAutoElementStrategyAPI.deleteStrategy([row.id])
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

  if (!scope.projectId) {
    return <div className="content-card p-6 text-description">请先选择 APP 自动化项目</div>
  }

  return (
    <div className="app-auto-tab-panel">
      <div className="app-case-manage__filter-bar">
        <ToolbarButton action="create" onClick={openCreate}>
          新建元素
        </ToolbarButton>
      </div>
      <AppTableCard className="app-case-manage__table-card">
        <p className="app-auto-tab-panel__tip mb-3">
          维护 APP 元素定位策略，供编排步骤引用；后续将支持设备镜像拾取与 UI 树采集。
        </p>
        <AppTable rowKey="id" loading={loading} columns={columns} dataSource={rows} scroll={{ x: 1000 }} />
      </AppTableCard>

      <Dialog hideFooter open={open} onOpenChange={setOpen}>
        <div className="module-dialog-body">
          <h3 className="text-base font-semibold">{editingId != null ? '编辑元素' : '新建元素'}</h3>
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
          <FormField name="页面名">
            <Input value={form.page_name} onChange={(e) => setForm((p) => ({ ...p, page_name: e.target.value }))} />
          </FormField>
          <FormField name="定位类型">
            <Select
              value={form.locator_type}
              onValueChange={(v) => setForm((p) => ({ ...p, locator_type: v }))}
              items={LOCATOR_TYPES.map((t) => ({ id: t.value, label: t.label, value: t.value }))}
            />
          </FormField>
          <FormField name="定位值">
            <Input value={form.locator_value} onChange={(e) => setForm((p) => ({ ...p, locator_value: e.target.value }))} />
          </FormField>
          <FormField name="超时(ms)">
            <Input value={form.timeout_ms} onChange={(e) => setForm((p) => ({ ...p, timeout_ms: e.target.value }))} />
          </FormField>
          <FormField name="状态">
            <Select
              value={form.strategy_status}
              onValueChange={(v) => setForm((p) => ({ ...p, strategy_status: v }))}
              items={[
                { id: 'active', label: '启用', value: 'active' },
                { id: 'disabled', label: '禁用', value: 'disabled' },
              ]}
            />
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
    </div>
  )
}
