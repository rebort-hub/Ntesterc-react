import { IconX } from '@tabler/icons-react'
import { Button } from '@ntestercui/Button'
import Tag from '@ntestercui/Tag'
import { Drawer, DrawerClose } from '@/components/ntestercui/Drawer'
import type { CaseGenerationDraft } from '@/api/case-generation/types'
import { DRAFT_CATEGORY_META, DRAFT_STATUS_META, formatTagLabel } from '../constants'

interface CaseGenerationDraftDrawerProps {
  open: boolean
  draft: CaseGenerationDraft | null
  adoptTargetLabel: string
  onOpenChange: (open: boolean) => void
  onAdopt?: (id: number) => void
  onReject?: (id: number) => void
}

export default function CaseGenerationDraftDrawer({
  open,
  draft,
  adoptTargetLabel,
  onOpenChange,
  onAdopt,
  onReject,
}: CaseGenerationDraftDrawerProps) {
  const statusMeta = draft ? DRAFT_STATUS_META[draft.draft_status] ?? DRAFT_STATUS_META.pending : null
  const categoryMeta = draft ? DRAFT_CATEGORY_META[draft.category] : null
  const isPending = draft?.draft_status === 'pending'
  const automationSteps = draft?.content?.automation_steps ?? []
  const isAutomationDraft = draft?.content?.generation_mode === 'automation' && automationSteps.length > 0

  return (
    <Drawer open={open} onOpenChange={onOpenChange} placement="right" width="520px" className="case-generation-draft-drawer">
      <div className="case-generation-draft-drawer__head">
        <div>
          <h3 className="case-generation-draft-drawer__title">{draft?.title || '用例详情'}</h3>
          {draft?.code_suggestion ? (
            <p className="case-generation-draft-drawer__code">{draft.code_suggestion}</p>
          ) : null}
        </div>
        <DrawerClose>
          <Button size="sm" variant="light" colors="neutral" aria-label="关闭">
            <IconX size={16} />
          </Button>
        </DrawerClose>
      </div>

      {draft ? (
        <div className="case-generation-draft-drawer__body">
          <div className="case-generation-draft-drawer__meta">
            <Tag size="sm" bordered colors={draft.priority === 'P0' ? 'danger' : draft.priority === 'P1' ? 'warning' : 'primary'}>
              {draft.priority}
            </Tag>
            {categoryMeta ? (
              <Tag size="sm" bordered colors={categoryMeta.colors}>
                {categoryMeta.label}
              </Tag>
            ) : null}
            {statusMeta ? (
              <Tag size="sm" bordered colors={statusMeta.colors}>
                {statusMeta.label}
              </Tag>
            ) : null}
          </div>

          {draft.preconditions?.length ? (
            <section className="case-generation-draft-drawer__section">
              <h4>前置条件</h4>
              <ul>
                {draft.preconditions.map((item, index) => (
                  <li key={`${item}-${index}`}>{item}</li>
                ))}
              </ul>
            </section>
          ) : null}

          {isAutomationDraft ? (
            <section className="case-generation-draft-drawer__section">
              <h4>自动化步骤 ({automationSteps.length})</h4>
              <ol className="case-generation-draft-drawer__steps">
                {automationSteps.map((step, index) => {
                  const action = String(step.action ?? step.name ?? `步骤 ${index + 1}`)
                  const detail =
                    step.url ??
                    step.path ??
                    (typeof step.selector === 'object'
                      ? JSON.stringify(step.selector)
                      : step.selector ?? step.locator ?? step.value)
                  return (
                    <li key={`auto-${index}`}>
                      <div className="case-generation-draft-drawer__step-action">{action}</div>
                      {detail ? <div className="case-generation-draft-drawer__step-data">{String(detail)}</div> : null}
                    </li>
                  )
                })}
              </ol>
            </section>
          ) : null}

          <section className="case-generation-draft-drawer__section">
            <h4>{isAutomationDraft ? '步骤说明' : '测试步骤'}</h4>
            {draft.steps?.length ? (
              <ol className="case-generation-draft-drawer__steps">
                {draft.steps.map((step, index) => (
                  <li key={`${step.step_number ?? index}-${index}`}>
                    <div className="case-generation-draft-drawer__step-action">{step.action || '-'}</div>
                    {step.test_data ? <div className="case-generation-draft-drawer__step-data">数据：{step.test_data}</div> : null}
                    {step.expected_result ? (
                      <div className="case-generation-draft-drawer__step-expected">预期：{step.expected_result}</div>
                    ) : null}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="case-generation-draft-drawer__empty">暂无步骤</p>
            )}
          </section>

          {draft.expected_result ? (
            <section className="case-generation-draft-drawer__section">
              <h4>整体预期</h4>
              <p className="case-generation-draft-drawer__text">{draft.expected_result}</p>
            </section>
          ) : null}

          {draft.tags?.length ? (
            <section className="case-generation-draft-drawer__section">
              <h4>标签</h4>
              <div className="case-generation-draft-drawer__tags">
                {draft.tags.map((tag) => {
                  const label = formatTagLabel(tag)
                  return (
                    <Tag key={tag} size="sm" bordered colors="neutral" title={label !== tag ? tag : undefined}>
                      {label}
                    </Tag>
                  )
                })}
              </div>
            </section>
          ) : null}

          {isPending ? (
            <div className="case-generation-draft-drawer__actions">
              <Button size="sm" onClick={() => onAdopt?.(draft.id)}>
                采纳到{adoptTargetLabel}
              </Button>
              <Button size="sm" variant="bordered" colors="danger" onClick={() => onReject?.(draft.id)}>
                驳回
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </Drawer>
  )
}
