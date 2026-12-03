import { useMemo, useRef } from 'react'
import { IconCircleCheck, IconCalendarTime, IconPlayerPlay } from '@tabler/icons-react'
import { Controller, useForm } from 'react-hook-form'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import Select from '@ntestercui/Select'
import FormField from '@/components/business/FormField'
import SearchBar from '@/components/core/SearchBar'
import { confirm } from '@/utils/core/modal'
import {
  createIterationApi,
  deleteIterationApi,
  getIterationDetailApi,
  listIterationApi,
  updateIterationApi,
} from '@/api/project'
import toast from '@/utils/core/toast'
import { useCrudModal } from '@/hooks/useCrudModal'
import useFlatCrudPage from '@/hooks/useFlatCrudPage'
import { buildIndexColumn, buildOpColumn } from '@/utils/framework/tableHelpers'
import RecordCardBoard, { shortCardTime, type RecordStatusOption } from '../../components/RecordCardBoard'
import ProjectSelect from '../../components/ProjectSelect'
import VersionSelect from '../../components/VersionSelect'
import {
  FLAT_CRUD_PAGE_OPTS,
  ITERATION_STATUS_OPTIONS,
  renderEnumTag,
  renderOptionLabel,
} from '../../constants'
import { useProjectLookups } from '../../hooks/useProjectLookups'
import { DetailField, mapEntityToApi, mapEntityToForm, omitEmptyQuery, projectCountQuery } from '../../utils'

const ITERATION_CARD_STATUSES: RecordStatusOption[] = [
  { value: 'planned', label: '未开始', tone: 'blue', icon: IconCalendarTime },
  { value: 'active', label: '进行中', tone: 'amber', icon: IconPlayerPlay },
  { value: 'completed', label: '已完成', tone: 'green', icon: IconCircleCheck },
]

const ID_FIELDS = ['project_id', 'version_id']
const REQUIRED_ID_FIELDS = ['project_id']

const DEFAULT_FORM = {
  project_id: '',
  version_id: '',
  name: '',
  code: '',
  iteration_status: 'planned',
  start_date: '',
  end_date: '',
  goal: '',
  description: '',
}

const mapToApi = (values: Record<string, unknown>) => mapEntityToApi(values, ID_FIELDS, REQUIRED_ID_FIELDS)
const mapToForm = (data: Record<string, unknown>) => mapEntityToForm(data, ID_FIELDS)

