import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiAutoFolderAPI, ApiAutoTestCaseAPI } from '@/api/apitest'

import { Controller, useForm } from 'react-hook-form'
import { IconFolder, IconFolderOpen, IconTrash } from '@tabler/icons-react'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import Select from '@ntestercui/Select'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import Tag from '@ntestercui/Tag'
import FormField from '@/components/business/FormField'
import { AppTable, type DataColumn } from '@/components/core/tables'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { buildOpColumn, buildRowActions } from '@/utils/framework/tableHelpers'
import { HTTP_METHOD_OPTIONS, CASE_STATUS_OPTIONS, caseStatusLabel, caseStatusTone } from '../../constants'
import { unwrapArray } from '../../utils'
import { draftFromCaseConfig, execResultLabel } from '../../utils/useApiCaseDraft'
import { unwrapRunSummary } from '../../utils/runResultUtils'
import { CaseDetailPanel } from './CaseDetailPanel'
import { AiOrchestratePanel } from './AiOrchestratePanel'
import {
  AiFailureAnalysisPanel,
  AiGenerateAssertionsPanel,
  AiGenerateCasesPanel,
  AiRepairScriptPanel,
} from './ai-workspace'
import { AsideSearch, MethodChip, StudioSubTabs } from './studio'
import '@/styles/modules/apitest/ai-workspace.css'

interface TestCaseRow {
  id: number
  name: string
  code?: string
  method?: string
  api_path?: string
  priority?: string
  case_status?: string
  folder_id?: number | null
  request_id?: number | null
  remark?: string | null
  case_config?: Record<string, unknown> | null
}

interface FolderRow {
  id: number
  name?: string
  parent_id?: number | null
}

interface CaseForm {
  name: string
  code: string
  method: string
  api_path: string
  priority: string
  case_status: string
  remark: string
  folder_id: string
  request_id: string
}

const DEFAULT_FORM: CaseForm = {
  name: '',
  code: '',
  method: 'GET',
  api_path: '/',
  priority: 'P2',
  case_status: 'draft',
  remark: '',
  folder_id: 'none',
  request_id: 'none',
}

const HUB_TABS = [
  { key: 'manage', label: '用例管理' },
  { key: 'ai-orchestrate', label: 'AI 编排' },
  { key: 'ai-cases', label: 'AI 生成用例', beta: true },
  { key: 'ai-assert', label: 'AI 生成断言', beta: true },
  { key: 'ai-repair', label: 'AI 修复脚本', beta: true },
  { key: 'ai-failure', label: 'AI 分析失败原因', beta: true },
] as const

type HubSubTab = (typeof HUB_TABS)[number]['key']

