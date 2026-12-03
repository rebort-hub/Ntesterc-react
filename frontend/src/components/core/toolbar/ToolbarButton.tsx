import { Button, type ButtonVariants } from '@ntestercui/Button'
import { cn } from '@/lib/utils'

/** 工具栏按钮语义*/
export type ToolbarButtonAction =
  | 'create'
  | 'delete'
  | 'enable'
  | 'disable'
  | 'action'
  | 'template'
  | 'import'
  | 'export'
  | 'settings'
  | 'refresh'
  | 'reset'
  | 'cancel'
  | 'neutral'

type ToolbarStyle = {
  variant: NonNullable<ButtonVariants['variant']>
  colors: NonNullable<ButtonVariants['colors']>
}

export const TOOLBAR_BUTTON_STYLES: Record<ToolbarButtonAction, ToolbarStyle> = {
  /** 新增：实心主色 */
  create: { variant: 'solid', colors: 'primary' },
  /** 删除：描边危险色 */
  delete: { variant: 'bordered', colors: 'danger' },
  /** 批量启用：描边次要色（绿） */
  enable: { variant: 'bordered', colors: 'secondary' },
  /** 批量停用：描边警告色（橙） */
  disable: { variant: 'bordered', colors: 'warning' },
  /** 常规操作：展开等 */
  action: { variant: 'bordered', colors: 'primary' },
  /** 下载模板：描边次要色（绿） */
  template: { variant: 'bordered', colors: 'secondary' },
  /** 导入上传：描边警告色（橙） */
  import: { variant: 'bordered', colors: 'warning' },
  /** 导出：描边主色（蓝） */
  export: { variant: 'bordered', colors: 'primary' },
  /** 设置 */
  settings: { variant: 'bordered', colors: 'primary' },
  /** 刷新 */
  refresh: { variant: 'bordered', colors: 'primary' },
  /** 重置筛选 */
  reset: { variant: 'bordered', colors: 'primary' },
  /** 取消 / 关闭 */
  cancel: { variant: 'bordered', colors: 'primary' },
  /** 低优先级操作（与 action 一致，避免灰色） */
  neutral: { variant: 'bordered', colors: 'primary' },
}

export function resolveToolbarButtonAction(key?: string): ToolbarButtonAction {
  if (key === 'enable') return 'enable'
  if (key === 'disable') return 'disable'
  if (key === 'delete') return 'delete'
  if (key === 'template') return 'template'
  if (key === 'import') return 'import'
  if (key === 'export') return 'export'
  return 'action'
}

type ToolbarButtonProps = React.ComponentProps<typeof Button> & {
  action?: ToolbarButtonAction
}

/** 列表/卡片页工具栏标准按钮 */
export function ToolbarButton({ action = 'action', className, size = 'sm', ...props }: ToolbarButtonProps) {
  const style = TOOLBAR_BUTTON_STYLES[action]
  return (
    <Button
      size={size}
      variant={style.variant}
      colors={style.colors}
      className={cn('gap-1.5', className)}
      {...props}
    />
  )
}

type ToolbarFilterButtonProps = React.ComponentProps<typeof Button> & {
  active?: boolean
}

/** 分类筛选、视图切换等轻量按钮 */
export function ToolbarFilterButton({
  active = false,
  className,
  size = 'sm',
  variant,
  colors,
  ...props
}: ToolbarFilterButtonProps) {
  return (
    <Button
      size={size}
      variant={variant ?? 'light'}
      colors={colors ?? 'primary'}
      className={cn(active && 'state-tint-primary font-medium', className)}
      {...props}
    />
  )
}
