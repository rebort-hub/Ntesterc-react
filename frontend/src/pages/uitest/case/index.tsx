import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { UiAutomationPageShell } from '../components/UiAutomationPageShell'
import { useUiAutomationProjectScope } from '../hooks/useUiAutomationProjectScope'
import { CaseListTab } from './components/CaseListTab'
import { CaseSuiteTab } from './components/CaseSuiteTab'
import { UiAiDraftPanel } from './components/UiAiDraftPanel'
import { UiAiExplorePanel } from './components/UiAiExplorePanel'
import { UiAiGeneratePanel } from './components/UiAiGeneratePanel'
import { UiAiHealPanel } from './components/UiAiHealPanel'
import { UiAiOrchestratePanel } from './components/UiAiOrchestratePanel'
import { UiAiParamPanel } from './components/UiAiParamPanel'
import { UiAiPromptRulesPanel } from './components/UiAiPromptRulesPanel'

type CaseTab =
  | 'list'
  | 'suite'
  | 'ai-orchestrate'
  | 'ai-explore'
  | 'ai-generate'
  | 'ai-heal'
  | 'ai-draft'
  | 'ai-param'
  | 'ai-prompt-rules'

const AI_TABS: Array<{ key: CaseTab; label: string; beta?: boolean }> = [
  { key: 'ai-orchestrate', label: 'AI 编排' },
  { key: 'ai-explore', label: 'AI 探索', beta: true },
  { key: 'ai-generate', label: 'AI 生成', beta: true },
  { key: 'ai-heal', label: 'AI 修复', beta: true },
  { key: 'ai-draft', label: '工作区草稿', beta: true },
  { key: 'ai-param', label: '参数化', beta: true },
  { key: 'ai-prompt-rules', label: '提示词规则', beta: true },
]

export default function UiAutomationCasePage() {
  const location = useLocation()
  const scope = useUiAutomationProjectScope()
  const [tab, setTab] = useState<CaseTab>('list')
  const [reloadToken, setReloadToken] = useState(0)
  const [workspaceReloadToken, setWorkspaceReloadToken] = useState(0)
  const [orchestrateSeed, setOrchestrateSeed] = useState('')

  const bumpReload = () => setReloadToken((v) => v + 1)
  const bumpWorkspaceReload = () => setWorkspaceReloadToken((v) => v + 1)
  const projectId = scope.projectId
  const projectName = scope.currentProjectName

  const goOrchestrate = (text: string) => {
    setOrchestrateSeed(text)
    setTab('ai-orchestrate')
  }

  useEffect(() => {
    const state = location.state as { tab?: CaseTab } | null
    if (state?.tab) setTab(state.tab)
  }, [location.state])

  const isAiTab = tab.startsWith('ai-')

  const renderAiHub = () => {
    if (tab === 'ai-prompt-rules') {
      return (
        <UiAiPromptRulesPanel onNavigateExplore={() => setTab('ai-explore')} />
      )
    }
    if (!projectId) {
      return (
        <div className="content-card p-6 text-muted-foreground">请先选择 UI 自动化项目</div>
      )
    }
    return (
      <div className="ui-auto-case-page__ai-hub">
        <div className="ui-auto-case-page__pane" hidden={tab !== 'ai-orchestrate'}>
          <UiAiOrchestratePanel
            projectId={projectId}
            projectName={projectName}
            refreshToken={reloadToken}
            seedMessage={orchestrateSeed}
            onSeedConsumed={() => setOrchestrateSeed('')}
            onWorkspaceUpdated={bumpWorkspaceReload}
          />
        </div>
        <div className="ui-auto-case-page__pane" hidden={tab !== 'ai-explore'}>
          <UiAiExplorePanel
            projectId={projectId}
            onUseTemplate={(text) => goOrchestrate(text)}
            onManageRules={() => setTab('ai-prompt-rules')}
          />
        </div>
        <div className="ui-auto-case-page__pane" hidden={tab !== 'ai-generate'}>
          <UiAiGeneratePanel
            projectId={projectId}
            paneActive={tab === 'ai-generate'}
            reloadToken={workspaceReloadToken}
          />
        </div>
        <div className="ui-auto-case-page__pane" hidden={tab !== 'ai-heal'}>
          <UiAiHealPanel projectId={projectId} onAskHeal={(text) => goOrchestrate(text)} />
        </div>
        <div className="ui-auto-case-page__pane" hidden={tab !== 'ai-draft'}>
          <UiAiDraftPanel
            projectId={projectId}
            paneActive={tab === 'ai-draft'}
            reloadToken={workspaceReloadToken}
          />
        </div>
        <div className="ui-auto-case-page__pane" hidden={tab !== 'ai-param'}>
          <UiAiParamPanel
            projectId={projectId}
            paneActive={tab === 'ai-param'}
            reloadToken={workspaceReloadToken}
          />
        </div>
      </div>
    )
  }

  return (
    <UiAutomationPageShell
      scope={scope}
      hint={tab === 'list' ? undefined : '管理 UI 自动化用例与用例集，支持步骤编排、AI 智能测试与一键执行。'}
      onRefresh={bumpReload}
    >
      <div className="ui-auto-case-page__frame">
        <AppTableCardTabs tab={tab} onTabChange={setTab} />
        <div className="ui-auto-case-page__body">
          {tab === 'list' ? (
            <CaseListTab scope={scope} reloadToken={reloadToken} />
          ) : tab === 'suite' ? (
            <CaseSuiteTab scope={scope} reloadToken={reloadToken} onReload={bumpReload} />
          ) : isAiTab ? (
            renderAiHub()
          ) : null}
        </div>
      </div>
    </UiAutomationPageShell>
  )
}

function AppTableCardTabs({
  tab,
  onTabChange,
}: {
  tab: CaseTab
  onTabChange: (t: CaseTab) => void
}) {
  return (
    <div className="ui-auto-nav-tabs">
      <button
        type="button"
        className={`ui-auto-nav-tabs__item ${tab === 'list' ? 'is-active' : ''}`}
        onClick={() => onTabChange('list')}
      >
        用例列表
      </button>
      <button
        type="button"
        className={`ui-auto-nav-tabs__item ${tab === 'suite' ? 'is-active' : ''}`}
        onClick={() => onTabChange('suite')}
      >
        用例集
      </button>
      {AI_TABS.map((item) => (
        <button
          key={item.key}
          type="button"
          className={`ui-auto-nav-tabs__item ${tab === item.key ? 'is-active' : ''}`}
          onClick={() => onTabChange(item.key)}
        >
          {item.label}
          {item.beta ? <span className="ui-auto-page__tab-beta">Beta</span> : null}
        </button>
      ))}
    </div>
  )
}
