import type { ReactNode } from 'react'
import {
  IconArrowLeft,
  IconChevronLeft,
  IconChevronRight,
  IconCircleCheck,
  IconCopy,
  IconPencil,
  IconUserPlus,
  IconX,
} from '@tabler/icons-react'
import { Button } from '@ntestercui/Button'
import CommentPanel from '@/components/business/CommentPanel'
import RichHtml from '@/components/business/CommentPanel/RichHtml'
import { UserAvatarCell } from '../../hooks/useProjectLookups'
import {
  renderDefectSeverityTag,
  renderDefectStatusTag,
  renderPriorityTag,
} from '../../constants'

type Lookups = {
  getProjectName: (id?: number | string | null) => string
  getRequirementName: (id?: number | string | null) => string
  getTestCaseName: (id?: number | string | null) => string
  getIterationName: (id?: number | string | null) => string
  getVersionName: (id?: number | string | null) => string
  getUser: (id?: number | string | null) => { id: number; name: string; username: string; avatar?: string } | null
}

type Props = {
  detail: Record<string, any> | null
  loading?: boolean
  lookups: Lookups
  onBack: () => void
  onEdit: () => void
  onAssign: () => void
  onResolve: () => void
  onCloseBug: () => void
  onCopy: () => void
  onCreate: () => void
  hasPrev?: boolean
  hasNext?: boolean
  onPrev?: () => void
  onNext?: () => void
}

function formatDateTime(value?: string) {
  if (!value) return '-'
  const text = String(value).replace('T', ' ')
  const matched = text.match(/(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2})?)/)
  if (!matched) return text.slice(0, 19) || '-'
  return matched[2].length === 5 ? `${matched[1]} ${matched[2]}:00` : `${matched[1]} ${matched[2]}`
}

function MetaRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="defect-meta-row">
      <span className="defect-meta-label">{label}</span>
      <div className="defect-meta-value">{children || '-'}</div>
    </div>
  )
}

function hasRichContent(html?: string | null) {
  if (!html) return false
  if (/<(img|video|iframe)\b/i.test(html)) return true
  return Boolean(html.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim())
}

function RichBlock({ html }: { html?: string | null }) {
  if (!hasRichContent(html)) {
    return <div className="defect-detail-empty">暂无内容</div>
  }
  return <RichHtml html={html} className="defect-detail-rich" />
}

