import FourDotsSpinner from '@/components/common/FourDotsSpinner'
import '@/styles/core/page-loading.css'

function PageLoading() {
  return (
    <div className="page-loading" role="status" aria-label="加载中">
      <FourDotsSpinner />
    </div>
  )
}

export default PageLoading
