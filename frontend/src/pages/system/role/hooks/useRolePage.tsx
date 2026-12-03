import { useMemo, useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import NumberInput from '@ntestercui/NumberInput'
import { Radio, RadioGroup } from '@ntestercui/RadioGroup'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import FormField from '@/components/business/FormField'
import SearchBar from '@/components/core/SearchBar'
import { StatusTag } from '@/components/core/StatusTag'
import { confirm } from '@/utils/core/modal'
import {
  batchRoleApi,
  createRoleApi,
  deleteRoleApi,
  getRoleDetailApi,
  listRoleApi,
  updateRoleApi,
} from '@/api/system/role'
import toast from '@/utils/core/toast'
import { useCrudModal } from '@/hooks/useCrudModal'
import useFlatCrudPage from '@/hooks/useFlatCrudPage'
import { bindNumberInputField } from '@/utils/core/formNumber'
import { buildIndexColumn, buildOpColumn, renderStatusTag } from '@/utils/framework/tableHelpers'

const DEFAULT_FORM = { name: '', code: '', order: 1, status: '0', description: '' }

const DATA_SCOPE_META: Record<number, { label: string; colors: 'primary' | 'neutral' | 'warning' | 'secondary' | 'danger' }> = {
  1: { label: '仅本人数据权限', colors: 'primary' },
  2: { label: '本部门数据权限', colors: 'neutral' },
  3: { label: '本部门及以下数据权限', colors: 'warning' },
  4: { label: '全部数据权限', colors: 'secondary' },
  5: { label: '自定义数据权限', colors: 'danger' },
}

function renderDataScopeTag(value: number) {
  const meta = DATA_SCOPE_META[value] || DATA_SCOPE_META[5]
  return (
    <Tag colors={meta.colors} size="sm" bordered>
      {meta.label}
    </Tag>
  )
}

function renderDeptsCell(depts: Array<{ id: number; name: string }> = []) {
  if (!depts?.length) return <span className="text-description">-</span>
  const visible = depts.slice(0, 3)
  return (
    <span className="inline-flex flex-wrap gap-1">
      {visible.map((dept) => (
        <Tag key={dept.id} size="sm" bordered colors="neutral">
          {dept.name}
        </Tag>
      ))}
      {depts.length > 3 ? (
        <Tag size="sm" bordered colors="neutral">
          +{depts.length - 3}
        </Tag>
      ) : null}
    </span>
  )
}

export function useRolePage() {
  const handlersRef = useRef<any>({})
  const [permOpen, setPermOpen] = useState(false)
  const [permRole, setPermRole] = useState<any>(null)
  const searchForm = useForm({ defaultValues: { name: '', status: '' } })

  const crud = useFlatCrudPage({
    listApi: listRoleApi,
    deleteApi: deleteRoleApi,
    patchStatusApi: batchRoleApi,
    scrollX: 1700,
    buildColumns: ({ buildRowActions, pagination }) => [
      buildIndexColumn(pagination),
      { title: '角色名称', dataIndex: 'name', width: 140, ellipsis: true },
      { title: '角色编码', dataIndex: 'code', width: 140, ellipsis: true },
      { title: '数据权限', dataIndex: 'data_scope', width: 180, render: renderDataScopeTag },
      { title: '所属部门', dataIndex: 'depts', width: 180, render: renderDeptsCell },
      { title: '排序', dataIndex: 'order', width: 80 },
      { title: '状态', dataIndex: 'status', width: 88, render: renderStatusTag },
      { title: '描述', dataIndex: 'description', width: 180, ellipsis: true },
      { title: '创建时间', dataIndex: 'created_time', width: 168 },
      { title: '更新时间', dataIndex: 'updated_time', width: 168 },
      {
        ...buildOpColumn(240),
        render: (_: any, row: any) =>
          buildRowActions(row, [
            { key: 'perm', label: '分配权限', onClick: () => handlersRef.current.openPerm?.(row) },
            { key: 'detail', label: '详情', onClick: () => handlersRef.current.openDetail?.(row) },
            { key: 'edit', label: '编辑', onClick: () => handlersRef.current.openEdit?.(row) },
            { key: 'delete', label: '删除', danger: true, onClick: () => handlersRef.current.handleDelete?.(row) },
          ]),
      },
    ],
  })

  const modal = useCrudModal({
    entityLabel: '角色',
    defaultForm: DEFAULT_FORM,
    getDetailApi: getRoleDetailApi,
    createApi: createRoleApi,
    updateApi: updateRoleApi,
    onSuccess: crud.loadData,
  })

  handlersRef.current = {
    openPerm: (row: any) => {
      if (row.id === 1) {
        toast.warning('系统默认角色，不可操作')
        return
      }
      setPermRole(row)
      setPermOpen(true)
    },
    openDetail: (row: any) => modal.openModal('detail', row),
    openEdit: (row: any) => {
      if (row.id === 1) {
        toast.warning('系统默认角色，不可操作')
        return
      }
      modal.openModal('edit', row)
    },
    handleDelete: (row: any) => {
      if (row.id === 1) {
        toast.warning('系统默认角色，不可操作')
        return
      }
      confirm({
        title: '删除确认',
        content: `确定删除「${row.name}」吗？`,
        okType: 'danger',
        onOk: async () => {
          await deleteRoleApi([row.id])
          toast.success('删除成功')
          await crud.loadData()
        },
      })
    },
  }

  const searchBar = useMemo(
    () => (
      <SearchBar
        form={searchForm}
        loading={crud.loading}
        onSearch={(values) => crud.handleSearch(values)}
        onReset={() => crud.handleResetSearch()}
        defaultValues={{ name: '', status: '' }}
      >
        <FormField name="角色名称" layout="compact">
          <Input placeholder="请输入角色名称" {...searchForm.register('name')} />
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
    ),
    [crud, searchForm],
  )

  const formContent = (
    <div className="space-y-1">
      <FormField name="角色名称" required showError={modal.form.formState.errors.name} errorMsg="请输入角色名称">
        <Input placeholder="请输入角色名称" {...modal.form.register('name', { required: true })} />
      </FormField>
      <FormField name="角色编码" required showError={modal.form.formState.errors.code} errorMsg="请输入角色编码">
        <Input
          placeholder="请输入角色编码"
          disabled={modal.mode === 'edit'}
          {...modal.form.register('code', { required: true })}
        />
      </FormField>
      <FormField name="排序">
        <Controller
          control={modal.form.control}
          name="order"
          render={({ field }) => (
            <NumberInput className="w-full" min={0} {...bindNumberInputField(field)} />
          )}
        />
      </FormField>
      <FormField name="状态">
        <Controller
          control={modal.form.control}
          name="status"
          render={({ field }) => (
            <RadioGroup orientation="horizontal" value={field.value} onValueChange={field.onChange}>
              <Radio value="0" id="role-status-0">
                启用
              </Radio>
              <Radio value="1" id="role-status-1">
                停用
              </Radio>
            </RadioGroup>
          )}
        />
      </FormField>
      <FormField name="描述">
        <Textarea rows={2} className="w-full" placeholder="请输入描述" {...modal.form.register('description')} />
      </FormField>
    </div>
  )

  const detailContent = (
    <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
      <div>
        <div className="text-description mb-1">角色名称</div>
        <div>{modal.detail.name}</div>
      </div>
      <div>
        <div className="text-description mb-1">角色编码</div>
        <div>{modal.detail.code}</div>
      </div>
      <div>
        <div className="text-description mb-1">排序</div>
        <div>{modal.detail.order}</div>
      </div>
      <div>
        <div className="text-description mb-1">数据权限</div>
        {renderDataScopeTag(modal.detail.data_scope)}
      </div>
      <div className="sm:col-span-2">
        <div className="text-description mb-1">所属部门</div>
        {renderDeptsCell(modal.detail.depts)}
      </div>
      <div>
        <div className="text-description mb-1">状态</div>
        <StatusTag value={modal.detail.status} />
      </div>
      <div>
        <div className="text-description mb-1">创建时间</div>
        <div>{modal.detail.created_time}</div>
      </div>
      <div className="sm:col-span-2">
        <div className="text-description mb-1">描述</div>
        <div>{modal.detail.description || '-'}</div>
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
    permOpen,
    permRole,
    closePerm: () => setPermOpen(false),
    handlePermSaved: crud.loadData,
  }
}

export default useRolePage