export default function DefectDetailView({
  detail,
  loading,
  lookups,
  onBack,
  onEdit,
  onAssign,
  onResolve,
  onCloseBug,
  onCopy,
  onCreate,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
}: Props) {
  if (loading || !detail) {
    return (
      <div className="defect-detail">
        <div className="defect-detail-loading">加载缺陷详情…</div>
      </div>
    )
  }

  const closed = detail.defect_status === 'closed'
  const resolved = detail.defect_status === 'fixed' || closed
  const ccIds: number[] = Array.isArray(detail.cc_ids) ? detail.cc_ids : []

  return (
    <div className="defect-detail">
      <header className="defect-detail-header">
        <div className="defect-detail-header__bar">
          <div className="defect-detail-header__nav">
            <Button type="button" size="sm" variant="light" onClick={onBack}>
              <IconArrowLeft size={16} />
              返回
            </Button>
            <Button type="button" size="sm" variant="light" colors="neutral" disabled={!hasPrev} onClick={onPrev}>
              <IconChevronLeft size={16} />
              上一个
            </Button>
            <Button type="button" size="sm" variant="light" colors="neutral" disabled={!hasNext} onClick={onNext}>
              下一个
              <IconChevronRight size={16} />
            </Button>
          </div>
          <Button type="button" size="sm" onClick={onCreate}>
            提 Bug
          </Button>
        </div>
        <div className="defect-detail-header__title">
          <span className="defect-detail-id">{detail.id}</span>
          <h1 className="defect-detail-title" title={detail.title}>
            {detail.title || '未命名缺陷'}
          </h1>
          <span className="defect-detail-tags">
            {renderDefectSeverityTag(detail.severity)}
            {renderDefectStatusTag(detail.defect_status)}
            {renderPriorityTag(detail.priority)}
          </span>
        </div>
      </header>

      <div className="defect-detail-body">
        <div className="defect-detail-main">
          <section className="defect-detail-card">
            <h2>重现步骤</h2>
            <RichBlock html={detail.steps_to_reproduce} />
          </section>

          {detail.resolution ? (
            <section className="defect-detail-card">
              <h2>解决方案</h2>
              <RichBlock html={detail.resolution} />
            </section>
          ) : null}

          {detail.description ? (
            <section className="defect-detail-card">
              <h2>备注</h2>
              <div className="defect-detail-plain">{detail.description}</div>
            </section>
          ) : null}

          <section className="defect-detail-card">
            <CommentPanel
              entityType="defect"
              entityId={Number(detail.id)}
              title="历史记录"
            />
          </section>

          <div className="defect-detail-actions">
            <Button type="button" size="sm" variant="light" colors="neutral" onClick={onBack}>
              返回
            </Button>
            <Button type="button" size="sm" variant="light" onClick={onAssign}>
              <IconUserPlus size={15} />
              指派
            </Button>
            <Button
              type="button"
              size="sm"
              variant="light"
              disabled={resolved}
              onClick={onResolve}
            >
              <IconCircleCheck size={15} />
              解决
            </Button>
            <Button
              type="button"
              size="sm"
              variant="light"
              colors="neutral"
              disabled={closed}
              onClick={onCloseBug}
            >
              <IconX size={15} />
              关闭
            </Button>
            <Button type="button" size="sm" variant="light" colors="neutral" onClick={onCopy}>
              <IconCopy size={15} />
              复制
            </Button>
            <Button type="button" size="sm" variant="light" onClick={onEdit}>
              <IconPencil size={15} />
              编辑
            </Button>
          </div>
        </div>

        <aside className="defect-detail-side">
          <section className="defect-detail-card">
            <h2>基本信息</h2>
            <MetaRow label="所属项目">{lookups.getProjectName(detail.project_id)}</MetaRow>
            <MetaRow label="所属需求">{lookups.getRequirementName(detail.requirement_id)}</MetaRow>
            <MetaRow label="关联用例">{lookups.getTestCaseName(detail.test_case_id)}</MetaRow>
            <MetaRow label="所属迭代">{lookups.getIterationName(detail.iteration_id)}</MetaRow>
            <MetaRow label="严重程度">{renderDefectSeverityTag(detail.severity)}</MetaRow>
            <MetaRow label="优先级">{renderPriorityTag(detail.priority)}</MetaRow>
            <MetaRow label="Bug状态">{renderDefectStatusTag(detail.defect_status)}</MetaRow>
            <MetaRow label="当前指派">
              <UserAvatarCell id={detail.assignee_id} user={lookups.getUser(detail.assignee_id)} />
            </MetaRow>
            <MetaRow label="抄送">
              {ccIds.length ? (
                <div className="flex flex-col gap-1">
                  {ccIds.map((id) => (
                    <UserAvatarCell key={id} id={id} user={lookups.getUser(id)} />
                  ))}
                </div>
              ) : (
                '-'
              )}
            </MetaRow>
            <MetaRow label="环境">{detail.environment || '-'}</MetaRow>
            <MetaRow label="编码">{detail.code || '-'}</MetaRow>
          </section>

          <section className="defect-detail-card">
            <h2>Bug 的一生</h2>
            <MetaRow label="由谁创建">
              <div className="defect-life-cell">
                <UserAvatarCell
                  id={detail.reporter_id || detail.created_id || detail.created_by?.id}
                  user={lookups.getUser(detail.reporter_id || detail.created_id || detail.created_by?.id)}
                />
                <span className="defect-life-time">{formatDateTime(detail.created_time)}</span>
              </div>
            </MetaRow>
            <MetaRow label="影响版本">{lookups.getVersionName(detail.found_version_id)}</MetaRow>
            <MetaRow label="修复版本">{lookups.getVersionName(detail.fixed_version_id)}</MetaRow>
            <MetaRow label="最后更新">{formatDateTime(detail.updated_time)}</MetaRow>
          </section>
        </aside>
      </div>
    </div>
  )
}
