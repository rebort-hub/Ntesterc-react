import { useCallback, useEffect, useMemo, useState } from 'react'import { ApiAutoRunCoordinatorAPI, ApiAutoWorkerNodeAPI } from '@/api/apitest'

import { Controller, useForm } from 'react-hook-form'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import Select from '@ntestercui/Select'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import Tag from '@ntestercui/Tag'
import FormField from '@/components/business/FormField'
import { AppTable, type DataColumn } from '@/components/core/tables'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { buildOpColumn, buildRowActions } from '@/utils/framework/tableHelpers'
import { unwrapArray } from '../../utils'
import { FsRunsPage } from './WorkbenchShell'

interface WorkerNodeRow {
  id: number
  name: string
  base_url: string
  node_token?: string
  node_role: string
  node_status: string
  capacity: number
  is_online?: boolean
  last_heartbeat_at?: string
  remark?: string
}

interface CoordinatorStatus {
  queue?: { pending_unassigned?: number; running?: number }
  online_slaves?: number
  available_slots?: number
  nodes?: Array<{
    node_id: number
    name: string
    active_jobs: number
    capacity: number
    available_slots: number
    is_online?: boolean
  }>
}

interface NodeForm {
  name: string
  base_url: string
  node_role: string
  capacity: string
  remark: string
}

const DEFAULT_FORM: NodeForm = {
  name: '',
  base_url: '',
  node_role: 'slave',
  capacity: '10',
  remark: '',
}

const ROLE_ITEMS = [
  { id: 'slave', label: 'Slave', value: 'slave' },
  { id: 'master', label: 'Master', value: 'master' },
]

