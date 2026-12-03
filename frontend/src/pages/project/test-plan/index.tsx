import FlatPage from '@/components/core/FlatPage'
import { useProjectTestPlanPage } from './hooks/useProjectTestPlanPage'

function ProjectTestPlanPage() {
  const page = useProjectTestPlanPage()
  return <FlatPage {...page} />
}

export default ProjectTestPlanPage
