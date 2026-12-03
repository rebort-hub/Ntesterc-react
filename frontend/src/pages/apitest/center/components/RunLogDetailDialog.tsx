import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiAutoEnvironmentAPI, ApiAutoRequestAPI } from '@/api/apitest'

import { Button } from '@ntestercui/Button'
import Tag from '@ntestercui/Tag'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import { AppTable, type DataColumn } from '@/components/core/tables'
import { enrichSteps, type StepRow } from '../../utils/reportHelpers'
import { formatDurationMs, formatIsoDateTime, runStatusLabel, runStatusToneForReport } from '../../utils/runDisplay'
import { unwrapArray } from '../../utils'
import { JsonCodeEditor } from '@/components/core/editors/CodeEditor'
import { MethodChip, StudioEmptyTip } from './studio'
import '@/styles/modules/apitest/workbench.css'

const RUN_TYPE_LABELS: Record<string, string> = {
  request: '接口执行',
  collection: '集合执行',
  test_case: '用例执行',
  preview: '预览执行',
}

const DETAIL_TABS = [
  { key: 'overview', label: '概览' },
  { key: 'steps', label: '步骤' },
  { key: 'raw', label: '原始数据' },
] as const

type DetailTabKey = (typeof DETAIL_TABS)[number]['key']

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function runTypeLabel(runType?: string) {
  const key = String(runType || '').toLowerCase()
  return RUN_TYPE_LABELS[key] || runType || '—'
}

