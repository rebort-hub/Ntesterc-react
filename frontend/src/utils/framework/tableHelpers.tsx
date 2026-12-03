import {
  IconArrowsMove,
  IconActivity,
  IconArrowBackUp,
  IconChartBar,
  IconCircleCheck,
  IconCircleX,
  IconCopy,
  IconDatabase,
  IconDeviceMobile,
  IconDots,
  IconDownload,
  IconEdit,
  IconEye,
  IconFileText,
  IconFlask,
  IconKey,
  IconListSearch,
  IconLogout,
  IconMessage,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlugOff,
  IconPlus,
  IconRefresh,
  IconRocket,
  IconSend,
  IconSettings,
  IconShieldLock,
  IconStar,
  IconStarOff,
  IconTrash,
  IconUserPlus,
  IconX,
} from '@tabler/icons-react'
import { StatusTag } from '@/components/core/StatusTag'
import { Button } from '@ntestercui/Button'
import { TableActionIcon, TableActions } from '@/components/business/TableActions'

export interface RowAction {
  key: string
  label: string
  icon?: React.ReactNode
  danger?: boolean
  disabled?: boolean
  colors?: 'primary' | 'danger' | 'secondary' | 'warning' | 'neutral'
  onClick?: (row: any) => void
}

const ACTION_ICON_BY_KEY: Record<string, React.ComponentType<{ size?: number | string }>> = {
  detail: IconEye,
  view: IconEye,
  look: IconEye,
  edit: IconEdit,
  delete: IconTrash,
  remove: IconTrash,
  add: IconPlus,
  create: IconPlus,
  execute: IconPlayerPlay,
  run: IconPlayerPlay,
  orchestrate: IconListSearch,
  orch: IconListSearch,
  use: IconDeviceMobile,
  cloud: IconDeviceMobile,
  remote: IconDeviceMobile,
  pause: IconPlayerPause,
  stop: IconPlayerPause,
  resume: IconPlayerPlay,
  publish: IconSend,
  revoke: IconArrowBackUp,
  chat: IconMessage,
  clone: IconCopy,
  copy: IconCopy,
  manage: IconSettings,
  perm: IconShieldLock,
  resetPwd: IconKey,
  data: IconDatabase,
  kick: IconLogout,
  forceLogout: IconLogout,
  parse: IconRefresh,
  refresh: IconRefresh,
  sync: IconRefresh,
  release: IconPlugOff,
  sample: IconActivity,
  start: IconPlayerPlay,
  launch: IconRocket,
  metrics: IconChartBar,
  summary: IconFileText,
  preview: IconEye,
  report: IconFileText,
  rerun: IconRefresh,
  retry: IconRefresh,
  close: IconX,
  test: IconFlask,
  check: IconFlask,
  clear: IconTrash,
  more: IconDots,
  keys: IconListSearch,
  download: IconDownload,
  move: IconArrowsMove,
  favorite: IconStar,
  unfavorite: IconStarOff,
  adopt: IconCircleCheck,
  reject: IconCircleX,
  assign: IconUserPlus,
  resolve: IconCircleCheck,
  closeBug: IconCircleX,
}

const ACTION_ICON_BY_LABEL: Record<string, React.ComponentType<{ size?: number | string }>> = {
  详情: IconEye,
  查看: IconEye,
  查看键: IconListSearch,
  编辑: IconEdit,
  删除: IconTrash,
  新增: IconPlus,
  新建: IconPlus,
  执行: IconPlayerPlay,
  编排: IconListSearch,
  进入编排: IconListSearch,
  云真机: IconDeviceMobile,
  暂停: IconPlayerPause,
  停止: IconPlayerPause,
  恢复: IconPlayerPlay,
  彻底删除: IconTrash,
  发布: IconSend,
  撤销: IconArrowBackUp,
  对话: IconMessage,
  复制: IconCopy,
  管理: IconSettings,
  分配权限: IconShieldLock,
  重置密码: IconKey,
  字典数据: IconDatabase,
  强退: IconLogout,
  解析: IconRefresh,
  刷新: IconRefresh,
  同步: IconRefresh,
  同步中: IconRefresh,
  释放: IconPlugOff,
  采样: IconActivity,
  开始: IconPlayerPlay,
  启动: IconRocket,
  指标: IconChartBar,
  摘要: IconFileText,
  预览: IconEye,
  查看报告: IconFileText,
  重新执行: IconRefresh,
  重试: IconRefresh,
  关闭: IconX,
  关闭BUG: IconCircleCheck,
  指派: IconUserPlus,
  快捷指派: IconUserPlus,
  快捷复制: IconCopy,
  测试: IconFlask,
  检测: IconFlask,
  清空: IconTrash,
  更多: IconDots,
  下载: IconDownload,
  移动: IconArrowsMove,
  收藏: IconStar,
  取消收藏: IconStarOff,
  采纳: IconCircleCheck,
  驳回: IconCircleX,
}