export function useProjectIterationPage() {
  const handlersRef = useRef<any>({})
  const lookups = useProjectLookups()
  const searchForm = useForm({
    defaultValues: { project_id: '', name: '', code: '', iteration_status: '' },
  })

  const crud = useFlatCrudPage({
    ...FLAT_CRUD_PAGE_OPTS,
    defaultPageSize: 12,
    listApi: listIterationApi,
    deleteApi: deleteIterationApi,
    scrollX: 1600,
    columnDeps: [lookups.loading, lookups.projects, lookups.users, lookups.versions],
    buildColumns: ({ buildRowActions, pagination }) => [
      buildIndexColumn(pagination),
      { title: '迭代名称', dataIndex: 'name', width: 160, ellipsis: true },
      { title: '编码', dataIndex: 'code', width: 120 },
      {
        title: '项目',
        dataIndex: 'project_id',
        width: 140,
        ellipsis: true,
        render: (id: number) => lookups.getProjectName(id),
      },
      {
        title: '版本',
        dataIndex: 'version_id',
        width: 140,
        ellipsis: true,
        render: (id: number) => lookups.getVersionName(id),
      },
      {
        title: '迭代状态',
        dataIndex: 'iteration_status',
        width: 100,
        render: (v: string) => renderEnumTag(ITERATION_STATUS_OPTIONS, v, 'primary'),
      },
      { title: '开始日期', dataIndex: 'start_date', width: 120 },
      { title: '结束日期', dataIndex: 'end_date', width: 120 },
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
    entityLabel: '迭代',
    defaultForm: DEFAULT_FORM,
    getDetailApi: getIterationDetailApi,
    createApi: (values) => createIterationApi(mapToApi(values)),
    updateApi: (id, values) => updateIterationApi(id, mapToApi(values)),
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
        content: `确定删除迭代「${row.name}」吗？`,
        okType: 'danger',
        onOk: async () => {
          await deleteIterationApi([row.id])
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
        defaultValues={{ project_id: '', name: '', code: '', iteration_status: '' }}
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
        <FormField name="迭代名称" layout="compact">
          <Input placeholder="请输入迭代名称" {...searchForm.register('name')} />
        </FormField>
        <FormField name="编码" layout="compact">
          <Input placeholder="请输入编码" {...searchForm.register('code')} />
        </FormField>
        <FormField name="迭代状态" layout="compact">
          <Controller
            control={searchForm.control}
            name="iteration_status"
            render={({ field }) => (
              <Select
                placeholder="全部状态"
                value={field.value || undefined}
                onValueChange={(v) => field.onChange(v === '__all__' ? '' : v)}
                items={[{ id: '__all__', label: '全部', value: '__all__' }, ...ITERATION_STATUS_OPTIONS]}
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
      <FormField name="版本">
        <Controller
          control={modal.form.control}
          name="version_id"
          render={({ field }) => (
            <VersionSelect projectId={watchedProjectId} value={field.value} onValueChange={field.onChange} />
          )}
        />
      </FormField>
      <FormField name="迭代名称" required showError={modal.form.formState.errors.name} errorMsg="请输入迭代名称">
        <Input placeholder="请输入迭代名称" {...modal.form.register('name', { required: true })} />
      </FormField>
      <FormField name="编码" required showError={modal.form.formState.errors.code} errorMsg="请输入编码">
        <Input placeholder="请输入唯一编码" {...modal.form.register('code', { required: true })} />
      </FormField>
      <FormField name="迭代状态">
        <Controller
          control={modal.form.control}
          name="iteration_status"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange} items={ITERATION_STATUS_OPTIONS} className="w-full" />
          )}
        />
      </FormField>
      <FormField name="开始日期">
        <Input type="date" {...modal.form.register('start_date')} />
      </FormField>
      <FormField name="结束日期">
        <Input type="date" {...modal.form.register('end_date')} />
      </FormField>
      <FormField name="迭代目标">
        <Textarea rows={2} className="w-full" placeholder="迭代目标" {...modal.form.register('goal')} />
      </FormField>
      <FormField name="描述">
        <Textarea rows={2} className="w-full" placeholder="备注" {...modal.form.register('description')} />
      </FormField>
    </div>
  )

  const detailContent = (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <DetailField label="迭代名称" value={modal.detail.name} span={2} />
      <DetailField label="编码" value={modal.detail.code} />
      <DetailField label="项目" value={lookups.getProjectName(modal.detail.project_id)} />
      <DetailField label="版本" value={lookups.getVersionName(modal.detail.version_id)} />
      <DetailField label="迭代状态" value={renderOptionLabel(ITERATION_STATUS_OPTIONS, modal.detail.iteration_status)} />
      <DetailField label="开始日期" value={modal.detail.start_date} />
      <DetailField label="结束日期" value={modal.detail.end_date} />
      <DetailField label="迭代目标" value={modal.detail.goal} span={2} />
      <DetailField label="描述" value={modal.detail.description} span={2} />
      <DetailField label="创建时间" value={modal.detail.created_time} />
      <DetailField label="更新时间" value={modal.detail.updated_time} />
    </div>
  )

  const iterationStatus = searchForm.watch('iteration_status')
  const countQuery = projectCountQuery(searchForm.watch('project_id'))

  const table = (
    <RecordCardBoard
      listApi={listIterationApi}
      countQuery={countQuery}
      statusField="iteration_status"
      statuses={ITERATION_CARD_STATUSES}
      activeStatus={iterationStatus}
      onStatusChange={(status) => {
        searchForm.setValue('iteration_status', status)
        crud.handleSearch(omitEmptyQuery({ ...searchForm.getValues(), iteration_status: status }, ID_FIELDS))
      }}
      loading={crud.loading}
      pagination={crud.pagination}
      onPageChange={crud.handlePageChange}
      selectedKeys={crud.selectedRowKeys}
      onSelectedKeysChange={crud.setSelectedRowKeys}
      allLabel="全部迭代"
      emptyText="暂无迭代"
      items={(crud.tableData ?? []).map((row) => ({
        id: row.id,
        code: row.code,
        title: row.name,
        time: shortCardTime(row.start_date || row.created_time),
        tags: renderEnumTag(ITERATION_STATUS_OPTIONS, row.iteration_status, 'primary'),
        meta: (
          <span className="truncate">
            {lookups.getProjectName(row.project_id)}
            {row.end_date ? ` · ${row.end_date}` : ''}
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

export default useProjectIterationPage
