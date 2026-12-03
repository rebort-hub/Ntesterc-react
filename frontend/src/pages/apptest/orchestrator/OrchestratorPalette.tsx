import { useMemo, useState } from 'react'
import { IconChevronDown, IconChevronRight, IconSearch } from '@tabler/icons-react'
import Input from '@ntestercui/Input'
import { APP_STEP_CATALOG } from '../utils/stepCatalog'
import { getAppStepVisual } from './orchestratorVisuals'

interface OrchestratorPaletteProps {
  onAdd: (component: string) => void
}

export function OrchestratorPalette({ onAdd }: OrchestratorPaletteProps) {
  const [keyword, setKeyword] = useState('')
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})

  const filteredCatalog = useMemo(() => {
    const kw = keyword.trim().toLowerCase()
    if (!kw) return APP_STEP_CATALOG
    return APP_STEP_CATALOG
      .map((cat) => ({
        ...cat,
        items: cat.items.filter((item) => item.name.toLowerCase().includes(kw) || cat.label.toLowerCase().includes(kw)),
      }))
      .filter((cat) => cat.items.length > 0)
  }, [keyword])

  return (
    <aside className="app-auto-orch__palette app-auto-orch__panel content-card">
      <h2 className="app-auto-orch__section-title">APP 操作</h2>
      <div className="app-auto-orch__palette-search">
        <Input
          size="sm"
          placeholder="搜索步骤"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          prefix={<IconSearch size={16} />}
        />
      </div>
      <div className="app-auto-orch__palette-scroll">
      {filteredCatalog.map((cat) => {
        const isCollapsed = collapsed[cat.key] ?? false
        return (
          <div key={cat.key} className="app-auto-orch__palette-group">
            <button
              type="button"
              className="app-auto-orch__palette-category"
              onClick={() => setCollapsed((prev) => ({ ...prev, [cat.key]: !isCollapsed }))}
            >
              {isCollapsed ? <IconChevronRight size={14} /> : <IconChevronDown size={14} />}
              <span>{cat.label}</span>
              <span className="app-auto-orch__palette-count">{cat.items.length}</span>
            </button>
            {!isCollapsed ? (
              <div className="app-auto-orch__palette-items">
                {cat.items.map((item) => {
                  const visual = getAppStepVisual(item.name)
                  const Icon = visual.icon
                  return (
                    <button
                      key={`${cat.key}-${item.name}`}
                      type="button"
                      className="app-auto-orch__palette-item"
                      disabled={!item.implemented}
                      onClick={() => onAdd(item.name)}
                    >
                      <Icon size={14} />
                      <span>{item.name}</span>
                      {!item.implemented ? <span className="app-auto-page__tab-beta">Soon</span> : null}
                    </button>
                  )
                })}
              </div>
            ) : null}
          </div>
        )
      })}
      </div>
    </aside>
  )
}
