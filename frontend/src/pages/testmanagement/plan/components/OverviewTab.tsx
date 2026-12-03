import { useMemo, useState } from 'react'
import { Avatar } from '@ntestercui/Avatar'
import { Button } from '@ntestercui/Button'
import Progress from '@ntestercui/Progress'
import Tag from '@ntestercui/Tag'
import { Tabs, TabsContent, TabsItem, TabsList } from '@ntestercui/Tabs'
import {
  IconArrowUp,
  IconLink,
  IconPlus,
  IconUpload,
} from '@tabler/icons-react'
import AppCard from '@/components/core/cards/AppCard'
import { AppTable } from '@/components/core/tables'
import LineChart from '@/components/core/charts/LineChart'
import RingChart from '@/components/core/charts/RingChart'
import { buildRowActions } from '@/utils/framework/tableHelpers'
import {
  ATTACHMENTS,
  BLOCKERS,
  DEFECT_TREND,
  EXEC_TREND,
  EXEC_TREND_DATES,
  MEMBERS,
  PLAN_DETAIL,
  PROGRESS,
  RELATED_INFO,
  RISKS,
  TASKS,
} from '../mock'

type TagColor = 'primary' | 'secondary' | 'warning' | 'danger' | 'neutral'

const TASK_STATUS_COLOR: Record<string, TagColor> = {
  进行中: 'primary',
  未开始: 'neutral',
  已完成: 'secondary',
  已阻塞: 'danger',
}

const LEVEL_COLOR: Record<string, TagColor> = {
  高: 'danger',
  中: 'warning',
  低: 'neutral',
}

const ATTACHMENT_ICON_CLASS: Record<string, string> = {
  pdf: 'plan-detail-attachment__icon--pdf',
  docx: 'plan-detail-attachment__icon--docx',
  xlsx: 'plan-detail-attachment__icon--xlsx',
  md: 'plan-detail-attachment__icon--md',
}

function CardTitle({ title, extra }: { title: string; extra?: React.ReactNode }) {
  return (
    <div className="plan-detail-card-extra">
      <span className="plan-detail-card-extra__title">{title}</span>
      {extra}
    </div>
  )
}

