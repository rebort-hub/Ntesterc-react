import { useMemo, useState } from 'react'
import { IconChevronDown, IconChevronUp } from '@tabler/icons-react'
import ViewModeToggle, { type ViewMode } from '@/components/ai/ViewModeToggle'
import { Button } from '@ntestercui/Button'
import { Checkbox } from '@ntestercui/Checkbox'
import Input from '@ntestercui/Input'
import { CATALOG_FILTER_ALL, type DeviceCatalogTab } from '../deviceCatalog'

/** 折叠时默认展示的最大选项数（不含「全部」） */
const COLLAPSED_OPTION_COUNT = 8

export interface CatalogFilterOption {
  value: string
  label: string
}

interface DeviceCatalogFilterPanelProps {
  brands: string[]
  osVersions: string[]
  resolutions: string[]
  brand: string
  osVersion: string
  resolution: string
  catalogTab: DeviceCatalogTab
  keyword: string
  viewMode: ViewMode
  onBrandChange: (value: string) => void
  onOsVersionChange: (value: string) => void
  onResolutionChange: (value: string) => void
  onCatalogTabChange: (value: DeviceCatalogTab) => void
  onKeywordChange: (value: string) => void
  onSearch: () => void
  onReset: () => void
  onViewModeChange: (mode: ViewMode) => void
}

const BRAND_LABELS: Record<string, string> = {
  HUAWEI: '华为',
  HONOR: '荣耀',
  XIAOMI: '小米',
  OPPO: 'OPPO',
  vivo: 'vivo',
  OnePlus: '一加',
  samsung: '三星',
  google: '谷歌',
  SHARP: '夏普',
  Android: 'Android',
}

const CATALOG_TABS: { value: DeviceCatalogTab; label: string }[] = [
  { value: CATALOG_FILTER_ALL, label: '全部机型' },
  { value: 'online', label: '空闲' },
  { value: 'busy', label: '使用中' },
  { value: 'offline', label: '离线' },
  { value: 'latest', label: '最新机型' },
  { value: 'overseas', label: '海外机型' },
  { value: 'local', label: '本地机型' },
  { value: 'favorite', label: '我的收藏' },
]

function formatBrandLabel(brand: string) {
  return BRAND_LABELS[brand] ?? brand
}

function buildCollapsedOptions(options: CatalogFilterOption[], value: string, expanded: boolean) {
  if (expanded) return options
  const visible = options.slice(0, COLLAPSED_OPTION_COUNT)
  if (value !== CATALOG_FILTER_ALL && !visible.some((item) => item.value === value)) {
    const selected = options.find((item) => item.value === value)
    if (selected) visible.push(selected)
  }
  return visible
}

interface FilterRowProps {
  label: string
  value: string
  options: CatalogFilterOption[]
  onChange: (value: string) => void
}

function FilterRow({ label, value, options, onChange }: FilterRowProps) {
  const [expanded, setExpanded] = useState(false)
  const hasMore = options.length > COLLAPSED_OPTION_COUNT
  const visibleOptions = buildCollapsedOptions(options, value, expanded)

  const selectValue = (next: string) => {
    onChange(next === value ? CATALOG_FILTER_ALL : next)
  }

  return (
    <div className="app-device-catalog-filter__row">
      <span className="app-device-catalog-filter__label">{label}</span>
      <div className="app-device-catalog-filter__content">
        <div className={`app-device-catalog-filter__options${expanded ? ' is-expanded' : ' is-collapsed'}`}>
          <button
            type="button"
            className={`app-device-catalog-filter__chip${value === CATALOG_FILTER_ALL ? ' is-active' : ''}`}
            onClick={() => onChange(CATALOG_FILTER_ALL)}
          >
            <Checkbox checked={value === CATALOG_FILTER_ALL} tabIndex={-1} aria-hidden />
            <span>全部</span>
          </button>
          {(expanded ? options : visibleOptions).map((option) => (
            <button
              key={option.value}
              type="button"
              className={`app-device-catalog-filter__chip${value === option.value ? ' is-active' : ''}`}
              onClick={() => selectValue(option.value)}
            >
              <Checkbox checked={value === option.value} tabIndex={-1} aria-hidden />
              <span>{option.label}</span>
            </button>
          ))}
        </div>
        {hasMore ? (
          <button
            type="button"
            className="app-device-catalog-filter__more"
            onClick={() => setExpanded((prev) => !prev)}
          >
            {expanded ? '收起' : '更多'}
            {expanded ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />}
          </button>
        ) : null}
      </div>
    </div>
  )
}

export default function DeviceCatalogFilterPanel({
  brands,
  osVersions,
  resolutions,
  brand,
  osVersion,
  resolution,
  catalogTab,
  keyword,
  viewMode,
  onBrandChange,
  onOsVersionChange,
  onResolutionChange,
  onCatalogTabChange,
  onKeywordChange,
  onSearch,
  onReset,
  onViewModeChange,
}: DeviceCatalogFilterPanelProps) {
  const brandOptions = useMemo(
    () => brands.map((item) => ({ value: item, label: formatBrandLabel(item) })),
    [brands],
  )
  const osOptions = useMemo(
    () => osVersions.map((item) => ({ value: item, label: item })),
    [osVersions],
  )
  const resolutionOptions = useMemo(
    () => resolutions.map((item) => ({ value: item, label: item.replace('*', '×') })),
    [resolutions],
  )

  return (
    <div className="app-device-catalog-filter">
      <div className="app-device-catalog-filter__search">
        <Input
          size="sm"
          className="app-device-catalog-filter__search-input"
          placeholder="输入手机名称或型号查询，回车搜索"
          value={keyword}
          onChange={(e) => onKeywordChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onSearch()
          }}
        />
        <Button size="sm" colors="primary" onClick={onSearch}>搜索</Button>
        <Button size="sm" variant="bordered" colors="warning" onClick={onReset}>重置</Button>
        <div className="app-device-catalog-filter__view-toggle">
          <ViewModeToggle value={viewMode} onChange={onViewModeChange} />
        </div>
      </div>

      <FilterRow label="手机品牌" value={brand} options={brandOptions} onChange={onBrandChange} />
      <FilterRow label="手机系统" value={osVersion} options={osOptions} onChange={onOsVersionChange} />
      <FilterRow label="分辨率" value={resolution} options={resolutionOptions} onChange={onResolutionChange} />

      <div className="app-device-catalog-filter__status-row">
        <div className="app-device-catalog-filter__tabs">
          {CATALOG_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              className={`app-device-catalog-filter__tab${catalogTab === tab.value ? ' is-active' : ''}`}
              onClick={() => onCatalogTabChange(tab.value)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
