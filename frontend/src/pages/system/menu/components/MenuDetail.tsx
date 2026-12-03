import Tag from '@ntestercui/Tag'
import MenuRouteIcon from '@/components/common/MenuRouteIcon'
import { StatusTag, YesNoTag } from '@/components/core/StatusTag'
import {
  MENU_TYPE_LABELS,
  MenuClientEnum,
  MenuTypeEnum,
} from '@/constants/menuManage'

const typeColor: Record<number, 'warning' | 'secondary' | 'danger' | 'primary' | 'neutral'> = {
  [MenuTypeEnum.CATALOG]: 'warning',
  [MenuTypeEnum.MENU]: 'secondary',
  [MenuTypeEnum.BUTTON]: 'danger',
  [MenuTypeEnum.EXTLINK]: 'primary',
}

interface MenuDetailProps {
  data?: any
}

function MenuDetail({ data = {} }: MenuDetailProps) {
  const formatParams = () => {
    if (data.params == null) return '—'
    if (typeof data.params === 'object') return JSON.stringify(data.params)
    return String(data.params)
  }

  const items: Array<{ label: string; value: React.ReactNode; span?: 1 | 2 }> = [
    { label: '编号', value: data.id ?? '—' },
    { label: '菜单名称', value: data.name || '—' },
    {
      label: '菜单类型',
      value: (
        <Tag colors={typeColor[data.type] || 'neutral'} size="sm" bordered>
          {MENU_TYPE_LABELS[data.type] || '—'}
        </Tag>
      ),
    },
    {
      label: '终端',
      value:
        data.client === MenuClientEnum.PC ? (
          <Tag colors="primary" size="sm" bordered>
            PC
          </Tag>
        ) : data.client === MenuClientEnum.APP ? (
          <Tag colors="secondary" size="sm" bordered>
            APP
          </Tag>
        ) : (
          data.client || '—'
        ),
    },
    {
      label: '图标',
      value: data.icon ? (
        <span className="inline-flex items-center gap-2">
          <MenuRouteIcon icon={data.icon} />
          <span>{data.icon}</span>
        </span>
      ) : (
        '—'
      ),
    },
    { label: '排序', value: data.order ?? '—' },
    { label: '权限标识', value: data.permission || '—' },
    { label: '路由名称', value: data.route_name || '—' },
    { label: '路由路径', value: data.route_path || '—' },
    { label: '组件路径', value: data.component_path || '—' },
    { label: '重定向', value: data.redirect || '—' },
    { label: '父级编号', value: data.parent_id ?? '—' },
    { label: '父级菜单', value: data.parent_name || '—' },
    { label: '是否缓存', value: <YesNoTag value={!!data.keep_alive} /> },
    { label: '是否隐藏', value: <YesNoTag value={!!data.hidden} /> },
    { label: '显示根路由', value: <YesNoTag value={!!data.always_show} /> },
    { label: '菜单标题', value: data.title || '—' },
    { label: '路由参数', value: formatParams() },
    { label: '固定路由', value: <YesNoTag value={!!data.affix} /> },
    {
      label: '状态',
      value: <StatusTag value={data.status} />,
    },
    { label: '创建时间', value: data.created_time || '—' },
    { label: '更新时间', value: data.updated_time || '—' },
    { label: '描述', value: data.description || '—', span: 2 },
  ]

  return (
    <div className="menu-detail">
      {items.map((item) => (
        <div
          key={item.label}
          className={item.span === 2 ? 'menu-detail__cell menu-detail__cell--span-2' : 'menu-detail__cell'}
        >
          <div className="menu-detail__label">{item.label}</div>
          <div className="menu-detail__value">{item.value}</div>
        </div>
      ))}
    </div>
  )
}

export default MenuDetail