export function RunLogDetailDialog({
  open,
  onOpenChange,
  detail,
  loading,
  projectId,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  detail: Record<string, unknown> | null
  loading?: boolean
  projectId: number
}) {
  const [detailTab, setDetailTab] = useState<DetailTabKey>('overview')
  const [httpRequestMap, setHttpRequestMap] = useState(
    new Map<number, { name: string; method: string; url_path: string }>(),
  )
  const [envNameMap, setEnvNameMap] = useState<Map<number, string>>(new Map())

  const loadContext = useCallback(async () => {
    try {
      const [reqList, envList] = await Promise.all([
        ApiAutoRequestAPI.listRequest({ project_id: projectId }),
        ApiAutoEnvironmentAPI.listEnvironment({ project_id: projectId }),
      ])
      const reqMap = new Map<number, { name: string; method: string; url_path: string }>()
      for (const row of unwrapArray<{ id: number; name: string; method: string; url_path?: string; path?: string }>(
        reqList,
      )) {
        reqMap.set(row.id, {
          name: row.name,
          method: row.method,
          url_path: row.url_path || row.path || '/',
        })
      }
      setHttpRequestMap(reqMap)
      setEnvNameMap(
        new Map(
          unwrapArray<{ id: number; name?: string }>(envList).map((e) => [
            e.id,
            e.name || `环境 #${e.id}`,
          ]),
        ),
      )
    } catch {
      setHttpRequestMap(new Map())
      setEnvNameMap(new Map())
    }
  }, [projectId])

  useEffect(() => {
    if (!open) return
    setDetailTab('overview')
    void loadContext()
  }, [loadContext, open])

  const snap = asRecord(detail?.response_snapshot)
  const rawSteps = Array.isArray(snap?.steps) ? snap!.steps : []
  const enrichedSteps = useMemo(
    () => enrichSteps(rawSteps, httpRequestMap),
    [rawSteps, httpRequestMap],
  )
  const failedSteps = useMemo(() => enrichedSteps.filter((s) => !s.ok && !s.skipped), [enrichedSteps])

  const runStatus = String(detail?.run_status || '')
  const envId = Number(detail?.environment_id)
  const environmentName =
    Number.isFinite(envId) && envId > 0
      ? envNameMap.get(envId) || `环境 #${envId}`
      : snap?.environment_name
        ? String(snap.environment_name)
        : '—'

  const stepColumns = useMemo<DataColumn<StepRow>[]>(
    () => [
      {
        title: '序号',
        dataIndex: 'step_index',
        width: 64,
        render: (v?: number, _row?: StepRow, index?: number) => (v != null ? v + 1 : (index ?? 0) + 1),
      },
      { title: '名称', dataIndex: 'name', ellipsis: true },
      {
        title: '方法',
        dataIndex: 'method',
        width: 80,
        render: (v: string) => <MethodChip method={v || 'GET'} />,
      },
      { title: '路径', dataIndex: 'path', ellipsis: true },
      {
        title: '结果',
        dataIndex: 'ok',
        width: 80,
        render: (v: boolean, row: StepRow) => (
          <Tag size="sm" bordered colors={row.skipped ? 'warning' : v ? 'secondary' : 'danger'}>
            {row.skipped ? '跳过' : v ? '通过' : '失败'}
          </Tag>
        ),
      },
      { title: '耗时(ms)', dataIndex: 'duration_ms', width: 96 },
      { title: '错误', dataIndex: 'error', ellipsis: true },
    ],
    [],
  )

  const singleResult = !rawSteps.length ? snap : null

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="执行记录详情"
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
      {loading ? (
        <div className="tab-hint tab-hint--padded">加载中…</div>
      ) : !detail ? (
        <StudioEmptyTip>暂无详情</StudioEmptyTip>
      ) : (
        <div className="api-run-log-detail">
          <div className="api-report-meta">
            <div className="api-report-meta__grid">
              <span>
                <b>记录 ID</b>
                {String(detail.id ?? '—')}
              </span>
              <span>
                <b>执行类型</b>
                {runTypeLabel(String(detail.run_type || ''))}
              </span>
              <span>
                <b>目标</b>
                {String(detail.target_name || '—')}
              </span>
              <span>
                <b>执行结果</b>
                <Tag size="sm" bordered colors={runStatusToneForReport(runStatus)}>
                  {runStatusLabel(runStatus)}
                </Tag>
              </span>
              <span>
                <b>执行环境</b>
                {environmentName}
              </span>
              <span>
                <b>总耗时</b>
                {formatDurationMs(Number(detail.duration_ms ?? snap?.duration_ms ?? 0) || null)}
              </span>
              <span>
                <b>开始时间</b>
                {formatIsoDateTime(String(detail.created_time || ''))}
              </span>
              {detail.error_message ? (
                <span className="api-run-log-detail__error">
                  <b>错误信息</b>
                  {String(detail.error_message)}
                </span>
              ) : null}
            </div>
          </div>

          <div className="api-report-sub-tabs">
            {DETAIL_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                className={`api-report-sub-tab${detailTab === t.key ? ' active' : ''}`}
                onClick={() => setDetailTab(t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="api-run-log-detail__body">
            {detailTab === 'overview' ? (
              <div className="api-run-log-detail__overview">
                {rawSteps.length ? (
                  <div className="api-report-kpis">
                    {[
                      { label: '步骤总数', value: enrichedSteps.length },
                      { label: '通过', value: enrichedSteps.length - failedSteps.length, tone: 'tone-pass' },
                      { label: '失败', value: failedSteps.length, tone: 'tone-fail' },
                    ].map((k) => (
                      <div key={k.label} className={`api-report-kpi ${k.tone || ''}`}>
                        <span className="api-report-kpi__label">{k.label}</span>
                        <span className="api-report-kpi__val">{k.value}</span>
                      </div>
                    ))}
                  </div>
                ) : singleResult ? (
                  <div className="api-report-meta__grid">
                    <span>
                      <b>请求 URL</b>
                      {String(singleResult.request_url || '—')}
                    </span>
                    <span>
                      <b>状态码</b>
                      {singleResult.status_code != null ? String(singleResult.status_code) : '—'}
                    </span>
                    <span>
                      <b>耗时</b>
                      {formatDurationMs(Number(singleResult.duration_ms ?? detail.duration_ms ?? 0) || null)}
                    </span>
                    {singleResult.error ? (
                      <span className="api-run-log-detail__error">
                        <b>错误</b>
                        {String(singleResult.error)}
                      </span>
                    ) : null}
                  </div>
                ) : (
                  <StudioEmptyTip>暂无执行结果</StudioEmptyTip>
                )}
                {failedSteps.length ? (
                  <div className="api-run-log-detail__fail-list">
                    <div className="api-report-chart-card__title">失败步骤</div>
                    <AppTable
                      rowKey="uid"
                      dataSource={failedSteps}
                      pagination={false}
                      columns={stepColumns}
                    />
                  </div>
                ) : null}
              </div>
            ) : null}

            {detailTab === 'steps' ? (
              enrichedSteps.length ? (
                <AppTable
                  rowKey="uid"
                  dataSource={enrichedSteps}
                  pagination={false}
                  columns={stepColumns}
                />
              ) : singleResult ? (
                <div className="api-report-meta__grid">
                  <span>
                    <b>请求 URL</b>
                    {String(singleResult.request_url || '—')}
                  </span>
                  <span>
                    <b>状态码</b>
                    {singleResult.status_code != null ? String(singleResult.status_code) : '—'}
                  </span>
                  <span>
                    <b>响应摘要</b>
                    {String(singleResult.response_text || '').slice(0, 200) || '—'}
                  </span>
                </div>
              ) : (
                <StudioEmptyTip>暂无步骤数据</StudioEmptyTip>
              )
            ) : null}

            {detailTab === 'raw' ? (
              <JsonCodeEditor
                readOnly
                value={JSON.stringify(
                  {
                    request_snapshot: detail.request_snapshot,
                    response_snapshot: detail.response_snapshot,
                    error_message: detail.error_message,
                  },
                  null,
                  2,
                )}
                minHeight={360}
                className="app-code-editor--fill"
              />
            ) : null}
          </div>
        </div>
      )}
    </Dialog>
  )
}