function CasesManagePanel({
  projectId,
  reloadToken,
}: {
  projectId: number
  reloadToken: number
}) {
  const [rows, setRows] = useState<TestCaseRow[]>([])
  const [folders, setFolders] = useState<FolderRow[]>([])
  const [loading, setLoading] = useState(false)
  const [runningId, setRunningId] = useState<number | null>(null)
  const [treeSearch, setTreeSearch] = useState('')
  const [listKeyword, setListKeyword] = useState('')
  const [selectedFolderId, setSelectedFolderId] = useState<number | undefined>(undefined)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [open, setOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const createForm = useForm<CaseForm>({ defaultValues: DEFAULT_FORM })

  const selectedRow = useMemo(
    () => rows.find((r) => r.id === selectedId) ?? null,
    [rows, selectedId],
  )

  const openDetail = useCallback((id: number) => {
    setSelectedId(id)
    setDetailOpen(true)
  }, [])

  const closeDetail = useCallback(() => {
    setDetailOpen(false)
  }, [])

  const filteredFolders = useMemo(() => {
    const q = treeSearch.trim().toLowerCase()
    if (!q) return folders
    return folders.filter((f) => String(f.name || '').toLowerCase().includes(q))
  }, [folders, treeSearch])

  const listPaneTitle = useMemo(() => {
    if (selectedFolderId == null) return '全部用例'
    const f = folders.find((x) => Number(x.id) === selectedFolderId)
    return String(f?.name || '').trim() || '当前目录'
  }, [folders, selectedFolderId])

  const displayRows = useMemo(() => {
    const q = listKeyword.trim().toLowerCase()
    if (!q) return rows
    return rows.filter((r) => {
      const hay = `${r.name} ${r.api_path || ''} ${r.code || ''} ${r.method || ''}`.toLowerCase()
      return hay.includes(q)
    })
  }, [listKeyword, rows])

  const loadFolders = useCallback(async () => {
    try {
      setFolders(unwrapArray<FolderRow>(await ApiAutoFolderAPI.listFolder({ project_id: projectId })))
    } catch {
      setFolders([])
    }
  }, [projectId])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params: Record<string, unknown> = {}
      if (selectedFolderId != null) params.folder_id = selectedFolderId
      const list = unwrapArray<TestCaseRow>(
        await ApiAutoTestCaseAPI.listTestCase({ project_id: projectId, ...params }),
      )
      setRows(list)
      setSelectedId((prev) => {
        const stillExists = prev != null && list.some((r) => r.id === prev)
        if (!stillExists) {
          setDetailOpen(false)
          return null
        }
        return prev
      })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载用例失败')
      setRows([])
      setSelectedId(null)
      setDetailOpen(false)
    } finally {
      setLoading(false)
    }
  }, [projectId, selectedFolderId])

  useEffect(() => {
    setSelectedFolderId(undefined)
    setSelectedId(null)
    setDetailOpen(false)
    void loadFolders()
  }, [loadFolders, projectId, reloadToken])

  useEffect(() => {
    void load()
  }, [load, reloadToken])

  const openCreate = () => {
    createForm.reset({ ...DEFAULT_FORM, code: `TC-${Date.now()}` })
    setOpen(true)
  }

  const submitCreate = createForm.handleSubmit(async (values) => {
    if (!values.name.trim()) {
      toast.error('请输入用例名称')
      return
    }
    setSubmitting(true)
    try {
      await ApiAutoTestCaseAPI.createTestCase({
        project_id: projectId,
        name: values.name.trim(),
        code: values.code.trim() || undefined,
        method: values.method,
        api_path: values.api_path.trim() || '/',
        priority: values.priority,
        case_status: values.case_status,
        remark: values.remark.trim() || undefined,
        ...(selectedFolderId != null ? { folder_id: selectedFolderId } : {}),
      })
      toast.success('已创建')
      setOpen(false)
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSubmitting(false)
    }
  })

  const handleRun = async (row: TestCaseRow) => {
    setRunningId(row.id)
    try {
      const res = await ApiAutoTestCaseAPI.runTestCase(row.id, {})
      const summary = unwrapRunSummary(res)
      const passed = Boolean(summary.passed)
      toast[passed ? 'success' : 'warning'](passed ? '用例执行通过' : '用例执行未通过')
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '执行失败')
      await load()
    } finally {
      setRunningId(null)
    }
  }

  function rowExecResult(row: TestCaseRow) {
    if (row.case_config && typeof row.case_config === 'object') {
      return draftFromCaseConfig(row.case_config).execResult
    }
    return 'pending' as const
  }

  const handleDelete = (row: TestCaseRow) => {
    confirm({
      title: '删除用例',
      content: `确认删除「${row.name}」？`,
      onOk: async () => {
        try {
          await ApiAutoTestCaseAPI.deleteTestCase([row.id])
          toast.success('已删除')
          if (selectedId === row.id) {
            setSelectedId(null)
            setDetailOpen(false)
          }
          await load()
        } catch (error) {
          toast.error(error instanceof Error ? error.message : '删除失败')
        }
      },
    })
  }

  const columns = useMemo<DataColumn<TestCaseRow>[]>(
    () => [
      {
        title: '名称',
        dataIndex: 'name',
        ellipsis: true,
        render: (v: string, row: TestCaseRow) => (
          <button
            type="button"
            className={`case-name-cell${selectedId === row.id ? ' is-active' : ''}`}
            onClick={() => openDetail(row.id)}
          >
            {v}
          </button>
        ),
      },
      {
        title: '方法',
        dataIndex: 'method',
        width: 80,
        render: (v: string, row: TestCaseRow) => (
          <span className="case-row-pick" onClick={() => openDetail(row.id)}>
            <MethodChip method={v || 'GET'} />
          </span>
        ),
      },
      {
        title: '路径',
        dataIndex: 'api_path',
        ellipsis: true,
        render: (v: string, row: TestCaseRow) => (
          <span className="case-row-pick" onClick={() => openDetail(row.id)}>
            {v || '/'}
          </span>
        ),
      },
      { title: '优先级', dataIndex: 'priority', width: 72 },
      {
        title: '状态',
        dataIndex: 'case_status',
        width: 88,
        render: (v: string) => (
          <Tag size="sm" bordered colors={caseStatusTone(v)}>
            {caseStatusLabel(v)}
          </Tag>
        ),
      },
      {
        title: '执行状态',
        width: 80,
        render: (_: unknown, row: TestCaseRow) => {
          const r = rowExecResult(row)
          return <span className={`exec-cell exec-cell--${r}`}>{execResultLabel(r)}</span>
        },
      },
      {
        ...buildOpColumn(160),
        render: (_: unknown, row: TestCaseRow) => (
          <div onClick={(e) => e.stopPropagation()}>
            {buildRowActions(row, [
              {
                key: 'run',
                label: runningId === row.id ? '执行中' : '执行',
                onClick: () => void handleRun(row),
              },
              { key: 'delete', label: '删除', danger: true, onClick: () => handleDelete(row) },
            ])}
          </div>
        ),
      },
    ],
    [openDetail, runningId, selectedId],
  )

  return (
    <div className="api-case-page">
      <div className={`api-case-workbench${detailOpen ? ' is-detail-open' : ''}`}>
        <aside className="studio-aside api-case-aside">
          <div className="aside-toolbar">
            <AsideSearch
              value={treeSearch}
              onChange={setTreeSearch}
              placeholder="搜索模块"
            />
          </div>
          <div className="aside-head">
            <IconFolderOpen size={18} className="aside-head__icon" />
            <span className="aside-head__title">用例管理</span>
          </div>
          <div className="aside-scroll">
            <ul className="studio-tree-list">
              <li>
                <div
                  className={`tree-node-row${selectedFolderId == null ? ' is-selected' : ''}`}
                >
                  <button
                    type="button"
                    className="tree-node-row__main"
                    onClick={() => {
                      setSelectedFolderId(undefined)
                      setSelectedId(null)
                      setDetailOpen(false)
                    }}
                  >
                    <span className="tree-node">
                      <IconFolder
                        size={14}
                        className="tree-node__ico tree-node__ico--folder"
                      />
                      <span className="tree-node__text">全部用例 ({rows.length})</span>
                    </span>
                  </button>
                </div>
              </li>
              {filteredFolders.map((f) => (
                <li key={f.id}>
                  <div
                    className={`tree-node-row${
                      selectedFolderId === Number(f.id) ? ' is-selected' : ''
                    }`}
                  >
                    <button
                      type="button"
                      className="tree-node-row__main"
                      onClick={() => {
                        setSelectedFolderId(Number(f.id))
                        setSelectedId(null)
                        setDetailOpen(false)
                      }}
                    >
                      <span className="tree-node">
                        <IconFolder
                          size={14}
                          className="tree-node__ico tree-node__ico--folder"
                        />
                        <span className="tree-node__text">
                          {String(f.name || '').trim() || `#${f.id}`}
                        </span>
                      </span>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <div className="api-case-aside__foot">
            <span className="api-case-bin">
              <IconTrash size={14} /> 回收站
            </span>
          </div>
        </aside>

        <main className="api-case-list-pane">
          <div className="api-case-main__top">
            <div className="api-case-main__head">
              <h2 className="api-case-main__title">{listPaneTitle}</h2>
              <Button size="sm" colors="primary" onClick={openCreate}>
                + 新增用例
              </Button>
            </div>
            <div className="api-case-filters">
              <Input
                className="api-case-filters__kw"
                placeholder="搜索用例名称 / 路径"
                value={listKeyword}
                onChange={(e) => setListKeyword(e.target.value)}
              />
              <Button
                size="sm"
                variant="bordered"
                colors="primary"
                onClick={() => setListKeyword('')}
              >
                重置
              </Button>
              <Button
                size="sm"
                variant="bordered"
                colors="primary"
                loading={loading}
                onClick={() => void load()}
              >
                刷新
              </Button>
            </div>
          </div>
          <div className="api-case-fs">
            <div className="api-workbench-table-host">
              <AppTable
                rowKey="id"
                className="api-case-art-table api-case-art-table--pick"
                loading={loading}
                columns={columns}
                dataSource={displayRows}
                pagination={false}
                scroll={{ y: '100%' }}
                getRowClassName={(row) => (selectedId === row.id ? 'is-row-selected' : undefined)}
                onRowClick={(row) => openDetail(row.id)}
              />
            </div>
          </div>
        </main>

        {detailOpen && selectedRow ? (
          <CaseDetailPanel
            key={selectedId ?? 'none'}
            projectId={projectId}
            caseRow={selectedRow}
            folders={folders}
            onClose={closeDetail}
            onMutated={() => void load()}
          />
        ) : null}
      </div>

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="新建用例"
        size="md"
        footer={
          <div className="flex justify-end gap-3 px-3.5 pt-4">
            <DialogClose>
              <Button variant="bordered" colors="neutral">
                取消
              </Button>
            </DialogClose>
            <Button
              colors="primary"
              loading={submitting}
              onClick={() => void submitCreate()}
            >
              保存
            </Button>
          </div>
        }
      >
        <form className="api-workbench__form" onSubmit={(e) => void submitCreate(e)}>
          <FormField name="名称" required>
            <Input {...createForm.register('name', { required: true })} />
          </FormField>
          <FormField name="编码">
            <Input {...createForm.register('code')} />
          </FormField>
          <FormField name="方法">
            <Controller
              control={createForm.control}
              name="method"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  items={HTTP_METHOD_OPTIONS}
                  className="w-full"
                />
              )}
            />
          </FormField>
          <FormField name="路径">
            <Input {...createForm.register('api_path')} placeholder="/api/example" />
          </FormField>
          <FormField name="优先级">
            <Controller
              control={createForm.control}
              name="priority"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  items={[
                    { id: 'P0', label: 'P0', value: 'P0' },
                    { id: 'P1', label: 'P1', value: 'P1' },
                    { id: 'P2', label: 'P2', value: 'P2' },
                    { id: 'P3', label: 'P3', value: 'P3' },
                  ]}
                  className="w-full"
                />
              )}
            />
          </FormField>
          <FormField name="状态">
            <Controller
              control={createForm.control}
              name="case_status"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  items={CASE_STATUS_OPTIONS.map((o) => ({ id: o.id, label: o.label, value: o.value }))}
                  className="w-full"
                />
              )}
            />
          </FormField>
          <FormField name="备注">
            <Textarea {...createForm.register('remark')} rows={3} />
          </FormField>
        </form>
      </Dialog>
    </div>
  )
}

