import FlatPage from '@/components/core/FlatPage'
import { useNoticePage } from './hooks/useNoticePage'

function NoticeManagePage() {
  const page = useNoticePage()
  return <FlatPage {...page} modalSize="lg" />
}

export default NoticeManagePage
