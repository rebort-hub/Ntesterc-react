import FlatPage from '@/components/core/FlatPage'
import { useLogPage } from './hooks/useLogPage'

function LogManagePage() {
  const page = useLogPage()
  return <FlatPage {...page} formContent={null} modalSize="lg" />
}

export default LogManagePage
