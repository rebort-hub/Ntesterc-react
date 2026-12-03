import { useCallback, useEffect, useMemo, useState } from 'react'
import dayjs from 'dayjs'
import { getPersonalTokenOverviewApi, listMyAiAgentApi } from '@/api/ai/agent'
import { listLogApi } from '@/api/system/log'
import { listProjectApi, listProjectTaskApi } from '@/api/project'
import { getCurrentUserInfoApi } from '@/api/system/user'
import { getMyPreferenceApi } from '@/api/ex/userPreference'
import { GENDER_OPTIONS } from '@/constants/systemManage'
import { labelOf } from '@/pages/project/constants'

export const PROFILE_NOTIFICATION_PREF_KEY = 'profile_notification'

export type ProfileUser = Api.SystemModule.CurrentUserProfile & {
  gitee_login?: string | null
  github_login?: string | null
  wx_login?: string | null
  qq_login?: string | null
}

export type ProfileStats = {
  projectCount: number
  doneTaskCount: number
  totalChats: number
  totalTokens: number
  agentCount: number
}

export type ProfileActivityKind = 'login' | 'chat' | 'knowledge' | 'agent' | 'export' | 'edit' | 'other'

export type ProfileActivity = {
  id: string
  title: string
  detail?: string
  time: string
  kind: ProfileActivityKind
}

export type ProfileLoginLocation = {
  id: string
  location: string
  time: string
  ip?: string
}

export type NotificationPrefs = {
  app: boolean
  email: boolean
  update: boolean
}

const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  app: true,
  email: true,
  update: false,
}

export function maskMobile(mobile?: string | null) {
  if (!mobile) return '未绑定'
  if (mobile.length < 7) return mobile
  return `${mobile.slice(0, 3)}****${mobile.slice(-4)}`
}

export function maskEmail(email?: string | null) {
  if (!email) return '未绑定'
  const [name, domain] = email.split('@')
  if (!domain) return email
  const visible = name.length <= 2 ? `${name[0] || ''}*` : `${name.slice(0, 2)}***`
  return `${visible}@${domain}`
}

export function formatProfileDate(value?: string | null) {
  if (!value) return '-'
  return dayjs(value).format('YYYY-MM-DD')
}

export function formatActivityTime(value?: string | null) {
  if (!value) return ''
  const date = dayjs(value)
  const now = dayjs()
  if (date.isSame(now, 'day')) return `今天 ${date.format('HH:mm')}`
  if (date.isSame(now.subtract(1, 'day'), 'day')) return `昨天 ${date.format('HH:mm')}`
  return date.format('YYYY-MM-DD HH:mm')
}

export function genderLabel(gender?: string | null) {
  return (
    labelOf(
      GENDER_OPTIONS.map((o) => ({ label: o.label, value: String(o.value) })),
      gender || '0',
    ) || '未知'
  )
}

function resolveActivityKind(text: string): ProfileActivityKind {
  const t = text.toLowerCase()
  if (t.includes('login') || t.includes('登录')) return 'login'
  if (t.includes('chat') || t.includes('对话') || t.includes('会话')) return 'chat'
  if (t.includes('knowledge') || t.includes('知识库') || t.includes('文档')) return 'knowledge'
  if (t.includes('agent') || t.includes('智能体')) return 'agent'
  if (t.includes('export') || t.includes('导出')) return 'export'
  if (t.includes('update') || t.includes('编辑') || t.includes('修改') || t.includes('资料')) return 'edit'
  return 'other'
}

function buildFallbackActivities(user: ProfileUser): ProfileActivity[] {
  const items: ProfileActivity[] = []
  if (user.last_login) {
    items.push({
      id: 'last-login',
      title: '登录系统',
      detail: '账号登录成功',
      time: formatActivityTime(user.last_login),
      kind: 'login',
    })
  }
  if (user.updated_time && user.updated_time !== user.created_time) {
    items.push({
      id: 'profile-updated',
      title: '更新个人资料',
      detail: '修改了基本信息',
      time: formatActivityTime(user.updated_time),
      kind: 'edit',
    })
  }
  if (user.created_time) {
    items.push({
      id: 'joined',
      title: '账号创建',
      detail: '加入平台',
      time: formatActivityTime(user.created_time),
      kind: 'other',
    })
  }
  return items
}

function pickLoginLocation(records: Array<{ login_location?: string | null }>) {
  for (const item of records) {
    const location = String(item.login_location || '').trim()
    if (location) return location
  }
  return ''
}


function isUserLoginLog(
  item: {
    created_id?: number | null
    request_payload?: string | null
    response_json?: string | null
    description?: string | null
  },
  userId: number,
  username?: string | null,
) {
  if (Number(item.created_id) === Number(userId)) return true
  const name = String(username || '').trim()
  if (!name) return false
  const hay = `${item.request_payload || ''} ${item.response_json || ''} ${item.description || ''}`
  return hay.includes(name)
}