const ACTION_COLOR_BY_KEY: Record<string, NonNullable<RowAction['colors']>> = {
  detail: 'primary',
  view: 'primary',
  look: 'primary',
  keys: 'primary',
  chat: 'primary',
  clone: 'primary',
  copy: 'primary',
  edit: 'warning',
  delete: 'danger',
  remove: 'danger',
  clear: 'danger',
  kick: 'danger',
  forceLogout: 'danger',
  data: 'secondary',
  execute: 'secondary',
  run: 'secondary',
  orchestrate: 'primary',
  orch: 'primary',
  use: 'primary',
  cloud: 'primary',
  remote: 'primary',
  resume: 'secondary',
  publish: 'secondary',
  parse: 'secondary',
  refresh: 'secondary',
  sync: 'secondary',
  release: 'warning',
  sample: 'secondary',
  start: 'secondary',
  launch: 'secondary',
  metrics: 'primary',
  summary: 'primary',
  preview: 'primary',
  report: 'primary',
  rerun: 'secondary',
  retry: 'secondary',
  close: 'warning',
  test: 'secondary',
  check: 'secondary',
  add: 'secondary',
  create: 'secondary',
  pause: 'warning',
  stop: 'warning',
  manage: 'warning',
  perm: 'warning',
  resetPwd: 'warning',
  more: 'neutral',
  download: 'secondary',
  move: 'warning',
  favorite: 'warning',
  unfavorite: 'neutral',
  adopt: 'primary',
  reject: 'danger',
}

const ACTION_COLOR_BY_LABEL: Record<string, NonNullable<RowAction['colors']>> = {
  详情: 'primary',
  查看: 'primary',
  查看键: 'primary',
  对话: 'primary',
  复制: 'primary',
  编辑: 'warning',
  删除: 'danger',
  清空: 'danger',
  强退: 'danger',
  字典数据: 'secondary',
  执行: 'secondary',
  编排: 'primary',
  恢复: 'secondary',
  发布: 'secondary',
  撤销: 'warning',
  解析: 'secondary',
  刷新: 'secondary',
  同步: 'secondary',
  同步中: 'secondary',
  释放: 'warning',
  采样: 'secondary',
  开始: 'secondary',
  启动: 'secondary',
  指标: 'primary',
  摘要: 'primary',
  预览: 'primary',
  查看报告: 'primary',
  重新执行: 'secondary',
  重试: 'secondary',
  关闭: 'warning',
  测试: 'secondary',
  检测: 'secondary',
  新增: 'secondary',
  新建: 'secondary',
  暂停: 'warning',
  停止: 'warning',
  管理: 'warning',
  分配权限: 'warning',
  重置密码: 'warning',
  更多: 'neutral',
  下载: 'secondary',
  移动: 'warning',
  收藏: 'warning',
  取消收藏: 'neutral',
  彻底删除: 'danger',
  采纳: 'primary',
  驳回: 'danger',
}

function resolveActionColor(action: RowAction): NonNullable<RowAction['colors']> {
  if (action.colors) return action.colors
  if (action.danger) return 'danger'
  return ACTION_COLOR_BY_KEY[action.key] ?? ACTION_COLOR_BY_LABEL[action.label] ?? 'primary'
}

function resolveActionIcon(action: RowAction) {
  if (action.icon !== undefined && action.icon !== null) {
    if (typeof action.icon === 'string') {
      const Icon = ACTION_ICON_BY_LABEL[action.icon] || ACTION_ICON_BY_KEY[action.icon]
      return Icon ? <Icon size={16} /> : null
    }
    return action.icon
  }
  const Icon = ACTION_ICON_BY_KEY[action.key] || ACTION_ICON_BY_LABEL[action.label]
  return Icon ? <Icon size={16} /> : null
}

export function RowActions({ actions, row }: { actions: RowAction[]; row?: any }) {
  return (
    <TableActions className="system-table-op-cell justify-center">
      {actions.map((item) => {
        const icon = resolveActionIcon(item)
        return (
          <TableActionIcon
            key={item.key}
            label={item.label}
            icon={icon ?? item.label.slice(0, 1)}
            colors={resolveActionColor(item)}
            disabled={item.disabled}
            onClick={() => item.onClick?.(row)}
          />
        )
      })}
    </TableActions>
  )
}

export function TextRowActions({
  actions,
  row,
}: {
  actions: RowAction[]
  row?: any
}) {
  return (
    <TableActions className="system-table-op-cell justify-center flex-wrap gap-1">
      {actions.map((item) => (
        <Button
          key={item.key}
          size="sm"
          variant="light"
          colors={item.danger ? 'danger' : resolveActionColor(item)}
          disabled={item.disabled}
          onClick={() => item.onClick?.(row)}
        >
          {item.label}
        </Button>
      ))}
    </TableActions>
  )
}

export function buildRowActions(row: any, actions: RowAction[] = [], variant: 'icon' | 'text' = 'icon') {
  if (variant === 'text') {
    return <TextRowActions actions={actions} row={row} />
  }
  return <RowActions actions={actions} row={row} />
}

export function renderStatusTag(value: any) {
  return <StatusTag value={value} />
}

export function buildIndexColumn(pagination?: { current?: number; pageSize?: number }) {
  const current = Number(pagination?.current) || 1
  const pageSize = Number(pagination?.pageSize) || 10
  return {
    title: '序号',
    key: '__index__',
    width: 56,
    align: 'center' as const,
    columnSetting: false,
    render: (_: any, __: any, index: number) => (current - 1) * pageSize + index + 1,
  }
}

export function buildOpColumn(width = 200) {
  return {
    title: '操作',
    key: 'operation',
    fixed: 'right' as const,
    align: 'center' as const,
    width,
    ellipsis: false,
    columnSetting: false,
    className: 'system-table-op-cell app-table-op-cell',
  }
}
