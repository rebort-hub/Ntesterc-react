import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import {
  IconBell,
  IconBriefcase,
  IconCheckbox,
  IconChevronRight,
  IconClock,
  IconDeviceDesktop,
  IconDownload,
  IconHome,
  IconLock,
  IconLogin,
  IconMail,
  IconMapPin,
  IconMessage,
  IconMoonFilled,
  IconPencil,
  IconPhone,
  IconRobot,
  IconSunFilled,
  IconUser,
} from '@tabler/icons-react'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Switch from '@ntestercui/Switch'
import FormField from '@/components/business/FormField'
import ThemeSettingsDrawer from '@/components/business/ThemeSettingsDrawer'
import { ContentLoading } from '@/components/common/LoadingSpinner'
import { Avatar } from '@/components/ntestercui/Avatar'
import { OAUTH_ITEMS } from '@/components/business/OAuthIcons'
import UserAPI from '@/api/system/user'
import { setMyPreferenceApi } from '@/api/ex/userPreference'
import { PRIMARY_COLORS } from '@/constants/theme'
import { useUserStore } from '@/store/useUserStore'
import { useThemeSettingsStore } from '@/store/themeSettings'
import { resolveUserAvatar } from '@/utils/modules/system/userAvatar'
import { startOAuthLogin } from '@/utils/modules/system/oauth'
import toast from '@/utils/core/toast'
import { cn } from '@/lib/utils'
import ProfileEditDialog from './components/ProfileEditDialog'
import {
  PROFILE_NOTIFICATION_PREF_KEY,
  formatProfileDate,
  genderLabel,
  maskEmail,
  maskMobile,
  useProfilePage,
  type NotificationPrefs,
  type ProfileActivityKind,
  type ProfileUser,
} from './hooks/useProfilePage'
import '@/styles/modules/system/page.css'
import './profile.css'

type PasswordForm = {
  old_password: string
  new_password: string
  confirm_password: string
}

const OAUTH_FIELD_MAP: Record<string, keyof ProfileUser> = {
  github: 'github_login',
  gitee: 'gitee_login',
  wechat: 'wx_login',
  qq: 'qq_login',
}

const ACTIVITY_ICON: Record<
  ProfileActivityKind,
  { icon: typeof IconLogin; tone: string }
> = {
  login: { icon: IconLogin, tone: 'is-blue' },
  chat: { icon: IconMessage, tone: 'is-violet' },
  knowledge: { icon: IconBriefcase, tone: 'is-emerald' },
  agent: { icon: IconRobot, tone: 'is-amber' },
  export: { icon: IconDownload, tone: 'is-cyan' },
  edit: { icon: IconPencil, tone: 'is-orange' },
  other: { icon: IconClock, tone: 'is-slate' },
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{value || '-'}</dd>
    </>
  )
}

function formatCount(value: number, unit: string) {
  return (
    <>
      {value.toLocaleString()}
      <span className="profile-stat-unit">{unit}</span>
    </>
  )
}

