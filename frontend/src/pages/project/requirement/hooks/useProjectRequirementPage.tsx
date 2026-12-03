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
  createRequirementApi,
  deleteRequirementApi,
  getRequirementDetailApi,
  listRequirementApi,
  updateRequirementApi,
} from '@/api/project'
import toast from '@/utils/core/toast'
import { useCrudModal } from '@/hooks/useCrudModal'
import useFlatCrudPage from '@/hooks/useFlatCrudPage'
import { buildIndexColumn, buildOpColumn, renderStatusTag } from '@/utils/framework/tableHelpers'
import ProjectSelect from '../../components/ProjectSelect'
import IterationSelect from '../../components/IterationSelect'
import UserSelect from '../../components/UserSelect'
import {
  FLAT_CRUD_PAGE_OPTS,
  PRIORITY_OPTIONS,
  REQUIREMENT_STATUS_OPTIONS,
  REQUIREMENT_TYPE_OPTIONS,
  renderEnumTag,
  renderOptionLabel,
  renderPriorityTag,
} from '../../constants'
import { useProjectLookups, UserAvatarCell } from '../../hooks/useProjectLookups'
import { bindNumberInputField } from '@/utils/core/formNumber'
import { DetailField, mapEntityToApi, mapEntityToForm } from '../../utils'

const ID_FIELDS = ['project_id', 'iteration_id', 'assignee_id']
const REQUIRED_ID_FIELDS = ['project_id']

const DEFAULT_FORM = {
  project_id: '',
  iteration_id: '',
  title: '',
  code: '',
  requirement_type: 'story',
  priority: 'P2',
  requirement_status: 'draft',
  assignee_id: '',
  content: '',
  acceptance_criteria: '',
  sort_order: 0,
  status: '0',
  description: '',
}

const mapToApi = (values: Record<string, unknown>) =>
  mapEntityToApi(values, ID_FIELDS, REQUIRED_ID_FIELDS, ['sort_order'])
const mapToForm = (data: Record<string, unknown>) => mapEntityToForm(data, ID_FIELDS)

