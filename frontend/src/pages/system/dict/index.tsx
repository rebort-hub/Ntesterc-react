import FlatPage from '@/components/core/FlatPage'
import DictDataDrawer from './components/DictDataDrawer'
import { useDictPage } from './hooks/useDictPage'

function DictManagePage() {
  const page = useDictPage()

  return (
    <>
      <FlatPage {...page} />
      {page.dataDrawer.open ? (
        <DictDataDrawer
          key={page.dataDrawer.dictTypeId}
          open
          dictTypeId={page.dataDrawer.dictTypeId}
          dictType={page.dataDrawer.dictType}
          dictLabel={page.dataDrawer.dictLabel}
          onClose={page.closeDataDrawer}
        />
      ) : null}
    </>
  )
}

export default DictManagePage