function OverviewTab() {
  const [riskTab, setRiskTab] = useState('risk')

  const taskColumns = useMemo(
    () => [
      { title: '任务名称', dataIndex: 'name', ellipsis: true },
      { title: '负责人', dataIndex: 'owner', width: 88 },
      { title: '开始时间', dataIndex: 'startDate', width: 110 },
      { title: '结束时间', dataIndex: 'endDate', width: 110 },
      { title: '用例数', dataIndex: 'caseCount', width: 72, align: 'center' as const },
      {
        title: '执行进度',
        dataIndex: 'progress',
        width: 140,
        render: (value: number) => <Progress value={value} size="sm" className="w-full" />,
      },
      {
        title: '状态',
        dataIndex: 'status',
        width: 88,
        render: (status: string) => (
          <Tag colors={TASK_STATUS_COLOR[status] ?? 'neutral'} size="sm" bordered>
            {status}
          </Tag>
        ),
      },
      {
        title: '操作',
        key: 'action',
        width: 140,
        fixed: 'right' as const,
        render: () =>
          buildRowActions({}, [
            { key: 'view', label: '查看' },
            { key: 'edit', label: '编辑' },
            { key: 'more', label: '更多' },
          ]),
      },
    ],
    [],
  )

  const renderRiskList = (items: typeof RISKS) =>
    items.map((item) => (
      <div key={item.id} className="plan-detail-risk-item">
        <div className="plan-detail-risk-item__title">
          <div className="flex flex-wrap items-center gap-2">
            <Tag colors={LEVEL_COLOR[item.level] ?? 'neutral'} size="sm" bordered>
              {item.level}
            </Tag>
            <span>{item.title}</span>
          </div>
        </div>
        <div className="plan-detail-risk-item__meta">
          提出人：{item.proposer} · {item.date}
        </div>
      </div>
    ))

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <AppCard title="计划概览" className="h-full">
          <p className="text-description mb-4 block text-sm leading-6">{PLAN_DETAIL.description}</p>
          <div className="plan-detail-stat-grid">
            <div className="plan-detail-stat-grid__item">
              <span className="plan-detail-stat-grid__label">测试类型</span>
              <span className="plan-detail-stat-grid__value">{PLAN_DETAIL.testTypes.join('、')}</span>
            </div>
            <div className="plan-detail-stat-grid__item">
              <span className="plan-detail-stat-grid__label">优先级</span>
              <span className="plan-detail-stat-grid__value">
                <span className="inline-flex items-center gap-1">
                  <IconArrowUp size={14} className="text-danger" />
                  {PLAN_DETAIL.priority}
                </span>
              </span>
            </div>
            <div className="plan-detail-stat-grid__item">
              <span className="plan-detail-stat-grid__label">计划状态</span>
              <span className="plan-detail-stat-grid__value">{PLAN_DETAIL.status}</span>
            </div>
            <div className="plan-detail-stat-grid__item">
              <span className="plan-detail-stat-grid__label">测试方式</span>
              <span className="plan-detail-stat-grid__value">{PLAN_DETAIL.testMethod}</span>
            </div>
            <div className="plan-detail-stat-grid__item">
              <span className="plan-detail-stat-grid__label">执行模式</span>
              <span className="plan-detail-stat-grid__value">{PLAN_DETAIL.execMode}</span>
            </div>
            <div className="plan-detail-stat-grid__item">
              <span className="plan-detail-stat-grid__label">风险等级</span>
              <span className="plan-detail-stat-grid__value">
                <Tag colors="warning" size="sm" bordered>
                  {PLAN_DETAIL.riskLevel}
                </Tag>
              </span>
            </div>
            <div className="plan-detail-stat-grid__item">
              <span className="plan-detail-stat-grid__label">关联需求</span>
              <span className="plan-detail-stat-grid__value">{PLAN_DETAIL.relatedRequirements} 个</span>
            </div>
            <div className="plan-detail-stat-grid__item">
              <span className="plan-detail-stat-grid__label">关联用例</span>
              <span className="plan-detail-stat-grid__value">{PLAN_DETAIL.relatedCases} 条</span>
            </div>
            <div className="plan-detail-stat-grid__item">
              <span className="plan-detail-stat-grid__label">关联缺陷</span>
              <span className="plan-detail-stat-grid__value">{PLAN_DETAIL.relatedDefects} 个</span>
            </div>
          </div>
        </AppCard>

        <AppCard title="整体进度" className="h-full">
          <div className="relative" style={{ height: 200 }}>
            <RingChart
              height="200px"
              data={PROGRESS.segments}
              colors={PROGRESS.segments.map((item) => item.color)}
              innerRadius="58%"
              outerRadius="78%"
            />
            <div className="plan-detail-progress-center">
              <span className="plan-detail-progress-center__percent">{PROGRESS.percent}%</span>
              <span className="plan-detail-progress-center__label">已完成</span>
            </div>
          </div>
          <div className="mb-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
            {PROGRESS.segments.map((item) => (
              <span key={item.name} className="inline-flex items-center gap-1">
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ background: item.color }}
                />
                {item.name} {item.value}%
              </span>
            ))}
          </div>
          <div className="plan-detail-progress-footer">
            <div>
              <div className="plan-detail-progress-footer__value">{PROGRESS.total}</div>
              <div className="plan-detail-progress-footer__label">总用例</div>
            </div>
            <div>
              <div className="plan-detail-progress-footer__value">{PROGRESS.completed}</div>
              <div className="plan-detail-progress-footer__label">已完成</div>
            </div>
            <div>
              <div className="plan-detail-progress-footer__value">{PROGRESS.remaining}</div>
              <div className="plan-detail-progress-footer__label">剩余</div>
            </div>
          </div>
        </AppCard>

        <AppCard
          title={
            <CardTitle
              title={`计划成员（${MEMBERS.length}）`}
              extra={
                <Button size="sm" variant="light" colors="primary">
                  <IconPlus size={16} />
                  添加成员
                </Button>
              }
            />
          }
          className="h-full"
        >
          {MEMBERS.map((member) => (
            <div key={member.id} className="plan-detail-member">
              <Avatar size="sm" fallback={member.name.slice(0, 1)} />
              <div className="plan-detail-member__info">
                <div className="plan-detail-member__name">{member.name}</div>
                <div className="plan-detail-member__role">{member.role}</div>
              </div>
              {member.role === '负责人' ? (
                <Tag colors="primary" size="sm" bordered>
                  负责人
                </Tag>
              ) : null}
            </div>
          ))}
        </AppCard>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <AppCard
            title={
              <CardTitle
                title="测试任务"
                extra={
                  <Button size="sm" variant="light" colors="primary">
                    <IconPlus size={16} />
                    新建任务
                  </Button>
                }
              />
            }
          >
            <AppTable
              rowKey="id"
              columns={taskColumns}
              dataSource={TASKS}
              pagination={false}
              scroll={{ x: 960 }}
            />
          </AppCard>
        </div>

        <AppCard title="风险与阻塞">
          <Tabs value={riskTab} onValueChange={setRiskTab}>
            <TabsList>
              <TabsItem value="risk">风险（{RISKS.length}）</TabsItem>
              <TabsItem value="blocker">阻塞（{BLOCKERS.length}）</TabsItem>
            </TabsList>
            <TabsContent value="risk">{renderRiskList(RISKS)}</TabsContent>
            <TabsContent value="blocker">{renderRiskList(BLOCKERS)}</TabsContent>
          </Tabs>
        </AppCard>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
        <AppCard title="用例执行趋势">
          <LineChart
            height="260px"
            xAxisData={EXEC_TREND_DATES}
            data={[
              { name: '通过', data: EXEC_TREND.passed },
              { name: '失败', data: EXEC_TREND.failed },
              { name: '阻塞', data: EXEC_TREND.blocked },
            ]}
            colors={['#52c41a', '#ff4d4f', '#faad14']}
            showLegend
            legendPosition="bottom"
          />
        </AppCard>

        <AppCard title="缺陷趋势">
          <LineChart
            height="260px"
            xAxisData={EXEC_TREND_DATES}
            data={[
              { name: '新增', data: DEFECT_TREND.new },
              { name: '关闭', data: DEFECT_TREND.closed },
            ]}
            colors={['#1677ff', '#52c41a']}
            showLegend
            legendPosition="bottom"
          />
        </AppCard>

        <AppCard title="相关信息">
          {RELATED_INFO.map((item) => (
            <div key={item.key} className="plan-detail-related-item">
              <div className="flex items-center gap-2">
                <IconLink size={16} className="text-primary" />
                <span>{item.label}</span>
                <span className="text-description">{item.count}</span>
              </div>
              <Button size="sm" variant="light" colors="primary">
                查看
              </Button>
            </div>
          ))}
        </AppCard>

        <AppCard
          title={
            <CardTitle
              title="附件"
              extra={
                <Button size="sm" variant="light" colors="primary">
                  <IconUpload size={16} />
                  上传附件
                </Button>
              }
            />
          }
        >
          {ATTACHMENTS.map((file) => (
            <div key={file.id} className="plan-detail-attachment">
              <span
                className={`plan-detail-attachment__icon ${ATTACHMENT_ICON_CLASS[file.type] || ''}`}
              >
                {file.type.toUpperCase()}
              </span>
              <div className="plan-detail-attachment__info">
                <div className="plan-detail-attachment__name">{file.name}</div>
                <div className="plan-detail-attachment__size">{file.size}</div>
              </div>
            </div>
          ))}
          <div className="mt-2 text-center">
            <Button size="sm" variant="light" colors="primary">
              查看全部
            </Button>
          </div>
        </AppCard>
      </div>
    </div>
  )
}

export default OverviewTab
