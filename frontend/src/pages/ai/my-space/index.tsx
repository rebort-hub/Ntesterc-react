import { useMemo, useState } from 'react'
import { Button } from '@ntestercui/Button'
import Empty from '@ntestercui/Empty'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import { Popover } from '@ntestercui/Popover'
import {
  IconChevronDown,
  IconMessageCircle,
  IconPencil,
  IconPlus,
  IconSearch,
  IconSend,
} from '@tabler/icons-react'
import { AppTable, TablePagination } from '@/components/core/tables'
import { ContentLoading } from '@/components/common/LoadingSpinner'
import { ToolbarButton } from '@/components/core/toolbar'
import AgentCoverBadge from '@/components/ai/AgentCoverBadge'
import AgentFormDialog from '@/components/ai/AgentFormDialog'
import AgentPublishDialog from '@/components/ai/AgentPublishDialog'
import ViewModeToggle, { type ViewMode } from '@/components/ai/ViewModeToggle'
import {
  AgentStatusTag,
  AgentTypeTags,
  formatUsageCount,
} from '@/pages/ai/agent/components/AgentSquareCard'
import { MySpaceAgentCard } from './components/MySpaceAgentCard'
import { useMySpacePage, type MySpaceSortKey } from './hooks/useMySpacePage'
import '@/styles/modules/system/page.css'
import '@/styles/modules/ai/page.css'

const SORT_ITEMS = [
  { id: 'default', value: 'default', label: '最近更新' },
  { id: 'name', value: 'name', label: '名称' },
  { id: 'usage', value: 'usage', label: '使用人数' },
]

