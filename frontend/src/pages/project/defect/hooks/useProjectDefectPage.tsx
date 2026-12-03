import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import Select from '@ntestercui/Select'
import FormField from '@/components/business/FormField'
import SearchBar from '@/components/core/SearchBar'
import { confirm } from '@/utils/core/modal'
import {
  createDefectApi,
  deleteDefectApi,
  getDefectDetailApi,
  getDefectStatsApi,
  listDefectApi,
  updateDefectApi,
  type DefectStatMetric,
  type DefectStats,
} from '@/api/project'
import { createCommentApi } from '@/api/comment'
import type { DefectAssignPayload } from '../components/DefectAssignDialog'
import type { DefectResolvePayload } from '../components/DefectResolveDialog'
import toast from '@/utils/core/toast'
import { useCrudModal } from '@/hooks/useCrudModal'
import useFlatCrudPage from '@/hooks/useFlatCrudPage'
import { buildOpColumn } from '@/utils/framework/tableHelpers'
import ProjectSelect from '../../components/ProjectSelect'
import RequirementSelect from '../../components/RequirementSelect'
import IterationSelect from '../../components/IterationSelect'
import VersionSelect from '../../components/VersionSelect'
import TestCaseSelect from '../../components/TestCaseSelect'
import UserSelect from '../../components/UserSelect'
import {
  FLAT_CRUD_PAGE_OPTS,
  DEFECT_SEVERITY_OPTIONS,
  DEFECT_STATUS_OPTIONS,
  PRIORITY_OPTIONS,
  labelOf,
  renderDefectSeverityTag,
  renderDefectStatusTag,
  renderPriorityTag,
} from '../../constants'
import { useProjectLookups } from '../../hooks/useProjectLookups'
import { mapEntityToApi, mapEntityToForm, omitEmptyQuery } from '../../utils'

const WangEditor = lazy(() => import('@/components/common/WangEditor'))

const ID_FIELDS = [
  'project_id',
  'requirement_id',
  'test_case_id',
  'iteration_id',
  'found_version_id',
  'fixed_version_id',
  'reporter_id',
  'assignee_id',
]
const REQUIRED_ID_FIELDS = ['project_id']

const DEFAULT_FORM = {
  project_id: '',
  requirement_id: '',
  test_case_id: '',
  iteration_id: '',
  found_version_id: '',
  fixed_version_id: '',
  title: '',
  code: '',
  severity: 'major',
  defect_status: 'open',
  priority: 'P2',
  reporter_id: '',
  assignee_id: '',
  cc_ids: [] as number[],
  environment: '',
  steps_to_reproduce: '',
  resolution: '',
  status: '0',
  description: '',
}

const mapToApi = (values: Record<string, unknown>) => mapEntityToApi(values, ID_FIELDS, REQUIRED_ID_FIELDS)
const mapToForm = (data: Record<string, unknown>) => mapEntityToForm(data, ID_FIELDS)

function formatDateTime(value?: string) {
  if (!value) return '-'
  const text = String(value).replace('T', ' ')
  const m = text.match(/(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})/)
  if (m) return `${m[1]} ${m[2]}`
  const m2 = text.match(/(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/)
  if (m2) return `${m2[1]} ${m2[2]}:00`
  return text.slice(0, 19)
}

function buildCopyCode(code?: string) {
  const base = (code || 'BUG').slice(0, 48)
  const stamp = Date.now().toString(36).slice(-4)
  return `${base}-c${stamp}`
}

