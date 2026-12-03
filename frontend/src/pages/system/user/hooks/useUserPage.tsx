import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import { Radio, RadioGroup } from '@ntestercui/RadioGroup'
import FormField from '@/components/business/FormField'
import MultiSelect from '@/components/business/MultiSelect'
import TreeSelect from '@/components/business/TreeSelect'
import SearchBar from '@/components/core/SearchBar'
import { StatusTag } from '@/components/core/StatusTag'
import { Avatar } from '@/components/ntestercui/Avatar'
import UserAvatarUpload from '@/components/user/UserAvatarUpload'
import { confirm } from '@/utils/core/modal'
import { resolveUserAvatar } from '@/utils/modules/system/userAvatar'
import { GENDER_OPTIONS } from '@/constants/systemManage'
import { listDeptTreeApi } from '@/api/system/dept'
import { listPositionApi } from '@/api/system/position'
import { listRoleApi } from '@/api/system/role'
import {
  batchUserApi,
  createUserApi,
  deleteUserApi,
  getUserDetailApi,
  listUserApi,
  resetUserPasswordApi,
  updateUserApi,
} from '@/api/system/user'
import { toPanelTreeData } from '@/utils/core/tree'
import normalizePageResult from '@/utils/core/pagination'
import toast from '@/utils/core/toast'
import { useCrudModal } from '@/hooks/useCrudModal'
import useFlatCrudPage from '@/hooks/useFlatCrudPage'
import { buildIndexColumn, buildOpColumn, renderStatusTag } from '@/utils/framework/tableHelpers'
import { mailRegex } from '@/utils/core/regexp'

const requireNonEmptyArray = (message: string) => (value: unknown) =>
  Array.isArray(value) && value.length > 0 ? true : message

const DEFAULT_FORM = {
  username: '',
  name: '',
  password: '',
  avatar: '',
  dept_id: '' as string | number | '',
  role_ids: [] as Array<string | number>,
  position_ids: [] as Array<string | number>,
  gender: '1',
  mobile: '',
  email: '',
  status: '0',
  description: '',
}

const genderItems = GENDER_OPTIONS.map((o) => ({
  id: String(o.value),
  label: o.label,
  value: String(o.value),
}))

function warnSuperuser() {
  toast.warning('超级管理员不可操作')
}

function joinEntityNames(items: Array<{ name: string }> = []) {
  if (!items?.length) return '-'
  const names = items.map((item) => item.name).filter(Boolean)
  return names.length ? names.join('、') : '-'
}