function MySpacePage() {
  const page = useMySpacePage()
  const [viewMode, setViewMode] = useState<ViewMode>('card')

  const emptyText =
    page.listTab === 'published'
      ? '暂无已发布智能体'
      : page.listTab === 'draft'
        ? '暂无草稿智能体'
        : '暂无智能体，点击右上角创建'

  const columns = useMemo(
    () => [
      {
        title: '智能体',
        dataIndex: 'name',
        width: 220,
        render: (_: unknown, row: Record<string, any>) => (
          <div className="flex min-w-0 items-center gap-2">
            <AgentCoverBadge cover={row.cover} size={36} />
            <span className="truncate font-medium">{row.name}</span>
          </div>
        ),
      },
      {
        title: '类型',
        width: 160,
        render: (_: unknown, row: Record<string, any>) => <AgentTypeTags row={row} />,
      },
      {
        title: '描述',
        dataIndex: 'description',
        ellipsis: true,
        render: (text: string) => text || '-',
      },
      {
        title: '使用人数',
        width: 110,
        render: (_: unknown, row: Record<string, any>) => formatUsageCount(row.total_usage),
      },
      {
        title: '状态',
        width: 100,
        render: (_: unknown, row: Record<string, any>) => (
          <AgentStatusTag publishStatus={row.publish_status || 'draft'} />
        ),
      },
      {
        title: '操作',
        width: 260,
        render: (_: unknown, row: Record<string, any>) => (
          <div className="flex flex-wrap items-center gap-1">
            <Button size="sm" variant="bordered" colors="primary" onClick={() => page.chat(row)}>
              <IconMessageCircle size={14} />
              对话
            </Button>
            <Button size="sm" variant="light" colors="neutral" asIcon onClick={() => page.edit(row)}>
              <IconPencil size={16} />
            </Button>
            <Button
              size="sm"
              variant="light"
              colors="neutral"
              asIcon
              onClick={() => void page.openPublish(row)}
            >
              <IconSend size={16} />
            </Button>
            <Button size="sm" variant="light" colors="danger" onClick={() => page.remove(row)}>
              删除
            </Button>
          </div>
        ),
      },
    ],
    [page],
  )

  return (
    <div className="system-manage-page agent-square-page my-space-page">
      <div className="agent-square-header">
        <div>
          <h1 className="agent-square-header__title">我的空间</h1>
          <p className="agent-square-header__desc">管理个人智能体，创建、编辑并发布到广场</p>
        </div>
        <div className="agent-square-header__actions">
          <div className="agent-square-search">
            <IconSearch size={16} className="text-description" />
            <Input
              className="agent-square-search__input"
              placeholder="搜索名称、描述或类型"
              value={page.keyword}
              onChange={(e) => page.setKeyword(e.target.value)}
            />
          </div>
          <Popover
            modal={false}
            align="end"
            trigger={
              <ToolbarButton action="create">
                <IconPlus size={16} />
                新建智能体
                <IconChevronDown size={14} />
              </ToolbarButton>
            }
          >
            <div className="agent-card-menu">
              <button type="button" onClick={() => page.onCreateCommand('create')}>
                新智能体
              </button>
              <button type="button" onClick={() => page.onCreateCommand('import')}>
                从文件导入
              </button>
            </div>
          </Popover>
          <input
            ref={page.importInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden-file-input"
            onChange={page.onAgentImportFile}
          />
        </div>
      </div>

      <div className="my-space-metrics">
        <div className="my-space-metrics__item">
          <span>本周 Token</span>
          <strong>{page.overview.total_tokens.toLocaleString()}</strong>
        </div>
        <div className="my-space-metrics__item">
          <span>本周对话</span>
          <strong>{page.overview.total_chats.toLocaleString()}</strong>
        </div>
        <div className="my-space-metrics__item">
          <span>我的智能体</span>
          <strong>{page.tabCounts.all}</strong>
        </div>
        <div className="my-space-metrics__item">
          <span>已发布</span>
          <strong>{page.tabCounts.published}</strong>
        </div>
      </div>

      <div className="agent-square-tabs">
        {(
          [
            { key: 'all' as const, label: `全部 (${page.tabCounts.all})` },
            { key: 'published' as const, label: `已发布 (${page.tabCounts.published})` },
            { key: 'draft' as const, label: `草稿 (${page.tabCounts.draft})` },
          ]
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={page.listTab === tab.key ? 'is-active' : undefined}
            onClick={() => page.setListTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <section className="agent-square-section">
        <div className="agent-square-section__header">
          <h2>我的智能体</h2>
          <div className="agent-square-section__tools">
            <ViewModeToggle value={viewMode} onChange={setViewMode} />
            <Select
              size="sm"
              className="w-32"
              value={page.sortKey}
              onValueChange={(v) => page.setSortKey(v as MySpaceSortKey)}
              items={SORT_ITEMS}
            />
            <Button size="sm" variant="light" colors="neutral" onClick={() => void page.refresh()}>
              刷新
            </Button>
          </div>
        </div>

        {page.loading && !page.pagedRows.length ? (
          <ContentLoading className="min-h-60" />
        ) : viewMode === 'card' ? (
          <>
            <div className="agent-card-grid">
              {page.pagedRows.map((row) => (
                <MySpaceAgentCard
                  key={row.id}
                  row={row}
                  onChat={() => page.chat(row)}
                  onEdit={() => page.edit(row)}
                  onPublish={() => void page.openPublish(row)}
                  onDelete={() => page.remove(row)}
                />
              ))}
              {!page.pagedRows.length ? (
                <div className="agent-card-empty">
                  <Empty description={emptyText} />
                </div>
              ) : null}
            </div>
            {page.listTotal > page.page.pageSize ? (
              <TablePagination
                current={page.page.current}
                pageSize={page.page.pageSize}
                total={page.listTotal}
                onChange={page.setPage}
              />
            ) : null}
          </>
        ) : (
          <AppTable
            rowKey="id"
            loading={page.loading}
            dataSource={page.pagedRows}
            columns={columns}
            pagination={{
              current: page.page.current,
              pageSize: page.page.pageSize,
              total: page.listTotal,
            }}
            onPageChange={page.setPage}
          />
        )}
      </section>

      <AgentFormDialog
        open={page.formVisible}
        agentId={page.editingId}
        onClose={() => page.setFormVisible(false)}
        onSuccess={() => {
          page.setFormVisible(false)
          void page.loadData()
        }}
      />

      <AgentPublishDialog
        open={page.publishVisible}
        agent={page.publishAgent}
        loading={page.publishLoading}
        mode="publish"
        showOffline={page.publishAgent?.publish_status === 'published'}
        onClose={() => page.setPublishVisible(false)}
        onConfirm={page.onPublishConfirm}
        onOffline={page.onOffline}
      />
    </div>
  )
}

export default MySpacePage
