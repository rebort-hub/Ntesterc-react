import DashboardRankList, { type DashboardRankItem } from '@/pages/dashboard/components/DashboardRankList'

interface DashboardLoginRegionProps {
  items: DashboardRankItem[]
}


function DashboardLoginRegion({ items }: DashboardLoginRegionProps) {
  const topSpots = items.slice(0, 5)

  return (
    <div className="dashboard-login-region">
      <div className="dashboard-login-region__map" aria-hidden>
        <svg viewBox="0 0 360 180" className="dashboard-login-region__svg">
          <defs>
            <radialGradient id="dash-map-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.45" />
              <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0" />
            </radialGradient>
          </defs>
          <ellipse cx="180" cy="95" rx="150" ry="68" fill="none" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1" />
          <ellipse cx="180" cy="95" rx="110" ry="50" fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="1" />
          <path
            d="M40 70c28-30 70-42 118-38 40 3 72 22 98 18 26-4 48 12 62 34-18 26-48 40-86 44-42 4-78-8-112-6-36 2-62 18-80 40-8-28-10-62 0-92z"
            fill="currentColor"
            fillOpacity="0.08"
            stroke="currentColor"
            strokeOpacity="0.22"
            strokeWidth="1"
          />
          {topSpots.map((_, i) => {
            const positions = [
              [248, 72],
              [95, 78],
              [280, 98],
              [160, 60],
              [210, 110],
            ]
            const [x, y] = positions[i] || [180, 90]
            return (
              <g key={i}>
                <circle cx={x} cy={y} r="14" fill="url(#dash-map-glow)" />
                <circle cx={x} cy={y} r="3.5" fill="var(--color-primary)" className="dashboard-login-region__pulse" />
              </g>
            )
          })}
        </svg>
      </div>
      <DashboardRankList items={items} className="dashboard-login-region__list" />
    </div>
  )
}

export default DashboardLoginRegion
