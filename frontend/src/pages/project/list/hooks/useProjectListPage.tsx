import { useMemo, useRef } from 'react'
import { IconArchive, IconPlayerPlay, IconRoad } from '@tabler/icons-react'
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
  createProjectApi,
  deleteProjectApi,
  getProjectDetailApi,
  listProjectApi,
  updateProjectApi,
} from '@/api/project'
import toast from '@/utils/core/toast'
import { useCrudModal } from '@/hooks/useCrudModal'
import useFlatCrudPage from '@/hooks/useFlatCrudPage'
import { buildIndexColumn, buildOpColumn, renderStatusTag } from '@/utils/framework/tableHelpers'
import UserSelect from '../../components/UserSelect'
import RecordCardBoard, { shortCardTime, type RecordStatusOption } from '../../components/RecordCardBoard'
import {
  FLAT_CRUD_PAGE_OPTS,
  PROJECT_STATUS_OPTIONS,
  renderEnumTag,
  renderOptionLabel,
} from '../../constants'
import { useProjectLookups, UserAvatarCell } from '../../hooks/useProjectLookups'
import { bindNumberInputField } from '@/utils/core/formNumber'
import { DetailField, mapEntityToApi, mapEntityToForm } from '../../utils'

const ID_FIELDS = ['owner_id']

const PROJECT_CARD_STATUSES: RecordStatusOption[] = [
  { value: 'planning', label: '规划中', tone: 'blue', icon: IconRoad },
  { value: 'active', label: '进行中', tone: 'amber', icon: IconPlayerPlay },
  { value: 'archived', label: '已归档', tone: 'green', icon: IconArchive },
]

const DEFAULT_FORM = {
  name: '',
  code: '',
  project_status: 'planning',
  owner_id: '',
  start_date: '',
  end_date: '',
  sort_order: 0,
  status: '0',
  description: '',
}