export function useUserPage() {
  const handlersRef = useRef<any>({})
  const [deptTree, setDeptTree] = useState<any[]>([])
  const [deptFilterId, setDeptFilterId] = useState<number | null>(null)
  const [roleOptions, setRoleOptions] = useState<Array<{ label: string; value: number }>>([])
  const [positionOptions, setPositionOptions] = useState<Array<{ label: string; value: number }>>([])
  const searchForm = useForm({
    defaultValues: { username: '', name: '', mobile: '', status: '' },
  })

  useEffect(() => {
    listDeptTreeApi()
      .then((res: any) => setDeptTree(Array.isArray(res) ? res : []))
      .catch(() => {})
    listRoleApi({ page_no: 1, page_size: 100 })
      .then((res: any) =>
        setRoleOptions(
          normalizePageResult(res, { page: 1, pageSize: 100 }).items.map((r: any) => ({
            label: r.name,
            value: r.id,
          })),
        ),
      )
      .catch(() => {})
    listPositionApi({ page_no: 1, page_size: 100 })
      .then((res: any) =>
        setPositionOptions(
          normalizePageResult(res, { page: 1, pageSize: 100 }).items.map((p: any) => ({
            label: p.name,
            value: p.id,
          })),
        ),
      )
      .catch(() => {})
  }, [])

  const deptFormNodes = useMemo(() => toPanelTreeData(deptTree), [deptTree])
  const deptPanelNodes = useMemo(
    () => [{ id: 'all', label: '全部', children: toPanelTreeData(deptTree) }],
    [deptTree],
  )

  const listApi = useCallback(
    (params: any) => listUserApi({ ...params, dept_id: deptFilterId ?? params.dept_id }),
    [deptFilterId],
  )

  const crud = useFlatCrudPage({
    listApi,
    deleteApi: deleteUserApi,
    patchStatusApi: batchUserApi,
    scrollX: 2120,
    buildColumns: ({ buildRowActions, pagination }) => [
      buildIndexColumn(pagination),
      {
        title: '头像',
        dataIndex: 'avatar',
        width: 72,
        render: (avatar: string, row: any) => (
          <Avatar size="sm" className="shrink-0" src={resolveUserAvatar(avatar)} fallback={row.name?.charAt(0) || row.username?.charAt(0)} />
        ),
      },
      { title: '用户名', dataIndex: 'username', width: 120 },
      { title: '姓名', dataIndex: 'name', width: 100 },
      {
        title: '部门',
        dataIndex: 'dept',
        width: 120,
        ellipsis: true,
        render: (_: any, row: any) => row.dept?.name || row.dept_name || '-',
      },
      {
        title: '角色',
        dataIndex: 'roles',
        width: 140,
        ellipsis: true,
        render: (_: any, row: any) => joinEntityNames(row.roles),
      },
      {
        title: '岗位',
        dataIndex: 'positions',
        width: 140,
        ellipsis: true,
        render: (_: any, row: any) => joinEntityNames(row.positions),
      },
      { title: '手机号', dataIndex: 'mobile', width: 130 },
      { title: '邮箱', dataIndex: 'email', width: 180, ellipsis: true },
      { title: '状态', dataIndex: 'status', width: 88, render: renderStatusTag },
      { title: '创建时间', dataIndex: 'created_time', width: 168 },
      {
        ...buildOpColumn(260),
        render: (_: any, row: any) =>
          buildRowActions(row, [
            { key: 'resetPwd', label: '重置密码', onClick: () => handlersRef.current.handleResetPassword?.(row) },
            { key: 'detail', label: '详情', onClick: () => handlersRef.current.openDetail?.(row) },
            { key: 'edit', label: '编辑', onClick: () => handlersRef.current.openEdit?.(row) },
            { key: 'delete', label: '删除', danger: true, onClick: () => handlersRef.current.handleDelete?.(row) },
          ]),
      },
    ],
  })

  useEffect(() => {
    crud.loadData({ page: 1 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deptFilterId])

  const modal = useCrudModal({
    entityLabel: '用户',
    defaultForm: DEFAULT_FORM,
    getDetailApi: getUserDetailApi,
    createApi: (values) => {
      const payload = {
        ...values,
        dept_id: values.dept_id === '' ? undefined : Number(values.dept_id),
        role_ids: (values.role_ids || []).map(Number),
        position_ids: (values.position_ids || []).map(Number),
      }
      if (!payload.avatar) delete (payload as { avatar?: string }).avatar
      return createUserApi(payload)
    },
    updateApi: (id, values) => {
      const payload = {
        ...values,
        dept_id: values.dept_id === '' ? undefined : Number(values.dept_id),
        role_ids: (values.role_ids || []).map(Number),
        position_ids: (values.position_ids || []).map(Number),
        password: undefined,
      }
      if (!payload.avatar) delete (payload as { avatar?: string }).avatar
      return updateUserApi(id, payload)
    },
    mapDetailToForm: (data: any) => ({
      ...DEFAULT_FORM,
      ...data,
      dept_id: data.dept_id != null ? String(data.dept_id) : '',
      role_ids: data.role_ids?.length ? data.role_ids : (data.roles || []).map((item: any) => item.id),
      position_ids: data.position_ids?.length
        ? data.position_ids
        : (data.positions || []).map((item: any) => item.id),
      password: '',
    }),
    onSuccess: crud.loadData,
  })

  handlersRef.current = {
    openDetail: (row: any) => modal.openModal('detail', row),
    openEdit: (row: any) => {
      if (row.is_superuser) {
        warnSuperuser()
        return
      }
      modal.openModal('edit', row)
    },
    handleResetPassword: (row: any) => {
      if (row.is_superuser) {
        warnSuperuser()
        return
      }
      let password = ''
      confirm({
        title: '重置密码',
        content: (
          <div className="space-y-2">
            <p className="text-description text-sm">请输入用户【{row.username}】的新密码</p>
            <Input
              type="password"
              placeholder="请输入新密码（至少 6 位）"
              onChange={(e) => {
                password = e.target.value
              }}
            />
          </div>
        ),
        onOk: async () => {
          if (!password || password.length < 6) {
            toast.warning('密码至少需要6位字符，请重新输入')
            throw new Error('invalid password')
          }
          await resetUserPasswordApi({ id: row.id, password })
          toast.success('密码已重置')
        },
      })
    },
    handleDelete: (row: any) => {
      if (row.is_superuser) {
        warnSuperuser()
        return
      }
      confirm({
        title: '删除确认',
        content: `确定删除「${row.name}」吗？`,
        okType: 'danger',
        onOk: async () => {
          await deleteUserApi([row.id])
          toast.success('删除成功')
          await crud.loadData()
        },
      })
    },
  }

  const searchBar = (
    <SearchBar
      form={searchForm}
      loading={crud.loading}
      onSearch={(values) => crud.handleSearch(values)}
      onReset={() => crud.handleResetSearch()}
      defaultValues={{ username: '', name: '', mobile: '', status: '' }}
    >
      <FormField name="用户名" layout="compact">
        <Input placeholder="请输入用户名" {...searchForm.register('username')} />
      </FormField>
      <FormField name="姓名" layout="compact">
        <Input placeholder="请输入姓名" {...searchForm.register('name')} />
      </FormField>
      <FormField name="手机号" layout="compact">
        <Input placeholder="请输入手机号" {...searchForm.register('mobile')} />
      </FormField>
      <FormField name="状态" layout="compact">
        <Controller
          control={searchForm.control}
          name="status"
          render={({ field }) => (
            <Select
              placeholder="全部状态"
              value={field.value || undefined}
              onValueChange={(v) => field.onChange(v === '__all__' ? '' : v)}
              items={[
                { id: '__all__', label: '全部', value: '__all__' },
                { id: '0', label: '启用', value: '0' },
                { id: '1', label: '停用', value: '1' },
              ]}
              className="w-full"
            />
          )}
        />
      </FormField>
    </SearchBar>
  )

  const formContent = (
    <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <FormField name="头像">
          <Controller
            control={modal.form.control}
            name="avatar"
            render={({ field }) => (
              <UserAvatarUpload
                value={field.value}
                onChange={field.onChange}
                fallbackText={modal.form.watch('name') || modal.form.watch('username') || ''}
              />
            )}
          />
        </FormField>
      </div>
      <FormField name="用户名" required showError={modal.form.formState.errors.username} errorMsg="请输入用户名">
        <Input
          placeholder="请输入用户名"
          disabled={modal.mode === 'edit'}
          {...modal.form.register('username', { required: true })}
        />
      </FormField>
      {modal.mode === 'create' ? (
        <FormField name="密码" required showError={modal.form.formState.errors.password} errorMsg="请输入密码">
          <Input type="password" placeholder="请输入密码" {...modal.form.register('password', { required: true })} />
        </FormField>
      ) : (
        <div />
      )}
      <FormField name="姓名" required showError={modal.form.formState.errors.name} errorMsg="请输入姓名">
        <Input placeholder="请输入姓名" {...modal.form.register('name', { required: true })} />
      </FormField>
      <FormField name="性别">
        <Controller
          control={modal.form.control}
          name="gender"
          render={({ field }) => (
            <Select
              placeholder="请选择性别"
              value={field.value || undefined}
              onValueChange={field.onChange}
              items={genderItems}
              className="w-full"
            />
          )}
        />
      </FormField>
      <FormField name="手机号">
        <Input
          placeholder="请输入手机号"
          maxLength={11}
          {...modal.form.register('mobile', {
            pattern: { value: /^1[3-9]\d{9}$/, message: '请输入正确的手机号码' },
          })}
        />
      </FormField>
      <FormField
        name="邮箱"
        required
        showError={modal.form.formState.errors.email}
        errorMsg={String(modal.form.formState.errors.email?.message || '请输入邮箱')}
      >
        <Input
          placeholder="请输入邮箱"
          maxLength={50}
          {...modal.form.register('email', {
            required: '请输入邮箱',
            pattern: { value: mailRegex, message: '请输入有效的邮箱地址' },
          })}
        />
      </FormField>
      <FormField
        name="部门"
        required
        showError={modal.form.formState.errors.dept_id}
        errorMsg={String(modal.form.formState.errors.dept_id?.message || '请选择部门')}
      >
        <Controller
          control={modal.form.control}
          name="dept_id"
          rules={{
            required: '请选择部门',
            validate: (value) => (value !== '' && value != null) || '请选择部门',
          }}
          render={({ field }) => (
            <TreeSelect
              nodes={deptFormNodes}
              value={field.value}
              onChange={field.onChange}
              placeholder="请选择部门"
              className="w-full"
            />
          )}
        />
      </FormField>
      <FormField name="状态">
        <Controller
          control={modal.form.control}
          name="status"
          render={({ field }) => (
            <RadioGroup orientation="horizontal" value={field.value} onValueChange={field.onChange}>
              <Radio value="0" id="user-status-0">
                启用
              </Radio>
              <Radio value="1" id="user-status-1">
                停用
              </Radio>
            </RadioGroup>
          )}
        />
      </FormField>
      <FormField
        name="角色"
        required
        showError={modal.form.formState.errors.role_ids}
        errorMsg={String(modal.form.formState.errors.role_ids?.message || '请选择角色')}
      >
        <Controller
          control={modal.form.control}
          name="role_ids"
          rules={{ validate: requireNonEmptyArray('请选择角色') }}
          render={({ field }) => (
            <MultiSelect options={roleOptions} value={field.value || []} onChange={field.onChange} placeholder="请选择角色" />
          )}
        />
      </FormField>
      <FormField
        name="岗位"
        required
        showError={modal.form.formState.errors.position_ids}
        errorMsg={String(modal.form.formState.errors.position_ids?.message || '请选择岗位')}
      >
        <Controller
          control={modal.form.control}
          name="position_ids"
          rules={{ validate: requireNonEmptyArray('请选择岗位') }}
          render={({ field }) => (
            <MultiSelect
              options={positionOptions}
              value={field.value || []}
              onChange={field.onChange}
              placeholder="请选择岗位"
            />
          )}
        />
      </FormField>
    </div>
  )

  const detailContent = (
    <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
      <div className="sm:col-span-2">
        <div className="text-description mb-1">头像</div>
        <Avatar
          size="lg"
          src={resolveUserAvatar(modal.detail.avatar)}
          fallback={modal.detail.name?.charAt(0) || modal.detail.username?.charAt(0)}
        />
      </div>
      {[
        ['用户名', modal.detail.username],
        ['姓名', modal.detail.name],
        ['部门', modal.detail.dept?.name || modal.detail.dept_name || '-'],
        ['角色', joinEntityNames(modal.detail.roles)],
        ['岗位', joinEntityNames(modal.detail.positions)],
        ['手机号', modal.detail.mobile],
        ['邮箱', modal.detail.email],
        ['创建时间', modal.detail.created_time],
      ].map(([label, value]) => (
        <div key={String(label)}>
          <div className="text-description mb-1">{label}</div>
          <div>{value || '-'}</div>
        </div>
      ))}
      <div>
        <div className="text-description mb-1">状态</div>
        <StatusTag value={modal.detail.status} />
      </div>
    </div>
  )

  return {
    ...crud,
    modal,
    searchBar,
    formContent,
    detailContent,
    onAdd: () => modal.openModal('create'),
    deptTree,
    deptPanelNodes,
    deptFilterId,
    setDeptFilterId,
  }
}

export default useUserPage
