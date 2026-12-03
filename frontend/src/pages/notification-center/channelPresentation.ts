import {
  IconBrandTelegram,
  IconBrandWechat,
  IconMail,
  IconMessageCircle,
  IconWebhook,
} from '@tabler/icons-react'
import type { ComponentType } from 'react'

export interface ChannelPresentation {
  icon: ComponentType<{ size?: number; stroke?: number; className?: string }>
  description: string
  accent: string
}

const DEFAULT_PRESENTATION: ChannelPresentation = {
  icon: IconWebhook,
  description: '通过 Webhook 或 API 推送通知消息',
  accent: '#6366f1',
}

export const CHANNEL_PRESENTATION: Record<string, ChannelPresentation> = {
  wecom_bot: {
    icon: IconBrandWechat,
    description: '通过企业微信机器人发送通知到指定群聊',
    accent: '#07c160',
  },
  dingtalk_bot: {
    icon: IconMessageCircle,
    description: '通过钉钉群机器人发送通知到指定群聊',
    accent: '#1677ff',
  },
  dingtalk_app: {
    icon: IconMessageCircle,
    description: '通过钉钉企业应用发送工作通知',
    accent: '#1677ff',
  },
  feishu_bot: {
    icon: IconMessageCircle,
    description: '通过飞书群机器人发送通知到指定群聊',
    accent: '#3370ff',
  },
  feishu_app: {
    icon: IconMessageCircle,
    description: '通过飞书企业应用发送消息通知',
    accent: '#3370ff',
  },
  telegram: {
    icon: IconBrandTelegram,
    description: '通过 Telegram Bot 发送通知消息',
    accent: '#229ed9',
  },
  email: {
    icon: IconMail,
    description: '通过邮件发送通知到指定邮箱',
    accent: '#f59e0b',
  },
}

export function getChannelPresentation(channelType: string): ChannelPresentation {
  return CHANNEL_PRESENTATION[channelType] ?? DEFAULT_PRESENTATION
}
