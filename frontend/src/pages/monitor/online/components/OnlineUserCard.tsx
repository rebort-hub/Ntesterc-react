import { Button } from '@ntestercui/Button'
import {
  IconBrowser,
  IconDeviceDesktop,
  IconMapPin,
  IconUser,
} from '@tabler/icons-react'

interface OnlineUserCardProps {
  row: Api.SystemModule.OnlineUser & { dept_name?: string }
  onKick: () => void
}

export function OnlineUserCard({ row, onKick }: OnlineUserCardProps) {
  const name = row.name || row.user_name || '-'
  return (
    <article className="online-user-card">
      <div className="online-user-card__head">
        <div className="online-user-card__avatar" aria-hidden>
          <IconUser size={18} />
        </div>
        <div className="online-user-card__identity">
          <h3 className="online-user-card__name">{name}</h3>
          <p className="online-user-card__dept">{row.dept_name || '未分配部门'}</p>
        </div>
        <Button size="sm" colors="danger" variant="light" onClick={onKick}>
          强退
        </Button>
      </div>

      <dl className="online-user-card__meta">
        <div>
          <dt>会话编号</dt>
          <dd className="online-mono">{row.session_id || '-'}</dd>
        </div>
        <div>
          <dt>
            <IconMapPin size={14} />
            登录地点
          </dt>
          <dd>{row.login_location || '未知'}</dd>
        </div>
        <div>
          <dt>
            <IconDeviceDesktop size={14} />
            登录主机
          </dt>
          <dd className="online-mono">{row.ipaddr || '-'}</dd>
        </div>
        <div>
          <dt>
            <IconBrowser size={14} />
            浏览器 / 系统
          </dt>
          <dd>
            {row.browser || '-'} · {row.os || '-'}
          </dd>
        </div>
        <div>
          <dt>登录时间</dt>
          <dd>{row.login_time || '-'}</dd>
        </div>
      </dl>
    </article>
  )
}
