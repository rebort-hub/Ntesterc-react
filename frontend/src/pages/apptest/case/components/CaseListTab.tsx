import { useCallback, useEffect, useMemo, useState } from 'react'
import type { AppAutoCase } from '@/api/apptest/types'
import { useNavigate } from 'react-router-dom'
import { IconSearch } from '@tabler/icons-react'
import { Button } from '@ntestercui/Button'
import { AppAutoCaseAPI, AppAutoSuiteAPI } from '@/api/apptest'
import { APP_AUTOMATION_LIST_PAGE_SIZE, APP_PLATFORMS } from '@/api/apptest/constants'
import type { AppCaseSuiteTreeNode } from '@/api/apptest/types'
import AppTableCard from '@/components/core/cards/AppTableCard'
import { ToolbarButton } from '@/components/core/toolbar'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import { JsonCodeEditor } from '@/components/core/editors/CodeEditor'
import Tag from '@ntestercui/Tag'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import { AppTable, type DataColumn } from '@/components/core/tables'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { buildOpColumn, buildRowActions } from '@/utils/framework/tableHelpers'
import { AppSuiteTreeAside } from '../../components/AppSuiteTreeAside'
import type { useAppAutomationProjectScope } from '../../hooks/useAppAutomationProjectScope'
import {
  appCaseStatusLabel,
  DEFAULT_CASE_STEPS,
  prettyJsonString,
  runStatusTone,
  stepsJsonPreview,
  unwrapData,
  unwrapPageItems,
} from '../../utils'

interface CaseForm {
  name: string
  code: string
  platform: string
  case_status: string
  package_name: string
  suite_id: string | undefined
  steps_json: string
}

const DEFAULT_FORM: CaseForm = {
  name: '',
  code: '',
  platform: 'android',
  case_status: 'draft',
  package_name: '',
  suite_id: undefined,
  steps_json: DEFAULT_CASE_STEPS,
}

type Scope = ReturnType<typeof useAppAutomationProjectScope>

function flattenSuites(
  nodes: AppCaseSuiteTreeNode[],
  prefix = '',
): { id: string; label: string }[] {
  const out: { id: string; label: string }[] = []
  nodes.forEach((node) => {
    const label = prefix ? `${prefix} / ${node.name}` : node.name
    out.push({ id: String(node.id), label })
    if (node.children?.length) out.push(...flattenSuites(node.children, label))
  })
  return out
}

function countSuiteCases(nodes: AppCaseSuiteTreeNode[]): number {
  return nodes.reduce((sum, node) => sum + (node.case_count || 0) + countSuiteCases(node.children || []), 0)
}

interface CaseListTabProps {
  scope: Scope
  reloadToken: number
}

