import { DropdownMenu } from 'radix-ui'
import Tag from '@ntestercui/Tag'
import { Button } from '@ntestercui/Button'
import {
  IconCopy,
  IconDots,
  IconEdit,
  IconFileText,
} from '@tabler/icons-react'
import AppCard from '@/components/core/cards/AppCard'
import { PLAN_DETAIL } from '../mock'

const META_ITEMS = [
  { label: '计划编号', value: PLAN_DETAIL.id },
  { label: '项目', value: PLAN_DETAIL.project },
  { label: '创建人', value: PLAN_DETAIL.creator },
  { label: '负责人', value: PLAN_DETAIL.owner },
  { label: '创建时间', value: PLAN_DETAIL.createdAt },
  { label: '开始时间', value: PLAN_DETAIL.startDate },
  { label: '结束时间', value: PLAN_DETAIL.endDate },
]

function PlanDetailHeader() {
  return (
    <AppCard className="plan-detail-header">
      <div className="plan-detail-header__top">
        <div className="plan-detail-header__title-row">
          <span className="plan-detail-header__icon">
            <IconFileText size={20} />
          </span>
          <h4 className="plan-detail-header__title">{PLAN_DETAIL.title}</h4>
          <Tag colors="primary" size="sm" bordered>
            {PLAN_DETAIL.status}
          </Tag>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="light">
            <IconEdit size={16} />
            编辑
          </Button>
          <Button size="sm" variant="light">
            <IconCopy size={16} />
            复制
          </Button>
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <Button size="sm" variant="light">
                <IconDots size={16} />
                更多
              </Button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content sideOffset={8} align="end" className="dropdown-menu--content">
                <DropdownMenu.Item className="dropdown-menu--item">归档计划</DropdownMenu.Item>
                <DropdownMenu.Item className="dropdown-menu--item">导出报告</DropdownMenu.Item>
                <DropdownMenu.Separator className="bg-line my-1 h-px" />
                <DropdownMenu.Item className="dropdown-menu--item text-danger">删除计划</DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
      </div>

      <div className="plan-detail-header__meta">
        {META_ITEMS.map((item) => (
          <span key={item.label} className="plan-detail-header__meta-item">
            <span className="text-description">{item.label}：</span>
            <strong>{item.value}</strong>
          </span>
        ))}
      </div>
    </AppCard>
  )
}

export default PlanDetailHeader
