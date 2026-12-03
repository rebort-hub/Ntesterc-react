import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiAutoServiceProfileAPI } from '@/api/apitest'

import { Controller, useForm } from 'react-hook-form'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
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

interface ServiceProfileRow {
  id: number
  name: string
  code?: string
  profile_type: string
  profile_status?: string
  remark?: string | null
}

interface ProfileForm {
  name: string
  profile_type: string
  host: string
  port: string
  username: string
  password: string
  database: string
}

const PROFILE_TYPE_ITEMS = [
  { id: 'mysql', label: 'MySQL', value: 'mysql' },
  { id: 'postgres', label: 'PostgreSQL', value: 'postgres' },
  { id: 'sqlite', label: 'SQLite', value: 'sqlite' },
  { id: 'redis', label: 'Redis', value: 'redis' },
]

const DEFAULT_FORM: ProfileForm = {
  name: '',
  profile_type: 'mysql',
  host: '127.0.0.1',
  port: '3306',
  username: '',
  password: '',
  database: '',
}

function defaultPort(type: string) {
  if (type === 'redis') return '6379'
  if (type === 'postgres') return '5432'
  return '3306'
}

export function ServiceProfilePanel({
  projectId,
  reloadToken,
}: {
  projectId: number
  reloadToken: number
}) {
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState<ServiceProfileRow[]>([])
  const [open, setOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [testingId, setTestingId] = useState<number | null>(null)
  const form = useForm<ProfileForm>({ defaultValues: DEFAULT_FORM })
  const profileType = form.watch('profile_type')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await ApiAutoServiceProfileAPI.listServiceProfile(projectId)
      setRows(unwrapArray<ServiceProfileRow>(res))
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

  const openEdit = useCallback(async (row: ServiceProfileRow) => {
    setEditingId(row.id)
    try {
      const res = (await ApiAutoServiceProfileAPI.detailServiceProfile(row.id)) as {
        name?: string
        profile_type?: string
        connection_config?: Record<string, unknown>
        profile_status?: string
      }
      const cfg = res.connection_config || {}
      const type = res.profile_type || row.profile_type || 'mysql'
      form.reset({
        name: res.name || row.name,
        profile_type: type,
        host: String(cfg.host || '127.0.0.1'),
        port: String(cfg.port ?? defaultPort(type)),
        username: String(cfg.username || ''),
        password: '',
        database:
          type === 'sqlite'
            ? String(cfg.path || ':memory:')
            : type === 'redis'
              ? String(cfg.db ?? 0)
              : String(cfg.database || ''),
      })
      setOpen(true)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载详情失败')
    }
  }, [form])

  const buildConfig = (values: ProfileForm) => {
    if (values.profile_type === 'redis') {
      return {
        profile_type: 'redis',
        host: values.host,
        port: Number(values.port) || 6379,
        password: values.password,
        db: Number(values.database) || 0,
      }
    }
    if (values.profile_type === 'sqlite') {
      return { profile_type: 'sqlite', path: values.database || ':memory:' }
    }
    return {
      profile_type: values.profile_type,
      host: values.host,
      port: Number(values.port) || 3306,
      username: values.username,
      password: values.password,
      database: values.database,
    }
  }

  const submit = form.handleSubmit(async (values) => {
    if (!values.name.trim()) {
      toast.warning('请输入名称')
      return
    }
    setSubmitting(true)
    try {
      const connection_config = buildConfig(values) as Record<string, unknown>
      if (editingId != null && !values.password.trim()) {
        delete connection_config.password
      }
      const payload = {
        project_id: projectId,
        name: values.name.trim(),
        profile_type: values.profile_type,
        connection_config,
        profile_status: 'active',
        remark: null,
      }
      if (editingId != null) {
        await ApiAutoServiceProfileAPI.updateServiceProfile(editingId, payload)
      } else {
        await ApiAutoServiceProfileAPI.createServiceProfile(payload)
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

  const handleTest = useCallback(async (row: ServiceProfileRow) => {
    setTestingId(row.id)
    try {
      const res = await ApiAutoServiceProfileAPI.testServiceProfile(row.id)
      const ok =
        (res as { data?: { ok?: boolean } })?.data?.ok ?? (res as { ok?: boolean })?.ok
      toast.success(ok ? '连接成功' : '连接失败')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '测试失败')
    } finally {
      setTestingId(null)
    }
  }, [])

  const handleDelete = useCallback(
    (row: ServiceProfileRow) => {
      confirm({
        title: '删除服务环境',
        content: `确定删除「${row.name}」？`,
        onOk: async () => {
          try {
            await ApiAutoServiceProfileAPI.deleteServiceProfile([row.id])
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

  const columns = useMemo<DataColumn<ServiceProfileRow>[]>(
    () => [
      { title: '名称', dataIndex: 'name', ellipsis: true },
      { title: '编码', dataIndex: 'code', width: 160, ellipsis: true },
      { title: '类型', dataIndex: 'profile_type', width: 100 },
      {
        title: '状态',
        dataIndex: 'profile_status',
        width: 88,
        render: (v: string) => (
          <Tag size="sm" bordered colors={collectionStatusTone(v)}>
            {collectionStatusLabel(v)}
          </Tag>
        ),
      },
      {
        ...buildOpColumn(160),
        render: (_: unknown, row: ServiceProfileRow) =>
          buildRowActions(row, [
            {
              key: 'test',
              label: testingId === row.id ? '测试中' : '测试',
              onClick: () => void handleTest(row),
            },
            { key: 'edit', label: '编辑', onClick: () => void openEdit(row) },
            { key: 'delete', label: '删除', danger: true, onClick: () => handleDelete(row) },
          ]),
      },
    ],
    [handleDelete, handleTest, openEdit, testingId],
  )

  return (
    <StudioTabPage
      toolbar={
        <>
          <div className="api-auto-page__label">服务环境</div>
          <div className="studio-tab-page__toolbar-actions">
            <Button size="sm" colors="primary" onClick={openCreate}>
              新建服务环境
            </Button>
            <Button size="sm" variant="bordered" colors="neutral" loading={loading} onClick={() => void load()}>
              刷新
            </Button>
          </div>
        </>
      }
      footer={
        <p className="api-crud-tab-foot-hint">
          关键字用例可使用 query_db / exec_redis 引用此处配置（凭据加密存储，响应中不回显）。
        </p>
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
        title={editingId != null ? '编辑服务环境' : '新建服务环境'}
        size="md"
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
              name="profile_type"
              render={({ field }) => (
                <Select
                  size="sm"
                  value={field.value}
                  onValueChange={(v) => {
                    field.onChange(v)
                    form.setValue('port', defaultPort(v))
                  }}
                  items={PROFILE_TYPE_ITEMS}
                  className="w-full"
                />
              )}
            />
          </FormField>
          {profileType !== 'sqlite' ? (
            <>
              <FormField name="主机">
                <Input {...form.register('host')} />
              </FormField>
              <FormField name="端口">
                <Input {...form.register('port')} type="number" />
              </FormField>
            </>
          ) : null}
          {profileType !== 'redis' && profileType !== 'sqlite' ? (
            <FormField name="用户名">
              <Input {...form.register('username')} />
            </FormField>
          ) : null}
          {profileType !== 'sqlite' ? (
            <FormField name="密码">
              <Input
                {...form.register('password')}
                type="password"
                placeholder={editingId != null ? '留空表示不修改密码' : ''}
              />
            </FormField>
          ) : null}
          <FormField
            name={
              profileType === 'redis' ? 'DB 编号' : profileType === 'sqlite' ? '文件路径' : '数据库'
            }
          >
            <Input {...form.register('database')} />
          </FormField>
        </form>
      </Dialog>
    </StudioTabPage>
  )
}
