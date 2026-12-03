import FlatPage from '@/components/core/FlatPage'
import { useProjectListPage } from './hooks/useProjectListPage'

function ProjectListPage() {
  const page = useProjectListPage()
  return <FlatPage {...page} />
}

export default ProjectListPage
