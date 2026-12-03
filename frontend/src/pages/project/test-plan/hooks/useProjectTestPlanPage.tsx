import { useCallback, useMemo, useRef, useState } from 'react'
import { IconArchive, IconCircleCheck, IconFile, IconPlayerPlay } from '@tabler/icons-react'
import { Controller, useForm } from 'react-hook-form'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import { Button } from '@ntestercui/Button'
import Select from '@ntestercui/Select'
import FormField from '@/components/business/FormField'
import SearchBar from '@/components/core/SearchBar'
import { AppTable } from '@/components/core/tables'
import { StatusTag } from '@/components/core/StatusTag'
import { confirm } from '@/utils/core/modal'
import {
  bindTestPlanCasesApi,
  createTestPlanApi,
  deleteTestPlanApi,
  getTestPlanDetailApi,
  listTestPlanApi,
  listTestPlanCasesApi,
  listTestPlanDefectsApi,
  updateTestPlanApi,
} from '@/api/project'
import toast from '@/utils/core/toast'
import { useCrudModal } from '@/hooks/useCrudModal'
import useFlatCrudPage from '@/hooks/useFlatCrudPage'
import { buildIndexColumn, buildOpColumn, renderStatusTag } from '@/utils/framework/tableHelpers'
import RecordCardBoard, { shortCardTime, type RecordStatusOption } from '../../components/RecordCardBoard'
import ProjectSelect from '../../components/ProjectSelect'
import IterationSelect from '../../components/IterationSelect'
import VersionSelect from '../../components/VersionSelect'
import TestCaseSelect from '../../components/TestCaseSelect'
import UserSelect from '../../components/UserSelect'
import {
  FLAT_CRUD_PAGE_OPTS,
  CASE_STATUS_OPTIONS,
  CASE_TYPE_OPTIONS,
  PLAN_STATUS_OPTIONS,
  renderDefectSeverityTag,
  renderDefectStatusTag,
  renderEnumTag,
  renderOptionLabel,
  renderPriorityTag,
} from '../../constants'
import { useProjectLookups, UserAvatarCell } from '../../hooks/useProjectLookups'
import { DetailField, mapEntityToApi, mapEntityToForm, omitEmptyQuery, projectCountQuery } from '../../utils'

const PLAN_CARD_STATUSES: RecordStatusOption[] = [
  { value: 'draft', label: '草稿', tone: 'blue', icon: IconFile },
  { value: 'active', label: '进行中', tone: 'amber', icon: IconPlayerPlay },
  { value: 'completed', label: '已完成', tone: 'green', icon: IconCircleCheck },
  { value: 'archived', label: '已归档', tone: 'violet', icon: IconArchive },
]

const ID_FIELDS = ['project_id', 'iteration_id', 'version_id', 'owner_id']
const REQUIRED_ID_FIELDS = ['project_id']

const DEFAULT_FORM = {
  project_id: '',
  iteration_id: '',
  version_id: '',
  name: '',
  code: '',
  plan_status: 'draft',
  owner_id: '',
  start_date: '',
  end_date: '',
  scope_description: '',
  status: '0',
  description: '',
}

const mapToApi = (values: Record<string, unknown>) => mapEntityToApi(values, ID_FIELDS, REQUIRED_ID_FIELDS)
const mapToForm = (data: Record<string, unknown>) => mapEntityToForm(data, ID_FIELDS)

const planCaseColumns = [
  { title: '标题', dataIndex: 'title', width: 180, ellipsis: true },
  { title: '编码', dataIndex: 'code', width: 120 },
  {
    title: '类型',
    dataIndex: 'case_type',
    width: 90,
    render: (v: string) => renderEnumTag(CASE_TYPE_OPTIONS, v, 'secondary'),
  },
  {
    title: '状态',
    dataIndex: 'case_status',
    width: 90,
    render: (v: string) => renderEnumTag(CASE_STATUS_OPTIONS, v, 'primary'),
  },
  {
    title: '优先级',
    dataIndex: 'priority',
    width: 80,
    render: (v: string) => renderPriorityTag(v),
  },
]

const planDefectColumns = [
  { title: '标题', dataIndex: 'title', width: 180, ellipsis: true },
  { title: '编码', dataIndex: 'code', width: 120 },
  {
    title: '严重程度',
    dataIndex: 'severity',
    width: 90,
    render: (v: string) => renderDefectSeverityTag(v),
  },
  {
    title: '状态',
    dataIndex: 'defect_status',
    width: 90,
    render: (v: string) => renderDefectStatusTag(v),
  },
  {
    title: '优先级',
    dataIndex: 'priority',
    width: 80,
    render: (v: string) => renderPriorityTag(v),
  },
]