export function useProjectDefectPage() {
  const handlersRef = useRef<any>({})
  const lookups = useProjectLookups()
  const searchForm = useForm({
    defaultValues: { project_id: '', title: '', code: '', defect_status: '' },
  })
  const [stats, setStats] = useState<DefectStats | null>(null)
  const [statsLoading, setStatsLoading] = useState(false)
  const [activeStatKey, setActiveStatKey] = useState<string | null>('total')
  const [assignRow, setAssignRow] = useState<any>(null)
  const [assignSubmitting, setAssignSubmitting] = useState(false)
  const [resolveRow, setResolveRow] = useState<any>(null)
  const [resolveSubmitting, setResolveSubmitting] = useState(false)
  const [viewId, setViewId] = useState<number | null>(null)
  const [viewDetail, setViewDetail] = useState<Record<string, any> | null>(null)
  const [viewLoading, setViewLoading] = useState(false)
  const viewIdRef = useRef<number | null>(null)

  const loadStats = useCallback(async (projectId?: string) => {
    setStatsLoading(true)
    try {
      const data = await getDefectStatsApi(
        projectId ? { project_id: Number(projectId) } : undefined,
      )
      setStats(data)
    } catch {
      /* 统计失败不阻断列表 */
    } finally {
      setStatsLoading(false)
    }
  }, [])

  const crud = useFlatCrudPage({
    ...FLAT_CRUD_PAGE_OPTS,
    listApi: listDefectApi,
    deleteApi: deleteDefectApi,
    defaultPageSize: 20,
    scrollX: 1680,
    columnDeps: [lookups.loading, lookups.projects, lookups.users, lookups.versions],
    buildColumns: ({ buildRowActions }) => [
      {
        title: 'ID',
        dataIndex: 'id',
        width: 72,
        align: 'center' as const,
        render: (id: number) => <span className="defect-code-cell">{id}</span>,
      },
      {
        title: 'Bug标题',
        dataIndex: 'title',
        width: 280,
        ellipsis: true,
        render: (title: string, row: any) => (
          <button
            type="button"
            className="defect-title-link truncate max-w-full text-left"
            onClick={() => handlersRef.current.openDetail?.(row)}
            title={title}
          >
            {title || '-'}
          </button>
        ),
      },
      {
        title: '级别',
        dataIndex: 'severity',
        width: 72,
        align: 'center' as const,
        render: (v: string) => renderDefectSeverityTag(v),
      },
      {
        title: 'P',
        dataIndex: 'priority',
        width: 56,
        align: 'center' as const,
        render: (v: string) => renderPriorityTag(v),
      },
      {
        title: '状态',
        dataIndex: 'defect_status',
        width: 88,
        align: 'center' as const,
        render: (v: string) => renderDefectStatusTag(v),
      },
      {
        title: '创建者',
        dataIndex: 'reporter_id',
        width: 140,
        ellipsis: true,
        render: (id: number) => lookups.renderUser(id),
      },
      {
        title: '创建日期',
        dataIndex: 'created_time',
        width: 168,
        render: (v: string) => formatDateTime(v),
      },
      {
        title: '影响版本',
        dataIndex: 'found_version_id',
        width: 120,
        ellipsis: true,
        render: (id: number) => lookups.getVersionName(id) || '-',
      },
      {
        title: '指派给',
        dataIndex: 'assignee_id',
        width: 140,
        ellipsis: true,
        render: (id: number) => lookups.renderUser(id),
      },
      {
        title: '方案',
        dataIndex: 'resolution',
        width: 140,
        ellipsis: true,
        render: (v: string) => {
          if (!v) return '-'
          const text = String(v).replace(/<[^>]+>/g, '').trim()
          return text || '-'
        },
      },
      {
        ...buildOpColumn(196),
        render: (_: any, row: any) =>
          buildRowActions(row, [
            {
              key: 'assign',
              label: '快捷指派',
              onClick: () => handlersRef.current.openAssign?.(row),
            },
            {
              key: 'resolve',
              label: '解决',
              disabled: row.defect_status === 'closed' || row.defect_status === 'fixed',
              onClick: () => handlersRef.current.openResolve?.(row),
            },
            {
              key: 'closeBug',
              label: '关闭BUG',
              disabled: row.defect_status === 'closed',
              onClick: () => handlersRef.current.handleClose?.(row),
            },
            {
              key: 'copy',
              label: '快捷复制',
              onClick: () => handlersRef.current.handleCopy?.(row),
            },
            { key: 'edit', label: '编辑', onClick: () => handlersRef.current.openEdit?.(row) },
            {
              key: 'delete',
              label: '删除',
              danger: true,
              onClick: () => handlersRef.current.handleDelete?.(row),
            },
          ]),
      },
    ],
  })

  const closeDetail = useCallback(() => {
    viewIdRef.current = null
    setViewId(null)
    setViewDetail(null)
  }, [])

  const reloadView = useCallback(async (id?: number | null) => {
    const target = id ?? viewIdRef.current
    if (!target) return
    setViewLoading(true)
    try {
      const data = await getDefectDetailApi(target)
      if (viewIdRef.current !== target) return
      setViewDetail(data)
      setViewId(target)
    } catch {
      if (viewIdRef.current === target) closeDetail()
    } finally {
      setViewLoading(false)
    }
  }, [closeDetail])

  const openDetail = useCallback((row: { id: number }) => {
    viewIdRef.current = row.id
    setViewId(row.id)
    setViewDetail(null)
    void reloadView(row.id)
  }, [reloadView])

  const modal = useCrudModal({
    entityLabel: '缺陷',
    defaultForm: DEFAULT_FORM,
    getDetailApi: getDefectDetailApi,
    createApi: (values) => createDefectApi(mapToApi(values)),
    updateApi: (id, values) => updateDefectApi(id, mapToApi(values)),
    mapDetailToForm: mapToForm,
    onSuccess: async () => {
      await crud.loadData()
      await loadStats(searchForm.getValues('project_id'))
      if (viewIdRef.current) await reloadView(viewIdRef.current)
    },
  })

  const watchedProjectId = modal.form.watch('project_id')
  const searchProjectId = searchForm.watch('project_id')

  useEffect(() => {
    void loadStats(searchProjectId || undefined)
  }, [loadStats, searchProjectId])

  handlersRef.current = {
    openDetail,
    openEdit: (row: any) => modal.openModal('edit', row),
    openAssign: (row: any) => setAssignRow(row),
    openResolve: (row: any) => {
      if (row.defect_status === 'closed') {
        toast.warning('该缺陷已关闭')
        return
      }
      if (row.defect_status === 'fixed') {
        toast.warning('该缺陷已解决，请验证或关闭')
        return
      }
      setResolveRow(row)
    },
    handleClose: (row: any) => {
      if (row.defect_status === 'closed') {
        toast.warning('该缺陷已关闭')
        return
      }
      confirm({
        title: '关闭BUG',
        content: `确定关闭缺陷「${row.title}」吗？`,
        onOk: async () => {
          const detail = await getDefectDetailApi(row.id)
          await updateDefectApi(row.id, {
            ...mapToApi(mapToForm(detail as Record<string, unknown>)),
            defect_status: 'closed',
          })
          toast.success('已关闭')
          await crud.loadData()
          await loadStats(searchForm.getValues('project_id'))
          if (viewIdRef.current === row.id) await reloadView(row.id)
        },
      })
    },
    handleCopy: (row: any) => {
      confirm({
        title: '快捷复制BUG',
        content: `确定复制缺陷「${row.title}」吗？`,
        onOk: async () => {
          const detail = await getDefectDetailApi(row.id)
          const form = mapToForm(detail as Record<string, unknown>)
          const payload = mapToApi({
            ...form,
            title: `${detail.title || row.title}（副本）`,
            code: buildCopyCode(detail.code || row.code),
            defect_status: 'open',
            resolution: '',
          })
          await createDefectApi(payload)
          toast.success('复制成功')
          await crud.loadData()
          await loadStats(searchForm.getValues('project_id'))
        },
      })
    },
    handleDelete: (row: any) => {
      confirm({
        title: '删除确认',
        content: `确定删除缺陷「${row.title}」吗？`,
        okType: 'danger',
        onOk: async () => {
          await deleteDefectApi([row.id])
          toast.success('删除成功')
          if (viewIdRef.current === row.id) closeDetail()
          await crud.loadData()
          await loadStats(searchForm.getValues('project_id'))
        },
      })
    },
  }

  const handleAssignConfirm = async (payload: DefectAssignPayload) => {
    if (!assignRow?.id) return
    if (!payload.defectStatus) {
      toast.warning('请选择缺陷状态')
      return
    }
    setAssignSubmitting(true)
    try {
      const detail = await getDefectDetailApi(assignRow.id)
      const prevStatus = String(detail.defect_status || '')
      const nextStatus = payload.defectStatus
      const ccIds = payload.ccIds.map(Number).filter((n) => Number.isFinite(n))
      await updateDefectApi(assignRow.id, {
        ...mapToApi(mapToForm(detail as Record<string, unknown>)),
        assignee_id: Number(payload.assigneeId),
        cc_ids: ccIds,
        defect_status: nextStatus,
      })

      const assigneeName =
        lookups.getUser(Number(payload.assigneeId))?.name ||
        lookups.getUser(Number(payload.assigneeId))?.username ||
        `用户#${payload.assigneeId}`
      const ccNames = ccIds
        .map((id) => lookups.getUser(id)?.name || lookups.getUser(id)?.username || `用户#${id}`)
        .filter(Boolean)
      const prevLabel = labelOf(DEFECT_STATUS_OPTIONS, prevStatus)
      const nextLabel = labelOf(DEFECT_STATUS_OPTIONS, nextStatus)
      const metaParts = [`指派给 <strong>${assigneeName}</strong>`]
      if (ccNames.length) metaParts.push(`抄送 ${ccNames.map((n) => `<strong>${n}</strong>`).join('、')}`)
      if (prevStatus !== nextStatus) {
        metaParts.push(`状态 <strong>${prevLabel}</strong> → <strong>${nextLabel}</strong>`)
      }
      const remark = payload.remarkHtml?.trim()
      const commentHtml = remark
        ? `<p>${metaParts.join('，')}。</p>${remark}`
        : `<p>${metaParts.join('，')}。</p>`
      await createCommentApi({
        entity_type: 'defect',
        entity_id: Number(assignRow.id),
        content: commentHtml,
        attachments: [],
      })

      toast.success(prevStatus !== nextStatus ? '指派并扭转状态成功' : '指派成功')
      setAssignRow(null)
      await crud.loadData()
      await loadStats(searchForm.getValues('project_id'))
      if (viewIdRef.current === assignRow.id) await reloadView(assignRow.id)
    } catch (e: any) {
      toast.error(e?.message || '指派失败')
    } finally {
      setAssignSubmitting(false)
    }
  }

  const handleResolveConfirm = async (payload: DefectResolvePayload) => {
    if (!resolveRow?.id) return
    if (!payload.resolutionHtml?.trim()) {
      toast.warning('请填写解决方案')
      return
    }
    setResolveSubmitting(true)
    try {
      const detail = await getDefectDetailApi(resolveRow.id)
      const nextAssigneeId = payload.assigneeId
        ? Number(payload.assigneeId)
        : detail.assignee_id ?? null
      const nextFixedVersionId = payload.fixedVersionId
        ? Number(payload.fixedVersionId)
        : detail.fixed_version_id ?? null
      await updateDefectApi(resolveRow.id, {
        ...mapToApi(mapToForm(detail as Record<string, unknown>)),
        defect_status: 'fixed',
        resolution: payload.resolutionHtml,
        fixed_version_id: nextFixedVersionId,
        assignee_id: nextAssigneeId,
      })

      const assigneeName = nextAssigneeId
        ? lookups.getUser(Number(nextAssigneeId))?.name ||
          lookups.getUser(Number(nextAssigneeId))?.username ||
          `用户#${nextAssigneeId}`
        : ''
      const meta = assigneeName
        ? `<p>已解决缺陷，状态变为 <strong>已修复</strong>，指派给 <strong>${assigneeName}</strong> 验证。</p>`
        : `<p>已解决缺陷，状态变为 <strong>已修复</strong>。</p>`
      await createCommentApi({
        entity_type: 'defect',
        entity_id: Number(resolveRow.id),
        content: `${meta}${payload.resolutionHtml}`,
        attachments: [],
      })

      toast.success('已解决')
      setResolveRow(null)
      await crud.loadData()
      await loadStats(searchForm.getValues('project_id'))
      if (viewIdRef.current === resolveRow.id) await reloadView(resolveRow.id)
    } catch (e: any) {
      toast.error(e?.message || '解决失败')
    } finally {
      setResolveSubmitting(false)
    }
  }

  const handleMetricClick = (metric: DefectStatMetric) => {
    const projectId = searchForm.getValues('project_id')
    const title = searchForm.getValues('title')
    const code = searchForm.getValues('code')
    const base = omitEmptyQuery({ project_id: projectId, title, code }, ['project_id'])
    if (metric.key === 'total') {
      setActiveStatKey('total')
      searchForm.setValue('defect_status', '')
      void crud.handleSearch(base)
      return
    }
    setActiveStatKey(metric.key)
    const statuses = metric.statuses ?? []
    searchForm.setValue('defect_status', statuses.length === 1 ? statuses[0] : '')
    void crud.handleSearch({
      ...base,
      ...(statuses.length ? { defect_statuses: statuses.join(',') } : {}),
    })
  }

  const searchBar = useMemo(
    () => (
      <SearchBar
        form={searchForm}
        loading={crud.loading}
        onSearch={(values) => {
          setActiveStatKey(values.defect_status ? null : 'total')
          void crud.handleSearch(omitEmptyQuery(values, ['project_id']))
        }}
        onReset={() => {
          setActiveStatKey('total')
          void crud.handleResetSearch()
        }}
        defaultValues={{ project_id: '', title: '', code: '', defect_status: '' }}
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
        <FormField name="缺陷状态" layout="compact">
          <Controller
            control={searchForm.control}
            name="defect_status"
            render={({ field }) => (
              <Select
                placeholder="全部状态"
                value={field.value || undefined}
                onValueChange={(v) => field.onChange(v === '__all__' ? '' : v)}
                items={[{ id: '__all__', label: '全部', value: '__all__' }, ...DEFECT_STATUS_OPTIONS]}
                className="w-full"
              />
            )}
          />
        </FormField>
      </SearchBar>
    ),
    [crud, searchForm, loadStats],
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
      <FormField name="测试用例">
        <Controller
          control={modal.form.control}
          name="test_case_id"
          render={({ field }) => (
            <TestCaseSelect projectId={watchedProjectId} value={field.value} onValueChange={field.onChange} />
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
      <FormField name="发现版本">
        <Controller
          control={modal.form.control}
          name="found_version_id"
          render={({ field }) => (
            <VersionSelect projectId={watchedProjectId} value={field.value} onValueChange={field.onChange} />
          )}
        />
      </FormField>
      <FormField name="修复版本">
        <Controller
          control={modal.form.control}
          name="fixed_version_id"
          render={({ field }) => (
            <VersionSelect projectId={watchedProjectId} value={field.value} onValueChange={field.onChange} />
          )}
        />
      </FormField>
      <FormField name="标题" required showError={modal.form.formState.errors.title} errorMsg="请输入标题">
        <Input placeholder="请输入缺陷标题" {...modal.form.register('title', { required: true })} />
      </FormField>
      <FormField name="编码" required showError={modal.form.formState.errors.code} errorMsg="请输入编码">
        <Input placeholder="请输入唯一编码" {...modal.form.register('code', { required: true })} />
      </FormField>
      <FormField name="严重程度">
        <Controller
          control={modal.form.control}
          name="severity"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange} items={DEFECT_SEVERITY_OPTIONS} className="w-full" />
          )}
        />
      </FormField>
      <FormField name="缺陷状态">
        <Controller
          control={modal.form.control}
          name="defect_status"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange} items={DEFECT_STATUS_OPTIONS} className="w-full" />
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
      <FormField name="报告人">
        <Controller
          control={modal.form.control}
          name="reporter_id"
          render={({ field }) => <UserSelect value={field.value} onValueChange={field.onChange} />}
        />
      </FormField>
      <FormField name="处理人">
        <Controller
          control={modal.form.control}
          name="assignee_id"
          render={({ field }) => <UserSelect value={field.value} onValueChange={field.onChange} />}
        />
      </FormField>
      <FormField name="环境">
        <Input placeholder="发现环境" {...modal.form.register('environment')} />
      </FormField>
      <FormField name="复现步骤">
        <Controller
          control={modal.form.control}
          name="steps_to_reproduce"
          render={({ field }) => (
            <Suspense fallback={<div className="min-h-[280px] rounded-md border border-border/60 bg-muted/20" />}>
              <WangEditor
                key={modal.open ? `${modal.mode}-${modal.detail?.id ?? 'new'}-steps` : 'closed-steps'}
                value={field.value}
                onChange={field.onChange}
                placeholder="请输入复现步骤"
                height={280}
              />
            </Suspense>
          )}
        />
      </FormField>
      <FormField name="解决方案">
        <Controller
          control={modal.form.control}
          name="resolution"
          render={({ field }) => (
            <Suspense fallback={<div className="min-h-[240px] rounded-md border border-border/60 bg-muted/20" />}>
              <WangEditor
                key={modal.open ? `${modal.mode}-${modal.detail?.id ?? 'new'}-resolution` : 'closed-resolution'}
                value={field.value}
                onChange={field.onChange}
                placeholder="请输入解决方案"
                height={240}
              />
            </Suspense>
          )}
        />
      </FormField>
      <FormField name="描述">
        <Textarea rows={2} className="w-full" placeholder="备注" {...modal.form.register('description')} />
      </FormField>
    </div>
  )

  const viewNeighbors = useMemo(() => {
    const rows = (crud.tableData ?? []) as Array<{ id: number }>
    const index = rows.findIndex((row) => Number(row.id) === Number(viewId))
    return {
      prev: index > 0 ? rows[index - 1] : null,
      next: index >= 0 && index < rows.length - 1 ? rows[index + 1] : null,
    }
  }, [crud.tableData, viewId])

  return {
    ...crud,
    modal,
    searchBar,
    formContent,
    onAdd: () => modal.openModal('create'),
    modalSize: 'lg' as const,
    stats,
    statsLoading,
    activeStatKey,
    loadStats: () => loadStats(searchForm.getValues('project_id')),
    handleMetricClick,
    assignRow,
    assignSubmitting,
    setAssignRow,
    handleAssignConfirm,
    resolveRow,
    resolveSubmitting,
    setResolveRow,
    handleResolveConfirm,
    viewId,
    viewDetail,
    viewLoading,
    closeDetail,
    openDetail,
    viewPrev: viewNeighbors.prev,
    viewNext: viewNeighbors.next,
    lookups,
    handleClose: (row: any) => handlersRef.current.handleClose?.(row),
    handleCopy: (row: any) => handlersRef.current.handleCopy?.(row),
    openEditFromDetail: () => {
      if (viewDetail) void modal.openModal('edit', viewDetail)
    },
  }
}

export default useProjectDefectPage
