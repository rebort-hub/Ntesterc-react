import {
  IconBolt,
  IconBrowser,
  IconBulb,
  IconFileCode,
  IconPencil,
  IconSearch,
  IconTool,
} from '@tabler/icons-react'
import { Button } from '@ntestercui/Button'
import type { UiQuickPromptItem } from '@/api/uitest/aiOrchestration'

const ICON_MAP: Record<string, typeof IconBolt> = {
  'explore-page': IconBrowser,
  'generate-login-test': IconBolt,
  'generate-search-test': IconSearch,
  'generate-crud-test': IconPencil,
  'generate-flow-case': IconFileCode,
  'heal-failed-test': IconTool,
}

interface QuickActionsProps {
  prompts: UiQuickPromptItem[]
  onSend: (text: string) => void
  disabled?: boolean
}

export function QuickActions({ prompts, onSend, disabled }: QuickActionsProps) {
  return (
    <div className="api-orchestrate-quick">
      <div className="api-orchestrate-quick__label">
        <IconBulb size={14} />
        <span>快捷提示</span>
      </div>
      <div className="api-orchestrate-quick__actions">
        {prompts.map((item) => {
          const Icon = ICON_MAP[item.id] || IconBolt
          return (
            <Button
              key={item.id}
              size="sm"
              variant="bordered"
              colors="primary"
              pill
              disabled={disabled}
              className="api-orchestrate-quick__btn"
              onClick={() => onSend(item.prompt)}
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