export function useProjectRequirementPage() {
  const handlersRef = useRef<any>({})
  const lookups = useProjectLookups()
  const searchForm = useForm({
    defaultValues: { project_id: '', title: '', code: '', requirement_status: '' },
  })

  const crud = useFlatCrudPage({
    ...FLAT_CRUD_PAGE_OPTS,
    listApi: listRequirementApi,
    deleteApi: deleteRequirementApi,
    scrollX: 1800,
    columnDeps: [lookups.loading, lookups.projects, lookups.users],
    buildColumns: ({ buildRowActions, pagination }) => [
      buildIndexColumn(pagination),
      { title: '标题', dataIndex: 'title', width: 180, ellipsis: true },
      { title: '编码', dataIndex: 'code', width: 120 },
      {
        title: '项目',
        dataIndex: 'project_id',
        width: 140,
        ellipsis: true,
        render: (id: number) => lookups.getProjectName(id),
      },
      {
        title: '需求类型',
        dataIndex: 'requirement_type',
        width: 100,
        render: (v: string) => renderEnumTag(REQUIREMENT_TYPE_OPTIONS, v, 'secondary'),
      },
      {
        title: '优先级',
        dataIndex: 'priority',
        width: 80,
        render: (v: string) => renderPriorityTag(v),
      },
      {
        title: '需求状态',
        dataIndex: 'requirement_status',
        width: 100,
        render: (v: string) => renderEnumTag(REQUIREMENT_STATUS_OPTIONS, v, 'primary'),
      },
      {
        title: '负责人',
        dataIndex: 'assignee_id',
        width: 140,
        render: (id: number) => lookups.renderUser(id),
      },
      { title: '排序', dataIndex: 'sort_order', width: 70 },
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
    entityLabel: '需求',
    defaultForm: DEFAULT_FORM,
    getDetailApi: getRequirementDetailApi,
    createApi: (values) => createRequirementApi(mapToApi(values)),
    updateApi: (id, values) => updateRequirementApi(id, mapToApi(values)),
    mapDetailToForm: mapToForm,
    onSuccess: crud.loadData,
  })

  const watchedProjectId = modal.form.watch('project_id')

  handlersRef.current = {
    openDetail: (row: any) => modal.openModal('detail', row),
    openEdit: (row: any) => modal.openModal('edit', row),
    handleDelete: (row: any) => {
      confirm({
        title: '删除确认',
        content: `确定删除需求「${row.title}」吗？`,
        okType: 'danger',
        onOk: async () => {
          await deleteRequirementApi([row.id])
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
        defaultValues={{ project_id: '', title: '', code: '', requirement_status: '' }}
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
        <FormField name="标题" layout="compact">
          <Input placeholder="请输入标题" {...searchForm.register('title')} />
        </FormField>
        <FormField name="编码" layout="compact">
          <Input placeholder="请输入编码" {...searchForm.register('code')} />
        </FormField>
        <FormField name="需求状态" layout="compact">
          <Controller
            control={searchForm.control}
            name="requirement_status"
            render={({ field }) => (
              <Select
                placeholder="全部状态"
                value={field.value || undefined}
                onValueChange={(v) => field.onChange(v === '__all__' ? '' : v)}
                items={[{ id: '__all__', label: '全部', value: '__all__' }, ...REQUIREMENT_STATUS_OPTIONS]}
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
      <FormField name="迭代">
        <Controller
          control={modal.form.control}
          name="iteration_id"
          render={({ field }) => (
            <IterationSelect projectId={watchedProjectId} value={field.value} onValueChange={field.onChange} />
          )}
        />
      </FormField>
      <FormField name="标题" required showError={modal.form.formState.errors.title} errorMsg="请输入标题">
        <Input placeholder="请输入需求标题" {...modal.form.register('title', { required: true })} />
      </FormField>
      <FormField name="编码" required showError={modal.form.formState.errors.code} errorMsg="请输入编码">
        <Input placeholder="请输入唯一编码" {...modal.form.register('code', { required: true })} />
      </FormField>
      <FormField name="需求类型">
        <Controller
          control={modal.form.control}
          name="requirement_type"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange} items={REQUIREMENT_TYPE_OPTIONS} className="w-full" />
          )}
        />
      </FormField>
      <FormField name="优先级">
        <Controller
          control={modal.form.control}
          name="priority"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange} items={PRIORITY_OPTIONS} className="w-full" />
          )}
        />
      </FormField>
      <FormField name="需求状态">
        <Controller
          control={modal.form.control}
          name="requirement_status"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange} items={REQUIREMENT_STATUS_OPTIONS} className="w-full" />
          )}
        />
      </FormField>
      <FormField name="负责人">
        <Controller
          control={modal.form.control}
          name="assignee_id"
          render={({ field }) => <UserSelect value={field.value} onValueChange={field.onChange} />}
        />
      </FormField>
      <FormField name="需求内容">
        <Textarea rows={3} className="w-full" placeholder="需求详细描述" {...modal.form.register('content')} />
      </FormField>
      <FormField name="验收标准">
        <Textarea rows={2} className="w-full" placeholder="验收标准" {...modal.form.register('acceptance_criteria')} />
      </FormField>
      <FormField name="排序">
        <Controller
          control={modal.form.control}
          name="sort_order"
          render={({ field }) => (
            <NumberInput className="w-full" min={0} {...bindNumberInputField(field)} />
          )}
        />
      </FormField>
      <FormField name="启用状态">
        <Controller
          control={modal.form.control}
          name="status"
          render={({ field }) => (
            <RadioGroup orientation="horizontal" value={field.value} onValueChange={field.onChange}>
              <Radio value="0" id="req-status-0">启用</Radio>
              <Radio value="1" id="req-status-1">停用</Radio>
            </RadioGroup>
          )}
        />
      </FormField>
      <FormField name="描述">
        <Textarea rows={2} className="w-full" placeholder="备注" {...modal.form.register('description')} />
      </FormField>
    </div>
  )

  const detailContent = (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <DetailField label="标题" value={modal.detail.title} span={2} />
      <DetailField label="编码" value={modal.detail.code} />
      <DetailField label="项目" value={lookups.getProjectName(modal.detail.project_id)} />
      <DetailField label="迭代" value={lookups.getIterationName(modal.detail.iteration_id)} />
      <DetailField label="需求类型" value={renderOptionLabel(REQUIREMENT_TYPE_OPTIONS, modal.detail.requirement_type)} />
      <DetailField label="优先级" value={renderPriorityTag(modal.detail.priority)} />
      <DetailField label="需求状态" value={renderEnumTag(REQUIREMENT_STATUS_OPTIONS, modal.detail.requirement_status, 'primary')} />
      <DetailField label="负责人" value={<UserAvatarCell id={modal.detail.assignee_id} />} />
      <DetailField label="排序" value={modal.detail.sort_order} />
      <DetailField label="启用状态" value={<StatusTag value={modal.detail.status} />} />
      <DetailField label="需求内容" value={modal.detail.content} span={2} />
      <DetailField label="验收标准" value={modal.detail.acceptance_criteria} span={2} />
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

export default useProjectRequirementPage
