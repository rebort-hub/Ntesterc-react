import { useMemo, useState } from 'react'
import { IconChevronDown, IconX } from '@tabler/icons-react'
import Input from '@ntestercui/Input'
import { Popover } from '@ntestercui/Popover'
import { Tabs, TabsContent, TabsItem, TabsList } from '@ntestercui/Tabs'
import ToolTip from '@ntestercui/Tooltip'
import MenuRouteIcon from '@/components/common/MenuRouteIcon'
import { RADIX_ICON_IDS, TABLER_ICON_IDS } from '@/constants/iconSets'
import { listLocalIconBasenames } from '@/utils/framework/localIcons'
import { cn } from '@/lib/utils'
import '@/styles/core/icon-select.css'

function iconLabel(icon: string) {
  if (icon.includes(':')) return icon.split(':')[1] || icon
  return icon
}

interface IconGridProps {
  icons: string[]
  onSelect: (icon: string) => void
}

function IconGrid({ icons, onSelect }: IconGridProps) {
  if (!icons.length) {
    return <div className="icon-select__empty">暂无匹配图标</div>
  }

  return (
    <ul className="icon-select__grid">
      {icons.map((icon) => (
        <li key={icon}>
          <ToolTip
            side="bottom"
            delayDuration={200}
            trigger={
              <button type="button" className="icon-select__item" onClick={() => onSelect(icon)}>
                <MenuRouteIcon icon={icon} />
              </button>
            }
          >
            {iconLabel(icon)}
          </ToolTip>
        </li>
      ))}
    </ul>
  )
}

function filterIcons(icons: string[], keyword: string) {
  if (!keyword) return icons
  const lower = keyword.toLowerCase()
  return icons.filter((icon) => icon.toLowerCase().includes(lower))
}

interface IconSelectProps {
  value?: string
  onChange?: (value: string) => void
  placeholder?: string
  disabled?: boolean
  className?: string
}

export default function IconSelect({
  value,
  onChange,
  placeholder = '选择或输入图标',
  disabled,
  className,
}: IconSelectProps) {
  const [open, setOpen] = useState(false)
  const [keyword, setKeyword] = useState('')
  const [tab, setTab] = useState('radix')

  const localIcons = useMemo(() => listLocalIconBasenames(), [])
  const filteredRadix = useMemo(() => filterIcons(RADIX_ICON_IDS, keyword), [keyword])
  const filteredTabler = useMemo(() => filterIcons(TABLER_ICON_IDS, keyword), [keyword])
  const filteredLocal = useMemo(() => filterIcons(localIcons, keyword), [keyword, localIcons])

  const handleSelect = (icon: string) => {
    onChange?.(icon)
    setOpen(false)
  }

  const handleClear = (event: React.MouseEvent) => {
    event.stopPropagation()
    onChange?.('')
  }

  const togglePanel = (event: React.MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    if (disabled) return
    setOpen((prev) => !prev)
  }

  return (
    <Popover
      open={open}
      modal
      onOpenChange={(next) => {
        if (disabled) return
        setOpen(next)
        if (!next) setKeyword('')
      }}
      side="bottom"
      align="start"
      sideOffset={8}
      hiddenArrow
      className="icon-select__panel p-3"
      onWheel={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      trigger={
        <div className={cn('icon-select', className)}>
          <Input
            disabled={disabled}
            value={value || ''}
            placeholder={placeholder}
            className="icon-select__trigger w-full"
            prefix={value ? <MenuRouteIcon icon={value} className="icon-select__preview" /> : undefined}
            suffix={
              <span className="text-description inline-flex items-center gap-1.5">
                {value ? (
                  <button type="button" className="hover:text-foreground" onClick={handleClear} aria-label="清除图标">
                    <IconX size={14} />
                  </button>
                ) : null}
                <button
                  type="button"
                  className="hover:text-foreground"
                  onClick={togglePanel}
                  aria-label="打开图标选择"
                >
                  <IconChevronDown size={14} className={cn('transition-transform', open && 'rotate-180')} />
                </button>
              </span>
            }
            onChange={(e) => onChange?.(e.target.value)}
          />
        </div>
      }
    >
      <Input
        value={keyword}
        placeholder="搜索图标"
        className="mb-3 w-full"
        onChange={(e) => setKeyword(e.target.value)}
      />
      <Tabs value={tab} onValueChange={setTab} className="w-fit max-w-full">
        <TabsList>
          <TabsItem value="radix">Radix 官方</TabsItem>
          <TabsItem value="tabler">Tabler</TabsItem>
          <TabsItem value="local">本地 SVG</TabsItem>
        </TabsList>
        <TabsContent value="radix" className="!mt-3 data-[orientation=horizontal]:!mt-3">
          <div className="icon-select__scroll" onWheel={(e) => e.stopPropagation()} onTouchMove={(e) => e.stopPropagation()}>
            <IconGrid icons={filteredRadix} onSelect={handleSelect} />
          </div>
        </TabsContent>
        <TabsContent value="tabler" className="!mt-3 data-[orientation=horizontal]:!mt-3">
          <div className="icon-select__scroll" onWheel={(e) => e.stopPropagation()} onTouchMove={(e) => e.stopPropagation()}>
            <IconGrid icons={filteredTabler} onSelect={handleSelect} />
          </div>
        </TabsContent>
        <TabsContent value="local" className="!mt-3 data-[orientation=horizontal]:!mt-3">
          <div className="icon-select__scroll" onWheel={(e) => e.stopPropagation()} onTouchMove={(e) => e.stopPropagation()}>
            <IconGrid icons={filteredLocal} onSelect={handleSelect} />
          </div>
        </TabsContent>
      </Tabs>
    </Popover>
  )
}