export function TestCasePanel({
  projectId,
  reloadToken,
  projectName,
}: {
  projectId: number
  reloadToken: number
  projectName?: string
}) {
  const [subTab, setSubTab] = useState<HubSubTab>('manage')

  return (
    <div className="api-case-hub">
      <div className="api-case-hub__tabs">
        <StudioSubTabs
          className="studio-sub-tabs api-case-hub__tabs-inner"
          items={HUB_TABS.map((t) => ({
            key: t.key,
            label: (
              <>
                {t.label}
                {'beta' in t && t.beta ? (
                  <Tag size="sm" bordered colors="warning" className="studio-sub-tabs__beta">
                    N-Ai
                  </Tag>
                ) : null}
              </>
            ),
          }))}
          active={subTab}
          onChange={(key) => setSubTab(key as HubSubTab)}
        />
      </div>
      <div className="api-case-hub__body">
        <div className="api-case-hub__pane" hidden={subTab !== 'manage'}>
          <CasesManagePanel projectId={projectId} reloadToken={reloadToken} />
        </div>
        <div className="api-case-hub__pane" hidden={subTab !== 'ai-orchestrate'}>
          <AiOrchestratePanel projectId={projectId} projectName={projectName} />
        </div>
        <div className="api-case-hub__pane" hidden={subTab !== 'ai-cases'}>
          <AiGenerateCasesPanel projectId={projectId} paneActive={subTab === 'ai-cases'} />
        </div>
        <div className="api-case-hub__pane" hidden={subTab !== 'ai-assert'}>
          <AiGenerateAssertionsPanel projectId={projectId} />
        </div>
        <div className="api-case-hub__pane" hidden={subTab !== 'ai-repair'}>
          <AiRepairScriptPanel projectId={projectId} />
        </div>
        <div className="api-case-hub__pane" hidden={subTab !== 'ai-failure'}>
          <AiFailureAnalysisPanel projectId={projectId} />
        </div>
      </div>
    </div>
  )
}
