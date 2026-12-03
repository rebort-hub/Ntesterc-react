import FlatPage from '@/components/core/FlatPage'
import toast from '@/utils/core/toast'
import DefectStatsBar from './components/DefectStatsBar'
import DefectAssignDialog from './components/DefectAssignDialog'
import DefectResolveDialog from './components/DefectResolveDialog'
import DefectDetailView from './components/DefectDetailView'
import { useProjectDefectPage } from './hooks/useProjectDefectPage'
import './defect-page.css'

function ProjectDefectPage() {
  const page = useProjectDefectPage()
  const viewing = !!page.viewId

  return (
    <div className="defect-page">
      {viewing ? (
        <DefectDetailView
          detail={page.viewDetail}
          loading={page.viewLoading}
          lookups={page.lookups}
          onBack={page.closeDetail}
          onCreate={page.onAdd}
          onEdit={page.openEditFromDetail}
          onAssign={() => page.viewDetail && page.setAssignRow(page.viewDetail)}
          onResolve={() => page.viewDetail && page.setResolveRow(page.viewDetail)}
          onCloseBug={() => page.viewDetail && page.handleClose(page.viewDetail)}
          onCopy={() => page.viewDetail && page.handleCopy(page.viewDetail)}
          hasPrev={!!page.viewPrev}
          hasNext={!!page.viewNext}
          onPrev={() => page.viewPrev && page.openDetail(page.viewPrev)}
          onNext={() => page.viewNext && page.openDetail(page.viewNext)}
        />
      ) : (
        <DefectStatsBar
          stats={page.stats}
          loading={page.statsLoading}
          activeKey={page.activeStatKey}
          onMetricClick={page.handleMetricClick}
          onCreate={page.onAdd}
          onImport={() => toast.info('批量导入能力即将开放')}
          onSettings={() => toast.info('缺陷设置能力即将开放')}
          onExport={() => toast.info('导出报表能力即将开放')}
          onRefresh={() => {
            void page.loadStats()
            void page.loadData?.()
          }}
        />
      )}

      <FlatPage {...page} hideList={viewing} />

      <DefectAssignDialog
        open={!!page.assignRow}
        title={
          page.assignRow
            ? `${page.assignRow.id ?? ''} ${page.assignRow.title || ''}`.trim()
            : '快捷指派'
        }
        submitting={page.assignSubmitting}
        defaultAssigneeId={page.assignRow?.assignee_id}
        defaultCcIds={page.assignRow?.cc_ids}
        currentStatus={page.assignRow?.defect_status}
        onOpenChange={(open) => {
          if (!open) page.setAssignRow(null)
        }}
        onConfirm={page.handleAssignConfirm}
      />

      <DefectResolveDialog
        open={!!page.resolveRow}
        title={
          page.resolveRow
            ? `解决：${page.resolveRow.id ?? ''} ${page.resolveRow.title || ''}`.trim()
            : '解决缺陷'
        }
        submitting={page.resolveSubmitting}
        projectId={page.resolveRow?.project_id}
        defaultFixedVersionId={page.resolveRow?.fixed_version_id}
        defaultAssigneeId={page.resolveRow?.reporter_id || page.resolveRow?.created_id}
        onOpenChange={(open) => {
          if (!open) page.setResolveRow(null)
        }}
        onConfirm={page.handleResolveConfirm}
      />
    </div>
  )
}

export default ProjectDefectPage
