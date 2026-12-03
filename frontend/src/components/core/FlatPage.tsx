import { Dialog, DialogClose } from '@ntestercui/Dialog'
import { Button } from '@ntestercui/Button'
import CrudShell from '@/components/core/CrudShell'
import { AppTable } from '@/components/core/tables'

interface FlatPageProps {
  loading?: boolean
  batchDeleting?: boolean
  showSearchBar?: boolean
  setShowSearchBar: (value: boolean) => void
  tableData?: any[]
  selectedRowKeys?: any[]
  setSelectedRowKeys?: (keys: any[]) => void
  columns?: any[]
  pagination?: any
  loadData?: () => void
  handleSearch?: (values: any) => void
  handleResetSearch?: () => void
  handleBatchDelete?: () => void
  handlePageChange?: (params: { current: number; pageSize: number }) => void
  scrollX?: number
  batchMoreActions?: Array<{ key: string; label: string; onClick: () => void }>
  batchMoreMenu?: any
  modal?: {
    open: boolean
    title: string
    mode: 'create' | 'edit' | 'detail'
    submitLoading: boolean
    closeModal: () => void
    submitModal: () => void
  }
  searchBar?: React.ReactNode
  formContent?: React.ReactNode
  detailContent?: React.ReactNode
  onAdd?: () => void
  toolbarMiddle?: React.ReactNode
  toolbarLeft?: React.ReactNode
  rowKey?: string
  modalSize?: 'sm' | 'md' | 'lg'
  showQuickJumper?: boolean
  hideOnSinglePage?: boolean
  table?: React.ReactNode
  columnChecks?: any[]
  setColumnChecks?: (checks: any[]) => void
  enableColumnSetting?: boolean
  enableCreate?: boolean
  hideList?: boolean
}

function FlatPage({
  loading,
  batchDeleting,
  showSearchBar,
  setShowSearchBar,
  tableData,
  selectedRowKeys,
  setSelectedRowKeys,
  columns,
  pagination,
  loadData,
  handleBatchDelete,
  handlePageChange,
  scrollX = 1400,
  batchMoreActions,
  modal,
  searchBar,
  formContent,
  detailContent,
  onAdd,
  toolbarMiddle,
  toolbarLeft,
  rowKey = 'id',
  modalSize = 'md',
  table: customTable,
  showQuickJumper,
  hideOnSinglePage,
  columnChecks,
  setColumnChecks,
  enableColumnSetting,
  hideList,
}: FlatPageProps) {
  return (
    <>
      {hideList ? null : (
      <CrudShell
        showSearchBar={showSearchBar}
        onToggleSearch={() => setShowSearchBar(!showSearchBar)}
        searchBar={searchBar}
        loading={loading}
        onRefresh={loadData}
        columnChecks={columnChecks}
        onColumnChecksChange={setColumnChecks}
        enableColumnSetting={enableColumnSetting}
        batchMoreActions={batchMoreActions}
        toolbarLeft={toolbarLeft}
        toolbarExtra={{
          onAdd,
          onDelete: handleBatchDelete,
          deleteDisabled: !selectedRowKeys?.length,
          deleteLoading: batchDeleting,
          middle: toolbarMiddle,
        }}
        table={
          customTable ?? (
            <AppTable
              rowKey={rowKey}
              loading={loading}
              columns={columns}
              dataSource={tableData}
              scroll={{ x: scrollX }}
              selectedRowKeys={selectedRowKeys}
              onSelectedRowKeysChange={setSelectedRowKeys}
              pagination={pagination}
              onPageChange={handlePageChange}
              showQuickJumper={showQuickJumper}
              hideOnSinglePage={hideOnSinglePage}
            />
          )
        }
      />
      )}

      {modal ? (
        <Dialog
          open={modal.open}
          onOpenChange={(open) => {
            if (!open) modal.closeModal()
          }}
          size={modalSize}
          title={modal.title}
          hideFooter
          footer={
            modal.mode === 'detail' ? (
              <div className="flex justify-end gap-2 px-3.5 pt-3">
                <DialogClose>
                  <Button colors="neutral" variant="light">
                    关闭
                  </Button>
                </DialogClose>
              </div>
            ) : (
              <div className="flex justify-end gap-2 px-3.5 pt-3">
                <DialogClose>
                  <Button colors="neutral" variant="light" disabled={modal.submitLoading}>
                    取消
                  </Button>
                </DialogClose>
                <Button disabled={modal.submitLoading} onClick={() => void modal.submitModal()}>
                  {modal.submitLoading ? '提交中…' : '确定'}
                </Button>
              </div>
            )
          }
        >
          {modal.mode === 'detail' ? detailContent : formContent}
        </Dialog>
      ) : null}
    </>
  )
}

export default FlatPage
