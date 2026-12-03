import { useCallback, useEffect, useMemo, useState } from 'react'import { ApiAutoRunLogAPI } from '@/api/apitest'

import { Button } from '@ntestercui/Button'
import Tag from '@ntestercui/Tag'
import { AppTable, type DataColumn } from '@/components/core/tables'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { buildOpColumn, buildRowActions } from '@/utils/framework/tableHelpers'
import { runStatusTone, unwrapArray } from '../../utils'
import { formatIsoDateTime, runStatusLabel } from '../../utils/runDisplay'
import { FsRunsPage } from './WorkbenchShell'
import { RunLogDetailDialog } from './RunLogDetailDialog'

interface RunLogRow {
  id: number
  target_name?: string
  run_type?: string
  run_status?: string
  duration_ms?: number
  created_time?: string
  error_message?: string
}

const RUN_TYPE_LABELS: Record<string, string> = {
  request: '接口',
  collection: '集合',
  test_case: '用例',
  preview: '预览',
}

function runTypeLabel(runType?: string) {
  const key = String(runType || '').toLowerCase()
  return RUN_TYPE_LABELS[key] || runType || '—'
}

export function RunLogPanel({
  projectId,
  reloadToken,
}: {
  projectId: number
  reloadToken: number
}) {
  const [rows, setRows] = useState<RunLogRow[]>([])
  const [loading, setLoading] = useState(false)
  const [detailOpen, setDetailOpen] = useState(false)
  const [detailLoading, setDetailLoading] = useState(false)
  const [logDetail, setLogDetail] = useState<Record<string, unknown> | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const list = unwrapArray<RunLogRow>(await ApiAutoRunLogAPI.listRunLog({ project_id: projectId,  limit: 100 }))
      setRows(list)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载执行记录失败')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    void loadData()
  }, [loadData, reloadToken])

  const openDetail = useCallback(async (id: number) => {
    setDetailOpen(true)
    setDetailLoading(true)
    setLogDetail(null)
    try {
      setLogDetail((await ApiAutoRunLogAPI.detailRunLog(id)) as Record<string, unknown>)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载详情失败')
      setDetailOpen(false)
    } finally {
      setDetailLoading(false)
    }
  }, [])

  const handleDelete = useCallback(
    (row: RunLogRow) => {
      confirm({
        title: '删除记录',
        content: `确认删除执行记录 #${row.id}？`,
        onOk: async () => {
          try {
            await ApiAutoRunLogAPI.deleteRunLog([row.id])
            toast.success('已删除')
            await loadData()
          } catch (error) {
            toast.error(error instanceof Error ? error.message : '删除失败')
          }
        },
      })
    },
    [loadData],
  )

  const columns = useMemo<DataColumn<RunLogRow>[]>(
    () => [
      { title: 'ID', dataIndex: 'id', width: 72 },
      { title: '目标', dataIndex: 'target_name', ellipsis: true },
      {
        title: '类型',
        dataIndex: 'run_type',
        width: 88,
        render: (v: string) => runTypeLabel(v),
      },
      {
        title: '结果',
        dataIndex: 'run_status',
        width: 100,
        render: (v: string) => (
          <Tag colors={runStatusTone(v)} size="sm" bordered>
            {runStatusLabel(v)}
          </Tag>
        ),
      },
      { title: '耗时(ms)', dataIndex: 'duration_ms', width: 96 },
      {
        title: '时间',
        dataIndex: 'created_time',
        width: 168,
        render: (v: string) => formatIsoDateTime(v),
      },
      { title: '错误', dataIndex: 'error_message', ellipsis: true },
      {
        ...buildOpColumn(120),
        render: (_: unknown, row: RunLogRow) =>
          buildRowActions(row, [
            { key: 'detail', label: '详情', onClick: () => void openDetail(row.id) },
            { key: 'delete', label: '删除', danger: true, onClick: () => handleDelete(row) },
          ]),
      },
    ],
    [handleDelete, openDetail],
  )

  return (
    <FsRunsPage
      toolbar={
        <>
          <div className="api-auto-page__label">执行记录（{rows.length}）</div>
          <div className="studio-tab-page__toolbar-actions">
            <Button size="sm" variant="bordered" colors="neutral" onClick={() => void loadData()}>
              刷新
            </Button>
          </div>
        </>
      }
    >
      <AppTable
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={false}
        scroll={{ y: 520 }}
      />

      <RunLogDetailDialog
        open={detailOpen}
        onOpenChange={setDetailOpen}
        detail={logDetail}
        loading={detailLoading}
        projectId={projectId}
      />
    </FsRunsPage>
  )
}
