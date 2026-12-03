import type { WheelEvent } from 'react'
import { Suspense } from 'react'
import { Button } from '@ntestercui/Button'
import Select from '@ntestercui/Select'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import { IconPlus, IconRefresh, IconSettings } from '@tabler/icons-react'
import { ProjectIntegrationFields } from './components/ProjectIntegrationFields'
import { ContentLoading } from '@/components/common/LoadingSpinner'
import { WORKBENCH_TABS } from '../constants'
import { TabPlaceholder } from './components/TabPlaceholder'
import { useWorkbench } from './hooks/useWorkbench'
import { WORKBENCH_PANELS } from './workbenchPanels'
import '@/styles/modules/apitest/workbench.css'
import '@/styles/modules/apitest/studio-layout.css'

function onHorizontalTabWheel(event: WheelEvent<HTMLElement>) {
  const el = event.currentTarget
  if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
  if (el.scrollWidth <= el.clientWidth) return
  event.preventDefault()
  el.scrollLeft += event.deltaY
}

function renderActivePanel(
  tab: string,
  projectId: number,
  reloadToken: number,
  projectName?: string,
) {
  const Panel = WORKBENCH_PANELS[tab as keyof typeof WORKBENCH_PANELS]
  if (!Panel) return null
  const needsReload = tab !== 'import' && tab !== 'export' && tab !== 'jp'
  return (
    <Panel
      key={tab}
      projectId={projectId}
      projectName={projectName}
      {...(needsReload ? { reloadToken } : {})}
    />
  )
}

function ApiAutomationCenterPage() {
  const wb = useWorkbench()
  const activeMeta = WORKBENCH_TABS.find((t) => t.key === wb.activeTab) ?? WORKBENCH_TABS[0]
  const displayTitle = wb.currentProjectName || '接口中心'

  return (
    <div className="api-workbench apitest-center-page">
      <header className="api-workbench__top">
        <div className="api-workbench__brand">
          <span className="api-workbench__brand-title" title={displayTitle}>
            {displayTitle}
          </span>
          <Select
            placeholder={wb.loadingProjects ? '加载项目…' : '选择项目'}
            value={wb.projectId != null ? String(wb.projectId) : undefined}
            onValueChange={(v) => wb.onProjectChange(Number(v))}
            items={wb.projectItems}
            className="api-workbench__project-select min-w-[140px]"
          />
        </div>

        <nav
          className="api-workbench__nav"
          role="tablist"
          aria-label="接口中心工作台"
          onWheel={onHorizontalTabWheel}
        >
          {WORKBENCH_TABS.map((tab) => {
            const Icon = tab.icon
            const active = tab.key === wb.activeTab
            return (
              <button
                key={tab.key}
                type="button"
                className={`api-workbench__nav-item${active ? ' is-active' : ''}`}
                role="tab"
                aria-selected={active}
                tabIndex={active ? 0 : -1}
                title={tab.description}
                onClick={() => wb.setActiveTab(tab.key)}
              >
                <span className="api-workbench__nav-ico" aria-hidden>
                  <Icon size={15} />
                </span>
                <span>{tab.label}</span>
              </button>
            )
          })}
        </nav>

        <div className="api-workbench__actions">
          <Button size="sm" colors="primary" onClick={() => wb.setProjectModalOpen(true)}>
            <IconPlus size={14} />
            新建项目
          </Button>
          <Button
            size="sm"
            variant="bordered"
            colors="neutral"
            disabled={!wb.projectId}
            title="项目设置"
            onClick={() => wb.setProjectSettingsOpen(true)}
          >
            <IconSettings size={14} />
          </Button>
          <Button
            size="sm"
            variant="bordered"
            colors="neutral"
            disabled={!wb.projectId}
            loading={wb.refreshing}
            onClick={() => void wb.reloadAll()}
          >
            <IconRefresh size={14} />
            刷新
          </Button>
        </div>
      </header>

      <main className="api-workbench__body">
        {!wb.projectId ? (
          <div className="api-workbench__empty">请先创建或选择接口自动化项目</div>
        ) : (
          <div
            className={`api-workbench__panel${
              wb.activeTab === 'swurl' ? ' api-workbench__panel--scroll' : ''
            }`}
          >
            <Suspense
              fallback={
                <div className="api-workbench__panel-loading" role="status" aria-label="加载中">
                  <ContentLoading className="min-h-0 flex-1" />
                </div>
              }
            >
              {renderActivePanel(wb.activeTab, wb.projectId, wb.tabReloadToken, wb.currentProjectName) ?? (
                <TabPlaceholder tab={activeMeta} />
              )}
            </Suspense>
          </div>
        )}
      </main>

      <Dialog
        open={wb.projectModalOpen}
        onOpenChange={wb.setProjectModalOpen}
        title="新建接口自动化项目"
        size="md"
        footer={
          <div className="flex justify-end gap-3 px-3.5 pt-4">
            <DialogClose>
              <Button variant="bordered" colors="neutral">
                取消
              </Button>
            </DialogClose>
            <Button colors="primary" loading={wb.savingProject} onClick={() => void wb.createProject()}>
              创建
            </Button>
          </div>
        }
      >
        <form
          className="api-workbench__form"
          onSubmit={(e) => {
            e.preventDefault()
            void wb.createProject()
          }}
        >
          <ProjectIntegrationFields form={wb.projectForm} />
        </form>
      </Dialog>

      <Dialog
        open={wb.projectSettingsOpen}
        onOpenChange={wb.setProjectSettingsOpen}
        title={`项目设置${wb.currentProjectName ? ` · ${wb.currentProjectName}` : ''}`}
        size="md"
        footer={
          <div className="flex items-center gap-3 px-3.5 pt-4">
            <Button
              variant="bordered"
              colors="danger"
              loading={wb.deletingProject}
              onClick={() => void wb.deleteProject()}
            >
              删除项目
            </Button>
            <div className="flex-1" />
            <DialogClose>
              <Button variant="bordered" colors="neutral">
                取消
              </Button>
            </DialogClose>
            <Button colors="primary" loading={wb.savingProject} onClick={() => void wb.updateProject()}>
              保存
            </Button>
          </div>
        }
      >
        <form
          className="api-workbench__form"
          onSubmit={(e) => {
            e.preventDefault()
            void wb.updateProject()
          }}
        >
          {wb.loadingProjectSettings ? (
            <div className="py-6 text-center text-sm text-[var(--description)]">加载项目配置…</div>
          ) : (
            <ProjectIntegrationFields form={wb.settingsForm} />
          )}
        </form>
      </Dialog>
    </div>
  )
}

export default ApiAutomationCenterPage
