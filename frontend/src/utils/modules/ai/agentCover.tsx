import {
  IconBook,
  IconBulb,
  IconCompass,
  IconDatabase,
  IconFileText,
  IconLayoutDashboard,
  IconLayoutGrid,
  IconMessage,
  IconRobot,
  IconWorld,
} from '@tabler/icons-react'
import type { ReactNode } from 'react'

export type AgentCoverConfig = {
  icon?: string
  color?: string
}

export const DEFAULT_AGENT_COVER_ICON = 'layout-grid'
export const DEFAULT_AGENT_COVER_COLOR = '#2563EB'

const ICON_MAP: Record<string, ReactNode> = {
  'layout-grid': <IconLayoutGrid size="1em" />,
  compass: <IconCompass size="1em" />,
  bot: <IconRobot size="1em" />,
  'message-square': <IconMessage size="1em" />,
  'file-text': <IconFileText size="1em" />,
  globe: <IconWorld size="1em" />,
  brain: <IconBulb size="1em" />,
  'book-open': <IconBook size="1em" />,
  'layout-dashboard': <IconLayoutDashboard size="1em" />,
  database: <IconDatabase size="1em" />,
}

export const AGENT_COVER_ICON_OPTIONS = [
  { id: 'layout-grid', label: '网格' },
  { id: 'compass', label: '导航' },
  { id: 'bot', label: '机器人' },
  { id: 'message-square', label: '对话' },
  { id: 'file-text', label: '文档' },
  { id: 'globe', label: '搜索' },
  { id: 'brain', label: '思考' },
  { id: 'book-open', label: '知识' },
  { id: 'layout-dashboard', label: '看板' },
  { id: 'database', label: '数据库' },
]

export const AGENT_COVER_COLOR_OPTIONS = [
  '#2563EB',
  '#0EA5E9',
  '#0F766E',
  '#10B981',
  '#D97706',
  '#F97316',
  '#DC2626',
  '#BE123C',
  '#A855F7',
  '#4338CA',
  '#475569',
]

export const parseAgentCover = (value?: string | AgentCoverConfig | null): AgentCoverConfig => {
  if (!value) return {}
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value)
      return typeof parsed === 'object' && parsed ? parsed : {}
    } catch {
      return {}
    }
  }
  return typeof value === 'object' ? value : {}
}

export const normalizeAgentCover = (value?: string | AgentCoverConfig | null) => {
  const parsed = parseAgentCover(value)
  return {
    icon: parsed.icon || DEFAULT_AGENT_COVER_ICON,
    color: parsed.color || DEFAULT_AGENT_COVER_COLOR,
  }
}

export const getAgentCoverIcon = (icon?: string): ReactNode => {
  const key = String(icon || DEFAULT_AGENT_COVER_ICON)
    .replace(/^lucide:/i, '')
    .toLowerCase()
  return ICON_MAP[key] || ICON_MAP[DEFAULT_AGENT_COVER_ICON]
}

export const stringifyAgentCover = (value: AgentCoverConfig) =>
  JSON.stringify({
    icon: value.icon || DEFAULT_AGENT_COVER_ICON,
    color: value.color || DEFAULT_AGENT_COVER_COLOR,
  })
