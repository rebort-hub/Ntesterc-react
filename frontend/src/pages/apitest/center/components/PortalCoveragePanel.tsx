import { useCallback, useEffect, useMemo, useState } from 'react'import { ApiAutoPortalCoverageAPI } from '@/api/apitest'

import { Controller, useForm } from 'react-hook-form'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import Select from '@ntestercui/Select'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import { AppTable, type DataColumn } from '@/components/core/tables'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { buildOpColumn, buildRowActions } from '@/utils/framework/tableHelpers'
import { formatIsoDateTime } from '../../utils/runDisplay'
import { unwrapArray } from '../../utils'
import { FsRunsPage } from './WorkbenchShell'

interface PortalRow {
  id: number
  name: string
  portal_url: string
  portal_type: string
  summary?: Record<string, unknown>
  last_sync_at?: string
  remark?: string
}

interface PortalForm {
  name: string
  portal_url: string
  portal_type: string
  remark: string
}

const DEFAULT_FORM: PortalForm = {
  name: '',
  portal_url: '',
  portal_type: 'jacoco',
  remark: '',
}

const PORTAL_TYPE_ITEMS = [
  { id: 'jacoco', label: 'JaCoCo', value: 'jacoco' },
  { id: 'sonar', label: 'SonarQube', value: 'sonar' },
  { id: 'custom', label: '自定义 JSON', value: 'custom' },
]

