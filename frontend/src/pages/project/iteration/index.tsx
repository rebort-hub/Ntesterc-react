import FlatPage from '@/components/core/FlatPage'
import { useProjectIterationPage } from './hooks/useProjectIterationPage'

function ProjectIterationPage() {
  const page = useProjectIterationPage()
  return <FlatPage {...page} />
}

export default ProjectIterationPage