export function CaseListTab({ scope, reloadToken }: CaseListTabProps) {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState<AppAutoCase[]>([])
  const [suiteTree, setSuiteTree] = useState<AppCaseSuiteTreeNode[]>([])
  const [selectedSuiteId, setSelectedSuiteId] = useState<number | undefined>()
  const [keyword, setKeyword] = useState('')
  const [open, setOpen] = useState(false)
  const [editingRow, setEditingRow] = useState<AppAutoCase | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState<CaseForm>(DEFAULT_FORM)

  const suiteOptions = useMemo(() => flattenSuites(suiteTree), [suiteTree])
  const allCaseCount = useMemo(() => countSuiteCases(suiteTree), [suiteTree])

  const loadTree = useCallback(async () => {
    if (!scope.projectId) {
      setSuiteTree([])
      return
    }
    try {
      const res = await AppAutoSuiteAPI.treeSuite(scope.projectId)
      setSuiteTree(unwrapData<AppCaseSuiteTreeNode[]>(res) ?? [])
    } catch {
      setSuiteTree([])
    }
  }, [scope.projectId])

  const load = useCallback(async () => {
    if (!scope.projectId) {
      setRows([])
      return
    }
    setLoading(true)
    try {
      const res = await AppAutoCaseAPI.listCase({
        project_id: scope.projectId,
        suite_id: selectedSuiteId,
        name: keyword.trim() || undefined,
        page_no: 1,
        page_size: APP_AUTOMATION_LIST_PAGE_SIZE,
      })
      setRows(unwrapPageItems<AppAutoCase>(res))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载用例失败')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [scope.projectId, selectedSuiteId, keyword])

  useEffect(() => {
    void loadTree()
  }, [loadTree, reloadToken])

  useEffect(() => {
    void load()
  }, [load, reloadToken])

  const openCreate = () => {
    setEditingRow(null)
    setForm({
      ...DEFAULT_FORM,
      suite_id: selectedSuiteId != null ? String(selectedSuiteId) : undefined,
    })
    setOpen(true)
  }

  const openEdit = (row: AppAutoCase) => {
    setEditingRow(row)
    setForm({
      name: row.name,
      code: row.code,
      platform: row.platform,
      case_status: row.case_status,
      package_name: row.package_name || '',
      suite_id: row.suite_id != null ? String(row.suite_id) : undefined,
      steps_json: stepsJsonPreview(row),
    })
    setOpen(true)
  }

  const hasOrchestrationFlow = useMemo(() => {
    if (!editingRow?.flow_data?.trim()) return false
    try {
      const flow = JSON.parse(editingRow.flow_data) as { nodes?: unknown[]; script?: unknown[] }
      return Boolean(
        (Array.isArray(flow.nodes) && flow.nodes.length) ||
          (Array.isArray(flow.script) && flow.script.length),
      )
    } catch {
      return false
    }
  }, [editingRow?.flow_data])

  const submit = async () => {
    if (!scope.projectId) return
    if (!form.name.trim() || !form.code.trim()) {
      toast.warning('请填写名称与编码')
      return
    }
    try {
      JSON.parse(form.steps_json)
    } catch {
      toast.warning('步骤 JSON 格式不正确')
      return
    }
    const normalizedStepsJson = prettyJsonString(form.steps_json, DEFAULT_CASE_STEPS)
    const payload: Record<string, unknown> = {
      project_id: scope.projectId,
      name: form.name.trim(),
      code: form.code.trim(),
      platform: form.platform,
      case_status: form.case_status,
      package_name: form.package_name.trim() || null,
      suite_id: form.suite_id ? Number(form.suite_id) : null,
    }
    if (!hasOrchestrationFlow) {
      payload.steps_json = normalizedStepsJson
    }
    setSubmitting(true)
    try {
      if (editingRow != null) {
        await AppAutoCaseAPI.updateCase(editingRow.id, payload)
      }
      else await AppAutoCaseAPI.createCase({ ...payload, steps_json: normalizedStepsJson })
      toast.success('已保存')
      setOpen(false)
      await loadTree()
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSubmitting(false)
    }
  }

  const columns = useMemo<DataColumn<AppAutoCase>[]>(
    () => [
      { title: '名称', dataIndex: 'name', ellipsis: true },
      { title: '编码', dataIndex: 'code', width: 120, ellipsis: true },
      { title: '平台', dataIndex: 'platform', width: 96 },
      {
        title: '状态',
        dataIndex: 'case_status',
        width: 96,
        render: (v: string) => (
          <Tag size="sm" bordered colors={runStatusTone(v)}>{appCaseStatusLabel(v)}</Tag>
        ),
      },
      { title: '包名', dataIndex: 'package_name', width: 160, ellipsis: true, render: (v?: string | null) => v || '—' },
      {
        ...buildOpColumn(200),
        render: (_: unknown, row) =>
          buildRowActions(row, [
            {
              key: 'orchestrate',
              label: '编排',
              onClick: () => navigate(`/apptest/orchestrator?caseId=${row.id}`),
            },
            { key: 'edit', label: '编辑', onClick: () => openEdit(row) },
            {
              key: 'delete',
              label: '删除',
              onClick: () => {
                confirm({
                  title: '删除用例',
                  content: `确定删除「${row.name}」？`,
                  onOk: async () => {
                    await AppAutoCaseAPI.deleteCase([row.id])
                    toast.success('已删除')
                    await loadTree()
                    await load()
                  },
                })
              },
            },
          ]),
      },
    ],
    [load, loadTree, navigate],
  )

  return (
    <div className="app-case-manage__workspace">
      <AppSuiteTreeAside
        title="用例集"
        allLabel="全部用例"
        allCount={allCaseCount || rows.length}
        suiteTree={suiteTree}
        selectedId={selectedSuiteId}
        onSelect={setSelectedSuiteId}
      />
      <div className="app-case-manage__main">
        <div className="app-case-manage__filter-bar">
          <Input
            size="sm"
            className="w-44"
            placeholder="搜索名称"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            prefix={<IconSearch size={16} />}
          />
          <ToolbarButton action="create" onClick={openCreate} disabled={!scope.projectId}>
            新建用例
          </ToolbarButton>
        </div>
        <AppTableCard className="app-case-manage__table-card">
          <AppTable rowKey="id" loading={loading} columns={columns} dataSource={rows} scroll={{ x: 960 }} />
        </AppTableCard>
      </div>

      <Dialog hideFooter open={open} onOpenChange={setOpen}>
        <div className="module-dialog-body">
          <h3 className="text-base font-semibold">{editingRow != null ? '编辑用例' : '新建用例'}</h3>
          <FormField name="名称" required>
            <Input value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
          </FormField>
          <FormField name="编码" required>
            <Input value={form.code} onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))} />
          </FormField>
          <FormField name="用例集">
            <Select
              placeholder="未分组"
              value={form.suite_id}
              onValueChange={(v) => setForm((p) => ({ ...p, suite_id: v }))}
              items={suiteOptions.map((o) => ({ id: o.id, label: o.label, value: o.id }))}
            />
          </FormField>
          <FormField name="平台">
            <Select
              value={form.platform}
              onValueChange={(v) => setForm((p) => ({ ...p, platform: v }))}
              items={APP_PLATFORMS.map((p) => ({ id: p.value, label: p.label, value: p.value }))}
            />
          </FormField>
          <FormField name="状态">
            <Select
              value={form.case_status}
              onValueChange={(v) => setForm((p) => ({ ...p, case_status: v }))}
              items={[
                { id: 'draft', label: '草稿', value: 'draft' },
                { id: 'active', label: '已发布', value: 'active' },
                { id: 'archived', label: '归档', value: 'archived' },
              ]}
            />
          </FormField>
          <FormField name="包名">
            <Input value={form.package_name} onChange={(e) => setForm((p) => ({ ...p, package_name: e.target.value }))} />
          </FormField>
          <FormField
            name={hasOrchestrationFlow ? '步骤预览（来自编排，请在编排页修改）' : '步骤 JSON'}
          >
            <JsonCodeEditor
              readOnly={hasOrchestrationFlow}
              minHeight={240}
              value={form.steps_json}
              onChange={(steps_json) => {
                if (!hasOrchestrationFlow) setForm((p) => ({ ...p, steps_json }))
              }}
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <DialogClose asChild>
              <Button size="sm" variant="bordered" colors="neutral">取消</Button>
            </DialogClose>
            <Button size="sm" colors="primary" disabled={submitting} onClick={() => void submit()}>
              保存
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  )
}
