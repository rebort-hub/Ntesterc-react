import { useCallback, useEffect, useMemo, useState } from 'react'
import { IconFileUpload, IconSparkles } from '@tabler/icons-react'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import Textarea from '@ntestercui/Textarea'
import Tag from '@ntestercui/Tag'
import FormField from '@/components/business/FormField'
import AppTableCard from '@/components/core/cards/AppTableCard'
import { AppTable, type DataColumn } from '@/components/core/tables'
import {
  adoptCaseGenerationDraftsApi,
  createCaseGenerationTaskApi,
  getCaseGenerationBootstrapApi,
  getCaseGenerationTaskDetailApi,
  listCaseGenerationDraftsApi,
  listCaseGenerationTasksApi,
  rejectCaseGenerationDraftsApi,
  uploadCaseGenerationSourceApi,
} from '@/api/case-generation'
import type { CaseGenerationBootstrap, CaseGenerationDraft, CaseGenerationTask } from '@/api/case-generation/types'
import { readProjectTestCaseProjectId, writeProjectTestCaseProjectId } from '@/pages/project/constants'
import ProjectSelect from '@/pages/project/components/ProjectSelect'
import { getTestCaseModuleTreeApi } from '@/api/project'
import type { ProjectTestCaseModuleTreeNode } from '@/api/project/types'
import toast from '@/utils/core/toast'
import { confirm } from '@/utils/core/modal'
import { buildOpColumn, buildRowActions } from '@/utils/framework/tableHelpers'
import CaseGenerationDraftDrawer from './components/CaseGenerationDraftDrawer'
import {
  DRAFT_CATEGORY_META,
  DRAFT_STATUS_FILTER_OPTIONS,
  DRAFT_STATUS_META,
  formatTaskStatusLabel,
  TASK_STATUS_META,
  TEST_TYPE_LABELS,
} from './constants'
import '@/styles/modules/uitest/page.css'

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

function unwrapData<T>(res: unknown): T {
  return ((res as { data?: T })?.data ?? res) as T
}

const SOURCE_TABS = [
  { key: 'text', label: '文本输入' },
  { key: 'file', label: '文档上传' },
] as const