function AiProfilePage() {
  const navigate = useNavigate()
  const fetchUserInfo = useUserStore((s) => s.fetchUserInfo)
  const themeMode = useThemeSettingsStore((s) => s.themeMode)
  const primaryColor = useThemeSettingsStore((s) => s.primaryColor)
  const setSettings = useThemeSettingsStore((s) => s.setSettings)
  const {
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
    reload,
  } = useProfilePage()

  const [editOpen, setEditOpen] = useState(false)
  const [themeDrawerOpen, setThemeDrawerOpen] = useState(false)
  const [savingPrefs, setSavingPrefs] = useState(false)
  const [changingPassword, setChangingPassword] = useState(false)

  const passwordForm = useForm<PasswordForm>({
    defaultValues: { old_password: '', new_password: '', confirm_password: '' },
  })

  if (loading || !profile) {
    return <ContentLoading />
  }

  const displayName = profile.name || profile.username || '用户'
  const mobileBound = Boolean(profile.mobile)
  const emailBound = Boolean(profile.email)

  const saveNotificationPrefs = async (next: NotificationPrefs) => {
    setNotificationPrefs(next)
    setSavingPrefs(true)
    try {
      await setMyPreferenceApi(PROFILE_NOTIFICATION_PREF_KEY, { pref_value: JSON.stringify(next) })
      toast.success('通知设置已保存')
    } finally {
      setSavingPrefs(false)
    }
  }

  const handlePasswordSubmit = passwordForm.handleSubmit(async (values) => {
    if (values.new_password !== values.confirm_password) {
      passwordForm.setError('confirm_password', { message: '两次输入的密码不一致' })
      return
    }
    setChangingPassword(true)
    try {
      await UserAPI.changeCurrentUserPassword({
        old_password: values.old_password,
        new_password: values.new_password,
      })
      toast.success('密码修改成功')
      passwordForm.reset()
    } finally {
      setChangingPassword(false)
    }
  })

  const handleProfileSaved = async () => {
    await fetchUserInfo()
    await reload()
  }

  return (
    <div className="system-page profile-page">
      <section className="profile-banner">
        <div className="profile-banner__top">
          <div className="profile-banner__user">
            <Avatar
              src={resolveUserAvatar(profile.avatar ?? undefined)}
              className="profile-banner__avatar"
              fallback={displayName.slice(0, 1)}
            />
            <div className="min-w-0">
              <div className="profile-banner__name-row">
                <h1>{displayName}</h1>
                <button type="button" className="profile-banner__edit-icon" onClick={() => setEditOpen(true)} aria-label="编辑资料">
                  <IconPencil size={16} />
                </button>
              </div>
              <div className="profile-banner__sub">
                <span>{positionLabel}</span>
                <span className="profile-banner__dot" />
                <span>{deptLabel}</span>
              </div>
              <div className="profile-banner__meta">
                <span>工号: {profile.id}</span>
                <span>入职时间: {formatProfileDate(profile.created_time)}</span>
              </div>
            </div>
          </div>
          <div className="profile-banner__actions">
            <Button variant="bordered" className="profile-banner__btn-ghost" onClick={() => setEditOpen(true)}>
              编辑资料
            </Button>
            <Button className="profile-banner__btn-space" onClick={() => navigate('/ai/my-space')}>
              <IconHome size={16} />
              我的空间
            </Button>
          </div>
        </div>

        <div className="profile-banner__contact">
          <div className="profile-banner__contact-item">
            <IconPhone size={18} />
            <div className="min-w-0">
              <div className="profile-banner__contact-label">手机号码</div>
              <div className="profile-banner__contact-value">
                {maskMobile(profile.mobile)}
                {mobileBound ? <span className="profile-bind-tag is-bound">已绑定</span> : <span className="profile-bind-tag">未绑定</span>}
              </div>
            </div>
          </div>
          <div className="profile-banner__contact-item">
            <IconMail size={18} />
            <div className="min-w-0">
              <div className="profile-banner__contact-label">邮箱</div>
              <div className="profile-banner__contact-value">
                {maskEmail(profile.email)}
                {emailBound ? <span className="profile-bind-tag is-bound">已绑定</span> : <span className="profile-bind-tag">未绑定</span>}
              </div>
            </div>
          </div>
          <div className="profile-banner__contact-item">
            <IconUser size={18} />
            <div className="min-w-0">
              <div className="profile-banner__contact-label">角色</div>
              <div className="profile-banner__contact-value">{roleLabel}</div>
            </div>
          </div>
          <div className="profile-banner__contact-item">
            <IconClock size={18} />
            <div className="min-w-0">
              <div className="profile-banner__contact-label">最近登录</div>
              <div className="profile-banner__contact-value">
                {profile.last_login ? formatProfileDate(profile.last_login) : '暂无记录'}
                {loginLocation && loginLocation !== '-' ? ` · ${loginLocation}` : ''}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="profile-main-grid">
        <div className="profile-panel">
          <div className="profile-panel__header">
            <h3>个人基本信息</h3>
            <button type="button" className="profile-panel__link" onClick={() => setEditOpen(true)}>
              <IconPencil size={15} />
              编辑
            </button>
          </div>
          <dl className="profile-info-list">
            <InfoRow label="姓名" value={profile.name} />
            <InfoRow label="用户名" value={profile.username} />
            <InfoRow label="性别" value={genderLabel(profile.gender)} />
            <InfoRow label="工号" value={String(profile.id)} />
            <InfoRow label="部门" value={deptLabel} />
            <InfoRow label="角色" value={roleLabel} />
            <InfoRow label="入职时间" value={formatProfileDate(profile.created_time)} />
            <InfoRow label="最近登录" value={formatProfileDate(profile.last_login)} />
            <InfoRow label="登录地点" value={loginLocation} />
          </dl>
          <div className="profile-bio">
            <div className="profile-bio__label">个人简介</div>
            <p>{profile.description || '暂无简介'}</p>
          </div>
        </div>

        <div className="profile-side-stack">
          <div className="profile-panel">
            <div className="profile-panel__header">
              <h3>我的统计</h3>
            </div>
            <div className="profile-stat-grid">
              <div className="profile-stat-card">
                <div className="profile-stat-icon is-blue">
                  <IconBriefcase size={18} />
                </div>
                <div>
                  <div className="profile-stat-label">负责项目</div>
                  <div className="profile-stat-value">{formatCount(stats.projectCount, '个')}</div>
                </div>
              </div>
              <div className="profile-stat-card">
                <div className="profile-stat-icon is-emerald">
                  <IconCheckbox size={18} />
                </div>
                <div>
                  <div className="profile-stat-label">完成任务</div>
                  <div className="profile-stat-value">{formatCount(stats.doneTaskCount, '个')}</div>
                </div>
              </div>
              <div className="profile-stat-card">
                <div className="profile-stat-icon is-violet">
                  <IconMessage size={18} />
                </div>
                <div>
                  <div className="profile-stat-label">AI 对话</div>
                  <div className="profile-stat-value">{formatCount(stats.totalChats, '次')}</div>
                </div>
              </div>
              <div className="profile-stat-card">
                <div className="profile-stat-icon is-amber">
                  <IconRobot size={18} />
                </div>
                <div>
                  <div className="profile-stat-label">智能体</div>
                  <div className="profile-stat-value">{formatCount(stats.agentCount, '个')}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="profile-panel">
            <div className="profile-panel__header">
              <h3>最近活动记录</h3>
              <button type="button" className="profile-panel__link" onClick={() => navigate('/system/log')}>
                查看更多
                <IconChevronRight size={14} />
              </button>
            </div>
            <div className="profile-activity-list">
              {activities.length ? (
                activities.map((item) => {
                  const meta = ACTIVITY_ICON[item.kind] || ACTIVITY_ICON.other
                  const Icon = meta.icon
                  return (
                    <div key={item.id} className="profile-activity-item">
                      <div className={cn('profile-activity-icon', meta.tone)}>
                        <Icon size={15} />
                      </div>
                      <div className="profile-activity-body">
                        <div className="profile-activity-title">{item.title}</div>
                        {item.detail ? <div className="profile-activity-detail">{item.detail}</div> : null}
                      </div>
                      <span className="profile-activity-time">{item.time}</span>
                    </div>
                  )
                })
              ) : (
                <div className="profile-empty">暂无活动记录</div>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="profile-settings-grid">
        <div className="profile-panel">
          <div className="profile-panel__header">
            <h3>账号安全</h3>
            <div className="profile-panel__icon is-blue">
              <IconLock size={16} />
            </div>
          </div>

          <div className="profile-security-block">
            <div className="profile-security-block__title">修改密码</div>
            <form className="profile-password-form" onSubmit={(e) => void handlePasswordSubmit(e)}>
              <FormField name="当前密码" required showError={passwordForm.formState.errors.old_password} errorMsg="请输入当前密码">
                <Input type="password" autoComplete="current-password" {...passwordForm.register('old_password', { required: true })} />
              </FormField>
              <FormField name="新密码" required showError={passwordForm.formState.errors.new_password} errorMsg="请输入新密码">
                <Input
                  type="password"
                  autoComplete="new-password"
                  {...passwordForm.register('new_password', { required: true, minLength: 6 })}
                />
              </FormField>
              <FormField
                name="确认新密码"
                required
                showError={passwordForm.formState.errors.confirm_password}
                errorMsg={passwordForm.formState.errors.confirm_password?.message || '请再次输入新密码'}
              >
                <Input type="password" autoComplete="new-password" {...passwordForm.register('confirm_password', { required: true })} />
              </FormField>
              <Button type="submit" size="sm" disabled={changingPassword}>
                {changingPassword ? '提交中…' : '保存'}
              </Button>
            </form>
          </div>

          <div className="profile-security-block">
            <div className="profile-security-block__title">安全信息</div>
            <div className="profile-security-row">
              <span>密保手机</span>
              <strong>{maskMobile(profile.mobile)}</strong>
              <button type="button" onClick={() => setEditOpen(true)}>
                更换
              </button>
            </div>
            <div className="profile-security-row">
              <span>安全邮箱</span>
              <strong>{maskEmail(profile.email)}</strong>
              <button type="button" onClick={() => setEditOpen(true)}>
                更换
              </button>
            </div>
          </div>

          <div className="profile-security-block">
            <div className="profile-security-block__title">最近登录地点</div>
            {loginLocations.length ? (
              <ul className="profile-login-list">
                {loginLocations.map((item) => (
                  <li key={item.id}>
                    <IconMapPin size={14} />
                    <span className="truncate">{item.location}</span>
                    <em>{item.time}</em>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="profile-empty profile-empty--sm">{loginLocation}</div>
            )}
          </div>
        </div>

        <div className="profile-panel">
          <div className="profile-panel__header">
            <h3>通知设置</h3>
            <div className="profile-panel__icon is-amber">
              <IconBell size={16} />
            </div>
          </div>
          <div className="profile-notify-list">
            {[
              { key: 'app' as const, title: 'App 消息通知', desc: '接收系统内的消息提醒与待办通知' },
              { key: 'email' as const, title: '邮件通知', desc: '重要事项、审批结果通过邮件发送' },
              { key: 'update' as const, title: '更新信息通知', desc: '产品更新、功能变更与维护公告' },
            ].map((item) => (
              <div key={item.key} className="profile-notify-row">
                <div>
                  <div className="profile-setting-title">{item.title}</div>
                  <div className="profile-setting-desc">{item.desc}</div>
                </div>
                <Switch
                  checked={notificationPrefs[item.key]}
                  disabled={savingPrefs}
                  onCheckedChange={(checked) => void saveNotificationPrefs({ ...notificationPrefs, [item.key]: checked })}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="profile-panel">
          <div className="profile-panel__header">
            <h3>偏好设置</h3>
            <div className="profile-panel__icon is-violet">
              <IconDeviceDesktop size={16} />
            </div>
          </div>

          <div className="profile-pref-block">
            <div className="profile-security-block__title">主题模式</div>
            <div className="profile-theme-options">
              {[
                { key: 'light' as const, label: '浅色模式', icon: IconSunFilled },
                { key: 'dark' as const, label: '深色模式', icon: IconMoonFilled },
                { key: 'system' as const, label: '跟随系统', icon: IconDeviceDesktop },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={cn('profile-theme-option', themeMode === item.key && 'is-active')}
                  onClick={() => setSettings({ themeMode: item.key })}
                >
                  <item.icon size={18} />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="profile-pref-block">
            <div className="profile-security-block__title">快捷主题色</div>
            <div className="profile-color-row">
              {PRIMARY_COLORS.map((color) => (
                <button
                  key={color.id}
                  type="button"
                  className={cn('profile-color-dot', primaryColor.toLowerCase() === color.value.toLowerCase() && 'is-active')}
                  style={{ backgroundColor: color.value }}
                  title={color.label}
                  onClick={() => setSettings({ primaryColor: color.value })}
                />
              ))}
              <Button size="sm" variant="bordered" colors="neutral" onClick={() => setThemeDrawerOpen(true)}>
                <IconPencil size={14} />
                自定义
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section className="profile-panel">
        <div className="profile-panel__header">
          <h3>关联账户</h3>
        </div>
        <div className="profile-oauth-grid">
          {OAUTH_ITEMS.map((item) => {
            const field = OAUTH_FIELD_MAP[item.key]
            const bound = field ? Boolean(profile[field]) : false
            const boundValue = field ? String(profile[field] || '') : ''
            return (
              <div key={item.key} className="profile-oauth-card">
                <div className="flex min-w-0 items-center gap-3">
                  <item.Icon className={cn('size-7', item.className)} />
                  <div className="min-w-0">
                    <div className="font-medium">{item.tip.replace('登录', '')}</div>
                    <div className="profile-oauth-status">
                      {bound ? (
                        <>
                          <span className="profile-bind-tag is-bound">已绑定</span>
                          <span className="truncate text-xs">{boundValue}</span>
                        </>
                      ) : (
                        <span className="profile-bind-tag">未绑定</span>
                      )}
                    </div>
                  </div>
                </div>
                <Button size="sm" variant={bound ? 'light' : 'bordered'} colors="primary" onClick={() => startOAuthLogin(item.key)}>
                  {bound ? '重新绑定' : '去绑定'}
                </Button>
              </div>
            )
          })}
        </div>
      </section>

      <ProfileEditDialog open={editOpen} profile={profile} onClose={() => setEditOpen(false)} onSuccess={handleProfileSaved} />
      <ThemeSettingsDrawer open={themeDrawerOpen} onOpenChange={setThemeDrawerOpen} />
    </div>
  )
}

export default AiProfilePage
