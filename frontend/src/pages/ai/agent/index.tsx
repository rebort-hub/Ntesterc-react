import { useMemo, useState } from 'react'
import { Button } from '@ntestercui/Button'
import Empty from '@ntestercui/Empty'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import { Popover } from '@ntestercui/Popover'
import {
  IconDotsVertical,
  IconHeart,
  IconHeartFilled,
  IconMessageCircle,
  IconPlus,
  IconSearch,
  IconSettings,
  IconStarFilled,
  IconUsers,
} from '@tabler/icons-react'
import { AppTable } from '@/components/core/tables'
import { ContentLoading } from '@/components/common/LoadingSpinner'
import { ToolbarButton } from '@/components/core/toolbar'
import AgentCoverBadge from '@/components/ai/AgentCoverBadge'
import AgentFormDialog from '@/components/ai/AgentFormDialog'
import AgentPublishDialog from '@/components/ai/AgentPublishDialog'
import ViewModeToggle, { type ViewMode } from '@/components/ai/ViewModeToggle'
import {
  AgentSquareCard,
  AgentStatusTag,
  AgentTypeTags,
  formatAgentScore,
  formatUsageCount,
} from './components/AgentSquareCard'
import { useAgentSquarePage, type AgentSortKey } from './hooks/useAgentSquarePage'
import '@/styles/modules/system/page.css'
import '@/styles/modules/ai/page.css'

const SORT_ITEMS = [
  { id: 'default', value: 'default', label: '默认排序' },
  { id: 'usage', value: 'usage', label: '使用人数' },
  { id: 'score', value: 'score', label: '评分' },
  { id: 'name', value: 'name', label: '名称' },
]

