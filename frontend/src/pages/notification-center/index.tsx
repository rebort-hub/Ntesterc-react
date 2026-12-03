import { useCallback, useEffect, useMemo, useState } from 'react'
import { NotificationCenterAPI, NotificationChannelAPI, NotificationDispatchAPI, NotificationRecordAPI } from '@/api/notification'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import Select from '@ntestercui/Select'
import Switch from '@ntestercui/Switch'
import Tag from '@ntestercui/Tag'
import { IconBolt, IconDots, IconPlus, IconRefresh, IconSettings } from '@tabler/icons-react'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import { AppTable, type DataColumn } from '@/components/core/tables'
import type { NotificationChannelType } from '@/api/notification'
import { ToolbarButton } from '@/components/core/toolbar'
import DateRangePicker from '@/components/ntestercui/DateRangePicker'
import { EMPTY_DATE_RANGE, type DateRangeValue } from '@/components/ntestercui/shared/rangeUtils'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import {
  CHANNEL_CONFIG_FIELDS,
  buildConnectionConfig,
  channelTypeLabel,
  configToForm,
  parseListInput,
} from './channelConfig'
import { getChannelPresentation } from './channelPresentation'
import { DropdownMenu } from 'radix-ui'
import {
  FILTER_ALL,
  scopeTypeLabel,
  sendStatusLabel,
  statusTone,
  unwrapData,
  unwrapList,
} from './utils'
import '@/styles/modules/notification-center/page.css'

interface ChannelRow {
  id: number
  name: string
  code: string
  channel_type: string
  scope_type: string
  channel_status: string
  is_default: boolean
  remark?: string | null
}

interface RecordRow {
  id: number
  channel_id?: number | null
  channel_name?: string | null
  channel_type: string
  title: string
  content?: string
  recipients?: string[] | null
  send_status: string
  source_module?: string | null
  error_message?: string | null
  created_time?: string
  sent_at?: string | null
}

interface OverviewData {
  channel_total: number
  channel_active: number
  record_total: number
  record_sent: number
  record_failed: number
}

interface ChannelForm {
  name: string
  code: string
  channel_type: string
  scope_type: string
  channel_status: string
  is_default: boolean
  remark: string
  config: Record<string, string>
}

const DEFAULT_CHANNEL_FORM: ChannelForm = {
  name: '',
  code: '',
  channel_type: 'wecom_bot',
  scope_type: 'platform',
  channel_status: 'active',
  is_default: false,
  remark: '',
  config: {},
}

const RECORD_TABS = [
  { key: FILTER_ALL, label: '全部' },
  { key: 'sent', label: '成功' },
  { key: 'failed', label: '失败' },
] as const

function computeChannelStats(channelId: number, records: RecordRow[]) {
  const related = records.filter((row) => row.channel_id === channelId)
  const finished = related.filter((row) => row.send_status === 'sent' || row.send_status === 'failed')
  const sent = finished.filter((row) => row.send_status === 'sent').length
  const today = new Date().toISOString().slice(0, 10)
  const todayCount = related.filter((row) => row.created_time?.slice(0, 10) === today).length
  const passRate = finished.length ? Math.round((sent / finished.length) * 1000) / 10 : null
  return { passRate, todayCount, total: related.length }
}

function formatRecipients(value?: string[] | null) {
  if (!value?.length) return '—'
  return value.join(', ')
}

function recordContent(row: RecordRow) {
  const text = row.content?.trim() || row.title?.trim()
  return text || '—'
}