export function useProfilePage() {
  const [loading, setLoading] = useState(true)
  const [profile, setProfile] = useState<ProfileUser | null>(null)
  const [stats, setStats] = useState<ProfileStats>({
    projectCount: 0,
    doneTaskCount: 0,
    totalChats: 0,
    totalTokens: 0,
    agentCount: 0,
  })
  const [activities, setActivities] = useState<ProfileActivity[]>([])
  const [loginLocations, setLoginLocations] = useState<ProfileLoginLocation[]>([])
  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPrefs>(DEFAULT_NOTIFICATION_PREFS)
  const [loginLocation, setLoginLocation] = useState('-')

  const loadProfile = useCallback(async () => {
    setLoading(true)
    try {
      const info = (await getCurrentUserInfoApi()) as ProfileUser
      setProfile(info)

      const userId = info.id
      const requests = [
        listProjectApi({ owner_id: userId, page_size: 1, current: 1 }).catch(() => ({ total: 0 })),
        listProjectTaskApi({ assignee_id: userId, task_status: 'done', page_size: 1, current: 1 }).catch(() => ({
          total: 0,
        })),
        listMyAiAgentApi({ page_size: 1, current: 1 }).catch(() => ({ total: 0 })),
        getPersonalTokenOverviewApi().catch(() => null),
        listLogApi({ created_id: userId, page_size: 8, current: 1 }).catch(() => null),
        // 登录日志 created_id 通常为空，不能按 created_id 过滤
        listLogApi({ type: 1, page_size: 30, current: 1 }).catch(() => null),
        getMyPreferenceApi(PROFILE_NOTIFICATION_PREF_KEY).catch(() => null),
      ] as const

      const [projectRes, taskRes, agentRes, tokenRes, logRes, loginLogRes, prefRes] = await Promise.all(requests)

      const tokenRaw = (tokenRes as { total_chats?: number; total_tokens?: number } | null) ?? {}

      setStats({
        projectCount: projectRes?.total ?? 0,
        doneTaskCount: taskRes?.total ?? 0,
        totalChats: Number(tokenRaw.total_chats ?? 0),
        totalTokens: Number(tokenRaw.total_tokens ?? 0),
        agentCount: agentRes?.total ?? 0,
      })

      const logRecords = logRes?.records ?? []
      const myLoginRecords = (loginLogRes?.records ?? []).filter((item) =>
        isUserLoginLog(item, userId, info.username),
      )

      const location =
        pickLoginLocation(myLoginRecords) || pickLoginLocation(logRecords) || ''
      setLoginLocation(location || '-')

      const locationSource = myLoginRecords.length ? myLoginRecords : logRecords
      const seen = new Set<string>()
      const locations: ProfileLoginLocation[] = []
      for (const item of locationSource) {
        const loc = String(item.login_location || '').trim()
        if (!loc || seen.has(loc)) continue
        seen.add(loc)
        locations.push({
          id: String(item.id),
          location: loc,
          time: formatActivityTime(item.created_time),
          ip: item.request_ip || undefined,
        })
        if (locations.length >= 5) break
      }
      setLoginLocations(locations)

      if (logRecords.length > 0) {
        setActivities(
          logRecords.map((item) => {
            const title = item.description || `${item.request_method || ''} ${item.request_path || '系统操作'}`.trim()
            return {
              id: String(item.id),
              title,
              detail: item.request_ip || item.request_path || undefined,
              time: formatActivityTime(item.created_time),
              kind: resolveActivityKind(`${title} ${item.request_path || ''}`),
            }
          }),
        )
      } else {
        setActivities(buildFallbackActivities(info))
      }

      const prefValue =
        (prefRes as { pref_value?: string } | null)?.pref_value ??
        (prefRes as { data?: { pref_value?: string } } | null)?.data?.pref_value
      if (prefValue) {
        try {
          setNotificationPrefs({ ...DEFAULT_NOTIFICATION_PREFS, ...JSON.parse(prefValue) })
        } catch {
          setNotificationPrefs(DEFAULT_NOTIFICATION_PREFS)
        }
      } else {
        setNotificationPrefs(DEFAULT_NOTIFICATION_PREFS)
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadProfile()
  }, [loadProfile])

  const positionLabel = useMemo(() => {
    if (!profile?.positions?.length) return profile?.roles?.[0]?.name || '成员'
    return profile.positions.map((item) => item.name).join(' / ')
  }, [profile])

  const deptLabel = useMemo(() => profile?.dept?.name || profile?.dept_name || '-', [profile])

  const roleLabel = useMemo(() => profile?.roles?.map((item) => item.name).join('、') || '-', [profile])

  return {
    loading,
    profile,
    stats,
    activities,
    loginLocations,
    notificationPrefs,
    setNotificationPrefs,
    positionLabel,
    deptLabel,
    roleLabel,
    loginLocation,
    reload: loadProfile,
  }
}
