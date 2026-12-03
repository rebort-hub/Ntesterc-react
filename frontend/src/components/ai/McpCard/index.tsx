import { Button } from '@ntestercui/Button'
import Switch from '@ntestercui/Switch'
import Tag from '@ntestercui/Tag'
import { IconEdit, IconTrash, IconBox } from '@tabler/icons-react'
import { StatusTag } from '@/components/core/StatusTag'
import { cn } from '@/lib/utils'

interface McpCardProps {
  mcp: {
    id?: number
    name?: string
    abstract?: string
    category?: string
    type?: string
    status?: string | number
  }
  showEdit?: boolean
  showDelete?: boolean
  toggling?: boolean
  onClick?: () => void
  onEdit?: () => void
  onDelete?: () => void
  onToggleStatus?: (enabled: boolean) => void
}

function typeColor(type?: string): 'primary' | 'warning' | 'secondary' | 'neutral' {
  const t = (type || '').toLowerCase()
  if (t === 'sse') return 'primary'
  if (t === 'stdio') return 'warning'
  if (t === 'http') return 'secondary'
  return 'neutral'
}

export default function McpCard({
  mcp,
  showEdit,
  showDelete,
  toggling = false,
  onClick,
  onEdit,
  onDelete,
  onToggleStatus,
}: McpCardProps) {
  const enabled = String(mcp.status ?? '1') === '0'

  return (
    <div
      className={cn(
        'border-line bg-background hover:border-primary/40 flex cursor-pointer flex-col gap-3 rounded-lg border p-4 transition-colors',
        !enabled && 'opacity-90',
      )}
      onClick={onClick}
    >
      <div className="flex items-start justify-between gap-2">
        <div
          className={cn(
            'flex size-10 items-center justify-center rounded-md',
            enabled ? 'state-tint-primary' : 'bg-surface-muted text-description',
          )}
        >
          <IconBox size={20} />
        </div>
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          {showEdit ? (
            <Button asIcon size="sm" variant="light" colors="neutral" onClick={onEdit}>
              <IconEdit size={16} />
            </Button>
          ) : null}
          {showDelete ? (
            <Button asIcon size="sm" variant="light" colors="danger" onClick={onDelete}>
              <IconTrash size={16} />
            </Button>
          ) : null}
        </div>
      </div>
      <div>
        <div className="flex items-center gap-2">
          <h3 className="truncate text-base font-semibold">{mcp.name || '未命名工具'}</h3>
          <StatusTag value={mcp.status ?? '1'} />
        </div>
        <p className="text-description mt-1 line-clamp-2 text-sm">{mcp.abstract || '暂无描述'}</p>
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-description truncate text-xs">{mcp.category || '未分类'}</span>
        <Tag colors={typeColor(mcp.type)} size="sm" bordered>
          {mcp.type || '未知'}
        </Tag>
      </div>
      {onToggleStatus ? (
        <div
          className="border-line flex items-center justify-between gap-2 border-t pt-2"
          onClick={(e) => e.stopPropagation()}
        >
          <span className="text-description text-xs">快捷启用</span>
          <label className="inline-flex items-center gap-2 text-sm">
            <Switch
              size="sm"
              checked={enabled}
              disabled={toggling}
              onCheckedChange={onToggleStatus}
            />
            <span className={enabled ? 'text-foreground' : 'text-muted-foreground'}>
              {enabled ? '已启用' : '已禁用'}
            </span>
          </label>
        </div>
      ) : null}
    </div>
  )
}
