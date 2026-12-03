import FlatPage from '@/components/core/FlatPage'
import '@/styles/modules/uitest/page.css'
import { ProjectTestCaseModuleAside } from './components/ProjectTestCaseModuleAside'
import { useProjectTestCasePage } from './hooks/useProjectTestCasePage'

function ProjectTestCasePage() {
  const page = useProjectTestCasePage()

  return (
    <div className="project-test-case-page">
      <div className="ui-case-manage__workspace project-test-case-page__workspace">
        <ProjectTestCaseModuleAside
          tree={page.moduleSummary.tree}
          totalCases={page.moduleSummary.total_cases}
          ungroupedCases={page.moduleSummary.ungrouped_cases}
          scope={page.moduleScope}
          onScopeChange={page.onScopeChange}
          onAdd={page.onAddModule}
          emptyText={page.moduleSummary.tree.length ? undefined : '暂无分组，点击 + 新建'}
        />
        <div className="project-test-case-page__main min-w-0">
          <FlatPage {...page} />
        </div>
      </div>
      {page.moduleModal}
    </div>
  )
}

export default ProjectTestCasePage
