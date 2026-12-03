import { useMemo, useState } from 'react'
import { Popover } from 'radix-ui'
import { IconChevronDown, IconX } from '@tabler/icons-react'
import { Checkbox } from '@ntestercui/Checkbox'
import { cn } from '@/lib/utils'
import { SELECT_PANEL_SCROLL_CLASS, stopScrollBubble } from './selectPanel'

export interface MultiSelectOption {
  label: string
  value: string | number
}

interface MultiSelectProps {
  options: MultiSelectOption[]
  value?: Array<string | number>
  onChange?: (value: Array<string | number>) => void
  placeholder?: string
  className?: string
  disabled?: boolean
}

/** 多选下拉（固定面板高度 + 内部滚动） */
export default function MultiSelect({
  options,
  value = [],
  onChange,
  placeholder = '请选择',
  className,
  disabled,
}: MultiSelectProps) {
  const [open, setOpen] = useState(false)
  const selected = useMemo(() => new Set(value.map(String)), [value])
  const labels = options.filter((o) => selected.has(String(o.value))).map((o) => o.label)

  const toggle = (optionValue: string | number, checked: boolean) => {
    const next = new Set(selected)
    const key = String(optionValue)
    if (checked) next.add(key)
    else next.delete(key)
    onChange?.(
      options.filter((o) => next.has(String(o.value))).map((o) => o.value),
    )
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen} modal={false}>
      <Popover.Trigger asChild disabled={disabled}>
        <button
          type="button"
          className={cn(
            'border-line bg-background flex min-h-9 w-full items-center justify-between gap-2 rounded-md border px-2 text-left text-sm outline-none focus:border-primary',
            disabled && 'cursor-not-allowed opacity-50',
            className,
          )}
        >
          <span className={cn('truncate', !labels.length && 'text-description')}>
            {labels.length ? labels.join('、') : placeholder}
          </span>
          <span className="flex items-center gap-1">
            {labels.length ? (
              <IconX
                size={14}
                className="text-description hover:text-foreground"
                onClick={(e) => {
                  e.stopPropagation()
                  onChange?.([])
                }}
              />
            ) : null}
            <IconChevronDown size={14} className="text-description" />
          </span>
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          className="border-line bg-background z-(--popup) w-(--radix-popover-trigger-width) rounded-md border p-0 shadow-md"
          onWheel={stopScrollBubble}
          onTouchMove={stopScrollBubble}
        >
          <div
            className={cn(SELECT_PANEL_SCROLL_CLASS, 'p-1')}
            onWheel={stopScrollBubble}
            onTouchMove={stopScrollBubble}
          >
            {options.length ? (
              options.map((option) => (
                <label
                  key={String(option.value)}
                  className="hover:bg-neutral-100 dark:hover:bg-neutral-800 flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm"
                >
                  <Checkbox
                    checked={selected.has(String(option.value))}
                    onCheckedChange={(v) => toggle(option.value, v === true)}
                  />
                  <span>{option.label}</span>
                </label>
              ))
            ) : (
              <div className="text-description px-2 py-3 text-sm">暂无选项</div>
            )}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
