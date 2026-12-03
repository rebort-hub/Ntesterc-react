import { useMemo, useRef } from 'react'
import { Controller, useForm } from 'react-hook-form'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import { Checkbox } from '@ntestercui/Checkbox'
import Select from '@ntestercui/Select'
import FormField from '@/components/business/FormField'
import SearchBar from '@/components/core/SearchBar'
import { StatusTag } from '@/components/core/StatusTag'
import { confirm } from '@/utils/core/modal'
import {
  createVersionApi,
  deleteVersionApi,
  getVersionDetailApi,
  listVersionApi,
  updateVersionApi,
} from '@/api/project'
import toast from '@/utils/core/toast'
import { useCrudModal } from '@/hooks/useCrudModal'
import useFlatCrudPage from '@/hooks/useFlatCrudPage'
import { buildIndexColumn, buildOpColumn, renderStatusTag } from '@/utils/framework/tableHelpers'
import ProjectSelect from '../../components/ProjectSelect'
import {
  FLAT_CRUD_PAGE_OPTS,
  VERSION_STATUS_OPTIONS,
  renderVersionStatusTag,
} from '../../constants'
import { useProjectLookups } from '../../hooks/useProjectLookups'
import { DetailField, mapEntityToApi, mapEntityToForm } from '../../utils'

const ID_FIELDS = ['project_id']
const REQUIRED_ID_FIELDS = ['project_id']

const DEFAULT_FORM = {
  project_id: '',
  name: '',
  code: '',
  version_status: 'draft',
  release_date: '',
  is_current: false,
  change_log: '',
  status: '0',
  description: '',
}

const mapToApi = (values: Record<string, unknown>) => {
  const next = mapEntityToApi(values, ID_FIELDS, REQUIRED_ID_FIELDS)
  next.is_current = Boolean(next.is_current)
  return next
}

const mapToForm = (data: Record<string, unknown>) => mapEntityToForm(data, ID_FIELDS)

