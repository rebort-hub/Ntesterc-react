export interface NotificationChannelPayload {
  scope_type?: string
  project_id?: number | null
  name: string
  code?: string
  channel_type: string
  connection_config: Record<string, unknown>
  channel_status?: string
  is_default?: boolean
  remark?: string | null
}

export interface NotificationChannelType {
  type: string
  label: string
  category: string
}

export interface NotificationSendPayload {
  channel_id?: number
  channel_code?: string
  scope_type?: string
  project_id?: number | null
  title?: string
  content: string
  recipients?: string[]
  msg_type?: string
  source_module?: string
  source_ref?: string
}
