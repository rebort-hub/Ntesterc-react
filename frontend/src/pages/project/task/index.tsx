import FlatPage from '@/components/core/FlatPage'
import { useProjectTaskPage } from './hooks/useProjectTaskPage'

function ProjectTaskPage() {
  const page = useProjectTaskPage()
  return <FlatPage {...page} />
}

export default ProjectTaskPage
