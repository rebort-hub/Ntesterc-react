import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiAutoRunReportAPI } from '@/api/apitest'
import CodeEditor from '@/components/core/editors/CodeEditor'
import { Button } from '@ntestercui/Button'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import Tag from '@ntestercui/Tag'
import { AppTable, type DataColumn } from '@/components/core/tables'
import type { ApiAutoRunReportRow } from '@/api/apitest'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { buildOpColumn, buildRowActions } from '@/utils/framework/tableHelpers'
import { formatIsoDateTime, runStatusLabel, runStatusToneForReport } from '../../utils/runDisplay'
import { unwrapArray } from '../../utils'
import { FsRunsPage } from './WorkbenchShell'

export function FormalReportPanel({
  projectId,
  reloadToken,
}: {
  projectId: number
  reloadToken: number
}) {
  const [rows, setRows] = useState<ApiAutoRunReportRow[]>([])
  const [loading, setLoading] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewTitle, setPreviewTitle] = useState('')
  const [previewHtml, setPreviewHtml] = useState('')
  const [loadingPreview, setLoadingPreview] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setRows(unwrapArray<ApiAutoRunReportRow>(await ApiAutoRunReportAPI.listRunReport(projectId)))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载报告失败')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    void load()
  }, [load, reloadToken])

  const openPreview = async (row: ApiAutoRunReportRow) => {
    setPreviewTitle(row.title)
    setPreviewOpen(true)
    setLoadingPreview(true)
    try {
      const html = (await ApiAutoRunReportAPI.htmlRunReport(row.id)) as string
      setPreviewHtml(typeof html === 'string' ? html : JSON.stringify(html, null, 2))
    } catch (error) {
      setPreviewHtml('')
      toast.error(error instanceof Error ? error.message : '加载报告内容失败')
    } finally {
      setLoadingPreview(false)
    }
  }

  const handleDelete = (row: ApiAutoRunReportRow) => {
    confirm({
      title: '删除报告',
      content: `确认删除「${row.title}」？`,
      okType: 'danger',
      onOk: async () => {
        try {
          await ApiAutoRunReportAPI.deleteRunReport([row.id])
          toast.success('已删除')
          await load()
        } catch (error) {
          toast.error(error instanceof Error ? error.message : '删除失败')
        }
      },
    })
  }

  const columns = useMemo<DataColumn<ApiAutoRunReportRow>[]>(
    () => [
      { title: '标题', dataIndex: 'title', ellipsis: true },
      { title: '类型', dataIndex: 'report_type', width: 100 },
      {
        title: '状态',
        dataIndex: 'report_status',
        width: 96,
        render: (v: string) => (
          <Tag size="sm" bordered colors={runStatusToneForReport(v)}>
            {runStatusLabel(v)}
          </Tag>
        ),
      },
      { title: '执行ID', dataIndex: 'execution_id', width: 88, render: (v?: number | null) => v ?? '—' },
      {
        title: '创建时间',
        dataIndex: 'created_time',
        width: 168,
        render: (v?: string) => formatIsoDateTime(v),
      },
      {
        ...buildOpColumn(140),
        render: (_: unknown, row: ApiAutoRunReportRow) =>
          buildRowActions(row, [
            { key: 'view', label: '查看', onClick: () => void openPreview(row) },
            { key: 'delete', label: '删除', danger: true, onClick: () => handleDelete(row) },
          ]),
      },
    ],
    [],
  )

  return (
    <FsRunsPage
      toolbar={
        <>
          <div className="api-auto-page__label">批量正式报告（{rows.length}）</div>
          <div className="studio-tab-page__toolbar-actions">
            <Button size="sm" variant="bordered" colors="primary" loading={loading} onClick={() => void load()}>
              刷新
            </Button>
          </div>
        </>
      }
    >
      <AppTable rowKey="id" loading={loading} columns={columns} dataSource={rows} pagination={false} />

      <Dialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        title={previewTitle || '报告预览'}
        size="lg"
        footer={
          <div className="flex justify-end gap-3 px-3.5 pt-4">
            <DialogClose>
              <Button variant="bordered" colors="neutral">
                关闭
              </Button>
            </DialogClose>
          </div>
        }
      >
        {loadingPreview ? (
          <div className="tab-hint tab-hint--padded">加载中…</div>
        ) : previewHtml.trim().startsWith('<') ? (
          <iframe
            className="api-report-html-frame"
            title="报告 HTML 预览"
            srcDoc={previewHtml}
            sandbox=""
          />
        ) : (
          <CodeEditor
            readOnly
            value={previewHtml || '暂无内容'}
            language="html"
            minHeight={360}
            className="app-code-editor--fill"
          />
        )}
      </Dialog>
    </FsRunsPage>
  )
}
