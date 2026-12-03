import { useMemo, useRef } from 'react'
import { Controller, useForm } from 'react-hook-form'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import NumberInput from '@ntestercui/NumberInput'
import { Radio, RadioGroup } from '@ntestercui/RadioGroup'
import Select from '@ntestercui/Select'
import FormField from '@/components/business/FormField'
import SearchBar from '@/components/core/SearchBar'
import { StatusTag } from '@/components/core/StatusTag'
import { confirm } from '@/utils/core/modal'
import {
  batchDeptApi,
  createDeptApi,
  deleteDeptApi,
  getDeptDetailApi,
  listDeptTreeApi,
  updateDeptApi,
} from '@/api/system/dept'
import { flattenTreeSelectItems } from '@/utils/core/tree'
import toast from '@/utils/core/toast'
import { useCrudModal } from '@/hooks/useCrudModal'
import useTreeCrudPage from '@/hooks/useTreeCrudPage'
import { buildOpColumn, renderStatusTag } from '@/utils/framework/tableHelpers'
import { bindNumberInputField } from '@/utils/core/formNumber'

const DEFAULT_FORM = {
  name: '',
  code: '',
  order: 1,
  leader: '',
  phone: '',
  email: '',
  parent_id: '' as string | number | '',
  status: '0',
  description: '',
}

function normalizeDeptForm(values: any) {
  const next = { ...values }
  if (next.parent_id === '' || next.parent_id === 0 || next.parent_id === undefined || next.parent_id === null) {
    next.parent_id = null
  } else {
    next.parent_id = Number(next.parent_id)
  }
  return next
}

export function useDeptPage() {
  const handlersRef = useRef<any>({})
  const searchForm = useForm({ defaultValues: { name: '', status: '' } })

  const crud = useTreeCrudPage({
    listApi: listDeptTreeApi,
    deleteApi: deleteDeptApi,
    patchStatusApi: batchDeptApi,
    scrollX: 1600,
    buildColumns: ({ buildRowActions }) => [
      { title: '部门名称', dataIndex: 'name', width: 200, ellipsis: true },
      { title: '部门编码', dataIndex: 'code', width: 120 },
      { title: '排序', dataIndex: 'order', width: 80 },
      { title: '负责人', dataIndex: 'leader', width: 100 },
      { title: '联系电话', dataIndex: 'phone', width: 130 },
      { title: '邮箱', dataIndex: 'email', width: 180, ellipsis: true },
      { title: '状态', dataIndex: 'status', width: 88, render: renderStatusTag },
      { title: '创建时间', dataIndex: 'created_time', width: 168 },
      {
        ...buildOpColumn(220),
        render: (_: any, row: any) =>
          buildRowActions(row, [
            { key: 'add', label: '新增', onClick: () => handlersRef.current.openCreateChild?.(row) },
            { key: 'detail', label: '详情', onClick: () => handlersRef.current.openDetail?.(row) },
            { key: 'edit', label: '编辑', onClick: () => handlersRef.current.openEdit?.(row) },
            { key: 'delete', label: '删除', danger: true, onClick: () => handlersRef.current.handleDelete?.(row) },
          ]),
      },
    ],
  })

  const parentSelectItems = useMemo(() => flattenTreeSelectItems(crud.fullTree), [crud.fullTree])

  const modal = useCrudModal({
    entityLabel: '部门',
    defaultForm: DEFAULT_FORM,
    getDetailApi: getDeptDetailApi,
    createApi: (body: any) => createDeptApi(normalizeDeptForm(body)),
    updateApi: (id: any, body: any) => updateDeptApi(id, normalizeDeptForm(body)),
    mapDetailToForm: (data: any) => ({
      ...DEFAULT_FORM,
      ...data,
      parent_id: data.parent_id != null ? String(data.parent_id) : '',
    }),
    onSuccess: crud.loadData,
  })

  handlersRef.current = {
    openCreateChild: (row: any) => {
      modal.openModal('create')
      modal.form.reset({ ...DEFAULT_FORM, parent_id: String(row.id) })
    },
    openDetail: (row: any) => modal.openModal('detail', row),
    openEdit: (row: any) => modal.openModal('edit', row),
    handleDelete: (row: any) => {
      confirm({
        title: '删除确认',
        content: `确定删除「${row.name}」吗？`,
        okType: 'danger',
        onOk: async () => {
          await deleteDeptApi([row.id])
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
        <FormField name="部门名称" layout="compact">
          <Input placeholder="请输入部门名称" {...searchForm.register('name')} />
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
      <FormField name="上级部门">
        <Controller
          control={modal.form.control}
          name="parent_id"
          render={({ field }) => (
            <Select
              placeholder="不选则为顶级部门"
              value={field.value ? String(field.value) : undefined}
              onValueChange={field.onChange}
              items={parentSelectItems}
              className="w-full"
            />
          )}
        />
      </FormField>
      <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
        <FormField name="部门名称" required showError={modal.form.formState.errors.name} errorMsg="请输入部门名称">
          <Input placeholder="请输入部门名称" maxLength={50} {...modal.form.register('name', { required: true })} />
        </FormField>
        <FormField name="部门编码" required showError={modal.form.formState.errors.code} errorMsg="请输入部门编码">
          <Input placeholder="请输入部门编码" maxLength={16} {...modal.form.register('code', { required: true })} />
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
                <Radio value="0" id="dept-status-0">
                  启用
                </Radio>
                <Radio value="1" id="dept-status-1">
                  停用
                </Radio>
              </RadioGroup>
            )}
          />
        </FormField>
        <FormField name="负责人">
          <Input placeholder="请输入负责人" {...modal.form.register('leader')} />
        </FormField>
        <FormField name="联系电话">
          <Input placeholder="请输入联系电话" {...modal.form.register('phone')} />
        </FormField>
      </div>
      <FormField name="邮箱">
        <Input placeholder="请输入邮箱" {...modal.form.register('email')} />
      </FormField>
      <FormField name="描述">
        <Textarea rows={2} className="w-full" maxLength={100} placeholder="请输入描述" {...modal.form.register('description')} />
      </FormField>
    </div>
  )

  const detailContent = (
    <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
      {[
        ['部门名称', modal.detail.name],
        ['上级部门', modal.detail.parent_name || '顶级部门'],
        ['部门编码', modal.detail.code],
        ['排序', modal.detail.order],
        ['负责人', modal.detail.leader],
        ['联系电话', modal.detail.phone],
        ['邮箱', modal.detail.email],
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
      <div className="sm:col-span-2">
        <div className="text-description mb-1">描述</div>
        <div>{modal.detail.description || '-'}</div>
      </div>
      <div>
        <div className="text-description mb-1">创建时间</div>
        <div>{modal.detail.created_time}</div>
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
  }
}

export default useDeptPage