function AgentSquarePage() {
  const page = useAgentSquarePage()
  const [featuredView, setFeaturedView] = useState<ViewMode>('card')

  const emptyText =
    page.listTab === 'favorites' ? '暂无收藏智能体' : page.listTab === 'offline' ? '暂无已下线智能体' : '暂无智能体'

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
        render: (_: unknown, row: Record<string, any>) => (
          <span className="inline-flex items-center gap-1">
            <IconUsers size={14} />
            {formatUsageCount(row.total_usage)}
          </span>
        ),
      },
      {
        title: '评分',
        width: 90,
        render: (_: unknown, row: Record<string, any>) => (
          <span className="inline-flex items-center gap-1">
            <IconStarFilled size={14} className="text-warning" />
            {formatAgentScore(row.score)}
          </span>
        ),
      },
      {
        title: '状态',
        width: 100,
        render: (_: unknown, row: Record<string, any>) => (
          <AgentStatusTag publishStatus={row.publish_status || 'published'} />
        ),
      },
      {
        title: '操作',
        width: 220,
        render: (_: unknown, row: Record<string, any>) => {
          const offline = row.publish_status === 'offline'
          const favorited = page.favorites.isFavorite(row.id)
          return (
            <div className="flex flex-wrap items-center gap-1">
              {!offline ? (
                <Button size="sm" variant="bordered" colors="primary" onClick={() => page.chat(row)}>
                  <IconMessageCircle size={14} />
                  对话
                </Button>
              ) : null}
              <Button size="sm" variant="light" colors="neutral" asIcon onClick={() => void page.toggleFavorite(row)}>
                {favorited ? <IconHeartFilled size={16} className="text-primary" /> : <IconHeart size={16} />}
              </Button>
              {row.can_manage ? (
                <Button size="sm" variant="light" colors="neutral" asIcon onClick={() => void page.openManage(row)}>
                  <IconSettings size={16} />
                </Button>
              ) : null}
              <Popover
                modal={false}
                align="end"
                trigger={
                  <Button size="sm" variant="light" colors="neutral" asIcon>
                    <IconDotsVertical size={16} />
                  </Button>
                }
              >
                <div className="agent-card-menu">
                  {!offline ? (
                    <button type="button" onClick={() => page.chat(row)}>
                      对话
                    </button>
                  ) : null}
                  <button type="button" onClick={() => void page.toggleFavorite(row)}>
                    {favorited ? '取消收藏' : '收藏'}
                  </button>
                  {row.can_clone && !offline ? (
                    <button type="button" onClick={() => void page.clone(row)}>
                      复制到我的空间
                    </button>
                  ) : null}
                  {row.can_manage ? (
                    <button type="button" onClick={() => void page.openManage(row)}>
                      {offline ? '管理 / 上线' : '管理'}
                    </button>
                  ) : null}
                </div>
              </Popover>
            </div>
          )
        },
      },
    ],
    [page.chat, page.clone, page.favorites, page.openManage, page.toggleFavorite],
  )

  return (
    <div className="system-manage-page agent-square-page">
      <div className="agent-square-header">
        <div>
          <h1 className="agent-square-header__title">智能体</h1>
          <p className="agent-square-header__desc">创建、管理和发现适用于不同场景的智能体</p>
        </div>
        <div className="agent-square-header__actions">
          <div className="agent-square-search">
            <IconSearch size={16} className="text-description" />
            <Input
              className="agent-square-search__input"
              placeholder="搜索智能体名称、描述或标签"
              value={page.keyword}
              onChange={(e) => page.setKeyword(e.target.value)}
            />
          </div>
          <ToolbarButton action="create" onClick={() => page.setFormVisible(true)}>
            <IconPlus size={16} />
            创建智能体
          </ToolbarButton>
        </div>
      </div>

      <div className="agent-square-tabs">
        {(
          [
            { key: 'square', label: '广场' },
            { key: 'favorites', label: '我的收藏' },
            { key: 'offline', label: '已下线' },
          ] as const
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
          <h2>精选智能体</h2>
          <div className="agent-square-section__tools">
            <ViewModeToggle value={featuredView} onChange={setFeaturedView} />
            <Select
              size="sm"
              className="w-32"
              value={page.typeFilter}
              onValueChange={page.setTypeFilter}
              items={page.typeOptions}
            />
          </div>
        </div>

        {page.loading && !page.featuredRows.length ? (
          <ContentLoading className="min-h-60" />
        ) : featuredView === 'card' ? (
          <div className="agent-card-grid">
            {page.featuredRows.map((row) => (
              <AgentSquareCard
                key={row.id}
                row={row}
                favorited={page.favorites.isFavorite(row.id)}
                onChat={() => page.chat(row)}
                onFavorite={() => void page.toggleFavorite(row)}
                onManage={() => void page.openManage(row)}
                onClone={() => void page.clone(row)}
              />
            ))}
            {!page.featuredRows.length ? (
              <div className="agent-card-empty">
                <Empty description={emptyText} />
              </div>
            ) : null}
          </div>
        ) : (
          <AppTable
            rowKey="id"
            loading={page.loading}
            dataSource={page.featuredRows}
            columns={columns}
            pagination={false}
            showPagination={false}
          />
        )}
      </section>

      <section className="agent-square-section">
        <div className="agent-square-section__header">
          <h2>全部智能体</h2>
          <div className="agent-square-section__tools">
            <div className="agent-square-search agent-square-search--sm">
              <IconSearch size={15} className="text-description" />
              <Input
                className="agent-square-search__input"
                placeholder="搜索智能体"
                value={page.listKeyword}
                onChange={(e) => page.setListKeyword(e.target.value)}
              />
            </div>
            <Select
              size="sm"
              className="w-32"
              value={page.sortKey}
              onValueChange={(v) => page.setSortKey(v as AgentSortKey)}
              items={SORT_ITEMS}
            />
            <Button size="sm" variant="light" colors="neutral" onClick={() => void page.refresh()}>
              刷新
            </Button>
          </div>
        </div>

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
      </section>

      <AgentFormDialog
        open={page.formVisible}
        onClose={() => page.setFormVisible(false)}
        onSuccess={() => {
          page.setFormVisible(false)
          void page.refresh()
        }}
      />

      <AgentPublishDialog
        open={page.manageVisible}
        agent={page.manageAgent}
        loading={page.manageLoading}
        mode="manage"
        showOffline={page.manageAgent?.publish_status === 'published'}
        showRepublish={page.manageAgent?.publish_status === 'offline'}
        onClose={() => page.setManageVisible(false)}
        onConfirm={page.onManageConfirm}
        onOffline={page.onManageOffline}
      />
    </div>
  )
}

export default AgentSquarePage
