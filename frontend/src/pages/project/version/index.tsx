import FlatPage from '@/components/core/FlatPage'
import { useProjectVersionPage } from './hooks/useProjectVersionPage'

function ProjectVersionPage() {
  const page = useProjectVersionPage()
  return <FlatPage {...page} />
}

export default ProjectVersionPage