export function useProjectVersionPage() {
  const handlersRef = useRef<any>({})
  const lookups = useProjectLookups()
  const searchForm = useForm({
    defaultValues: { project_id: '', name: '', code: '', version_status: '' },
  })

  const crud = useFlatCrudPage({
    ...FLAT_CRUD_PAGE_OPTS,
    listApi: listVersionApi,
    deleteApi: deleteVersionApi,
    scrollX: 1600,
    columnDeps: [lookups.loading, lookups.projects, lookups.users],
    buildColumns: ({ buildRowActions, pagination }) => [
      buildIndexColumn(pagination),
      { title: '版本名称', dataIndex: 'name', width: 160, ellipsis: true },
      { title: '编码', dataIndex: 'code', width: 120 },
      {
        title: '项目',
        dataIndex: 'project_id',
        width: 140,
        ellipsis: true,
        render: (id: number) => lookups.getProjectName(id),
      },
      {
        title: '版本状态',
        dataIndex: 'version_status',
        width: 100,
        render: (v: string, row: any) => renderVersionStatusTag(v, row),
      },
      { title: '发布日期', dataIndex: 'release_date', width: 120 },
      {
        title: '当前版本',
        dataIndex: 'is_current',
        width: 90,
        render: (v: boolean) => (v ? '是' : '否'),
      },
      { title: '启用状态', dataIndex: 'status', width: 88, render: renderStatusTag },
      { title: '创建时间', dataIndex: 'created_time', width: 168 },
      {
        ...buildOpColumn(180),
        render: (_: any, row: any) =>
          buildRowActions(row, [
            { key: 'detail', label: '详情', onClick: () => handlersRef.current.openDetail?.(row) },
            { key: 'edit', label: '编辑', onClick: () => handlersRef.current.openEdit?.(row) },
            { key: 'delete', label: '删除', danger: true, onClick: () => handlersRef.current.handleDelete?.(row) },
          ]),
      },
    ],
  })

  const modal = useCrudModal({
    entityLabel: '版本',
    defaultForm: DEFAULT_FORM,
    getDetailApi: getVersionDetailApi,
    createApi: (values) => createVersionApi(mapToApi(values)),
    updateApi: (id, values) => updateVersionApi(id, mapToApi(values)),
    mapDetailToForm: mapToForm,
    onSuccess: crud.loadData,
  })

  handlersRef.current = {
    openDetail: (row: any) => modal.openModal('detail', row),
    openEdit: (row: any) => modal.openModal('edit', row),
    handleDelete: (row: any) => {
      confirm({
        title: '删除确认',
        content: `确定删除版本「${row.name}」吗？`,
        okType: 'danger',
        onOk: async () => {
          await deleteVersionApi([row.id])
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
        onSearch={(values) => crud.handleSearch(mapToApi(values))}
        onReset={() => crud.handleResetSearch()}
        defaultValues={{ project_id: '', name: '', code: '', version_status: '' }}
      >
        <FormField name="项目" layout="compact">
          <Controller
            control={searchForm.control}
            name="project_id"
            render={({ field }) => (
              <ProjectSelect value={field.value} onValueChange={field.onChange} />
            )}
          />
        </FormField>
        <FormField name="版本名称" layout="compact">
          <Input placeholder="请输入版本名称" {...searchForm.register('name')} />
        </FormField>
        <FormField name="编码" layout="compact">
          <Input placeholder="请输入编码" {...searchForm.register('code')} />
        </FormField>
        <FormField name="版本状态" layout="compact">
          <Controller
            control={searchForm.control}
            name="version_status"
            render={({ field }) => (
              <Select
                placeholder="全部状态"
                value={field.value || undefined}
                onValueChange={(v) => field.onChange(v === '__all__' ? '' : v)}
                items={[{ id: '__all__', label: '全部', value: '__all__' }, ...VERSION_STATUS_OPTIONS]}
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
      <FormField name="项目" required showError={modal.form.formState.errors.project_id} errorMsg="请选择项目">
        <Controller
          control={modal.form.control}
          name="project_id"
          rules={{ required: true }}
          render={({ field }) => (
            <ProjectSelect value={field.value} onValueChange={field.onChange} />
          )}
        />
      </FormField>
      <FormField name="版本名称" required showError={modal.form.formState.errors.name} errorMsg="请输入版本名称">
        <Input placeholder="请输入版本名称" {...modal.form.register('name', { required: true })} />
      </FormField>
      <FormField name="编码" required showError={modal.form.formState.errors.code} errorMsg="请输入编码">
        <Input placeholder="请输入唯一编码" {...modal.form.register('code', { required: true })} />
      </FormField>
      <FormField name="版本状态">
        <Controller
          control={modal.form.control}
          name="version_status"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange} items={VERSION_STATUS_OPTIONS} className="w-full" />
          )}
        />
      </FormField>
      <FormField name="发布日期">
        <Input type="date" {...modal.form.register('release_date')} />
      </FormField>
      <FormField name="当前版本">
        <Controller
          control={modal.form.control}
          name="is_current"
          render={({ field }) => (
            <Checkbox checked={Boolean(field.value)} onCheckedChange={(v) => field.onChange(v === true)}>
              设为当前版本
            </Checkbox>
          )}
        />
      </FormField>
      <FormField name="变更日志">
        <Textarea rows={3} className="w-full" placeholder="版本变更说明" {...modal.form.register('change_log')} />
      </FormField>
      <FormField name="描述">
        <Textarea rows={2} className="w-full" placeholder="备注" {...modal.form.register('description')} />
      </FormField>
    </div>
  )

  const detailContent = (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <DetailField label="版本名称" value={modal.detail.name} span={2} />
      <DetailField label="编码" value={modal.detail.code} />
      <DetailField label="项目" value={lookups.getProjectName(modal.detail.project_id)} />
      <DetailField
        label="版本状态"
        value={renderVersionStatusTag(modal.detail.version_status, modal.detail)}
      />
      <DetailField label="发布日期" value={modal.detail.release_date} />
      <DetailField label="当前版本" value={modal.detail.is_current ? '是' : '否'} />
      <DetailField label="启用状态" value={<StatusTag value={modal.detail.status} />} />
      <DetailField label="变更日志" value={modal.detail.change_log} span={2} />
      <DetailField label="描述" value={modal.detail.description} span={2} />
      <DetailField label="创建时间" value={modal.detail.created_time} />
      <DetailField label="更新时间" value={modal.detail.updated_time} />
    </div>
  )

  return {
    ...crud,
    modal,
    searchBar,
    formContent,
    detailContent,
    onAdd: () => modal.openModal('create'),
    modalSize: 'lg' as const,
  }
}

export default useProjectVersionPage