export function PortalCoveragePanel({
  projectId,
  reloadToken,
}: {
  projectId: number
  reloadToken: number
}) {
  const [loading, setLoading] = useState(false)
  const [syncingId, setSyncingId] = useState<number | null>(null)
  const [rows, setRows] = useState<PortalRow[]>([])
  const [listPage, setListPage] = useState(1)
  const [listPageSize, setListPageSize] = useState(10)
  const [createOpen, setCreateOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const createForm = useForm<PortalForm>({ defaultValues: DEFAULT_FORM })
  const editForm = useForm<PortalForm>({ defaultValues: DEFAULT_FORM })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await ApiAutoPortalCoverageAPI.listPortalCoverage({ project_id: projectId })
      setRows(unwrapArray<PortalRow>(res))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载失败')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    setListPage(1)
    void load()
  }, [load, projectId, reloadToken])

  const pagedRows = useMemo(() => {
    const start = (listPage - 1) * listPageSize
    return rows.slice(start, start + listPageSize)
  }, [listPage, listPageSize, rows])

  const openCreate = () => {
    createForm.reset(DEFAULT_FORM)
    setCreateOpen(true)
  }

  const openEdit = useCallback((row: PortalRow) => {
    setEditingId(row.id)
    editForm.reset({
      name: row.name,
      portal_url: row.portal_url,
      portal_type: row.portal_type || 'jacoco',
      remark: row.remark || '',
    })
    setEditOpen(true)
  }, [editForm])

  const submitCreate = createForm.handleSubmit(async (values) => {
    if (!values.name.trim() || !values.portal_url.trim()) {
      toast.warning('请填写名称与 Portal 地址')
      return
    }
    setSubmitting(true)
    try {
      await ApiAutoPortalCoverageAPI.createPortalCoverage({
        project_id: projectId,
        name: values.name.trim(),
        portal_url: values.portal_url.trim(),
        portal_type: values.portal_type,
        coverage_config: { metrics_path: '/api/coverage/summary' },
        remark: values.remark.trim() || undefined,
      })
      setCreateOpen(false)
      toast.success('已创建')
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '创建失败')
    } finally {
      setSubmitting(false)
    }
  })

  const submitEdit = editForm.handleSubmit(async (values) => {
    if (!editingId || !values.name.trim() || !values.portal_url.trim()) {
      toast.warning('请填写名称与 Portal 地址')
      return
    }
    setSubmitting(true)
    try {
      await ApiAutoPortalCoverageAPI.updatePortalCoverage(editingId, {
        project_id: projectId,
        name: values.name.trim(),
        portal_url: values.portal_url.trim(),
        portal_type: values.portal_type,
        remark: values.remark.trim() || undefined,
      })
      setEditOpen(false)
      toast.success('已更新')
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '更新失败')
    } finally {
      setSubmitting(false)
    }
  })

  const handleSync = useCallback(
    async (row: PortalRow) => {
      if (syncingId != null) return
      setSyncingId(row.id)
      try {
        await ApiAutoPortalCoverageAPI.syncPortalCoverage(row.id)
        toast.success('同步成功')
        await load()
      } catch (error) {
        toast.error(error instanceof Error ? error.message : '同步失败')
      } finally {
        setSyncingId(null)
      }
    },
    [load, syncingId],
  )

  const handleDelete = useCallback(
    (row: PortalRow) => {
      confirm({
        title: '删除报告',
        content: `确定删除「${row.name}」？`,
        onOk: async () => {
          try {
            await ApiAutoPortalCoverageAPI.deletePortalCoverage([row.id])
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

  const columns = useMemo<DataColumn<PortalRow>[]>(
    () => [
      { title: '名称', dataIndex: 'name', ellipsis: true },
      { title: 'Portal URL', dataIndex: 'portal_url', ellipsis: true },
      { title: '类型', dataIndex: 'portal_type', width: 96 },
      {
        title: '行覆盖率',
        width: 100,
        render: (_: unknown, row: PortalRow) => {
          const rate = row.summary?.line_rate_pct ?? row.summary?.coverage_pct
          return rate != null ? `${rate}%` : '—'
        },
      },
      {
        title: '最近同步',
        dataIndex: 'last_sync_at',
        width: 168,
        render: (v: string) => formatIsoDateTime(v),
      },
      {
        ...buildOpColumn(132),
        render: (_: unknown, row: PortalRow) =>
          buildRowActions(row, [
            {
              key: 'sync',
              label: syncingId === row.id ? '同步中' : '同步',
              onClick: () => void handleSync(row),
            },
            { key: 'edit', label: '编辑', onClick: () => openEdit(row) },
            { key: 'delete', label: '删除', danger: true, onClick: () => handleDelete(row) },
          ]),
      },
    ],
    [handleDelete, handleSync, openEdit, syncingId],
  )

  const portalFormFields = (form: typeof createForm) => (
    <>
      <FormField name="名称" required>
        <Input {...form.register('name', { required: true })} />
      </FormField>
      <FormField name="Portal URL" required>
        <Input
          {...form.register('portal_url', { required: true })}
          placeholder="http://portal.example.com"
        />
      </FormField>
      <FormField name="类型">
        <Controller
          control={form.control}
          name="portal_type"
          render={({ field }) => (
            <Select
              size="sm"
              value={field.value}
              onValueChange={field.onChange}
              items={PORTAL_TYPE_ITEMS}
              className="w-full"
            />
          )}
        />
      </FormField>
      <FormField name="备注">
        <Textarea {...form.register('remark')} rows={2} />
      </FormField>
    </>
  )

  return (
    <FsRunsPage
      toolbar={
        <>
          <div className="api-auto-page__label">WebPortal 源码覆盖率</div>
          <div className="studio-tab-page__toolbar-actions">
            <Button size="sm" variant="bordered" colors="neutral" loading={loading} onClick={() => void load()}>
              刷新
            </Button>
            <Button size="sm" colors="primary" onClick={openCreate}>
              新建报告
            </Button>
          </div>
        </>
      }
      hint="配置 JaCoCo / Sonar / 自定义 Portal 地址，点击同步拉取覆盖率摘要（默认 GET metrics_path）。"
    >
      <AppTable
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={pagedRows}
        scroll={{ x: 920, y: 520 }}
        pagination={{ current: listPage, pageSize: listPageSize, total: rows.length }}
        onPageChange={({ current, pageSize }) => {
          setListPage(current)
          setListPageSize(pageSize)
        }}
      />

      <Dialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="新建覆盖率报告"
        size="md"
        footer={
          <div className="flex justify-end gap-3 px-3.5 pt-4">
            <DialogClose>
              <Button variant="bordered" colors="neutral">
                取消
              </Button>
            </DialogClose>
            <Button colors="primary" loading={submitting} onClick={() => void submitCreate()}>
              确定
            </Button>
          </div>
        }
      >
        <form className="api-workbench__form" onSubmit={(e) => void submitCreate(e)}>
          {portalFormFields(createForm)}
        </form>
      </Dialog>

      <Dialog
        open={editOpen}
        onOpenChange={setEditOpen}
        title="编辑覆盖率报告"
        size="md"
        footer={
          <div className="flex justify-end gap-3 px-3.5 pt-4">
            <DialogClose>
              <Button variant="bordered" colors="neutral">
                取消
              </Button>
            </DialogClose>
            <Button colors="primary" loading={submitting} onClick={() => void submitEdit()}>
              保存
            </Button>
          </div>
        }
      >
        <form className="api-workbench__form" onSubmit={(e) => void submitEdit(e)}>
          {portalFormFields(editForm)}
        </form>
      </Dialog>
    </FsRunsPage>
  )
}
