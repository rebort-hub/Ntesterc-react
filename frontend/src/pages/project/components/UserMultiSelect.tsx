import { useEffect, useMemo, useState } from 'react'
import { Popover } from 'radix-ui'
import { IconChevronDown, IconX } from '@tabler/icons-react'
import { Checkbox } from '@ntestercui/Checkbox'
import { Button } from '@ntestercui/Button'
import { listUserApi } from '@/api/system/user'
import { SELECT_PANEL_SCROLL_CLASS, stopScrollBubble } from '@/components/business/selectPanel'
import { SELECT_OPTIONS_PAGE_SIZE } from '../constants'
import { cn } from '@/lib/utils'

type UserItem = { id: string; label: string; value: string }

type Props = {
  value?: string[]
  onValueChange?: (ids: string[]) => void
  className?: string
  disabled?: boolean
  placeholder?: string
  excludeIds?: string[]
}

export default function UserMultiSelect({
  value = [],
  onValueChange,
  className,
  disabled,
  placeholder = '请选择抄送人',
  excludeIds = [],
}: Props) {
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<UserItem[]>([])

  useEffect(() => {
    let mounted = true
    setLoading(true)
    listUserApi({ page_no: 1, page_size: SELECT_OPTIONS_PAGE_SIZE, status: '0' })
      .then((page) => {
        if (!mounted) return
        setItems(
          (page.records ?? []).map((item: Api.SystemModule.User) => ({
            id: String(item.id),
            label: item.name || item.username,
            value: String(item.id),
          })),
        )
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [])

  const excludeSet = useMemo(() => new Set(excludeIds.map(String)), [excludeIds])
  const selectedSet = useMemo(() => new Set(value.map(String)), [value])
  const visibleItems = items.filter((item) => !excludeSet.has(item.value))
  const selectedLabels = visibleItems.filter((item) => selectedSet.has(item.value))

  const toggle = (id: string) => {
    const next = selectedSet.has(id)
      ? value.filter((v) => String(v) !== id)
      : [...value.map(String), id]
    onValueChange?.(next)
  }

  const remove = (id: string) => {
    onValueChange?.(value.filter((v) => String(v) !== id))
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen} modal={false}>
      <Popover.Trigger asChild disabled={disabled || loading}>
        <button
          type="button"
          className={cn(
            'border-input bg-background flex min-h-9 w-full items-center justify-between gap-2 rounded-md border px-2 py-1 text-left text-sm',
            'hover:border-foreground/30 disabled:cursor-not-allowed disabled:opacity-60',
            className,
          )}
        >
          <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
            {selectedLabels.length ? (
              selectedLabels.map((item) => (
                <span
                  key={item.value}
                  className="bg-muted inline-flex max-w-[140px] items-center gap-1 rounded px-1.5 py-0.5 text-xs"
                >
                  <span className="truncate">{item.label}</span>
                  <span
                    role="button"
                    tabIndex={0}
                    className="text-muted-foreground hover:text-foreground"
                    onClick={(e) => {
                      e.stopPropagation()
                      remove(item.value)
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        e.stopPropagation()
                        remove(item.value)
                      }
                    }}
                  >
                    <IconX size={12} />
                  </span>
                </span>
              ))
            ) : (
              <span className="text-muted-foreground">{loading ? '加载中…' : placeholder}</span>
            )}
          </span>
          <IconChevronDown size={14} className="text-muted-foreground shrink-0" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          side="bottom"
          sideOffset={4}
          collisionPadding={8}
          className="border-line bg-background z-[60] w-(--radix-popover-trigger-width) rounded-md border p-0 shadow-md outline-none"
          onWheel={stopScrollBubble}
          onTouchMove={stopScrollBubble}
          onOpenAutoFocus={(event) => event.preventDefault()}
        >
          <div className={cn(SELECT_PANEL_SCROLL_CLASS, 'p-1')} onWheel={stopScrollBubble}>
            {visibleItems.length ? (
              visibleItems.map((item) => (
                <label
                  key={item.value}
                  className="hover:bg-muted/60 flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm"
                >
                  <Checkbox
                    checked={selectedSet.has(item.value)}
                    onCheckedChange={() => toggle(item.value)}
                  />
                  <span className="truncate">{item.label}</span>
                </label>
              ))
            ) : (
              <div className="text-muted-foreground px-2 py-4 text-center text-sm">暂无可选用户</div>
            )}
          </div>
          {selectedLabels.length ? (
            <div className="border-line border-t p-1">
              <Button
                size="sm"
                variant="light"
                colors="neutral"
                className="w-full"
                onClick={() => onValueChange?.([])}
              >
                清空抄送
              </Button>
            </div>
          ) : null}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
