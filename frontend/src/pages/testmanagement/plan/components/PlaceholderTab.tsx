import Empty from '@ntestercui/Empty'
import AppCard from '@/components/core/cards/AppCard'

interface PlaceholderTabProps {
  title: string
}

function PlaceholderTab({ title }: PlaceholderTabProps) {
  return (
    <AppCard>
      <div className="plan-detail-placeholder">
        <Empty description={`${title}模块开发中（Mock 占位）`} />
      </div>
    </AppCard>
  )
}

export default PlaceholderTab
