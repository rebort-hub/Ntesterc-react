import { useState } from 'react'
import { IconRobot, IconSend } from '@tabler/icons-react'
import { Button } from '@ntestercui/Button'
import Textarea from '@ntestercui/Textarea'
import Tag from '@ntestercui/Tag'

interface AppAiOrchestratePanelProps {
  projectId: number
  projectName?: string
}

const QUICK_PROMPTS = [
  '为登录页生成 Android 冒烟用例步骤',
  '补充启动应用、等待首页、点击「我的」Tab 的编排',
  '将失败步骤改写为更稳定的坐标与等待策略',
]

export function AppAiOrchestratePanel({ projectId, projectName }: AppAiOrchestratePanelProps) {
  const [message, setMessage] = useState('')

  return (
    <div className="app-ai-orchestrate content-card">
      <div className="app-ai-orchestrate__header">
        <div className="flex items-center gap-2">
          <IconRobot size={22} className="text-primary" />
          <div>
            <h3 className="text-base font-semibold">AI 编排</h3>
            <p className="text-description text-sm">
              项目：{projectName || `#${projectId}`} · 通过自然语言生成/优化 APP 用例步骤
            </p>
          </div>
        </div>
        <Tag size="sm" bordered colors="warning">Beta</Tag>
      </div>

      <div className="app-ai-orchestrate__quick">
        {QUICK_PROMPTS.map((item) => (
          <button
            key={item}
            type="button"
            className="app-ai-orchestrate__chip"
            onClick={() => setMessage(item)}
          >
            {item}
          </button>
        ))}
      </div>

      <Textarea
        rows={6}
        placeholder="描述你想测试的 APP 场景，例如：打开设置页，切换深色模式并截图…"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
      />

      <div className="flex items-center justify-between gap-3 pt-2">
        <span className="text-description text-xs">
          AI 编排将对接平台大模型与 APP 测试工具链，生成后可采纳到用例编排。
        </span>
        <Button size="sm" colors="primary" disabled={!message.trim()}>
          <IconSend size={16} />
          生成编排（即将提供）
        </Button>
      </div>
    </div>
  )
}
