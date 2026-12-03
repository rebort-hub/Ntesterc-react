import { useEffect, useMemo, useState } from 'react'
import { Avatar } from '@ntestercui/Avatar'
import { useUserStore } from '@/store/useUserStore'
import { resolveUserAvatar } from '@/utils/modules/system/userAvatar'

const WEEKDAY_LABELS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']

function pad2(n: number) {
  return String(n).padStart(2, '0')
}

function formatClock(date: Date) {
  const y = date.getFullYear()
  const m = pad2(date.getMonth() + 1)
  const d = pad2(date.getDate())
  const h = pad2(date.getHours())
  const mi = pad2(date.getMinutes())
  const s = pad2(date.getSeconds())
  return `${y}-${m}-${d} ${h}:${mi}:${s} ${WEEKDAY_LABELS[date.getDay()]}`
}

function DashboardWelcomeCard() {
  const userInfo = useUserStore((s) => s.userInfo) as Record<string, any> | null
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const displayName = String(userInfo?.nickname || userInfo?.name || userInfo?.username || '用户')
  const companyOrDept = useMemo(() => {
    const dept = userInfo?.dept_name
    if (typeof dept === 'string' && dept) return dept
    if (dept && typeof dept === 'object' && 'name' in dept) return String(dept.name || '未分配部门')
    return String(userInfo?.dept?.name || '未分配部门')
  }, [userInfo])

  return (
    <div className="dashboard-welcome">
      <div className="dashboard-welcome__glow" aria-hidden />
      <div className="dashboard-welcome__shapes" aria-hidden>
        <span className="dashboard-welcome__shape dashboard-welcome__shape--a" />
        <span className="dashboard-welcome__shape dashboard-welcome__shape--b" />
        <span className="dashboard-welcome__shape dashboard-welcome__shape--c" />
      </div>
      <div className="dashboard-welcome__body">
        <h2 className="dashboard-welcome__title">
          欢迎回来，{displayName}
        </h2>
        <div className="dashboard-welcome__user">
          <Avatar
            size="md"
            src={resolveUserAvatar(userInfo?.avatar as string | undefined)}
            fallback={displayName.slice(0, 1)}
          />
          <div className="dashboard-welcome__meta">
            <span className="dashboard-welcome__meta-label">所属公司</span>
            <span className="dashboard-welcome__meta-value">{companyOrDept}</span>
            <span className="dashboard-welcome__meta-clock">{formatClock(now)}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default DashboardWelcomeCard
