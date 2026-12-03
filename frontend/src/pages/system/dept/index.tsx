import { ToolbarButton } from '@/components/core/toolbar'
import FlatPage from '@/components/core/FlatPage'
import { AppTable } from '@/components/core/tables'
import { useDeptPage } from './hooks/useDeptPage'

function DeptManagePage() {
  const page = useDeptPage()

  return (
    <FlatPage
      {...page}
      table={
        <AppTable
          rowKey="id"
          className="system-manage-table"
          loading={page.loading}
          columns={page.columns}
          dataSource={page.tableData}
          showPagination={false}
          scroll={{ x: page.scrollX }}
          selectedRowKeys={page.selectedRowKeys}
          onSelectedRowKeysChange={page.setSelectedRowKeys}
          expandable={{
            expandedRowKeys: page.expandedRowKeys,
            onExpandedRowsChange: page.setExpandedRowKeys,
          }}
        />
      }
      toolbarMiddle={
        <ToolbarButton action="action" onClick={page.toggleExpand}>
          {page.isExpanded ? '收起' : '展开'}
        </ToolbarButton>
      }
    />
  )
}

export default DeptManagePage