export function useProjectTestPlanPage() {
  const handlersRef = useRef<any>({})
  const lookups = useProjectLookups()
  const [planCases, setPlanCases] = useState<Api.ProjectModule.TestCase[]>([])
  const [planDefects, setPlanDefects] = useState<Api.ProjectModule.Defect[]>([])
  const [bindCaseId, setBindCaseId] = useState('')
  const [bindingLoading, setBindingLoading] = useState(false)
  const [relationsLoading, setRelationsLoading] = useState(false)

  const searchForm = useForm({
    defaultValues: { project_id: '', name: '', code: '', plan_status: '' },
  })

  const loadPlanRelations = useCallback(async (planId: number) => {
    setRelationsLoading(true)
    try {
      const [cases, defects] = await Promise.all([
        listTestPlanCasesApi(planId),
        listTestPlanDefectsApi(planId),
      ])
      setPlanCases(cases ?? [])
      setPlanDefects(defects ?? [])
    } finally {
      setRelationsLoading(false)
    }
  }, [])

  const crud = useFlatCrudPage({
    ...FLAT_CRUD_PAGE_OPTS,
    defaultPageSize: 12,
    listApi: listTestPlanApi,
    deleteApi: deleteTestPlanApi,
    scrollX: 1800,
    columnDeps: [lookups.loading, lookups.projects, lookups.users],
    buildColumns: ({ buildRowActions, pagination }) => [
      buildIndexColumn(pagination),
      { title: '计划名称', dataIndex: 'name', width: 160, ellipsis: true },
      { title: '编码', dataIndex: 'code', width: 120 },
      {
        title: '项目',
        dataIndex: 'project_id',
        width: 140,
        ellipsis: true,
        render: (id: number) => lookups.getProjectName(id),
      },
      {
        title: '计划状态',
        dataIndex: 'plan_status',
        width: 100,
        render: (v: string) => renderEnumTag(PLAN_STATUS_OPTIONS, v, 'primary'),
      },
      {
        title: '负责人',
        dataIndex: 'owner_id',
        width: 140,
        render: (id: number) => lookups.renderUser(id),
      },
      { title: '开始日期', dataIndex: 'start_date', width: 120 },
      { title: '结束日期', dataIndex: 'end_date', width: 120 },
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
    entityLabel: '测试计划',
    defaultForm: DEFAULT_FORM,
    getDetailApi: getTestPlanDetailApi,
    createApi: (values) => createTestPlanApi(mapToApi(values)),
    updateApi: (id, values) => updateTestPlanApi(id, mapToApi(values)),
    mapDetailToForm: mapToForm,
    onSuccess: crud.loadData,
  })

  const watchedProjectId = modal.form.watch('project_id')

  const handleBindCase = useCallback(async () => {
    if (!bindCaseId || !modal.detail.id) return
    setBindingLoading(true)
    try {
      await bindTestPlanCasesApi(modal.detail.id, [Number(bindCaseId)])
      toast.success('绑定成功')
      setBindCaseId('')
      await loadPlanRelations(modal.detail.id)
    } finally {
      setBindingLoading(false)
    }
  }, [bindCaseId, loadPlanRelations, modal.detail.id])

  handlersRef.current = {
    openDetail: async (row: any) => {
      setBindCaseId('')
      await modal.openModal('detail', row)
      if (row?.id) await loadPlanRelations(row.id)
    },
    openEdit: (row: any) => modal.openModal('edit', row),
    handleDelete: (row: any) => {
      confirm({
        title: '删除确认',
        content: `确定删除测试计划「${row.name}」吗？`,
        okType: 'danger',
        onOk: async () => {
          await deleteTestPlanApi([row.id])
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
        defaultValues={{ project_id: '', name: '', code: '', plan_status: '' }}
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
        <FormField name="计划名称" layout="compact">
          <Input placeholder="请输入计划名称" {...searchForm.register('name')} />
        </FormField>
        <FormField name="编码" layout="compact">
          <Input placeholder="请输入编码" {...searchForm.register('code')} />
        </FormField>
        <FormField name="计划状态" layout="compact">
          <Controller
            control={searchForm.control}
            name="plan_status"
            render={({ field }) => (
              <Select
                placeholder="全部状态"
                value={field.value || undefined}
                onValueChange={(v) => field.onChange(v === '__all__' ? '' : v)}
                items={[{ id: '__all__', label: '全部', value: '__all__' }, ...PLAN_STATUS_OPTIONS]}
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
      <FormField name="版本">
        <Controller
          control={modal.form.control}
          name="version_id"
          render={({ field }) => (
            <VersionSelect projectId={watchedProjectId} value={field.value} onValueChange={field.onChange} />
          )}
        />
      </FormField>
      <FormField name="计划名称" required showError={modal.form.formState.errors.name} errorMsg="请输入计划名称">
        <Input placeholder="请输入计划名称" {...modal.form.register('name', { required: true })} />
      </FormField>
      <FormField name="编码" required showError={modal.form.formState.errors.code} errorMsg="请输入编码">
        <Input placeholder="请输入唯一编码" {...modal.form.register('code', { required: true })} />
      </FormField>
      <FormField name="计划状态">
        <Controller
          control={modal.form.control}
          name="plan_status"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange} items={PLAN_STATUS_OPTIONS} className="w-full" />
          )}
        />
      </FormField>
      <FormField name="负责人">
        <Controller
          control={modal.form.control}
          name="owner_id"
          render={({ field }) => <UserSelect value={field.value} onValueChange={field.onChange} />}
        />
      </FormField>
      <FormField name="开始日期">
        <Input type="date" {...modal.form.register('start_date')} />
      </FormField>
      <FormField name="结束日期">
        <Input type="date" {...modal.form.register('end_date')} />
      </FormField>
      <FormField name="测试范围">
        <Textarea rows={2} className="w-full" placeholder="测试范围说明" {...modal.form.register('scope_description')} />
      </FormField>
      <FormField name="描述">
        <Textarea rows={2} className="w-full" placeholder="备注" {...modal.form.register('description')} />
      </FormField>
    </div>
  )

  const detailContent = (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <DetailField label="计划名称" value={modal.detail.name} span={2} />
        <DetailField label="编码" value={modal.detail.code} />
        <DetailField label="项目" value={lookups.getProjectName(modal.detail.project_id)} />
        <DetailField label="迭代" value={lookups.getIterationName(modal.detail.iteration_id)} />
        <DetailField label="版本" value={lookups.getVersionName(modal.detail.version_id)} />
        <DetailField label="计划状态" value={renderOptionLabel(PLAN_STATUS_OPTIONS, modal.detail.plan_status)} />
        <DetailField label="负责人" value={<UserAvatarCell id={modal.detail.owner_id} />} />
        <DetailField label="开始日期" value={modal.detail.start_date} />
        <DetailField label="结束日期" value={modal.detail.end_date} />
        <DetailField label="启用状态" value={<StatusTag value={modal.detail.status} />} />
        <DetailField label="测试范围" value={modal.detail.scope_description} span={2} />
        <DetailField label="描述" value={modal.detail.description} span={2} />
        <DetailField label="创建时间" value={modal.detail.created_time} />
        <DetailField label="更新时间" value={modal.detail.updated_time} />
      </div>

      <div>
        <div className="mb-2 text-sm font-medium">关联测试用例</div>
        <div className="mb-3 flex items-end gap-2">
          <div className="flex-1">
            <TestCaseSelect
              projectId={modal.detail.project_id}
              value={bindCaseId}
              onValueChange={setBindCaseId}
            />
          </div>
          <Button disabled={!bindCaseId || bindingLoading} onClick={() => void handleBindCase()}>
            {bindingLoading ? '绑定中…' : '绑定用例'}
          </Button>
        </div>
        <AppTable
          rowKey="id"
          loading={relationsLoading}
          columns={planCaseColumns}
          dataSource={planCases}
          scroll={{ x: 700 }}
          pagination={false}
        />
      </div>

      <div>
        <div className="mb-2 text-sm font-medium">关联缺陷</div>
        <AppTable
          rowKey="id"
          loading={relationsLoading}
          columns={planDefectColumns}
          dataSource={planDefects}
          scroll={{ x: 700 }}
          pagination={false}
        />
      </div>
    </div>
  )

  const planStatus = searchForm.watch('plan_status')
  const countQuery = projectCountQuery(searchForm.watch('project_id'))

  const table = (
    <RecordCardBoard
      listApi={listTestPlanApi}
      countQuery={countQuery}
      statusField="plan_status"
      statuses={PLAN_CARD_STATUSES}
      activeStatus={planStatus}
      onStatusChange={(status) => {
        searchForm.setValue('plan_status', status)
        crud.handleSearch(omitEmptyQuery({ ...searchForm.getValues(), plan_status: status }, ID_FIELDS))
      }}
      loading={crud.loading}
      pagination={crud.pagination}
      onPageChange={crud.handlePageChange}
      selectedKeys={crud.selectedRowKeys}
      onSelectedKeysChange={crud.setSelectedRowKeys}
      allLabel="全部计划"
      emptyText="暂无测试计划"
      items={(crud.tableData ?? []).map((row) => ({
        id: row.id,
        code: row.code,
        title: row.name,
        time: shortCardTime(row.start_date || row.created_time),
        tags: (
          <>
            {renderEnumTag(PLAN_STATUS_OPTIONS, row.plan_status, 'primary')}
            <StatusTag value={row.status} />
          </>
        ),
        meta: (
          <span className="flex min-w-0 items-center gap-2">
            <span className="truncate">{lookups.getProjectName(row.project_id)}</span>
            <UserAvatarCell id={row.owner_id} />
          </span>
        ),
      }))}
      onOpen={(id) => {
        const row = crud.tableData?.find((item) => item.id === id)
        if (row) void handlersRef.current.openDetail?.(row)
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

export default useProjectTestPlanPage
