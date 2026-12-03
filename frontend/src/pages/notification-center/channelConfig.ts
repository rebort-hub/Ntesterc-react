import type { NotificationChannelType } from '@/api/notification'

export type ChannelConfigField = {
  key: string
  label: string
  required?: boolean
  placeholder?: string
  type?: 'text' | 'password' | 'number' | 'textarea' | 'select'
  options?: { value: string; label: string }[]
}

export const CHANNEL_CONFIG_FIELDS: Record<string, ChannelConfigField[]> = {
  wecom_bot: [{ key: 'webhook_url', label: 'Webhook URL', required: true, type: 'textarea' }],
  dingtalk_bot: [
    { key: 'webhook_url', label: 'Webhook URL', required: true, type: 'textarea' },
    { key: 'secret', label: '加签 Secret', type: 'password' },
  ],
  dingtalk_app: [
    { key: 'app_key', label: 'AppKey', required: true },
    { key: 'app_secret', label: 'AppSecret', required: true, type: 'password' },
    { key: 'agent_id', label: 'AgentId', required: true },
    { key: 'default_user_ids', label: '默认接收人 user_id（逗号分隔）', type: 'textarea' },
  ],
  feishu_bot: [
    { key: 'webhook_url', label: 'Webhook URL', required: true, type: 'textarea' },
    { key: 'secret', label: '签名校验 Secret', type: 'password' },
  ],
  feishu_app: [
    { key: 'app_id', label: 'App ID', required: true },
    { key: 'app_secret', label: 'App Secret', required: true, type: 'password' },
    { key: 'receive_id', label: '默认 receive_id', required: true },
    {
      key: 'receive_id_type',
      label: 'receive_id 类型',
      type: 'select',
      options: [
        { value: 'user_id', label: 'user_id' },
        { value: 'open_id', label: 'open_id' },
        { value: 'union_id', label: 'union_id' },
        { value: 'email', label: 'email' },
        { value: 'chat_id', label: 'chat_id' },
      ],
    },
  ],
  telegram: [
    { key: 'bot_token', label: 'Bot Token', required: true, type: 'password' },
    { key: 'chat_id', label: '默认 Chat ID' },
  ],
  email: [
    { key: 'smtp_host', label: 'SMTP 主机', required: true },
    { key: 'smtp_port', label: 'SMTP 端口', type: 'number', placeholder: '465' },
    { key: 'username', label: '用户名' },
    { key: 'password', label: '密码', type: 'password' },
    { key: 'sender', label: '发件人地址', required: true },
    { key: 'default_recipients', label: '默认收件人（逗号分隔）', type: 'textarea' },
    {
      key: 'use_ssl',
      label: '使用 SSL',
      type: 'select',
      options: [
        { value: 'true', label: '是 (465)' },
        { value: 'false', label: '否' },
      ],
    },
  ],
}

export function channelTypeLabel(types: NotificationChannelType[], type: string) {
  return types.find((t) => t.type === type)?.label ?? type
}

export function parseListInput(raw: string): string[] {
  return raw
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
}

export function buildConnectionConfig(
  channelType: string,
  form: Record<string, string>,
): Record<string, unknown> {
  const fields = CHANNEL_CONFIG_FIELDS[channelType] ?? []
  const config: Record<string, unknown> = {}
  for (const field of fields) {
    const raw = (form[field.key] ?? '').trim()
    if (!raw) continue
    if (field.key === 'default_user_ids' || field.key === 'default_recipients') {
      config[field.key] = parseListInput(raw)
      continue
    }
    if (field.key === 'default_chat_ids') {
      config.default_chat_ids = parseListInput(raw)
      continue
    }
    if (field.key === 'smtp_port') {
      config.smtp_port = Number(raw) || 465
      continue
    }
    if (field.key === 'use_ssl') {
      config.use_ssl = raw === 'true'
      continue
    }
    config[field.key] = raw
  }
  return config
}

export function configToForm(
  channelType: string,
  config: Record<string, unknown>,
): Record<string, string> {
  const form: Record<string, string> = {}
  const fields = CHANNEL_CONFIG_FIELDS[channelType] ?? []
  for (const field of fields) {
    const val = config[field.key]
    if (val == null) {
      form[field.key] = ''
      continue
    }
    if (Array.isArray(val)) {
      form[field.key] = val.join(', ')
    } else if (typeof val === 'boolean') {
      form[field.key] = val ? 'true' : 'false'
    } else {
      form[field.key] = String(val)
    }
  }
  return form
}
