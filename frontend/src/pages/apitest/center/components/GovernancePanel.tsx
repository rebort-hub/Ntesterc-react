import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiAutoCollectionAPI, ApiAutoGovernanceAPI, ApiAutoRequestAPI, ApiAutoRunBatchAPI, ApiAutoTestCaseAPI } from '@/api/apitest'
import { Button } from '@ntestercui/Button'
import Select from '@ntestercui/Select'
import Textarea from '@ntestercui/Textarea'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import Tag from '@ntestercui/Tag'
import FormField from '@/components/business/FormField'
import { TableActions } from '@/components/business/TableActions'
import { AppTable, type DataColumn } from '@/components/core/tables'
import type { ApiAutoPublishTransitionPayload } from '@/api/apitest'
import { DEFAULT_PAGE_SIZE } from '@/constants/pagination'
import toast from '@/utils/core/toast'
import { buildOpColumn } from '@/utils/framework/tableHelpers'
import {
  GOVERNANCE_STATUS_OPTIONS,
  governanceStatusLabel,
  governanceStatusTone,
  normalizeGovernanceStatus,
  type GovernanceStatus,
} from '../../constants'
import { unwrapArray } from '../../utils'
import { StudioEmptyTip } from './studio'

type ResourceType = ApiAutoPublishTransitionPayload['resource_type']
type TransitionAction = ApiAutoPublishTransitionPayload['action']

interface GovernanceRow {
  key: string
  resource_type: ResourceType
  resource_id: number
  name: string
  status: GovernanceStatus | string
}

interface PublishStatusDetail {
  resource_type: string
  resource_id: number
  status: string
  allowed_actions?: string[]
}

const RESOURCE_TYPE_LABEL: Record<ResourceType, string> = {
  request: '接口',
  test_case: '用例',
  collection: '集合',
  run_batch: '批量作业',
}

const ACTION_LABEL: Record<string, string> = {
  submit_review: '提交审核',
  approve: '通过',
  reject: '驳回',
  deprecate: '废弃',
  reactivate: '重新激活',
}

const STAT_CARDS: { key: GovernanceStatus | 'all'; label: string; tone?: string }[] = [
  { key: 'draft', label: '草稿' },
  { key: 'in_review', label: '审核中', tone: 'tone-review' },
  { key: 'active', label: '已发布', tone: 'tone-pass' },
  { key: 'deprecated', label: '已废弃', tone: 'tone-warn' },
]

function actionsForStatus(status: string): TransitionAction[] {
  const s = normalizeGovernanceStatus(status)
  if (s === 'draft') return ['submit_review']
  if (s === 'in_review') return ['approve', 'reject']
  if (s === 'active') return ['deprecate']
  if (s === 'deprecated') return ['reactivate']
  return []
}

