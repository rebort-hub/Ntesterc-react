import { useState } from 'react'
import { CollectionReportWorkbench } from './CollectionReportWorkbench'
import { FormalReportPanel } from './FormalReportPanel'
import { StudioSubTabs } from './studio'

export function ReportsPanel({
  projectId,
  reloadToken,
}: {
  projectId: number
  reloadToken: number
}) {
  const [reportView, setReportView] = useState<'collection' | 'formal'>('collection')

  return (
    <div className="api-report-page art-full-height">
      <StudioSubTabs
        className="api-report-view-tabs"
        tabClassName="api-report-view-tab"
        items={[
          { key: 'collection', label: '集合执行报告' },
          { key: 'formal', label: '批量正式报告' },
        ]}
        active={reportView}
        onChange={(key) => setReportView(key as 'collection' | 'formal')}
      />
      {reportView === 'formal' ? (
        <FormalReportPanel projectId={projectId} reloadToken={reloadToken} />
      ) : (
        <CollectionReportWorkbench projectId={projectId} reloadToken={reloadToken} />
      )}
    </div>
  )
}