export function DistributedPanel({
  projectId,
  reloadToken,
}: {
  projectId: number
  reloadToken: number
}) {
  const [loading, setLoading] = useState(false)
  const [recovering, setRecovering] = useState(false)
  const [rows, setRows] = useState<WorkerNodeRow[]>([])
  const [coordinator, setCoordinator] = useState<CoordinatorStatus | null>(null)
  const [listPage, setListPage] = useState(1)
  const [listPageSize, setListPageSize] = useState(10)
  const [createOpen, setCreateOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const createForm = useForm<NodeForm>({ defaultValues: DEFAULT_FORM })
  const editForm = useForm<NodeForm>({ defaultValues: DEFAULT_FORM })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [res, coordRes] = await Promise.all([
        ApiAutoWorkerNodeAPI.listWorkerNode({ project_id: projectId }),
        ApiAutoRunCoordinatorAPI.coordinatorStatus(projectId).catch(() => null),
      ])
      setRows(unwrapArray<WorkerNodeRow>(res))
      const coordData =
        (coordRes as { data?: CoordinatorStatus })?.data ?? (coordRes as CoordinatorStatus | null)
      setCoordinator(coordData && typeof coordData === 'object' ? coordData : null)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载失败')
      setRows([])
      setCoordinator(null)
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

  const openEdit = useCallback((row: WorkerNodeRow) => {
    setEditingId(row.id)
    editForm.reset({
      name: row.name,
      base_url: row.base_url,
      node_role: row.node_role || 'slave',
      capacity: String(row.capacity ?? 10),
      remark: row.remark || '',
    })
    setEditOpen(true)
  }, [editForm])

  const submitCreate = createForm.handleSubmit(async (values) => {
    if (!values.name.trim() || !values.base_url.trim()) {
      toast.warning('请填写名称与基址')
      return
    }
    setSubmitting(true)
    try {
      const res = (await ApiAutoWorkerNodeAPI.createWorkerNode({
        project_id: projectId,
        name: values.name.trim(),
        base_url: values.base_url.trim(),
        node_role: values.node_role,
        capacity: Number(values.capacity) || 10,
        remark: values.remark.trim() || undefined,
      })) as { node_token?: string; data?: { node_token?: string } }
      const token = res?.node_token || res?.data?.node_token
      setCreateOpen(false)
      toast.success(token ? `已创建，Token: ${token}` : '已创建')
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '创建失败')
    } finally {
      setSubmitting(false)
    }
  })

  const submitEdit = editForm.handleSubmit(async (values) => {
    if (!editingId || !values.name.trim() || !values.base_url.trim()) {
      toast.warning('请填写名称与基址')
      return
    }
    setSubmitting(true)
    try {
      await ApiAutoWorkerNodeAPI.updateWorkerNode(editingId, {
        project_id: projectId,
        name: values.name.trim(),
        base_url: values.base_url.trim(),
        node_role: values.node_role,
        capacity: Number(values.capacity) || 10,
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

  const handleHeartbeat = useCallback(
    async (row: WorkerNodeRow) => {
      if (!row.node_token) {
        toast.warning('节点缺少 Token')
        return
      }
      try {
        await ApiAutoWorkerNodeAPI.heartbeatWorkerNode({
          project_id: projectId,
          node_token: row.node_token,
        })
        toast.success('心跳成功')
        await load()
      } catch (error) {
        toast.error(error instanceof Error ? error.message : '心跳失败')
      }
    },
    [load, projectId],
  )

  const handleDelete = useCallback(
    (row: WorkerNodeRow) => {
      confirm({
        title: '删除节点',
        content: `确定删除「${row.name}」？`,
        onOk: async () => {
          try {
            await ApiAutoWorkerNodeAPI.deleteWorkerNode([row.id])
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

  const handleRecoverStale = useCallback(async () => {
    setRecovering(true)
    try {
      await ApiAutoRunCoordinatorAPI.coordinatorRecoverStale({ project_id: projectId, stale_minutes: 30 })
      toast.success('已回收离线节点上的作业分配')
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '回收失败')
    } finally {
      setRecovering(false)
    }
  }, [load, projectId])

  const columns = useMemo<DataColumn<WorkerNodeRow>[]>(
    () => [
      { title: '名称', dataIndex: 'name', ellipsis: true },
      { title: '基址', dataIndex: 'base_url', ellipsis: true },
      { title: '角色', dataIndex: 'node_role', width: 80 },
      {
        title: '状态',
        width: 96,
        render: (_: unknown, row: WorkerNodeRow) => (
          <Tag size="sm" bordered colors={row.is_online ? 'success' : 'neutral'}>
            {row.is_online ? '在线' : row.node_status || '离线'}
          </Tag>
        ),
      },
      { title: '并发', dataIndex: 'capacity', width: 72 },
      {
        ...buildOpColumn(132),
        render: (_: unknown, row: WorkerNodeRow) =>
          buildRowActions(row, [
            { key: 'heartbeat', label: '心跳', onClick: () => void handleHeartbeat(row) },
            { key: 'edit', label: '编辑', onClick: () => openEdit(row) },
            { key: 'delete', label: '删除', danger: true, onClick: () => handleDelete(row) },
          ]),
      },
    ],
    [handleDelete, handleHeartbeat, openEdit],
  )

  const nodeFormFields = (form: typeof createForm) => (
    <>
      <FormField name="节点名称" required>
        <Input {...form.register('name', { required: true })} />
      </FormField>
      <FormField name="API 基址" required>
        <Input
          {...form.register('base_url', { required: true })}
          placeholder="http://slave-host:8000"
        />
      </FormField>
      <FormField name="角色">
        <Controller
          control={form.control}
          name="node_role"
          render={({ field }) => (
            <Select
              size="sm"
              value={field.value}
              onValueChange={field.onChange}
              items={ROLE_ITEMS}
              className="w-full"
            />
          )}
        />
      </FormField>
      <FormField name="最大并发">
        <Input {...form.register('capacity')} type="number" min={1} max={500} />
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
          <div className="api-auto-page__label">分布式执行节点 (Master-Slave)</div>
          <div className="studio-tab-page__toolbar-actions">
            <Button size="sm" variant="bordered" colors="neutral" loading={loading} onClick={() => void load()}>
              刷新
            </Button>
            <Button size="sm" colors="primary" onClick={openCreate}>
              注册 Slave
            </Button>
          </div>
        </>
      }
      hint={
        <>
          RunCoordinator 负责作业队列与负载均衡：推送模式按最低负载选 Slave；Slave 也可通过{' '}
          <code>POST /run-coordinator/pull-job</code> 主动拉取。取消请求会传播到执行节点。
        </>
      }
    >
      {coordinator ? (
        <div className="api-dist-coordinator-bar">
          <Tag size="sm" bordered colors="secondary">
            待分配 {coordinator.queue?.pending_unassigned ?? 0}
          </Tag>
          <Tag size="sm" bordered colors="warning">
            运行中 {coordinator.queue?.running ?? 0}
          </Tag>
          <Tag size="sm" bordered colors="success">
            在线 Slave {coordinator.online_slaves ?? 0}
          </Tag>
          <Tag size="sm" bordered colors="neutral">
            可用槽位 {coordinator.available_slots ?? 0}
          </Tag>
          <Button
            size="sm"
            variant="bordered"
            colors="neutral"
            loading={recovering}
            onClick={() => void handleRecoverStale()}
          >
            回收离线作业
          </Button>
        </div>
      ) : null}

      <AppTable
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={pagedRows}
        scroll={{ x: 880, y: 520 }}
        pagination={{ current: listPage, pageSize: listPageSize, total: rows.length }}
        onPageChange={({ current, pageSize }) => {
          setListPage(current)
          setListPageSize(pageSize)
        }}
      />

      <Dialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="注册 Slave 节点"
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
          {nodeFormFields(createForm)}
        </form>
      </Dialog>

      <Dialog
        open={editOpen}
        onOpenChange={setEditOpen}
        title="编辑节点"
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
          {nodeFormFields(editForm)}
        </form>
      </Dialog>
    </FsRunsPage>
  )
}