export function GovernancePanel({
  projectId,
  reloadToken,
}: {
  projectId: number
  reloadToken: number
}) {
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState<GovernanceRow[]>([])
  const [typeFilter, setTypeFilter] = useState<ResourceType | 'all'>('all')
  const [statusFilter, setStatusFilter] = useState<GovernanceStatus | 'all'>('all')
  const [pending, setPending] = useState<{ row: GovernanceRow; action: TransitionAction } | null>(null)
  const [remark, setRemark] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [statusDetailOpen, setStatusDetailOpen] = useState(false)
  const [statusDetailLoading, setStatusDetailLoading] = useState(false)
  const [statusDetail, setStatusDetail] = useState<PublishStatusDetail | null>(null)
  const [statusDetailRow, setStatusDetailRow] = useState<GovernanceRow | null>(null)
  const [page, setPage] = useState({ current: 1, pageSize: DEFAULT_PAGE_SIZE })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [requests, cases, collections, batches] = await Promise.all([
        ApiAutoRequestAPI.listRequest({ project_id: projectId }),
        ApiAutoTestCaseAPI.listTestCase({ project_id: projectId }),
        ApiAutoCollectionAPI.listCollection({ project_id: projectId }),
        ApiAutoRunBatchAPI.listRunBatch(projectId),
      ])
      const merged: GovernanceRow[] = [
        ...unwrapArray<{ id: number; name: string; request_status?: string }>(requests).map((r) => ({
          key: `request-${r.id}`,
          resource_type: 'request' as const,
          resource_id: r.id,
          name: r.name,
          status: normalizeGovernanceStatus(r.request_status),
        })),
        ...unwrapArray<{ id: number; name: string; case_status?: string }>(cases).map((r) => ({
          key: `test_case-${r.id}`,
          resource_type: 'test_case' as const,
          resource_id: r.id,
          name: r.name,
          status: normalizeGovernanceStatus(r.case_status),
        })),
        ...unwrapArray<{ id: number; name: string; collection_status?: string }>(collections).map((r) => ({
          key: `collection-${r.id}`,
          resource_type: 'collection' as const,
          resource_id: r.id,
          name: r.name,
          status: normalizeGovernanceStatus(r.collection_status),
        })),
        ...unwrapArray<{ id: number; name: string; batch_status?: string }>(batches).map((r) => ({
          key: `run_batch-${r.id}`,
          resource_type: 'run_batch' as const,
          resource_id: r.id,
          name: r.name,
          status: normalizeGovernanceStatus(r.batch_status),
        })),
      ]
      setRows(merged)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载发布资源失败')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    void load()
  }, [load, reloadToken])

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (typeFilter !== 'all' && r.resource_type !== typeFilter) return false
      if (statusFilter !== 'all' && r.status !== statusFilter) return false
      return true
    })
  }, [rows, statusFilter, typeFilter])

  useEffect(() => {
    setPage((prev) => ({ ...prev, current: 1 }))
  }, [typeFilter, statusFilter])

  const pagedRows = useMemo(() => {
    const start = (page.current - 1) * page.pageSize
    return filtered.slice(start, start + page.pageSize)
  }, [filtered, page.current, page.pageSize])

  const stats = useMemo(() => {
    const counts: Record<GovernanceStatus, number> = {
      draft: 0,
      in_review: 0,
      active: 0,
      deprecated: 0,
    }
    for (const r of rows) {
      const key = normalizeGovernanceStatus(r.status)
      if (key in counts) counts[key as GovernanceStatus] += 1
    }
    return counts
  }, [rows])

  const applyTransition = useCallback(
    async (row: GovernanceRow, action: TransitionAction, actionRemark?: string) => {
      setSubmitting(true)
      try {
        await ApiAutoGovernanceAPI.publishTransition({
          resource_type: row.resource_type,
          resource_id: row.resource_id,
          action,
          remark: actionRemark || null,
        })
        toast.success(`${ACTION_LABEL[action] || action}成功`)
        setPending(null)
        setRemark('')
        setStatusDetailOpen(false)
        await load()
      } catch (error) {
        toast.error(error instanceof Error ? error.message : '操作失败')
      } finally {
        setSubmitting(false)
      }
    },
    [load],
  )

  const openStatusDetail = useCallback(async (row: GovernanceRow) => {
    setStatusDetailRow(row)
    setStatusDetailOpen(true)
    setStatusDetailLoading(true)
    setStatusDetail(null)
    try {
      const res = (await ApiAutoGovernanceAPI.publishStatus(row.resource_type, row.resource_id)) as PublishStatusDetail
      setStatusDetail(res)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载发布状态失败')
      setStatusDetailOpen(false)
    } finally {
      setStatusDetailLoading(false)
    }
  }, [])

  const renderRowActions = useCallback(
    (row: GovernanceRow) => (
      <TableActions className="system-table-op-cell justify-center flex-wrap gap-1">
        <Button size="sm" variant="light" colors="primary" onClick={() => void openStatusDetail(row)}>
          详情
        </Button>
        {actionsForStatus(row.status).map((action) => (
          <Button
            key={action}
            size="sm"
            variant="light"
            colors={action === 'reject' || action === 'deprecate' ? 'danger' : 'primary'}
            onClick={() => {
              if (action === 'approve' || action === 'reject') {
                setPending({ row, action })
                setRemark('')
                return
              }
              void applyTransition(row, action)
            }}
          >
            {ACTION_LABEL[action] || action}
          </Button>
        ))}
      </TableActions>
    ),
    [applyTransition, openStatusDetail],
  )

  const columns = useMemo<DataColumn<GovernanceRow>[]>(
    () => [
      {
        title: '类型',
        dataIndex: 'resource_type',
        width: 96,
        render: (v: ResourceType) => RESOURCE_TYPE_LABEL[v],
      },
      {
        title: '名称',
        dataIndex: 'name',
        ellipsis: true,
        render: (v: string, row: GovernanceRow) => (
          <button type="button" className="api-governance-link" onClick={() => void openStatusDetail(row)}>
            {v}
          </button>
        ),
      },
      { title: 'ID', dataIndex: 'resource_id', width: 72 },
      {
        title: '发布状态',
        dataIndex: 'status',
        width: 108,
        render: (v: string) => (
          <Tag size="sm" bordered colors={governanceStatusTone(v)}>
            {governanceStatusLabel(v)}
          </Tag>
        ),
      },
      {
        ...buildOpColumn(300),
        render: (_: unknown, row: GovernanceRow) => renderRowActions(row),
      },
    ],
    [openStatusDetail, renderRowActions],
  )

  return (
    <div className="studio-tab-page api-governance-page">
      <div className="studio-tab-page__toolbar">
        <div className="api-auto-page__label">发布治理（{filtered.length}/{rows.length}）</div>
        <div className="studio-tab-page__toolbar-actions">
          <Select
            value={typeFilter}
            onValueChange={(v) => setTypeFilter(v as ResourceType | 'all')}
            items={[
              { id: 'all', label: '全部类型', value: 'all' },
              { id: 'request', label: '接口', value: 'request' },
              { id: 'test_case', label: '用例', value: 'test_case' },
              { id: 'collection', label: '集合', value: 'collection' },
              { id: 'run_batch', label: '批量作业', value: 'run_batch' },
            ]}
            className="min-w-[120px]"
          />
          <Select
            value={statusFilter}
            onValueChange={(v) => setStatusFilter(v as GovernanceStatus | 'all')}
            items={[
              { id: 'all', label: '全部状态', value: 'all' },
              ...GOVERNANCE_STATUS_OPTIONS.map((o) => ({
                id: o.id,
                label: o.label,
                value: o.value,
              })),
            ]}
            className="min-w-[120px]"
          />
          <Button size="sm" variant="bordered" colors="neutral" onClick={() => void load()}>
            刷新
          </Button>
        </div>
      </div>

      <p className="tab-hint api-governance-page__hint">
        管理接口、用例、集合、批量作业的发布状态流转：草稿 → 提交审核 → 审核中 → 已发布 → 已废弃。
        CI Invoke 与发布门禁仅允许引用<strong>已发布</strong>资源。
      </p>

      <div className="api-governance-kpis">
        <button
          type="button"
          className={`api-governance-kpi${statusFilter === 'all' ? ' is-active' : ''}`}
          onClick={() => setStatusFilter('all')}
        >
          <span className="api-report-kpi__label">全部资源</span>
          <span className="api-report-kpi__val">{rows.length}</span>
        </button>
        {STAT_CARDS.map((card) => (
          <button
            key={card.key}
            type="button"
            className={`api-governance-kpi ${card.tone || ''}${statusFilter === card.key ? ' is-active' : ''}`}
            onClick={() => setStatusFilter(card.key)}
          >
            <span className="api-report-kpi__label">{card.label}</span>
            <span className="api-report-kpi__val">{card.key === 'all' ? rows.length : stats[card.key as GovernanceStatus]}</span>
          </button>
        ))}
      </div>

      <div className="api-workbench-table-host">
        <AppTable
          rowKey="key"
          loading={loading}
          columns={columns}
          dataSource={pagedRows}
          pagination={{ current: page.current, pageSize: page.pageSize, total: filtered.length }}
          onPageChange={({ current, pageSize }) => setPage({ current, pageSize })}
        />
      </div>

      <Dialog
        open={pending != null}
        onOpenChange={(v) => {
          if (!v) setPending(null)
        }}
        title={pending ? `${ACTION_LABEL[pending.action]} · ${pending.row.name}` : '发布流转'}
        size="sm"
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
              onClick={() => {
                if (!pending) return
                void applyTransition(pending.row, pending.action, remark.trim() || undefined)
              }}
            >
              确认
            </Button>
          </div>
        }
      >
        <p className="tab-hint api-governance-page__dialog-hint">
          {pending ? `「${pending.row.name}」— 可选填审核备注` : ''}
        </p>
        <FormField name="审核备注">
          <Textarea
            value={remark}
            onChange={(e) => setRemark(e.target.value)}
            rows={3}
            placeholder="审核备注（可选）"
          />
        </FormField>
      </Dialog>

      <Dialog
        open={statusDetailOpen}
        onOpenChange={setStatusDetailOpen}
        title={statusDetailRow ? `发布详情 · ${statusDetailRow.name}` : '发布详情'}
        size="md"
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
        {statusDetailLoading ? (
          <div className="tab-hint tab-hint--padded">加载中…</div>
        ) : statusDetailRow && statusDetail ? (
          <div className="api-governance-detail">
            <div className="api-report-meta__grid">
              <span>
                <b>资源类型</b>
                {RESOURCE_TYPE_LABEL[statusDetailRow.resource_type]}
              </span>
              <span>
                <b>资源 ID</b>
                {statusDetailRow.resource_id}
              </span>
              <span>
                <b>当前状态</b>
                <Tag size="sm" bordered colors={governanceStatusTone(statusDetail.status)}>
                  {governanceStatusLabel(statusDetail.status)}
                </Tag>
              </span>
            </div>
            <div className="api-governance-detail__actions">
              <span className="api-governance-detail__actions-label">允许操作</span>
              {(statusDetail.allowed_actions || []).length ? (
                <div className="api-governance-detail__action-tags">
                  {(statusDetail.allowed_actions || []).map((action) => (
                    <Tag key={action} size="sm" bordered colors="primary">
                      {ACTION_LABEL[action] || action}
                    </Tag>
                  ))}
                </div>
              ) : (
                <span className="tab-hint">当前状态无可执行操作</span>
              )}
            </div>
          </div>
        ) : (
          <StudioEmptyTip>暂无详情</StudioEmptyTip>
        )}
      </Dialog>
    </div>
  )
}
