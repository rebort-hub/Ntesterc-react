import { Button } from '@ntestercui/Button'
import { Popover } from '@ntestercui/Popover'
import Tag from '@ntestercui/Tag'
import {
  IconDotsVertical,
  IconHeart,
  IconHeartFilled,
  IconMessageCircle,
  IconSettings,
  IconStarFilled,
  IconUsers,
} from '@tabler/icons-react'
import AgentCoverBadge from '@/components/ai/AgentCoverBadge'
import { cn } from '@/lib/utils'

export type AgentBadgeKind = 'official' | 'industry' | 'featured' | 'offline'

export function resolveAgentBadge(row: Record<string, any>): AgentBadgeKind | null {
  if (row.publish_status === 'offline') return 'offline'
  const score = Number(row.score || 0)
  const usage = Number(row.total_usage || 0)
  const type = String(row.type || '')
  if (score >= 4.5 || usage >= 5000 || Number(row.order_no || 0) <= 3) return 'featured'
  if (type.includes('内部') || type.includes('协同') || type.includes('官方')) return 'official'
  if (type) return 'industry'
  return null
}

export function resolveAgentTags(row: Record<string, any>): string[] {
  if (Array.isArray(row.tags) && row.tags.length) return row.tags.map(String).slice(0, 3)
  const type = String(row.type || '').trim()
  return type ? [type] : ['通用']
}

export function formatUsageCount(value?: number | null) {
  const n = Number(value || 0)
  if (n >= 10000) return `${(n / 10000).toFixed(1).replace(/\.0$/, '')}w`
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`
  return String(n)
}

export function formatAgentScore(value?: number | null) {
  const n = Number(value || 0)
  if (!n) return '0.0'
  return n > 5 ? (n / 20).toFixed(1) : n.toFixed(1)
}

const BADGE_META: Record<AgentBadgeKind, { label: string; className: string }> = {
  official: { label: '官方', className: 'is-official' },
  industry: { label: '行业', className: 'is-industry' },
  featured: { label: '精选', className: 'is-featured' },
  offline: { label: '已下线', className: 'is-offline' },
}

interface AgentSquareCardProps {
  row: Record<string, any>
  favorited?: boolean
  onChat?: () => void
  onFavorite?: () => void
  onManage?: () => void
  onClone?: () => void
}

export function AgentSquareCard({
  row,
  favorited,
  onChat,
  onFavorite,
  onManage,
  onClone,
}: AgentSquareCardProps) {
  const badge = resolveAgentBadge(row)
  const tags = resolveAgentTags(row)
  const offline = row.publish_status === 'offline'

  return (
    <div className="agent-card-v2">
      <div className="agent-card-v2__head">
        <AgentCoverBadge cover={row.cover} size={44} className="agent-cover-badge agent-card-v2__cover" />
        <div className="agent-card-v2__title-wrap">
          <div className="agent-card-v2__title">
            <span className="truncate">{row.name}</span>
            {badge ? (
              <span className={cn('agent-card-v2__badge', BADGE_META[badge].className)}>
                {BADGE_META[badge].label}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <p className="agent-card-v2__desc">{row.description || '暂无描述'}</p>

      <div className="agent-card-v2__tags">
        {tags.map((tag) => (
          <span key={tag} className="agent-card-v2__tag">
            {tag}
          </span>
        ))}
      </div>

      <div className="agent-card-v2__footer">
        <div className="agent-card-v2__stats">
          <span>
            <IconUsers size={14} />
            {formatUsageCount(row.total_usage)}
          </span>
          <span>
            <IconStarFilled size={14} className="agent-card-v2__star" />
            {formatAgentScore(row.score)}
          </span>
        </div>
        <div className="agent-card-v2__actions">
          {!offline ? (
            <Button size="sm" variant="bordered" colors="primary" onClick={onChat}>
              <IconMessageCircle size={14} />
              对话
            </Button>
          ) : null}
          <Button size="sm" variant="light" colors="neutral" asIcon onClick={onFavorite}>
            {favorited ? <IconHeartFilled size={16} className="text-primary" /> : <IconHeart size={16} />}
          </Button>
          {row.can_manage ? (
            <Button size="sm" variant="light" colors="neutral" asIcon onClick={onManage}>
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
                <button type="button" onClick={onChat}>
                  对话
                </button>
              ) : null}
              <button type="button" onClick={onFavorite}>
                {favorited ? '取消收藏' : '收藏'}
              </button>
              {row.can_clone && !offline ? (
                <button type="button" onClick={onClone}>
                  复制到我的空间
                </button>
              ) : null}
              {row.can_manage ? (
                <button type="button" onClick={onManage}>
                  {offline ? '管理 / 上线' : '管理'}
                </button>
              ) : null}
            </div>
          </Popover>
        </div>
      </div>
    </div>
  )
}

export function AgentStatusTag({ publishStatus }: { publishStatus?: string }) {
  const online = publishStatus === 'published'
  return (
    <span className={cn('agent-status-tag', online ? 'is-online' : 'is-offline')}>
      <i />
      {online ? '在线' : publishStatus === 'offline' ? '已下线' : '草稿'}
    </span>
  )
}

export function AgentTypeTags({ row }: { row: Record<string, any> }) {
  const badge = resolveAgentBadge(row)
  const type = String(row.type || '').trim()
  return (
    <div className="flex flex-wrap gap-1">
      {badge && badge !== 'offline' ? (
        <Tag size="sm" bordered colors={badge === 'official' ? 'secondary' : badge === 'featured' ? 'warning' : 'primary'}>
          {BADGE_META[badge].label}
        </Tag>
      ) : null}
      {type ? (
        <Tag size="sm" bordered colors="neutral">
          {type}
        </Tag>
      ) : null}
    </div>
  )
}

export default AgentSquareCard