export default function CaseGenerationWorkbenchPage() {
  const storedProject = readProjectTestCaseProjectId()
  const [bootstrap, setBootstrap] = useState<CaseGenerationBootstrap>({
    test_types: [],
    adopt_targets: [],
    max_upload_mb: 20,
    supported_extensions: [],
    ai_model_ready: false,
    knowledge_datasets: [],
  })
  const [projectId, setProjectId] = useState(storedProject ? String(storedProject) : '')
  const [moduleId, setModuleId] = useState('')
  const [adoptTarget, setAdoptTarget] = useState('project')
  const [knowledgeDatasetIds, setKnowledgeDatasetIds] = useState<string[]>([])
  const [moduleOptions, setModuleOptions] = useState<{ id: string; label: string; value: string }[]>([])
  const [title, setTitle] = useState('需求文档用例生成')
  const [testType, setTestType] = useState('web')
  const [sourceTab, setSourceTab] = useState<'text' | 'file'>('text')
  const [sourceText, setSourceText] = useState('')
  const [uploadInfo, setUploadInfo] = useState<{ file_name: string; file_path: string; text_preview: string } | null>(
    null,
  )
  const [generating, setGenerating] = useState(false)
  const [activeTask, setActiveTask] = useState<CaseGenerationTask | null>(null)
  const [drafts, setDrafts] = useState<CaseGenerationDraft[]>([])
  const [tasks, setTasks] = useState<CaseGenerationTask[]>([])
  const [selectedDraftIds, setSelectedDraftIds] = useState<number[]>([])
  const [draftStatusFilter, setDraftStatusFilter] = useState('all')
  const [detailDraft, setDetailDraft] = useState<CaseGenerationDraft | null>(null)
  const [draftDetailOpen, setDraftDetailOpen] = useState(false)
  const [workTab, setWorkTab] = useState<'workbench' | 'history'>('workbench')

  const testTypeItems = useMemo(
    () =>
      bootstrap.test_types.map((item) => ({
        id: item.value,
        label: item.label,
        value: item.value,
      })),
    [bootstrap.test_types],
  )

  const adoptTargetItems = useMemo(
    () =>
      (bootstrap.adopt_targets ?? []).map((item) => ({
        id: item.value,
        label: item.label,
        value: item.value,
      })),
    [bootstrap.adopt_targets],
  )

  const knowledgeDatasetItems = useMemo(
    () =>
      (bootstrap.knowledge_datasets ?? []).map((item) => ({
        id: item.dataset_id,
        label: item.name || item.dataset_id,
        value: item.dataset_id,
      })),
    [bootstrap.knowledge_datasets],
  )

  const loadBootstrap = useCallback(async () => {
    const res = await getCaseGenerationBootstrapApi()
    const data = unwrapData<CaseGenerationBootstrap>(res)
    setBootstrap({
      test_types: data?.test_types ?? [],
      adopt_targets: data?.adopt_targets ?? [],
      max_upload_mb: data?.max_upload_mb ?? 20,
      supported_extensions: data?.supported_extensions ?? [],
      ai_model_ready: Boolean(data?.ai_model_ready),
      default_ai_model: data?.default_ai_model ?? null,
      knowledge_datasets: data?.knowledge_datasets ?? [],
    })
  }, [])

  const loadModules = useCallback(async (pid: number) => {
    try {
      const res = await getTestCaseModuleTreeApi(pid)
      const data = unwrapData<{ tree: ProjectTestCaseModuleTreeNode[] }>(res)
      setModuleOptions(flattenModules(data?.tree ?? []))
    } catch {
      setModuleOptions([])
    }
  }, [])

  const loadTasks = useCallback(async () => {
    if (!projectId) {
      setTasks([])
      return
    }
    const res = await listCaseGenerationTasksApi({ project_id: Number(projectId), page_no: 1, page_size: 20 })
    const data = unwrapData<{ items: CaseGenerationTask[] }>(res)
    setTasks(data?.items ?? [])
  }, [projectId])

  const loadDrafts = useCallback(
    async (taskId?: number) => {
      const id = taskId ?? activeTask?.id
      if (!id) {
        setDrafts([])
        return
      }
      const res = await listCaseGenerationDraftsApi({ task_id: id })
      const data = unwrapData<{ items: CaseGenerationDraft[] }>(res)
      setDrafts(data?.items ?? [])
      setSelectedDraftIds([])
    },
    [activeTask?.id],
  )

  const visibleDrafts = useMemo(() => {
    if (draftStatusFilter === 'all') return drafts
    return drafts.filter((item) => item.draft_status === draftStatusFilter)
  }, [drafts, draftStatusFilter])

  const updateDraftStatusLocal = useCallback((ids: number[], status: CaseGenerationDraft['draft_status']) => {
    setDrafts((prev) => prev.map((item) => (ids.includes(item.id) ? { ...item, draft_status: status } : item)))
    setDetailDraft((prev) => (prev && ids.includes(prev.id) ? { ...prev, draft_status: status } : prev))
  }, [])

  const openDraftDetail = useCallback((draft: CaseGenerationDraft) => {
    setDetailDraft(draft)
    setDraftDetailOpen(true)
  }, [])

  useEffect(() => {
    void loadBootstrap()
  }, [loadBootstrap])

  useEffect(() => {
    const pid = Number(projectId)
    if (!pid) {
      setModuleOptions([])
      return
    }
    writeProjectTestCaseProjectId(pid)
    void loadModules(pid)
    void loadTasks()
  }, [projectId, loadModules, loadTasks])

  const handleUpload = async (file: File) => {
    try {
      const res = await uploadCaseGenerationSourceApi(file)
      const data = unwrapData<typeof uploadInfo & { char_count: number }>(res)
      if (!data?.file_path) throw new Error('上传失败')
      setUploadInfo(data)
      setSourceTab('file')
      toast.success(`已解析文档（${data.char_count} 字）`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '上传失败')
    }
  }

  const pollTaskUntilDone = useCallback(
    async (taskId: number) => {
      const maxAttempts = 120
      for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
        const res = await getCaseGenerationTaskDetailApi(taskId)
        const task = unwrapData<CaseGenerationTask>(res)
        setActiveTask(task)
        if (task.task_status === 'succeeded') {
          await loadDrafts(task.id)
          await loadTasks()
          toast.success(`生成完成，共 ${task.case_count} 条用例草稿`)
          return
        }
        if (task.task_status === 'failed') {
          throw new Error(task.error_message || '生成失败')
        }
        await new Promise((resolve) => setTimeout(resolve, 2000))
      }
      throw new Error('生成超时，请稍后在任务历史中查看')
    },
    [loadDrafts, loadTasks],
  )

  const handleGenerate = async () => {
    const pid = Number(projectId)
    if (!pid) {
      toast.warning('请选择项目')
      return
    }
    if (!title.trim()) {
      toast.warning('请输入任务标题')
      return
    }
    if (!bootstrap.ai_model_ready) {
      toast.warning('请先在「AI资源配置 → 模型」启用可用模型')
      return
    }
    setGenerating(true)
    try {
      const payload: Record<string, unknown> = {
        project_id: pid,
        title: title.trim(),
        test_type: testType,
        module_id: moduleId ? Number(moduleId) : null,
        source_type: sourceTab,
        knowledge_dataset_ids: knowledgeDatasetIds.length ? knowledgeDatasetIds : null,
      }
      if (sourceTab === 'text') {
        payload.source_text = sourceText
      } else {
        if (!uploadInfo?.file_path) {
          toast.warning('请先上传需求文档')
          return
        }
        payload.source_file_path = uploadInfo.file_path
        payload.source_file_name = uploadInfo.file_name
      }
      const res = await createCaseGenerationTaskApi(payload)
      const task = unwrapData<CaseGenerationTask>(res)
      setActiveTask(task)
      await pollTaskUntilDone(task.id)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '生成失败')
    } finally {
      setGenerating(false)
    }
  }

  const adoptTargetLabel =
    adoptTargetItems.find((item) => item.value === adoptTarget)?.label ?? '项目测试用例'

  const pendingSelectedDraftIds = useMemo(
    () => selectedDraftIds.filter((id) => drafts.find((item) => item.id === id)?.draft_status === 'pending'),
    [selectedDraftIds, drafts],
  )

  const handleAdopt = async (ids: number[]) => {
    if (!ids.length) return
    try {
      const res = await adoptCaseGenerationDraftsApi(ids, {
        moduleId: adoptTarget === 'project' && moduleId ? Number(moduleId) : undefined,
        adoptTarget,
      })
      const data = unwrapData<{ count: number }>(res)
      updateDraftStatusLocal(ids, 'adopted')
      toast.success(`已采纳 ${data?.count ?? ids.length} 条到${adoptTargetLabel}`)
      await loadDrafts()
      await loadTasks()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '采纳失败')
    }
  }

  const handleReject = (ids: number[]) => {
    if (!ids.length) return
    confirm({
      title: '不采纳草稿',
      content: `确定将选中的 ${ids.length} 条草稿标记为不采纳吗？`,
      okType: 'danger',
      onOk: async () => {
        await rejectCaseGenerationDraftsApi(ids)
        updateDraftStatusLocal(ids, 'rejected')
        toast.success('已标记为不采纳')
        await loadDrafts()
      },
    })
  }

  const draftColumns: DataColumn<CaseGenerationDraft>[] = [
    {
      title: '标题',
      dataIndex: 'title',
      width: 220,
      ellipsis: true,
      render: (title: string, row: CaseGenerationDraft) => (
        <button type="button" className="case-generation-draft-link" onClick={() => openDraftDetail(row)}>
          {title}
        </button>
      ),
    },
    { title: '编码', dataIndex: 'code_suggestion', width: 140 },
    {
      title: '优先级',
      dataIndex: 'priority',
      width: 80,
      render: (v: string) => (
        <Tag size="sm" bordered colors={v === 'P0' ? 'danger' : v === 'P1' ? 'warning' : 'primary'}>{v}</Tag>
      ),
    },
    {
      title: '类别',
      dataIndex: 'category',
      width: 110,
      render: (category: string) => {
        const meta = DRAFT_CATEGORY_META[category] ?? { label: category, colors: 'neutral' as const, icon: null }
        return (
          <Tag size="sm" bordered colors={meta.colors} className="case-generation-category-tag">
            {meta.icon}
            <span>{meta.label}</span>
          </Tag>
        )
      },
    },
    {
      title: '状态',
      dataIndex: 'draft_status',
      width: 96,
      render: (status: string) => {
        const meta = DRAFT_STATUS_META[status] ?? DRAFT_STATUS_META.pending
        return (
          <Tag size="sm" bordered colors={meta.colors}>
            {meta.label}
          </Tag>
        )
      },
    },
    {
      title: '步骤数',
      dataIndex: 'steps',
      width: 80,
      render: (_: CaseGenerationDraft['steps'], row: CaseGenerationDraft) => {
        const autoCount = row.content?.automation_steps?.length ?? 0
        const manualCount = row.steps?.length ?? 0
        return autoCount || manualCount
      },
    },
    {
      ...buildOpColumn(120),
      render: (_: unknown, row: CaseGenerationDraft) =>
        row.draft_status === 'pending'
          ? buildRowActions(row, [
              { key: 'adopt', label: '采纳', onClick: () => void handleAdopt([row.id]) },
              { key: 'reject', label: '驳回', danger: true, onClick: () => handleReject([row.id]) },
            ])
          : buildRowActions(row, [{ key: 'view', label: '详情', onClick: () => openDraftDetail(row) }]),
    },
  ]

  const taskColumns: DataColumn<CaseGenerationTask>[] = [
    { title: '任务', dataIndex: 'title', width: 200, ellipsis: true },
    {
      title: '类型',
      dataIndex: 'test_type',
      width: 120,
      render: (value: string) => TEST_TYPE_LABELS[value] ?? value,
    },
    {
      title: '状态',
      dataIndex: 'task_status',
      width: 110,
      render: (status: string) => {
        const meta = TASK_STATUS_META[status] ?? { label: formatTaskStatusLabel(status), colors: 'neutral' as const }
        return (
          <Tag size="sm" bordered colors={meta.colors}>
            {meta.label}
          </Tag>
        )
      },
    },
    { title: '生成数', dataIndex: 'case_count', width: 80 },
    { title: '已采纳', dataIndex: 'adopted_count', width: 80 },
    { title: '模型', dataIndex: 'ai_model', width: 160, ellipsis: true },
    { title: '时间', dataIndex: 'created_time', width: 168 },
    {
      ...buildOpColumn(100),
      render: (_: unknown, row: CaseGenerationTask) =>
        buildRowActions(row, [
          {
            key: 'view',
            label: '查看草稿',
            onClick: () => {
              setActiveTask(row)
              setWorkTab('workbench')
              void loadDrafts(row.id)
            },
          },
        ]),
    },
  ]

  return (
    <div className="case-generation-page">
      <div className="case-generation-page__head">
        <div>
          <h2 className="case-generation-page__title">用例生成</h2>
          <p className="case-generation-page__desc">
            上传需求文档或粘贴需求文本，按测试类型生成可执行自动化步骤（Web/Appium/API）或功能用例，审核后可采纳到对应自动化模块。
          </p>
        </div>
        <div className="case-generation-page__tabs">
          <button
            type="button"
            className={workTab === 'workbench' ? 'is-active' : ''}
            onClick={() => setWorkTab('workbench')}
          >
            生成工作台
          </button>
          <button
            type="button"
            className={workTab === 'history' ? 'is-active' : ''}
            onClick={() => setWorkTab('history')}
          >
            任务历史
          </button>
        </div>
      </div>

      {workTab === 'workbench' ? (
        <div className="ui-case-manage__workspace case-generation-page__workspace">
          <section className="ui-folder-tree-aside content-card case-generation-page__source">
            <div className="aside-head">
              <IconSparkles size={18} className="aside-head__icon" />
              <span className="aside-head__title">需求输入</span>
            </div>
            <div className="case-generation-page__source-body">
              <FormField name="项目" required>
                <ProjectSelect
                  value={projectId}
                  onValueChange={(v) => {
                    setProjectId(v)
                    writeProjectTestCaseProjectId(Number(v) || undefined)
                  }}
                />
              </FormField>
              <FormField name="采纳模块">
                <Select
                  placeholder="采纳到项目用例模块（可选）"
                  value={moduleId || undefined}
                  onValueChange={(v) => setModuleId(v === '__none__' ? '' : v)}
                  items={[{ id: '__none__', label: '未指定模块', value: '__none__' }, ...moduleOptions]}
                  className="w-full"
                />
              </FormField>
              <FormField name="任务标题" required>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} />
              </FormField>
              <FormField name="测试类型" required>
                <Select value={testType} onValueChange={setTestType} items={testTypeItems} className="w-full" />
              </FormField>
              <FormField name="采纳目标">
                <Select
                  value={adoptTarget}
                  onValueChange={setAdoptTarget}
                  items={
                    adoptTargetItems.length
                      ? adoptTargetItems
                      : [{ id: 'project', label: '项目测试用例', value: 'project' }]
                  }
                  className="w-full"
                />
              </FormField>
              {knowledgeDatasetItems.length ? (
                <FormField name="知识库增强（可选）">
                  <Select
                    placeholder="选择知识库数据集"
                    value={knowledgeDatasetIds[0] || undefined}
                    onValueChange={(v) => setKnowledgeDatasetIds(v && v !== '__none__' ? [v] : [])}
                    items={[{ id: '__none__', label: '不使用知识库', value: '__none__' }, ...knowledgeDatasetItems]}
                    className="w-full"
                  />
                </FormField>
              ) : null}
              {!bootstrap.ai_model_ready ? (
                <p className="case-generation-page__model-hint is-warning">
                  未检测到可用 AI 模型，请先在「AI资源配置 → 模型」配置并启用。
                </p>
              ) : (
                <p className="case-generation-page__model-hint">
                  当前模型：{bootstrap.default_ai_model || '已配置'}
                </p>
              )}

              <div className="case-generation-page__source-tabs">
                {SOURCE_TABS.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    className={sourceTab === tab.key ? 'is-active' : ''}
                    onClick={() => setSourceTab(tab.key)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {sourceTab === 'text' ? (
                <FormField name="需求描述">
                  <Textarea
                    rows={12}
                    className="w-full"
                    placeholder="粘贴 PRD、用户故事、接口说明等需求内容…"
                    value={sourceText}
                    onChange={(e) => setSourceText(e.target.value)}
                  />
                </FormField>
              ) : (
                <div className="case-generation-page__upload">
                  <label className="case-generation-page__upload-btn">
                    <IconFileUpload size={18} />
                    选择文档（PDF / Word / Markdown / TXT）
                    <input
                      type="file"
                      hidden
                      accept=".pdf,.docx,.md,.markdown,.txt,.json"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) void handleUpload(file)
                        e.target.value = ''
                      }}
                    />
                  </label>
                  {uploadInfo ? (
                    <div className="case-generation-page__upload-preview">
                      <strong>{uploadInfo.file_name}</strong>
                      <p>{uploadInfo.text_preview}</p>
                    </div>
                  ) : null}
                </div>
              )}

              <Button
                className="w-full"
                disabled={generating || !bootstrap.ai_model_ready}
                onClick={() => void handleGenerate()}
              >
                {generating ? '模型生成中…' : '开始生成用例'}
              </Button>
              {activeTask ? (
                <p className="case-generation-page__task-hint">
                  最近任务：{activeTask.title} · {formatTaskStatusLabel(activeTask.task_status)} ·{' '}
                  {activeTask.case_count} 条 · {activeTask.ai_model || '-'}
                </p>
              ) : null}
            </div>
          </section>

          <section className="case-generation-page__review min-w-0">
            <div className="case-generation-page__review-head">
              <h3>草稿审核{activeTask ? ` · 任务 #${activeTask.id}` : ''}</h3>
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={draftStatusFilter}
                  onValueChange={setDraftStatusFilter}
                  items={DRAFT_STATUS_FILTER_OPTIONS}
                  className="w-[132px]"
                />
                <Button
                  size="sm"
                  variant="bordered"
                  disabled={!pendingSelectedDraftIds.length}
                  onClick={() => void handleAdopt(pendingSelectedDraftIds)}
                >
                  批量采纳
                </Button>
                <Button
                  size="sm"
                  variant="bordered"
                  colors="danger"
                  disabled={!pendingSelectedDraftIds.length}
                  onClick={() => handleReject(pendingSelectedDraftIds)}
                >
                  批量驳回
                </Button>
              </div>
            </div>
            <AppTableCard className="case-generation-page__review-card">
              <AppTable
                rowKey="id"
                columns={draftColumns}
                dataSource={visibleDrafts}
                selectedRowKeys={selectedDraftIds}
                onSelectedRowKeysChange={(keys) => setSelectedDraftIds(keys as number[])}
                onRowClick={(row) => openDraftDetail(row)}
                pagination={false}
              />
            </AppTableCard>
          </section>
        </div>
      ) : (
        <div className="case-generation-page__history">
          <h3 className="case-generation-page__history-title">生成任务历史</h3>
          <AppTableCard className="case-generation-page__history-card">
            <AppTable rowKey="id" columns={taskColumns} dataSource={tasks} pagination={false} />
          </AppTableCard>
        </div>
      )}

      <CaseGenerationDraftDrawer
        open={draftDetailOpen}
        draft={detailDraft}
        adoptTargetLabel={adoptTargetLabel}
        onOpenChange={setDraftDetailOpen}
        onAdopt={(id) => void handleAdopt([id])}
        onReject={(id) => handleReject([id])}
      />
    </div>
  )
}
