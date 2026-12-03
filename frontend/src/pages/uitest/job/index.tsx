import { useCallback, useEffect, useMemo, useState } from 'react'
import { UiAutoCaseAPI, UiAutoJobAPI } from '@/api/uitest'
import AppTableCard from '@/components/core/cards/AppTableCard'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import { AppTable, type DataColumn } from '@/components/core/tables'
import { UI_AUTOMATION_LIST_PAGE_SIZE } from '@/api/uitest/constants'
import type { UiAutoCase, UiAutoJob } from '@/api/uitest/types'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { buildOpColumn, buildRowActions } from '@/utils/framework/tableHelpers'
import { CaseExecuteDialog } from '../components/CaseExecuteDialog'
import { UiAutomationPageShell } from '../components/UiAutomationPageShell'
import { useUiAutomationProjectScope } from '../hooks/useUiAutomationProjectScope'
import { formatJobEnvironment } from '../execution/utils'
import { runStatusTone, uiJobStatusLabel, unwrapPageItems } from '../utils'

export default function UiAutomationJobPage() {
  const scope = useUiAutomationProjectScope()
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState<UiAutoJob[]>([])
  const [cases, setCases] = useState<UiAutoCase[]>([])
  const [open, setOpen] = useState(false)
  const [runOpen, setRunOpen] = useState(false)
  const [runJob, setRunJob] = useState<UiAutoJob | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({ name: '', case_id: undefined as string | undefined, description: '' })

  const loadRefs = useCallback(async () => {
    if (!scope.projectId) {
      setCases([])
      return
    }
    const caseRes = await UiAutoCaseAPI.listCase({
      project_id: scope.projectId,
      page_no: 1,
      page_size: UI_AUTOMATION_LIST_PAGE_SIZE,
    })
    setCases(unwrapPageItems<UiAutoCase>(caseRes))
  }, [scope.projectId])

  const load = useCallback(async () => {
    if (!scope.projectId) {
      setRows([])
      return
    }
    setLoading(true)
    try {
      const res = await UiAutoJobAPI.listJob({
        project_id: scope.projectId,
        page_no: 1,
        page_size: UI_AUTOMATION_LIST_PAGE_SIZE,
      })
      setRows(unwrapPageItems<UiAutoJob>(res))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载任务失败')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [scope.projectId])

  useEffect(() => {
    void loadRefs()
    void load()
  }, [load, loadRefs])

  useEffect(() => {
    if (!rows.some((r) => r.job_status === 'running' || r.job_status === 'pending')) return undefined
    const timer = window.setInterval(() => void load(), 5000)
    return () => window.clearInterval(timer)
  }, [load, rows])

  const openCreate = () => {
    setForm({
      name: '',
      case_id: cases[0] ? String(cases[0].id) : undefined,
      description: '',
    })
    setOpen(true)
  }

  const submit = async () => {
    if (!scope.projectId) return
    if (!form.name.trim() || !form.case_id) {
      toast.warning('请填写名称并选择用例')
      return
    }
    setSubmitting(true)
    try {
      await UiAutoJobAPI.createJob({
        project_id: scope.projectId,
        name: form.name.trim(),
        case_id: Number(form.case_id),
        description: form.description.trim() || null,
      })
      toast.success('任务已创建')
      setOpen(false)
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '创建失败')
    } finally {
      setSubmitting(false)
    }
  }

  const columns = useMemo<DataColumn<UiAutoJob>[]>(
    () => [
      { title: '任务名称', dataIndex: 'name', ellipsis: true },
      { title: '用例 ID', dataIndex: 'case_id', width: 88, render: (v?: number | null) => v ?? '—' },
      {
        title: '状态',
        dataIndex: 'job_status',
        width: 96,
        render: (v: string) => (
          <Tag size="sm" bordered colors={runStatusTone(v)}>{uiJobStatusLabel(v)}</Tag>
        ),
      },
      {
        title: '执行环境',
        width: 200,
        ellipsis: true,
        render: (_: unknown, row) => formatJobEnvironment(row),
      },
      { title: '创建时间', dataIndex: 'created_time', width: 168, ellipsis: true },
      {
        ...buildOpColumn(200),
        render: (_: unknown, row) =>
          buildRowActions(row, [
            {
              key: 'run',
              label: '执行',
              onClick: () => {
                setRunJob(row)
                setRunOpen(true)
              },
            },
            {
              key: 'terminate',
              label: '终止',
              onClick: async () => {
                try {
                  await UiAutoJobAPI.terminateJob(row.id)
                  toast.success('已终止')
                  await load()
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : '终止失败')
                }
              },
            },
            {
              key: 'delete',
              label: '删除',
              onClick: () => {
                confirm({
                  title: '删除任务',
                  content: `确定删除「${row.name}」？`,
                  onOk: async () => {
                    await UiAutoJobAPI.deleteJob([row.id])
                    toast.success('已删除')
                    await load()
                  },
                })
              },
            },
          ]),
      },
    ],
    [load],
  )

  return (
    <UiAutomationPageShell
      scope={scope}
      hint="创建执行任务，可派发到平台托管、执行节点或远程浏览器（CDP）。"
      onRefresh={() => {
        void loadRefs()
        void load()
      }}
      primaryAction={{ label: '新建任务', onClick: openCreate }}
    >
      <AppTableCard>
        <AppTable rowKey="id" loading={loading} columns={columns} dataSource={rows} scroll={{ x: 1000 }} />
      </AppTableCard>

      <Dialog hideFooter open={open} onOpenChange={setOpen}>
        <div className="module-dialog-body">
          <h3 className="text-base font-semibold">新建执行任务</h3>
          <FormField name="名称" required>
            <Input value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
          </FormField>
          <FormField name="用例" required>
            <Select
              placeholder="选择用例"
              value={form.case_id}
              onValueChange={(v) => setForm((p) => ({ ...p, case_id: v }))}
              items={cases.map((c) => ({
                id: String(c.id),
                label: c.name,
                value: String(c.id),
              }))}
            />
          </FormField>
          <FormField name="描述">
            <Input value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <DialogClose asChild>
              <Button size="sm" variant="bordered" colors="primary">取消</Button>
            </DialogClose>
            <Button size="sm" colors="primary" disabled={submitting} onClick={() => void submit()}>
              创建
            </Button>
          </div>
        </div>
      </Dialog>

      <CaseExecuteDialog
        open={runOpen}
        loading={submitting}
        variant="job"
        projectId={scope.projectId}
        caseName={runJob?.name}
        onClose={() => setRunOpen(false)}
        onConfirm={async (options) => {
          if (!runJob) return
          setSubmitting(true)
          try {
            await UiAutoJobAPI.runJob(runJob.id, {
              target: options.target,
              browsers: options.browsers,
              browser_run_mode: options.browserType,
              browser_instance_ids: options.browserInstanceIds,
              browser_remote_ids: options.browserRemoteIds,
            })
            toast.success('任务已派发')
            setRunOpen(false)
            await load()
          } catch (error) {
            toast.error(error instanceof Error ? error.message : '执行失败')
          } finally {
            setSubmitting(false)
          }
        }}
      />
    </UiAutomationPageShell>
  )
}
