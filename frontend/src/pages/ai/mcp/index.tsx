import FlatPage from '@/components/core/FlatPage'
import { useMcpPage } from './hooks/useMcpPage'

function McpPage() {
  const page = useMcpPage()

  return (
    <>
      <FlatPage
        {...page}
        formContent={null}
        searchBar={page.searchBar}
        onAdd={page.onAdd}
        toolbarMiddle={page.toolbarMiddle}
        table={page.tableContent}
      />
      {page.modalNode}
    </>
  )
}

export default McpPage
