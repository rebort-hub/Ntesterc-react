import FlatPage from '@/components/core/FlatPage'
import { useProjectRequirementPage } from './hooks/useProjectRequirementPage'

function ProjectRequirementPage() {
  const page = useProjectRequirementPage()
  return <FlatPage {...page} />
}

export default ProjectRequirementPage
