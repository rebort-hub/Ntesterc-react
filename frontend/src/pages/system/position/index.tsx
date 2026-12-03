import FlatPage from '@/components/core/FlatPage'
import { usePositionPage } from './hooks/usePositionPage'

function PositionManagePage() {
  const page = usePositionPage()
  return <FlatPage {...page} />
}

export default PositionManagePage
