import { Button } from '@ntestercui/Button'
import { Popover } from '@ntestercui/Popover'
import {
  IconDotsVertical,
  IconMessageCircle,
  IconPencil,
  IconSend,
  IconStarFilled,
  IconTrash,
  IconUsers,
} from '@tabler/icons-react'
import AgentCoverBadge from '@/components/ai/AgentCoverBadge'
import { cn } from '@/lib/utils'
import {
  formatAgentScore,
  formatUsageCount,
  resolveAgentTags,
} from '@/pages/ai/agent/components/AgentSquareCard'

interface MySpaceAgentCardProps {
  row: Record<string, any>
  onChat: () => void
  onEdit: () => void
  onPublish: () => void
  onDelete: () => void
}

export function MySpaceAgentCard({ row, onChat, onEdit, onPublish, onDelete }: MySpaceAgentCardProps) {
  const tags = resolveAgentTags(row)
  const published = row.publish_status === 'published'
  const statusLabel = published ? '已发布' : row.publish_status === 'offline' ? '已下线' : '草稿'

  return (
    <div className="agent-card-v2">
      <div className="agent-card-v2__head">
        <AgentCoverBadge cover={row.cover} size={44} className="agent-cover-badge agent-card-v2__cover" />
        <div className="agent-card-v2__title-wrap">
          <div className="agent-card-v2__title">
            <span className="truncate">{row.name}</span>
            <span className={cn('agent-card-v2__badge', published ? 'is-official' : 'is-offline')}>
              {statusLabel}
            </span>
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
          <Button size="sm" variant="bordered" colors="primary" className="agent-card-v2__chat-btn" onClick={onChat}>
            <IconMessageCircle size={14} />
            对话
          </Button>
          <Button size="sm" variant="light" colors="neutral" asIcon onClick={onEdit}>
            <IconPencil size={16} />
          </Button>
          <Button size="sm" variant="light" colors="neutral" asIcon onClick={onPublish}>
            <IconSend size={16} />
          </Button>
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
              <button type="button" onClick={onChat}>
                对话
              </button>
              <button type="button" onClick={onEdit}>
                编辑
              </button>
              <button type="button" onClick={onPublish}>
                {published ? '管理发布' : '发布'}
              </button>
              <button type="button" className="is-danger" onClick={onDelete}>
                <IconTrash size={14} />
                删除
              </button>
            </div>
          </Popover>
        </div>
      </div>
    </div>
  )
}

export default MySpaceAgentCard
