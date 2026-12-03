import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import Select from '@ntestercui/Select'
import { Button } from '@ntestercui/Button'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import SearchBar from '@/components/core/SearchBar'
import { StatusTag } from '@/components/core/StatusTag'
import { confirm } from '@/utils/core/modal'
import {
  createTestCaseApi,
  createTestCaseModuleApi,
  deleteTestCaseApi,
  getTestCaseDetailApi,
  getTestCaseModuleTreeApi,
  listTestCaseApi,
  updateTestCaseApi,
} from '@/api/project'
import type { ProjectTestCaseModuleTreeNode, ProjectTestCaseModuleTreeSummary } from '@/api/project/types'
import toast from '@/utils/core/toast'
import { useCrudModal } from '@/hooks/useCrudModal'
import useFlatCrudPage from '@/hooks/useFlatCrudPage'
import { buildIndexColumn, buildOpColumn, renderStatusTag } from '@/utils/framework/tableHelpers'
import ProjectSelect from '../../components/ProjectSelect'
import RequirementSelect from '../../components/RequirementSelect'
import {
  FLAT_CRUD_PAGE_OPTS,
  AUTOMATION_STATUS_OPTIONS,
  CASE_STATUS_OPTIONS,
  CASE_TYPE_OPTIONS,
  PRIORITY_OPTIONS,
  readProjectTestCaseProjectId,
  renderEnumTag,
  renderOptionLabel,
  renderPriorityTag,
  writeProjectTestCaseProjectId,
} from '../../constants'
import { useProjectLookups } from '../../hooks/useProjectLookups'
import { DetailField, mapEntityToApi, mapEntityToForm } from '../../utils'
import type { ProjectTestCaseModuleScope } from '../components/ProjectTestCaseModuleAside'

const ID_FIELDS = ['project_id', 'requirement_id', 'module_id']
const REQUIRED_ID_FIELDS = ['project_id']

const DEFAULT_FORM = {
  project_id: '',
  requirement_id: '',
  module_id: '',
  title: '',
  code: '',
  case_type: 'functional',
  case_status: 'draft',
  priority: 'P2',
  automation_status: 'manual',
  precondition: '',
  steps_json: '',
  expected_result: '',
  status: '0',
  description: '',
}

const EMPTY_MODULE_SUMMARY: ProjectTestCaseModuleTreeSummary = {
  tree: [],
  total_cases: 0,
  ungrouped_cases: 0,
}

function flattenModules(
  nodes: ProjectTestCaseModuleTreeNode[],
  prefix = '',
): { id: string; label: string; value: string }[] {
  const out: { id: string; label: string; value: string }[] = []
  nodes.forEach((node) => {
    const label = prefix ? `${prefix} / ${node.name}` : node.name
    out.push({ id: String(node.id), label, value: String(node.id) })
    if (node.children?.length) out.push(...flattenModules(node.children, label))
  })
  return out
}

function buildModuleNameMap(nodes: ProjectTestCaseModuleTreeNode[], prefix = '', map = new Map<number, string>()) {
  nodes.forEach((node) => {
    const label = prefix ? `${prefix} / ${node.name}` : node.name
    map.set(node.id, label)
    if (node.children?.length) buildModuleNameMap(node.children, label, map)
  })
  return map
}

const mapToApi = (values: Record<string, unknown>) => {
  const next = mapEntityToApi(values, ID_FIELDS, REQUIRED_ID_FIELDS)
  const raw = next.steps_json
  delete next.steps_json
  if (raw && typeof raw === 'string' && raw.trim()) {
    try {
      next.steps = JSON.parse(raw)
    } catch {
      next.steps = raw
    }
  } else {
    next.steps = null
  }
  return next
}

const mapToForm = (data: Record<string, unknown>) => {
  const next = mapEntityToForm(data, ID_FIELDS)
  const steps = data.steps
  if (steps) {
    next.steps_json = typeof steps === 'string' ? steps : JSON.stringify(steps, null, 2)
  } else {
    next.steps_json = ''
  }
  return next
}

