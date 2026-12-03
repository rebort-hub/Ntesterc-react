import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { AppAutomationPageShell } from '../components/AppAutomationPageShell'
import { useAppAutomationProjectScope } from '../hooks/useAppAutomationProjectScope'
import { CaseListTab } from './components/CaseListTab'
import { CaseSuiteTab } from './components/CaseSuiteTab'
import { ElementLibraryTab } from './components/ElementLibraryTab'
import { OrchestrateTab } from './components/OrchestrateTab'
import { RecorderTab } from './components/RecorderTab'
import { AppAiOrchestratePanel } from './components/AppAiOrchestratePanel'

type CaseTab = 'list' | 'suite' | 'orchestrate' | 'recorder' | 'ai-orchestrate' | 'element'

const TABS: Array<{ key: CaseTab; label: string; beta?: boolean }> = [
  { key: 'list', label: '用例列表' },
  { key: 'suite', label: '用例集' },
  { key: 'orchestrate', label: '用例编排' },
  { key: 'recorder', label: '录制' },
  { key: 'ai-orchestrate', label: 'AI 编排', beta: true },
  { key: 'element', label: '元素库' },
]

export default function AppAutomationCasePage() {
  const location = useLocation()
  const scope = useAppAutomationProjectScope()
  const [tab, setTab] = useState<CaseTab>('list')
  const [reloadToken, setReloadToken] = useState(0)

  const bumpReload = () => setReloadToken((v) => v + 1)

  useEffect(() => {
    const state = location.state as { tab?: CaseTab } | null
    if (state?.tab) setTab(state.tab)
  }, [location.state])

  return (
    <AppAutomationPageShell
      scope={scope}
      hint={undefined}
      onRefresh={bumpReload}
    >
      <div className="app-auto-case-page__frame">
        <div className="app-auto-nav-tabs">
          {TABS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`app-auto-nav-tabs__item ${tab === item.key ? 'is-active' : ''}`}
              onClick={() => setTab(item.key)}
            >
              {item.label}
              {item.beta ? <span className="app-auto-page__tab-beta">Beta</span> : null}
            </button>
          ))}
        </div>
        <div className="app-auto-case-page__body">
          {tab === 'list' ? (
            <CaseListTab scope={scope} reloadToken={reloadToken} />
          ) : tab === 'suite' ? (
            <CaseSuiteTab scope={scope} reloadToken={reloadToken} onReload={bumpReload} />
          ) : tab === 'orchestrate' ? (
            <OrchestrateTab scope={scope} reloadToken={reloadToken} />
          ) : tab === 'recorder' ? (
            <RecorderTab scope={scope} />
          ) : tab === 'ai-orchestrate' ? (
            scope.projectId ? (
              <AppAiOrchestratePanel projectId={scope.projectId} projectName={scope.currentProjectName} />
            ) : (
              <div className="content-card p-6 text-description">请先选择 APP 自动化项目</div>
            )
          ) : tab === 'element' ? (
            <ElementLibraryTab scope={scope} reloadToken={reloadToken} />
          ) : null}
        </div>
      </div>
    </AppAutomationPageShell>
  )
}
