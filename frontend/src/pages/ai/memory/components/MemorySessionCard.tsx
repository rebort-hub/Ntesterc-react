import { Button } from '@ntestercui/Button'
import { Popover } from '@ntestercui/Popover'
import {
  IconChartBar,
  IconCloud,
  IconDatabase,
  IconDotsVertical,
  IconEye,
  IconFileText,
  IconMessageCircle,
  IconShield,
  IconTrash,
} from '@tabler/icons-react'
import { cn } from '@/lib/utils'
import { resolveSessionId, type MemorySessionRow } from '../hooks/useMemoryPage'

const ICON_VARIANTS = ['is-blue', 'is-teal', 'is-green', 'is-orange', 'is-rose', 'is-indigo'] as const
const ICONS = [IconMessageCircle, IconChartBar, IconShield, IconDatabase, IconFileText, IconCloud]

function pickVariant(seed: string) {
  let hash = 0
  for (let i = 0; i < seed.length; i += 1) hash = (hash + seed.charCodeAt(i) * (i + 1)) % ICON_VARIANTS.length
  return ICON_VARIANTS[hash]
}

function pickIcon(seed: string) {
  let hash = 0
  for (let i = 0; i < seed.length; i += 1) hash = (hash + seed.charCodeAt(i) * (i + 2)) % ICONS.length
  return ICONS[hash]
}

function formatTime(value?: string | null) {
  if (!value) return '-'
  const text = String(value).replace('T', ' ')
  return text.length > 19 ? text.slice(0, 19) : text
}

function resolvePreview(row: MemorySessionRow) {
  const preview = String(row.preview || row.description || row.last_message || '').trim()
  if (preview) return preview
  return '暂无对话摘要，点击查看可继续会话'
}

function resolveMessageCount(row: MemorySessionRow) {
  const n = Number(row.message_count ?? row.msg_count ?? 0)
  return Number.isFinite(n) ? n : 0
}

interface MemorySessionCardProps {
  row: MemorySessionRow
  onView: () => void
  onDelete: () => void
}

export function MemorySessionCard({ row, onView, onDelete }: MemorySessionCardProps) {
  const seed = `${resolveSessionId(row)}-${row.title || ''}`
  const Icon = pickIcon(seed)
  const variant = pickVariant(seed)
  const title = String(row.title || '').trim() || '未命名会话'

  return (
    <div className="memory-card" onClick={onView} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onView()}>
      <div className="memory-card__head">
        <div className={cn('memory-card__icon', variant)}>
          <Icon size={18} />
        </div>
        <Popover
          modal={false}
          align="end"
          trigger={
            <Button
              size="sm"
              variant="light"
              colors="neutral"
              asIcon
              className="memory-card__more"
              onClick={(e) => e.stopPropagation()}
            >
              <IconDotsVertical size={16} />
            </Button>
          }
        >
          <div className="agent-card-menu" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={onView}>
              查看会话
            </button>
            <button type="button" className="is-danger" onClick={onDelete}>
              <IconTrash size={14} />
              删除
            </button>
          </div>
        </Popover>
      </div>

      <h3 className="memory-card__title" title={title}>
        {title}
      </h3>
      <p className="memory-card__preview">{resolvePreview(row)}</p>

      <div className="memory-card__meta">
        <div>
          <span>消息数</span>
          <strong>{resolveMessageCount(row)}</strong>
        </div>
        <div>
          <span>创建时间</span>
          <strong>{formatTime(row.created_time)}</strong>
        </div>
        <div>
          <span>更新时间</span>
          <strong>{formatTime(row.updated_time)}</strong>
        </div>
      </div>

      <div className="memory-card__actions">
        <Button
          size="sm"
          variant="light"
          colors="neutral"
          asIcon
          onClick={(e) => {
            e.stopPropagation()
            onView()
          }}
        >
          <IconEye size={16} />
        </Button>
        <Button
          size="sm"
          variant="light"
          colors="danger"
          asIcon
          onClick={(e) => {
            e.stopPropagation()
            onDelete()
          }}
        >
          <IconTrash size={16} />
        </Button>
      </div>
    </div>
  )
}

export default MemorySessionCard
