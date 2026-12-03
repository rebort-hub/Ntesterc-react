import { useMemo, useState } from 'react'
import { IconChevronDown, IconChevronRight, IconSearch } from '@tabler/icons-react'
import Input from '@ntestercui/Input'
import {
  STEP_CATALOG,
  runtimeLabel,
  stepCatalogLabel,
  type StepCatalogCategory,
} from '../utils/stepCatalog'
import { getCategoryVisual, getStepVisual } from './orchestratorVisuals'

interface OrchestratorPaletteProps {
  onAdd: (component: string) => void
}

export function OrchestratorPalette({ onAdd }: OrchestratorPaletteProps) {
  const [keyword, setKeyword] = useState('')
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})

  const filteredCatalog = useMemo(() => {
    const kw = keyword.trim().toLowerCase()
    if (!kw) return STEP_CATALOG
    return STEP_CATALOG
      .map((cat) => ({
        ...cat,
        items: cat.items.filter(
          (item) =>
            item.name.toLowerCase().includes(kw) ||
            (item.label ?? '').toLowerCase().includes(kw) ||
            cat.label.toLowerCase().includes(kw) ||
            runtimeLabel(item.runtime).toLowerCase().includes(kw),
        ),
      }))
      .filter((cat) => cat.items.length > 0)
  }, [keyword])

  const toggleCategory = (key: string) => {
    setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const renderCategory = (cat: StepCatalogCategory) => {
    const isCollapsed = collapsed[cat.key] ?? false
    const visual = getCategoryVisual(cat.key)
    const CatIcon = visual.icon
    return (
      <div key={cat.key} className="ui-auto-orch__palette-group">
        <button
          type="button"
          className="ui-auto-orch__palette-category"
          onClick={() => toggleCategory(cat.key)}
        >
          <span className="ui-auto-orch__icon-badge">
            <CatIcon size={14} stroke={1.75} />
          </span>
          {isCollapsed ? <IconChevronRight size={14} className="ui-auto-orch__palette-chevron" /> : <IconChevronDown size={14} className="ui-auto-orch__palette-chevron" />}
          <span className="ui-auto-orch__palette-category-label">{cat.label}</span>
          <span className="ui-auto-orch__palette-count">{cat.items.length}</span>
        </button>
        {!isCollapsed ? (
          <div className="ui-auto-orch__palette-items ui-auto-orch__palette-items--tree">
            {cat.items.map((item) => {
              const stepVisual = getStepVisual(item.name, item.type)
              const StepIcon = stepVisual.icon
              return (
                <button
                  key={`${cat.key}-${item.name}-${item.type}`}
                  type="button"
                  className={`ui-auto-orch__palette-btn ${item.implemented ? '' : 'is-pending'}`}
                  title={
                    item.implemented
                      ? `类型 ${item.type} · ${runtimeLabel(item.runtime)}`
                      : `${runtimeLabel(item.runtime)} · 客户端引擎即将支持`
                  }
                  onClick={() => onAdd(item.name)}
                >
                  <span className="ui-auto-orch__icon-badge ui-auto-orch__icon-badge--sm">
                    <StepIcon size={14} stroke={1.75} />
                  </span>
                  <span className="ui-auto-orch__palette-btn-label">{stepCatalogLabel(item)}</span>
                  {!item.implemented ? (
                    <span className="ui-auto-orch__palette-badge">待接入</span>
                  ) : null}
                </button>
              )
            })}
          </div>
        ) : null}
      </div>
    )
  }

  return (
    <>
      <div className="aside-search ui-auto-orch__palette-search">
        <IconSearch size={14} className="aside-search__ico" />
        <Input
          className="aside-search__input"
          placeholder="搜索步骤组件…"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
        />
      </div>
      <div className="ui-auto-orch__palette-scroll">
        {filteredCatalog.length ? filteredCatalog.map(renderCategory) : (
          <p className="ui-auto-orch__empty-inline">未找到匹配的步骤组件</p>
        )}
      </div>
    </>
  )
}
