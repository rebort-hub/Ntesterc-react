import { useMemo, useRef } from 'react'
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconClock,
  IconHammer,
  IconShieldCheck,
} from '@tabler/icons-react'
import { Controller, useForm } from 'react-hook-form'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import NumberInput from '@ntestercui/NumberInput'
import Select from '@ntestercui/Select'
import FormField from '@/components/business/FormField'
import SearchBar from '@/components/core/SearchBar'
import { StatusTag } from '@/components/core/StatusTag'
import { confirm } from '@/utils/core/modal'
import {
  createProjectTaskApi,
  deleteProjectTaskApi,
  getProjectTaskDetailApi,
  listProjectTaskApi,
  updateProjectTaskApi,
} from '@/api/project'
import toast from '@/utils/core/toast'
import { useCrudModal } from '@/hooks/useCrudModal'
import useFlatCrudPage from '@/hooks/useFlatCrudPage'
import { buildIndexColumn, buildOpColumn, renderStatusTag } from '@/utils/framework/tableHelpers'
import RecordCardBoard, { shortCardTime, type RecordStatusOption } from '../../components/RecordCardBoard'
import ProjectSelect from '../../components/ProjectSelect'
import RequirementSelect from '../../components/RequirementSelect'
import IterationSelect from '../../components/IterationSelect'
import UserSelect from '../../components/UserSelect'
import {
  FLAT_CRUD_PAGE_OPTS,
  PRIORITY_OPTIONS,
  TASK_STATUS_OPTIONS,
  renderPriorityTag,
  renderTaskStatusTag,
} from '../../constants'
import { useProjectLookups, UserAvatarCell } from '../../hooks/useProjectLookups'
import { bindNumberInputField } from '@/utils/core/formNumber'
import { DetailField, mapEntityToApi, mapEntityToForm, omitEmptyQuery, projectCountQuery } from '../../utils'

const TASK_CARD_STATUSES: RecordStatusOption[] = [
  { value: 'todo', label: '待处理', tone: 'orange', icon: IconClock },
  { value: 'in_progress', label: '进行中', tone: 'amber', icon: IconHammer },
  { value: 'review', label: '待验证', tone: 'violet', icon: IconShieldCheck },
  { value: 'done', label: '已完成', tone: 'green', icon: IconCircleCheck },
  { value: 'blocked', label: '已阻塞', tone: 'red', icon: IconAlertTriangle },
]

const ID_FIELDS = ['project_id', 'requirement_id', 'iteration_id', 'assignee_id']
const REQUIRED_ID_FIELDS = ['project_id']

const DEFAULT_FORM = {
  project_id: '',
  requirement_id: '',
  iteration_id: '',
  title: '',
  code: '',
  task_status: 'todo',
  priority: 'P2',
  assignee_id: '',
  due_date: '',
  estimate_hours: 0,
  actual_hours: 0,
  status: '0',
  description: '',
}

const mapToApi = (values: Record<string, unknown>) => mapEntityToApi(values, ID_FIELDS, REQUIRED_ID_FIELDS)
const mapToForm = (data: Record<string, unknown>) => mapEntityToForm(data, ID_FIELDS)