function ChannelCard({
  row,
  types,
  stats,
  onTest,
  onEdit,
  onDelete,
}: {
  row: ChannelRow
  types: NotificationChannelType[]
  stats: ReturnType<typeof computeChannelStats>
  onTest: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const presentation = getChannelPresentation(row.channel_type)
  const Icon = presentation.icon
  const enabled = row.channel_status === 'active'
  const typeLabel = channelTypeLabel(types, row.channel_type)

  return (
    <article className="notify-channel-card">
      <div className="notify-channel-card__head">
        <div className="notify-channel-card__brand">
          <span
            className="notify-channel-card__icon"
            style={{ background: `${presentation.accent}18`, color: presentation.accent }}
          >
            <Icon size={20} stroke={1.6} />
          </span>
          <div className="min-w-0">
            <h3 className="notify-channel-card__name">{row.name}</h3>
            <p className="notify-channel-card__type">{typeLabel}</p>
          </div>
        </div>
        <Tag size="sm" bordered colors={enabled ? 'secondary' : 'primary'}>
          {enabled ? '已启用' : '未启用'}
        </Tag>
      </div>
      <p className="notify-channel-card__desc">
        {row.remark?.trim() || presentation.description}
      </p>
      <div className="notify-channel-card__stats">
        <div>
          <span className="notify-channel-card__stat-label">发送成功率</span>
          <span className={`notify-channel-card__stat-value${stats.passRate == null ? ' is-muted' : ''}`}>
            {stats.passRate == null ? '—' : `${stats.passRate}%`}
          </span>
        </div>
        <div>
          <span className="notify-channel-card__stat-label">今日发送</span>
          <span className="notify-channel-card__stat-value">{stats.todayCount}</span>
        </div>
      </div>
      <div className="notify-channel-card__footer">
        <button
          type="button"
          className="notify-channel-card__icon-btn"
          title={enabled ? '测试' : '配置'}
          aria-label={enabled ? '测试' : '配置'}
          onClick={enabled ? onTest : onEdit}
        >
          {enabled ? <IconBolt size={16} stroke={1.8} /> : <IconSettings size={16} stroke={1.8} />}
        </button>
        <DropdownMenu.Root modal={false}>
          <DropdownMenu.Trigger asChild>
            <button type="button" className="notify-channel-card__more" aria-label="更多操作">
              <IconDots size={16} />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content sideOffset={6} align="end" className="dropdown-menu--content min-w-28">
              <DropdownMenu.Item className="dropdown-menu--item" onSelect={onEdit}>
                编辑
              </DropdownMenu.Item>
              <DropdownMenu.Separator className="bg-line my-1 h-px" />
              <DropdownMenu.Item className="dropdown-menu--item text-danger" onSelect={onDelete}>
                删除
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </article>
  )
}

export default function NotificationCenterPage() {
  const [types, setTypes] = useState<NotificationChannelType[]>([])
  const [overview, setOverview] = useState<OverviewData | null>(null)
  const [channelStatusFilter, setChannelStatusFilter] = useState(FILTER_ALL)
  const [recordTab, setRecordTab] = useState<string>(FILTER_ALL)
  const [dateRange, setDateRange] = useState<DateRangeValue>(EMPTY_DATE_RANGE)

  const [channelLoading, setChannelLoading] = useState(false)
  const [channels, setChannels] = useState<ChannelRow[]>([])
  const [channelOpen, setChannelOpen] = useState(false)
  const [editingChannelId, setEditingChannelId] = useState<number | null>(null)
  const [channelSubmitting, setChannelSubmitting] = useState(false)
  const [channelForm, setChannelForm] = useState<ChannelForm>(DEFAULT_CHANNEL_FORM)

  const [recordLoading, setRecordLoading] = useState(false)
  const [records, setRecords] = useState<RecordRow[]>([])
  const [recordPage, setRecordPage] = useState(1)
  const [recordPageSize, setRecordPageSize] = useState(10)
  const [recordDetailOpen, setRecordDetailOpen] = useState(false)
  const [recordDetail, setRecordDetail] = useState<RecordRow | null>(null)

  const [sendOpen, setSendOpen] = useState(false)
  const [sendSubmitting, setSendSubmitting] = useState(false)
  const [sendForm, setSendForm] = useState({
    channel_id: undefined as string | undefined,
    title: '',
    content: '',
    recipients: '',
    msg_type: 'text',
  })

  const loadTypes = useCallback(async () => {
    try {
      const res = await NotificationChannelAPI.listTypes()
      setTypes(unwrapList<NotificationChannelType>(res))
    } catch {
      setTypes([])
    }
  }, [])

  const loadOverview = useCallback(async () => {
    try {
      const res = await NotificationCenterAPI.overview()
      setOverview(unwrapData<OverviewData>(res))
    } catch {
      setOverview(null)
    }
  }, [])

  const loadChannels = useCallback(async () => {
    setChannelLoading(true)
    try {
      const res = await NotificationChannelAPI.listChannel()
      setChannels(unwrapList<ChannelRow>(res))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载渠道失败')
      setChannels([])
    } finally {
      setChannelLoading(false)
    }
  }, [])

  const loadRecords = useCallback(async () => {
    setRecordLoading(true)
    try {
      const params: Record<string, unknown> = {}
      if (recordTab !== FILTER_ALL) params.send_status = recordTab
      if (dateRange.startDate && dateRange.endDate) {
        params.created_time = [dateRange.startDate, dateRange.endDate]
      }
      const res = await NotificationRecordAPI.listRecord(params)
      setRecords(unwrapList<RecordRow>(res))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载记录失败')
      setRecords([])
    } finally {
      setRecordLoading(false)
    }
  }, [dateRange.endDate, dateRange.startDate, recordTab])

  useEffect(() => {
    void loadTypes()
    void loadOverview()
    void loadChannels()
  }, [loadTypes, loadOverview, loadChannels])

  useEffect(() => {
    void loadRecords()
  }, [loadRecords])

  const refreshAll = () => {
    void loadOverview()
    void loadChannels()
    void loadRecords()
  }

  const filteredChannels = useMemo(() => {
    if (channelStatusFilter === FILTER_ALL) return channels
    if (channelStatusFilter === 'active') return channels.filter((row) => row.channel_status === 'active')
    return channels.filter((row) => row.channel_status === 'disabled')
  }, [channelStatusFilter, channels])

  const recordPaginated = useMemo(() => {
    const start = (recordPage - 1) * recordPageSize
    return records.slice(start, start + recordPageSize)
  }, [recordPage, recordPageSize, records])

  const typeItems = useMemo(
    () => types.map((t) => ({ id: t.type, label: t.label, value: t.type })),
    [types],
  )

  const activeChannels = channels.filter((c) => c.channel_status === 'active')

  const openCreateChannel = () => {
    setEditingChannelId(null)
    setChannelForm({
      ...DEFAULT_CHANNEL_FORM,
      config: configToForm('wecom_bot', {}),
    })
    setChannelOpen(true)
  }

  const openEditChannel = async (row: ChannelRow) => {
    setEditingChannelId(row.id)
    setChannelForm({
      name: row.name,
      code: row.code,
      channel_type: row.channel_type,
      scope_type: row.scope_type,
      channel_status: row.channel_status,
      is_default: row.is_default,
      remark: row.remark ?? '',
      config: configToForm(row.channel_type, {}),
    })
    setChannelOpen(true)
    try {
      const res = await NotificationChannelAPI.detailChannel(row.id)
      const detail = unwrapData<ChannelRow & { connection_config?: Record<string, unknown> | null }>(res)
      if (!detail) return
      const channelType = detail.channel_type || row.channel_type
      setChannelForm({
        name: detail.name ?? row.name,
        code: detail.code ?? row.code,
        channel_type: channelType,
        scope_type: detail.scope_type ?? row.scope_type,
        channel_status: detail.channel_status ?? row.channel_status,
        is_default: detail.is_default ?? row.is_default,
        remark: detail.remark ?? '',
        config: configToForm(channelType, detail.connection_config ?? {}),
      })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载渠道配置失败')
    }
  }

  const submitChannel = async () => {
    if (!channelForm.name.trim()) {
      toast.warning('请输入渠道名称')
      return
    }
    const connection_config = buildConnectionConfig(channelForm.channel_type, channelForm.config)
    const payload = {
      name: channelForm.name.trim(),
      code: channelForm.code.trim() || undefined,
      channel_type: channelForm.channel_type,
      scope_type: channelForm.scope_type,
      channel_status: channelForm.channel_status,
      is_default: channelForm.is_default,
      remark: channelForm.remark || null,
      connection_config,
    }
    setChannelSubmitting(true)
    try {
      if (editingChannelId) {
        await NotificationChannelAPI.updateChannel(editingChannelId, payload)
        toast.success('更新成功')
      } else {
        await NotificationChannelAPI.createChannel(payload)
        toast.success('创建成功')
      }
      setChannelOpen(false)
      refreshAll()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setChannelSubmitting(false)
    }
  }

  const testChannel = async (row: ChannelRow) => {
    try {
      const res = await NotificationChannelAPI.testChannel(row.id)
      const data = unwrapData<{ ok?: boolean; error?: string }>(res)
      if (data?.ok) toast.success('测试发送成功')
      else toast.error(data?.error || '测试发送失败')
      refreshAll()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '测试失败')
    }
  }

  const deleteChannel = (row: ChannelRow) => {
    confirm({
      title: '删除渠道',
      content: `确定删除「${row.name}」？`,
      onOk: async () => {
        await NotificationChannelAPI.deleteChannel([row.id])
        toast.success('删除成功')
        refreshAll()
      },
    })
  }

  const submitSend = async () => {
    if (!sendForm.channel_id) {
      toast.warning('请选择渠道')
      return
    }
    if (!sendForm.content.trim()) {
      toast.warning('请输入通知内容')
      return
    }
    setSendSubmitting(true)
    try {
      const res = await NotificationDispatchAPI.send({
        channel_id: Number(sendForm.channel_id),
        title: sendForm.title,
        content: sendForm.content,
        recipients: sendForm.recipients ? parseListInput(sendForm.recipients) : undefined,
        msg_type: sendForm.msg_type,
        source_module: 'notification_center',
      })
      const data = unwrapData<{ ok?: boolean; error?: string }>(res)
      if (data?.ok) {
        toast.success('发送成功')
        setSendOpen(false)
        refreshAll()
      } else {
        toast.error(data?.error || '发送失败')
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '发送失败')
    } finally {
      setSendSubmitting(false)
    }
  }

  const deleteRecord = (row: RecordRow) => {
    confirm({
      title: '删除记录',
      content: `确定删除记录 #${row.id}？`,
      onOk: async () => {
        await NotificationRecordAPI.deleteRecord([row.id])
        toast.success('删除成功')
        refreshAll()
      },
    })
  }

  const recordColumns = useMemo<DataColumn<RecordRow>[]>(
    () => [
      {
        title: '时间',
        dataIndex: 'created_time',
        width: 168,
        render: (v?: string) => v?.replace('T', ' ').slice(0, 19) ?? '—',
      },
      {
        title: '渠道',
        dataIndex: 'channel_name',
        width: 160,
        ellipsis: true,
        render: (_: unknown, row) => {
          const presentation = getChannelPresentation(row.channel_type)
          const Icon = presentation.icon
          return (
            <span className="notify-record-channel">
              <span
                className="notify-record-channel__icon"
                style={{ background: `${presentation.accent}18`, color: presentation.accent }}
              >
                <Icon size={14} stroke={1.6} />
              </span>
              <span>{row.channel_name || channelTypeLabel(types, row.channel_type)}</span>
            </span>
          )
        },
      },
      {
        title: '通知内容',
        dataIndex: 'content',
        ellipsis: true,
        render: (_: unknown, row) => recordContent(row),
      },
      {
        title: '状态',
        dataIndex: 'send_status',
        width: 110,
        render: (v: string) => (
          <span className="notify-record-status">
            <span className={`notify-record-status__dot is-${v === 'sent' ? 'sent' : v === 'failed' ? 'failed' : 'pending'}`} />
            {sendStatusLabel(v)}
          </span>
        ),
      },
      {
        title: '接收人',
        dataIndex: 'recipients',
        width: 140,
        ellipsis: true,
        render: (v: string[] | null | undefined) => formatRecipients(v),
      },
      {
        title: '耗时',
        width: 88,
        render: () => '—',
      },
      {
        title: '操作',
        width: 88,
        render: (_: unknown, row) => (
          <button
            type="button"
            className="notify-record-link"
            onClick={() => {
              setRecordDetail(row)
              setRecordDetailOpen(true)
            }}
          >
            详情
          </button>
        ),
      },
    ],
    [types],
  )

  const configFields = CHANNEL_CONFIG_FIELDS[channelForm.channel_type] ?? []

  const renderConfigField = (field: (typeof configFields)[number]) => {
    const value = channelForm.config[field.key] ?? ''
    const onChange = (next: string) =>
      setChannelForm((f) => ({ ...f, config: { ...f.config, [field.key]: next } }))

    if (field.type === 'select') {
      return (
        <Select
          value={value || field.options?.[0]?.value}
          onValueChange={onChange}
          items={(field.options ?? []).map((o) => ({ id: o.value, label: o.label, value: o.value }))}
        />
      )
    }
    if (field.type === 'textarea') {
      return (
        <Textarea
          rows={3}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder}
        />
      )
    }
    if (field.type === 'number') {
      return (
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder}
        />
      )
    }
    return (
      <Input
        type={field.type === 'password' ? 'password' : 'text'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={field.placeholder}
      />
    )
  }

  return (
    <div className="notify-center-page">
      <div className="notify-center-page__header">
        <div className="notify-center-page__heading">
          <h1 className="notify-center-page__title">通知渠道</h1>
          <p className="notify-center-page__desc">
            管理和配置系统的各类通知渠道，确保重要信息及时触达。
            {overview ? ` 当前共 ${overview.channel_total} 个渠道，${overview.record_total} 条发送记录。` : null}
          </p>
        </div>
        <div className="notify-center-page__actions">
          <ToolbarButton action="refresh" onClick={refreshAll}>
            <IconRefresh size={16} />
            刷新
          </ToolbarButton>
          <ToolbarButton
            action="create"
            onClick={() => {
              setSendForm({
                channel_id: activeChannels[0] ? String(activeChannels[0].id) : undefined,
                title: '',
                content: '',
                recipients: '',
                msg_type: 'text',
              })
              setSendOpen(true)
            }}
          >
            发送通知
          </ToolbarButton>
        </div>
      </div>

      <section className="notify-channel-section content-card">
        <div className="notify-channel-section__toolbar">
          <div className="notify-channel-section__toolbar-left">
            <span className="notify-channel-section__count">
              {channelLoading ? '加载中…' : `共 ${filteredChannels.length} 个渠道`}
            </span>
            <Select
              className="notify-channel-section__filter"
              value={channelStatusFilter}
              onValueChange={setChannelStatusFilter}
              items={[
                { id: FILTER_ALL, label: '全部状态', value: FILTER_ALL },
                { id: 'active', label: '已启用', value: 'active' },
                { id: 'disabled', label: '未启用', value: 'disabled' },
              ]}
            />
          </div>
          <ToolbarButton action="create" onClick={openCreateChannel}>
            <IconPlus size={16} />
            创建通知渠道
          </ToolbarButton>
        </div>

        <div className="notify-channel-grid">
          {filteredChannels.length ? (
            filteredChannels.map((row) => (
              <ChannelCard
                key={row.id}
                row={row}
                types={types}
                stats={computeChannelStats(row.id, records)}
                onTest={() => void testChannel(row)}
                onEdit={() => openEditChannel(row)}
                onDelete={() => deleteChannel(row)}
              />
            ))
          ) : (
            <div className="notify-channel-empty">
              {channelLoading ? '正在加载渠道…' : '暂无通知渠道，点击右上角创建。'}
            </div>
          )}
        </div>
      </section>

      <section className="notify-record-section content-card">
        <div className="notify-record-section__head">
          <h2 className="notify-record-section__title">通知记录</h2>
          <div className="notify-record-section__controls">
            <div className="notify-record-section__tabs">
              {RECORD_TABS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  className={`notify-record-section__tab${recordTab === tab.key ? ' is-active' : ''}`}
                  onClick={() => {
                    setRecordTab(tab.key)
                    setRecordPage(1)
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <DateRangePicker
              value={dateRange}
              onChange={(value) => {
                setDateRange(value)
                setRecordPage(1)
              }}
              className="notify-record-section__date"
              placeholder="开始日期 → 结束日期"
            />
            <button
              type="button"
              className="notify-record-section__icon-btn"
              title="刷新"
              aria-label="刷新"
              onClick={() => void loadRecords()}
            >
              <IconRefresh size={16} stroke={1.8} />
            </button>
          </div>
        </div>

        <div className="notify-record-section__body">
          <AppTable
            className="notify-record-table"
            rowKey="id"
            loading={recordLoading}
            columns={recordColumns}
            dataSource={recordPaginated}
            scroll={{ x: 1100 }}
            pagination={{
              current: recordPage,
              pageSize: recordPageSize,
              total: records.length,
            }}
            pageSizeOptions={[10, 20, 50]}
            onPageChange={({ current, pageSize }) => {
              setRecordPage(current)
              setRecordPageSize(pageSize)
            }}
          />
        </div>
      </section>

      <Dialog hideFooter open={channelOpen} onOpenChange={setChannelOpen}>
        <div className="module-dialog-body">
          <h3 className="text-base font-semibold">{editingChannelId != null ? '编辑渠道' : '创建通知渠道'}</h3>
          <FormField name="名称" required>
            <Input
              value={channelForm.name}
              onChange={(e) => setChannelForm((f) => ({ ...f, name: e.target.value }))}
            />
          </FormField>
          <FormField name="编码">
            <Input
              value={channelForm.code}
              onChange={(e) => setChannelForm((f) => ({ ...f, code: e.target.value }))}
              placeholder="留空自动生成"
            />
          </FormField>
          <FormField name="渠道类型" required>
            <Select
              value={channelForm.channel_type}
              onValueChange={(v) =>
                setChannelForm((f) => ({
                  ...f,
                  channel_type: v,
                  config: configToForm(v, {}),
                }))
              }
              items={typeItems}
            />
          </FormField>
          <FormField name="作用域">
            <Select
              value={channelForm.scope_type}
              onValueChange={(v) => setChannelForm((f) => ({ ...f, scope_type: v }))}
              items={[
                { id: 'platform', label: scopeTypeLabel('platform'), value: 'platform' },
                { id: 'project', label: scopeTypeLabel('project'), value: 'project' },
              ]}
            />
          </FormField>
          <FormField name="状态">
            <Select
              value={channelForm.channel_status}
              onValueChange={(v) => setChannelForm((f) => ({ ...f, channel_status: v }))}
              items={[
                { id: 'active', label: '已启用', value: 'active' },
                { id: 'disabled', label: '未启用', value: 'disabled' },
              ]}
            />
          </FormField>
          <FormField name="默认渠道">
            <Switch
              checked={channelForm.is_default}
              onCheckedChange={(v) => setChannelForm((f) => ({ ...f, is_default: v }))}
            />
          </FormField>
          <FormField name="备注">
            <Textarea
              rows={2}
              value={channelForm.remark}
              onChange={(e) => setChannelForm((f) => ({ ...f, remark: e.target.value }))}
            />
          </FormField>
          {configFields.map((field) => (
            <FormField key={field.key} name={field.label} required={field.required}>
              {renderConfigField(field)}
            </FormField>
          ))}
          {editingChannelId ? (
            <p className="notify-center-page__hint">
              编辑时需重新填写连接配置（出于安全考虑不回显密钥）。
            </p>
          ) : null}
          <div className="flex justify-end gap-2 pt-2">
            <DialogClose asChild>
              <ToolbarButton action="cancel">取消</ToolbarButton>
            </DialogClose>
            <ToolbarButton action="create" disabled={channelSubmitting} onClick={() => void submitChannel()}>
              保存
            </ToolbarButton>
          </div>
        </div>
      </Dialog>

      <Dialog hideFooter open={sendOpen} onOpenChange={setSendOpen}>
        <div className="module-dialog-body">
          <h3 className="text-base font-semibold">发送通知</h3>
          <FormField name="渠道" required>
            <Select
              placeholder="选择渠道"
              value={sendForm.channel_id}
              onValueChange={(v) => setSendForm((f) => ({ ...f, channel_id: v }))}
              items={activeChannels.map((c) => ({
                id: String(c.id),
                label: `${c.name} (${channelTypeLabel(types, c.channel_type)})`,
                value: String(c.id),
              }))}
            />
          </FormField>
          <FormField name="标题">
            <Input value={sendForm.title} onChange={(e) => setSendForm((f) => ({ ...f, title: e.target.value }))} />
          </FormField>
          <FormField name="内容" required>
            <Textarea
              rows={5}
              value={sendForm.content}
              onChange={(e) => setSendForm((f) => ({ ...f, content: e.target.value }))}
            />
          </FormField>
          <FormField name="接收方（可选，逗号分隔）">
            <Input
              value={sendForm.recipients}
              onChange={(e) => setSendForm((f) => ({ ...f, recipients: e.target.value }))}
            />
          </FormField>
          <FormField name="消息类型">
            <Select
              value={sendForm.msg_type}
              onValueChange={(v) => setSendForm((f) => ({ ...f, msg_type: v }))}
              items={[
                { id: 'text', label: '纯文本', value: 'text' },
                { id: 'markdown', label: 'Markdown', value: 'markdown' },
                { id: 'html', label: 'HTML（邮件）', value: 'html' },
              ]}
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <DialogClose asChild>
              <ToolbarButton action="cancel">取消</ToolbarButton>
            </DialogClose>
            <ToolbarButton action="create" disabled={sendSubmitting} onClick={() => void submitSend()}>
              发送
            </ToolbarButton>
          </div>
        </div>
      </Dialog>

      <Dialog hideFooter open={recordDetailOpen} onOpenChange={setRecordDetailOpen}>
        <div className="module-dialog-body">
          <h3 className="text-base font-semibold">通知详情</h3>
          {recordDetail ? (
            <div className="space-y-3 text-sm">
              <p><b>渠道：</b>{recordDetail.channel_name || channelTypeLabel(types, recordDetail.channel_type)}</p>
              <p><b>状态：</b><Tag size="sm" bordered colors={statusTone(recordDetail.send_status)}>{sendStatusLabel(recordDetail.send_status)}</Tag></p>
              <p><b>时间：</b>{recordDetail.created_time?.replace('T', ' ').slice(0, 19) ?? '—'}</p>
              <p><b>接收人：</b>{formatRecipients(recordDetail.recipients)}</p>
              <p><b>标题：</b>{recordDetail.title || '—'}</p>
              <p><b>内容：</b></p>
              <Textarea readOnly rows={6} value={recordDetail.content || recordContent(recordDetail)} />
              {recordDetail.error_message ? <p className="text-[var(--color-danger)]"><b>错误：</b>{recordDetail.error_message}</p> : null}
            </div>
          ) : null}
          <div className="flex justify-end gap-2 pt-2">
            {recordDetail ? (
              <ToolbarButton action="delete" onClick={() => deleteRecord(recordDetail)}>
                删除
              </ToolbarButton>
            ) : null}
            <DialogClose asChild>
              <ToolbarButton action="cancel">关闭</ToolbarButton>
            </DialogClose>
          </div>
        </div>
      </Dialog>
    </div>
  )
}