const stripTestCaseSearchParams = (params: Record<string, unknown>) => {
  const { tags, execution_status, ...rest } = params
  return rest
}

function buildModuleFilter(scope: ProjectTestCaseModuleScope) {
  if (scope === 'all') return {}
  if (scope === 'ungrouped') return { ungrouped: true }
  return { module_id: scope }
}

export function useProjectTestCasePage() {
  const handlersRef = useRef<any>({})
  const moduleScopeRef = useRef<ProjectTestCaseModuleScope>('all')
  const lookups = useProjectLookups()
  const [moduleScope, setModuleScope] = useState<ProjectTestCaseModuleScope>('all')
  const [moduleSummary, setModuleSummary] = useState<ProjectTestCaseModuleTreeSummary>(EMPTY_MODULE_SUMMARY)
  const [moduleModalOpen, setModuleModalOpen] = useState(false)
  const [moduleSubmitting, setModuleSubmitting] = useState(false)
  const [moduleForm, setModuleForm] = useState({ name: '', parent_id: '' })
  const restoredSearchRef = useRef(false)

  const storedProjectId = readProjectTestCaseProjectId()
  const searchForm = useForm({
    defaultValues: {
      project_id: storedProjectId ? String(storedProjectId) : '',
      title: '',
      code: '',
      case_status: '',
    },
  })
  const watchedSearchProjectId = searchForm.watch('project_id')

  moduleScopeRef.current = moduleScope

  const moduleNameMap = useMemo(() => buildModuleNameMap(moduleSummary.tree), [moduleSummary.tree])
  const moduleOptions = useMemo(() => flattenModules(moduleSummary.tree), [moduleSummary.tree])

  const loadModuleTree = useCallback(async (projectId: number) => {
    try {
      const res = await getTestCaseModuleTreeApi(projectId)
      const data = (res as { data?: ProjectTestCaseModuleTreeSummary })?.data ?? res
      setModuleSummary({
        tree: data?.tree ?? [],
        total_cases: data?.total_cases ?? 0,
        ungrouped_cases: data?.ungrouped_cases ?? 0,
      })
    } catch (error) {
      setModuleSummary(EMPTY_MODULE_SUMMARY)
      toast.error(error instanceof Error ? error.message : '加载用例分组失败')
    }
  }, [])

  const persistProjectId = useCallback((raw: unknown) => {
    const id = Number(raw)
    if (Number.isFinite(id) && id > 0) writeProjectTestCaseProjectId(id)
    else writeProjectTestCaseProjectId(undefined)
  }, [])

  const activeProjectId = useMemo(() => {
    const raw = watchedSearchProjectId
    const id = Number(raw)
    return Number.isFinite(id) && id > 0 ? id : null
  }, [watchedSearchProjectId])

  useEffect(() => {
    if (!activeProjectId) {
      setModuleSummary(EMPTY_MODULE_SUMMARY)
      setModuleScope('all')
      return
    }
    void loadModuleTree(activeProjectId)
  }, [activeProjectId, loadModuleTree])

  const refreshModuleTree = useCallback(async () => {
    if (!activeProjectId) return
    await loadModuleTree(activeProjectId)
  }, [activeProjectId, loadModuleTree])

  const crud = useFlatCrudPage({
    ...FLAT_CRUD_PAGE_OPTS,
    listApi: (params) =>
      listTestCaseApi(
        stripTestCaseSearchParams(
          mapToApi({
            ...(params ?? {}),
            ...buildModuleFilter(moduleScopeRef.current),
          }),
        ),
      ),
    deleteApi: deleteTestCaseApi,
    scrollX: 1900,
    columnDeps: [lookups.loading, lookups.projects, lookups.users, moduleNameMap],
    buildColumns: ({ buildRowActions, pagination }) => [
      buildIndexColumn(pagination),
      { title: '标题', dataIndex: 'title', width: 180, ellipsis: true },
      { title: '编码', dataIndex: 'code', width: 120 },
      {
        title: '所属模块',
        dataIndex: 'module_id',
        width: 160,
        ellipsis: true,
        render: (id: number | null) => (id ? moduleNameMap.get(id) ?? `#${id}` : '未分组'),
      },
      {
        title: '项目',
        dataIndex: 'project_id',
        width: 140,
        ellipsis: true,
        render: (id: number) => lookups.getProjectName(id),
      },
      {
        title: '用例类型',
        dataIndex: 'case_type',
        width: 90,
        render: (v: string) => renderEnumTag(CASE_TYPE_OPTIONS, v, 'secondary'),
      },
      {
        title: '用例状态',
        dataIndex: 'case_status',
        width: 100,
        render: (v: string) => renderEnumTag(CASE_STATUS_OPTIONS, v, 'primary'),
      },
      {
        title: '优先级',
        dataIndex: 'priority',
        width: 80,
        render: (v: string) => renderPriorityTag(v),
      },
      {
        title: '自动化',
        dataIndex: 'automation_status',
        width: 90,
        render: (v: string) => renderEnumTag(AUTOMATION_STATUS_OPTIONS, v, 'secondary'),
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

  const handleSearchBound = useCallback(
    (values: Record<string, unknown>) => {
      persistProjectId(values.project_id)
      crud.handleSearch(stripTestCaseSearchParams(mapToApi(values)))
    },
    [crud, persistProjectId],
  )

  useEffect(() => {
    if (restoredSearchRef.current || lookups.loading) return
    const stored = readProjectTestCaseProjectId()
    if (!stored || !lookups.projects.has(stored)) return
    restoredSearchRef.current = true
    const values = {
      project_id: String(stored),
      title: searchForm.getValues('title'),
      code: searchForm.getValues('code'),
      case_status: searchForm.getValues('case_status'),
    }
    searchForm.setValue('project_id', values.project_id)
    crud.handleSearch(stripTestCaseSearchParams(mapToApi(values)))
  }, [crud, lookups.loading, lookups.projects, searchForm])

  const handleScopeChange = useCallback(
    (scope: ProjectTestCaseModuleScope) => {
      setModuleScope(scope)
      void crud.loadData({ page: 1 })
    },
    [crud],
  )

  const modal = useCrudModal({
    entityLabel: '测试用例',
    defaultForm: DEFAULT_FORM,
    getDetailApi: getTestCaseDetailApi,
    createApi: (values) => createTestCaseApi(mapToApi(values)),
    updateApi: (id, values) => updateTestCaseApi(id, mapToApi(values)),
    mapDetailToForm: mapToForm,
    onSuccess: async () => {
      await crud.loadData()
      await refreshModuleTree()
    },
  })

  const watchedProjectId = modal.form.watch('project_id')

  handlersRef.current = {
    openDetail: (row: any) => modal.openModal('detail', row),
    openEdit: (row: any) => modal.openModal('edit', row),
    handleDelete: (row: any) => {
      confirm({
        title: '删除确认',
        content: `确定删除测试用例「${row.title}」吗？`,
        okType: 'danger',
        onOk: async () => {
          await deleteTestCaseApi([row.id])
          toast.success('删除成功')
          await crud.loadData()
          await refreshModuleTree()
        },
      })
    },
  }

  const openCreateCase = useCallback(() => {
    modal.openModal('create')
    if (activeProjectId) {
      modal.form.setValue('project_id', String(activeProjectId))
    }
    if (typeof moduleScope === 'number') {
      modal.form.setValue('module_id', String(moduleScope))
    }
  }, [activeProjectId, modal, moduleScope])

  const openCreateModule = useCallback(() => {
    if (!activeProjectId) {
      toast.warning('请先在筛选条件中选择项目')
      return
    }
    setModuleForm({
      name: '',
      parent_id: typeof moduleScope === 'number' ? String(moduleScope) : '',
    })
    setModuleModalOpen(true)
  }, [activeProjectId, moduleScope])

  const submitModule = useCallback(async () => {
    if (!activeProjectId) return
    const name = moduleForm.name.trim()
    if (!name) {
      toast.warning('请输入模块名称')
      return
    }
    setModuleSubmitting(true)
    try {
      await createTestCaseModuleApi({
        project_id: activeProjectId,
        parent_id: moduleForm.parent_id ? Number(moduleForm.parent_id) : null,
        name,
        sort_order: 0,
        status: '0',
      })
      toast.success('创建分组成功')
      writeProjectTestCaseProjectId(activeProjectId)
      setModuleModalOpen(false)
      await refreshModuleTree()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '创建分组失败')
    } finally {
      setModuleSubmitting(false)
    }
  }, [activeProjectId, moduleForm.name, moduleForm.parent_id, refreshModuleTree])

  const searchBar = useMemo(
    () => (
      <SearchBar
        form={searchForm}
        loading={crud.loading}
        onSearch={handleSearchBound}
        onReset={() => {
          setModuleScope('all')
          writeProjectTestCaseProjectId(undefined)
          crud.handleResetSearch()
        }}
        defaultValues={{ project_id: '', title: '', code: '', case_status: '' }}
      >
        <FormField name="项目" layout="compact">
          <Controller
            control={searchForm.control}
            name="project_id"
            render={({ field }) => (
              <ProjectSelect
                value={field.value}
                onValueChange={(value) => {
                  field.onChange(value)
                  persistProjectId(value)
                }}
              />
            )}
          />
        </FormField>
        <FormField name="标题" layout="compact">
          <Input placeholder="请输入标题" {...searchForm.register('title')} />
        </FormField>
        <FormField name="编码" layout="compact">
          <Input placeholder="请输入编码" {...searchForm.register('code')} />
        </FormField>
        <FormField name="用例状态" layout="compact">
          <Controller
            control={searchForm.control}
            name="case_status"
            render={({ field }) => (
              <Select
                placeholder="全部状态"
                value={field.value || undefined}
                onValueChange={(v) => field.onChange(v === '__all__' ? '' : v)}
                items={[{ id: '__all__', label: '全部', value: '__all__' }, ...CASE_STATUS_OPTIONS]}
                className="w-full"
              />
            )}
          />
        </FormField>
      </SearchBar>
    ),
    [crud, handleSearchBound, persistProjectId, searchForm],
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
      <FormField name="所属模块">
        <Controller
          control={modal.form.control}
          name="module_id"
          render={({ field }) => (
            <Select
              placeholder="未分组"
              value={field.value || undefined}
              onValueChange={(v) => field.onChange(v === '__none__' ? '' : v)}
              items={[{ id: '__none__', label: '未分组', value: '__none__' }, ...moduleOptions]}
              className="w-full"
            />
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
      <FormField name="标题" required showError={modal.form.formState.errors.title} errorMsg="请输入标题">
        <Input placeholder="请输入用例标题" {...modal.form.register('title', { required: true })} />
      </FormField>
      <FormField name="编码" required showError={modal.form.formState.errors.code} errorMsg="请输入编码">
        <Input placeholder="请输入唯一编码" {...modal.form.register('code', { required: true })} />
      </FormField>
      <FormField name="用例类型">
        <Controller
          control={modal.form.control}
          name="case_type"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange} items={CASE_TYPE_OPTIONS} className="w-full" />
          )}
        />
      </FormField>
      <FormField name="用例状态">
        <Controller
          control={modal.form.control}
          name="case_status"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange} items={CASE_STATUS_OPTIONS} className="w-full" />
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
      <FormField name="自动化状态">
        <Controller
          control={modal.form.control}
          name="automation_status"
          render={({ field }) => (
            <Select
              value={field.value}
              onValueChange={field.onChange}
              items={AUTOMATION_STATUS_OPTIONS}
              className="w-full"
            />
          )}
        />
      </FormField>
      <FormField name="前置条件">
        <Textarea rows={2} className="w-full" placeholder="前置条件" {...modal.form.register('precondition')} />
      </FormField>
      <FormField name="测试步骤 (JSON)">
        <Textarea
          rows={4}
          className="w-full font-mono text-sm"
          placeholder='[{"step": 1, "action": "...", "expected": "..."}]'
          {...modal.form.register('steps_json')}
        />
      </FormField>
      <FormField name="预期结果">
        <Textarea rows={2} className="w-full" placeholder="预期结果" {...modal.form.register('expected_result')} />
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
      <DetailField
        label="所属模块"
        value={
          modal.detail.module_id
            ? moduleNameMap.get(modal.detail.module_id) ?? `#${modal.detail.module_id}`
            : '未分组'
        }
      />
      <DetailField label="需求" value={lookups.getRequirementName(modal.detail.requirement_id)} />
      <DetailField label="用例类型" value={renderOptionLabel(CASE_TYPE_OPTIONS, modal.detail.case_type)} />
      <DetailField label="用例状态" value={renderEnumTag(CASE_STATUS_OPTIONS, modal.detail.case_status, 'primary')} />
      <DetailField label="优先级" value={renderPriorityTag(modal.detail.priority)} />
      <DetailField
        label="自动化状态"
        value={renderOptionLabel(AUTOMATION_STATUS_OPTIONS, modal.detail.automation_status)}
      />
      <DetailField label="启用状态" value={<StatusTag value={modal.detail.status} />} />
      <DetailField label="前置条件" value={modal.detail.precondition} span={2} />
      <DetailField
        label="测试步骤"
        value={
          modal.detail.steps
            ? typeof modal.detail.steps === 'string'
              ? modal.detail.steps
              : JSON.stringify(modal.detail.steps, null, 2)
            : '-'
        }
        span={2}
      />
      <DetailField label="预期结果" value={modal.detail.expected_result} span={2} />
      <DetailField label="描述" value={modal.detail.description} span={2} />
      <DetailField label="创建时间" value={modal.detail.created_time} />
      <DetailField label="更新时间" value={modal.detail.updated_time} />
    </div>
  )

  const moduleModal = (
    <Dialog
      open={moduleModalOpen}
      onOpenChange={setModuleModalOpen}
      size="sm"
      title="新建用例分组"
      hideFooter
      footer={
        <div className="flex justify-end gap-2 px-3.5 pt-3">
          <DialogClose>
            <Button colors="neutral" variant="light" disabled={moduleSubmitting}>
              取消
            </Button>
          </DialogClose>
          <Button disabled={moduleSubmitting} onClick={() => void submitModule()}>
            {moduleSubmitting ? '提交中…' : '确定'}
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        <FormField name="分组名称" required>
          <Input
            placeholder="例如：登录模块"
            value={moduleForm.name}
            onChange={(e) => setModuleForm((prev) => ({ ...prev, name: e.target.value }))}
          />
        </FormField>
        <FormField name="上级分组">
          <Select
            placeholder="作为顶级分组"
            value={moduleForm.parent_id || undefined}
            onValueChange={(v) => setModuleForm((prev) => ({ ...prev, parent_id: v === '__root__' ? '' : v }))}
            items={[{ id: '__root__', label: '顶级分组', value: '__root__' }, ...moduleOptions]}
            className="w-full"
          />
        </FormField>
      </div>
    </Dialog>
  )

  return {
    ...crud,
    modal,
    searchBar,
    formContent,
    detailContent,
    moduleModal,
    moduleSummary,
    moduleScope,
    onScopeChange: handleScopeChange,
    onAddModule: openCreateModule,
    onAdd: openCreateCase,
    modalSize: 'lg' as const,
  }
}

export default useProjectTestCasePage