export function useProjectTaskPage() {
  const handlersRef = useRef<any>({})
  const lookups = useProjectLookups()
  const searchForm = useForm({
    defaultValues: { project_id: '', title: '', code: '', task_status: '' },
  })

  const crud = useFlatCrudPage({
    ...FLAT_CRUD_PAGE_OPTS,
    defaultPageSize: 12,
    listApi: listProjectTaskApi,
    deleteApi: deleteProjectTaskApi,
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
        title: '任务状态',
        dataIndex: 'task_status',
        width: 100,
        render: (v: string) => renderTaskStatusTag(v),
      },
      {
        title: '优先级',
        dataIndex: 'priority',
        width: 80,
        render: (v: string) => renderPriorityTag(v),
      },
      {
        title: '负责人',
        dataIndex: 'assignee_id',
        width: 140,
        render: (id: number) => lookups.renderUser(id),
      },
      { title: '截止日期', dataIndex: 'due_date', width: 120 },
      { title: '预估工时', dataIndex: 'estimate_hours', width: 90 },
      { title: '实际工时', dataIndex: 'actual_hours', width: 90 },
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
    entityLabel: '任务',
    defaultForm: DEFAULT_FORM,
    getDetailApi: getProjectTaskDetailApi,
    createApi: (values) => createProjectTaskApi(mapToApi(values)),
    updateApi: (id, values) => updateProjectTaskApi(id, mapToApi(values)),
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
        content: `确定删除任务「${row.title}」吗？`,
        okType: 'danger',
        onOk: async () => {
          await deleteProjectTaskApi([row.id])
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
        onSearch={(values) => crud.handleSearch(omitEmptyQuery(values, ID_FIELDS))}
        onReset={() => crud.handleResetSearch()}
        defaultValues={{ project_id: '', title: '', code: '', task_status: '' }}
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
        <FormField name="任务状态" layout="compact">
          <Controller
            control={searchForm.control}
            name="task_status"
            render={({ field }) => (
              <Select
                placeholder="全部状态"
                value={field.value || undefined}
                onValueChange={(v) => field.onChange(v === '__all__' ? '' : v)}
                items={[{ id: '__all__', label: '全部', value: '__all__' }, ...TASK_STATUS_OPTIONS]}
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
      <FormField name="需求">
        <Controller
          control={modal.form.control}
          name="requirement_id"
          render={({ field }) => (
            <RequirementSelect projectId={watchedProjectId} value={field.value} onValueChange={field.onChange} />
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
        <Input placeholder="请输入任务标题" {...modal.form.register('title', { required: true })} />
      </FormField>
      <FormField name="编码" required showError={modal.form.formState.errors.code} errorMsg="请输入编码">
        <Input placeholder="请输入唯一编码" {...modal.form.register('code', { required: true })} />
      </FormField>
      <FormField name="任务状态">
        <Controller
          control={modal.form.control}
          name="task_status"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange} items={TASK_STATUS_OPTIONS} className="w-full" />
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
      <FormField name="负责人">
        <Controller
          control={modal.form.control}
          name="assignee_id"
          render={({ field }) => <UserSelect value={field.value} onValueChange={field.onChange} />}
        />
      </FormField>
      <FormField name="截止日期">
        <Input type="date" {...modal.form.register('due_date')} />
      </FormField>
      <FormField name="预估工时">
        <Controller
          control={modal.form.control}
          name="estimate_hours"
          render={({ field }) => (
            <NumberInput className="w-full" min={0} {...bindNumberInputField(field)} />
          )}
        />
      </FormField>
      <FormField name="实际工时">
        <Controller
          control={modal.form.control}
          name="actual_hours"
          render={({ field }) => (
            <NumberInput className="w-full" min={0} {...bindNumberInputField(field)} />
          )}
        />
      </FormField>
      <FormField name="描述">
        <Textarea rows={2} className="w-full" placeholder="任务描述" {...modal.form.register('description')} />
      </FormField>
    </div>
  )

  const detailContent = (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <DetailField label="标题" value={modal.detail.title} span={2} />
      <DetailField label="编码" value={modal.detail.code} />
      <DetailField label="项目" value={lookups.getProjectName(modal.detail.project_id)} />
      <DetailField label="需求" value={lookups.getRequirementName(modal.detail.requirement_id)} />
      <DetailField label="迭代" value={lookups.getIterationName(modal.detail.iteration_id)} />
      <DetailField label="任务状态" value={renderTaskStatusTag(modal.detail.task_status)} />
      <DetailField label="优先级" value={renderPriorityTag(modal.detail.priority)} />
      <DetailField label="负责人" value={<UserAvatarCell id={modal.detail.assignee_id} />} />
      <DetailField label="截止日期" value={modal.detail.due_date} />
      <DetailField label="预估工时" value={modal.detail.estimate_hours} />
      <DetailField label="实际工时" value={modal.detail.actual_hours} />
      <DetailField label="启用状态" value={<StatusTag value={modal.detail.status} />} />
      <DetailField label="描述" value={modal.detail.description} span={2} />
      <DetailField label="创建时间" value={modal.detail.created_time} />
      <DetailField label="更新时间" value={modal.detail.updated_time} />
    </div>
  )

  const taskStatus = searchForm.watch('task_status')
  const countQuery = projectCountQuery(searchForm.watch('project_id'))

  const table = (
    <RecordCardBoard
      listApi={listProjectTaskApi}
      countQuery={countQuery}
      statusField="task_status"
      statuses={TASK_CARD_STATUSES}
      activeStatus={taskStatus}
      onStatusChange={(status) => {
        searchForm.setValue('task_status', status)
        crud.handleSearch(omitEmptyQuery({ ...searchForm.getValues(), task_status: status }, ID_FIELDS))
      }}
      loading={crud.loading}
      pagination={crud.pagination}
      onPageChange={crud.handlePageChange}
      selectedKeys={crud.selectedRowKeys}
      onSelectedKeysChange={crud.setSelectedRowKeys}
      allLabel="全部任务"
      emptyText="暂无任务"
      items={(crud.tableData ?? []).map((row) => ({
        id: row.id,
        code: row.code,
        title: row.title,
        time: shortCardTime(row.due_date || row.created_time),
        tags: (
          <>
            {renderPriorityTag(row.priority)}
            {renderTaskStatusTag(row.task_status)}
          </>
        ),
        meta: (
          <span className="flex min-w-0 items-center gap-2">
            <span className="truncate">{lookups.getProjectName(row.project_id)}</span>
            <UserAvatarCell id={row.assignee_id} />
          </span>
        ),
      }))}
      onOpen={(id) => {
        const row = crud.tableData?.find((item) => item.id === id)
        if (row) handlersRef.current.openDetail?.(row)
      }}
      onEdit={(id) => {
        const row = crud.tableData?.find((item) => item.id === id)
        if (row) handlersRef.current.openEdit?.(row)
      }}
      onDelete={(id) => {
        const row = crud.tableData?.find((item) => item.id === id)
        if (row) handlersRef.current.handleDelete?.(row)
      }}
    />
  )

  return {
    ...crud,
    modal,
    searchBar,
    formContent,
    detailContent,
    table,
    enableColumnSetting: false,
    onAdd: () => modal.openModal('create'),
    modalSize: 'lg' as const,
  }
}

export default useProjectTaskPage