export function useProjectListPage() {
  const handlersRef = useRef<any>({})
  const lookups = useProjectLookups()
  const searchForm = useForm({ defaultValues: { name: '', code: '', project_status: '', status: '' } })

  const crud = useFlatCrudPage({
    ...FLAT_CRUD_PAGE_OPTS,
    defaultPageSize: 12,
    listApi: listProjectApi,
    deleteApi: deleteProjectApi,
    scrollX: 1600,
    columnDeps: [lookups.loading, lookups.projects, lookups.users],
    buildColumns: ({ buildRowActions, pagination }) => [
      buildIndexColumn(pagination),
      { title: '项目名称', dataIndex: 'name', width: 180, ellipsis: true },
      { title: '项目编码', dataIndex: 'code', width: 120 },
      {
        title: '项目状态',
        dataIndex: 'project_status',
        width: 100,
        render: (v: string) => renderEnumTag(PROJECT_STATUS_OPTIONS, v, 'primary'),
      },
      {
        title: '负责人',
        dataIndex: 'owner_id',
        width: 140,
        render: (id: number) => lookups.renderUser(id),
      },
      { title: '开始日期', dataIndex: 'start_date', width: 120 },
      { title: '结束日期', dataIndex: 'end_date', width: 120 },
      { title: '排序', dataIndex: 'sort_order', width: 80 },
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
    entityLabel: '项目',
    defaultForm: DEFAULT_FORM,
    getDetailApi: getProjectDetailApi,
    createApi: (values) => createProjectApi(mapEntityToApi(values, ID_FIELDS, [], ['sort_order'])),
    updateApi: (id, values) => updateProjectApi(id, mapEntityToApi(values, ID_FIELDS, [], ['sort_order'])),
    mapDetailToForm: (data) => mapEntityToForm(data, ID_FIELDS),
    onSuccess: crud.loadData,
  })

  handlersRef.current = {
    openDetail: (row: any) => modal.openModal('detail', row),
    openEdit: (row: any) => modal.openModal('edit', row),
    handleDelete: (row: any) => {
      confirm({
        title: '删除确认',
        content: `确定删除项目「${row.name}」吗？`,
        okType: 'danger',
        onOk: async () => {
          await deleteProjectApi([row.id])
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
        defaultValues={{ name: '', code: '', project_status: '', status: '' }}
      >
        <FormField name="项目名称" layout="compact">
          <Input placeholder="请输入项目名称" {...searchForm.register('name')} />
        </FormField>
        <FormField name="项目编码" layout="compact">
          <Input placeholder="请输入项目编码" {...searchForm.register('code')} />
        </FormField>
        <FormField name="项目状态" layout="compact">
          <Controller
            control={searchForm.control}
            name="project_status"
            render={({ field }) => (
              <Select
                placeholder="全部状态"
                value={field.value || undefined}
                onValueChange={(v) => field.onChange(v === '__all__' ? '' : v)}
                items={[{ id: '__all__', label: '全部', value: '__all__' }, ...PROJECT_STATUS_OPTIONS]}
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
      <FormField name="项目名称" required showError={modal.form.formState.errors.name} errorMsg="请输入项目名称">
        <Input placeholder="请输入项目名称" {...modal.form.register('name', { required: true })} />
      </FormField>
      <FormField name="项目编码" required showError={modal.form.formState.errors.code} errorMsg="请输入项目编码">
        <Input placeholder="请输入唯一项目编码" {...modal.form.register('code', { required: true })} />
      </FormField>
      <FormField name="项目状态">
        <Controller
          control={modal.form.control}
          name="project_status"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange} items={PROJECT_STATUS_OPTIONS} className="w-full" />
          )}
        />
      </FormField>
      <FormField name="负责人">
        <Controller
          control={modal.form.control}
          name="owner_id"
          render={({ field }) => (
            <UserSelect value={field.value} onValueChange={field.onChange} />
          )}
        />
      </FormField>
      <FormField name="开始日期">
        <Input type="date" {...modal.form.register('start_date')} />
      </FormField>
      <FormField name="结束日期">
        <Input type="date" {...modal.form.register('end_date')} />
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
              <Radio value="0" id="project-status-0">启用</Radio>
              <Radio value="1" id="project-status-1">停用</Radio>
            </RadioGroup>
          )}
        />
      </FormField>
      <FormField name="描述">
        <Textarea rows={3} className="w-full" placeholder="项目简介或备注" {...modal.form.register('description')} />
      </FormField>
    </div>
  )

  const detailContent = (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <DetailField label="项目名称" value={modal.detail.name} span={2} />
      <DetailField label="项目编码" value={modal.detail.code} />
      <DetailField label="项目状态" value={renderOptionLabel(PROJECT_STATUS_OPTIONS, modal.detail.project_status)} />
      <DetailField label="负责人" value={<UserAvatarCell id={modal.detail.owner_id} />} />
      <DetailField label="排序" value={modal.detail.sort_order} />
      <DetailField label="开始日期" value={modal.detail.start_date} />
      <DetailField label="结束日期" value={modal.detail.end_date} />
      <DetailField label="启用状态" value={<StatusTag value={modal.detail.status} />} span={2} />
      <DetailField label="描述" value={modal.detail.description} span={2} />
      <DetailField label="创建时间" value={modal.detail.created_time} />
      <DetailField label="更新时间" value={modal.detail.updated_time} />
    </div>
  )

  const projectStatus = searchForm.watch('project_status')
  const countQuery = {
    name: searchForm.watch('name'),
    code: searchForm.watch('code'),
    status: searchForm.watch('status'),
  }

  const table = (
    <RecordCardBoard
      listApi={listProjectApi}
      countQuery={countQuery}
      statusField="project_status"
      statuses={PROJECT_CARD_STATUSES}
      activeStatus={projectStatus}
      onMetricClick={(status) => {
        searchForm.setValue('project_status', status)
        crud.handleSearch({ ...searchForm.getValues(), project_status: status })
      }}
      onStatusChange={(status) => {
        searchForm.setValue('project_status', status)
        crud.handleSearch({ ...searchForm.getValues(), project_status: status })
      }}
      loading={crud.loading}
      pagination={crud.pagination}
      onPageChange={crud.handlePageChange}
      selectedKeys={crud.selectedRowKeys}
      onSelectedKeysChange={crud.setSelectedRowKeys}
      allLabel="全部项目"
      emptyText="暂无项目"
      items={(crud.tableData ?? []).map((row) => ({
        id: row.id,
        code: row.code,
        title: row.name,
        time: shortCardTime(row.created_time),
        tags: (
          <>
            {renderEnumTag(PROJECT_STATUS_OPTIONS, row.project_status, 'primary')}
            <StatusTag value={row.status} />
          </>
        ),
        meta: <UserAvatarCell id={row.owner_id} />,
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

export default useProjectListPage
