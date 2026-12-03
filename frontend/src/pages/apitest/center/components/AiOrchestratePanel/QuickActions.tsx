import {
  IconBolt,
  IconBulb,
  IconFileText,
  IconFlask,
  IconGitBranch,
  IconPlus,
  IconRefresh,
  IconSend,
  IconShieldCheck,
} from '@tabler/icons-react'
import { Button } from '@ntestercui/Button'
import type { QuickPromptItem } from '@/api/apitest/aiOrchestration'
import toast from '@/utils/core/toast'
import {
  composeOrchestrationMessage,
  validateScopeForPrompt,
  type OrchestrationScope,
} from './orchestrationScope'

const ICON_MAP: Record<string, typeof IconBolt> = {
  'change-impact-analysis': IconGitBranch,
  'generate-test-cases': IconPlus,
  'api-functional-test': IconFlask,
  'run-smoke': IconBolt,
  'run-regression': IconRefresh,
  'contract-test': IconShieldCheck,
  'single-endpoint-debug': IconSend,
  'generate-report': IconFileText,
}

const BUTTON_COLORS: Record<string, 'primary' | 'secondary' | 'warning'> = {
  'change-impact-analysis': 'primary',
  'generate-test-cases': 'secondary',
  'api-functional-test': 'warning',
  'run-smoke': 'warning',
  'run-regression': 'primary',
  'contract-test': 'secondary',
  'single-endpoint-debug': 'primary',
  'generate-report': 'warning',
}

interface QuickActionsProps {
  prompts: QuickPromptItem[]
  projectName?: string
  scope: OrchestrationScope
  onSend: (apiText: string, options?: { displayText?: string; scopeLabel?: string | null }) => void
  disabled?: boolean
}

export function QuickActions({ prompts, projectName, scope, onSend, disabled }: QuickActionsProps) {
  const handleClick = (item: QuickPromptItem) => {
    if (disabled) return
    const err = validateScopeForPrompt(scope, item)
    if (err) {
      toast.warning(err)
      return
    }
    const composed = composeOrchestrationMessage(item.prompt, scope, projectName)
    onSend(composed.apiText, {
      displayText: composed.displayText,
      scopeLabel: composed.scopeLabel,
    })
  }

  return (
    <div className="api-orchestrate-quick">
      <div className="api-orchestrate-quick__label">
        <IconBulb size={14} />
        <span>快捷提示</span>
      </div>
      <div className="api-orchestrate-quick__actions">
        {prompts.map((item) => {
          const Icon = ICON_MAP[item.id] || IconBolt
          const colors = BUTTON_COLORS[item.id] || 'primary'
          return (
            <Button
              key={item.id}
              size="sm"
              variant="bordered"
              colors={colors}
              pill
              disabled={disabled}
              className="api-orchestrate-quick__btn"
              onClick={() => handleClick(item)}
            >
              <Icon size={14} />
              {item.label}
            </Button>
          )
        })}
      </div>
    </div>
  )
}
