import { normalizeAgentCover, getAgentCoverIcon } from '@/utils/modules/ai/agentCover'

interface AgentCoverBadgeProps {
  cover?: string | null
  size?: number
  className?: string
}

function AgentCoverBadge({ cover, size = 40, className = 'agent-cover-badge' }: AgentCoverBadgeProps) {
  const normalized = normalizeAgentCover(cover)
  return (
    <div
      className={className}
      style={{
        backgroundColor: normalized.color,
        width: size,
        height: size,
        fontSize: Math.round(size * 0.45),
      }}
    >
      {getAgentCoverIcon(normalized.icon)}
    </div>
  )
}

export default AgentCoverBadge
