import { useState } from 'react'
import { IconApi, IconDeviceDesktop, IconDeviceMobile } from '@tabler/icons-react'
import Tag from '@ntestercui/Tag'
import { useApiAutoProjectScope } from '@/pages/apitest/hooks/useApiAutoProjectScope'
import { ApiAutomationCiPanel } from './ApiAutomationCiPanel'
import { CI_AUTOMATION_MODULES, type CiAutomationModule } from './ciIntegrationModules'
import '@/styles/modules/ci/page.css'

const MODULE_ICONS: Record<string, typeof IconApi> = {
  api: IconApi,
  web: IconDeviceDesktop,
  app: IconDeviceMobile,
}

export default function CiPage() {
  const [activeModule, setActiveModule] = useState<CiAutomationModule>(CI_AUTOMATION_MODULES[0])
  const scope = useApiAutoProjectScope()

  return (
    <div className="ci-page art-full-height">
      <section className="ci-page__header-card">
        <h1 className="ci-page__title">持续集成 · CI 集成中心</h1>
        <p className="ci-page__intro">
          统一管理各自动化测试模块与 Jenkins / GitLab CI 等流水线的对接配置。后续 Web UI、App 等模块的 CI
          触发将在此扩展，保持一致的 Token 鉴权与流水线模板体验。
        </p>

        <div className="ci-module-grid">
          {CI_AUTOMATION_MODULES.map((mod) => {
            const Icon = MODULE_ICONS[mod.key] || IconApi
            const selected = activeModule.key === mod.key
            const disabled = mod.status === 'coming'
            return (
              <button
                key={mod.key}
                type="button"
                className={`ci-module-card${selected ? ' is-active' : ''}${disabled ? ' is-disabled' : ''}`}
                disabled={disabled}
                onClick={() => {
                  if (!disabled) setActiveModule(mod)
                }}
              >
                <div className="ci-module-card__title">
                  <Icon size={18} />
                  <span>{mod.title}</span>
                  {mod.status === 'coming' ? (
                    <Tag size="sm" bordered colors="neutral">即将支持</Tag>
                  ) : (
                    <Tag size="sm" bordered colors="secondary">已接入</Tag>
                  )}
                </div>
                <p className="ci-module-card__desc">{mod.description}</p>
              </button>
            )
          })}
        </div>
      </section>

      {activeModule.key === 'api' ? (
        <ApiAutomationCiPanel
          projectId={scope.projectId}
          projectName={scope.currentProject?.name}
          projects={scope.projects}
          loadingProjects={scope.loadingProjects}
          onProjectChange={(id) => scope.setProjectId(id)}
          onReloadProjects={() => void scope.loadProjects()}
        />
      ) : (
        <section className="ci-page__placeholder-card">
          <p className="ci-panel__hint">
            {activeModule.title} 的 CI 集成配置即将上线，届时将支持与 {activeModule.title} 工作台相同的项目维度与流水线模板。
          </p>
        </section>
      )}
    </div>
  )
}
