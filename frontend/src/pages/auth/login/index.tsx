import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { IconUser, IconLock, IconShieldCheck, IconLoader } from '@tabler/icons-react'
import { useForm, SubmitHandler } from 'react-hook-form'
import toast from '@/utils/core/toast'
import Image from '@ntestercui/Image'
import Input from '@ntestercui/Input'
import Heading from '@ntestercui/Heading'
import { Button } from '@ntestercui/Button'
import { Checkbox } from '@ntestercui/Checkbox'
import Link from '@ntestercui/Link'
import Segment from '@ntestercui/Segment'
import Show from '@ntestercui/Show'
import Divider from '@ntestercui/Divider'
import FormField from '@/components/business/FormField'
import { OAUTH_ITEMS } from '@/components/business/OAuthIcons'
import LocaleSwitch from '@/components/business/localeSwitch'
import ThemeSwitch from '@/components/business/ThemeSwitch'
import loginPortrait from '@/assets/images/login-portrait.webp'
import { ROUTE_PATHS } from '@/constants/app'
import config from '@/config'
import { isAuthenticated } from '@/lib/auth'
import { extractErrorMessage } from '@/lib/error-message'
import { getCaptchaApi, type OAuthProvider } from '@/api/system/auth'
import { useUserStore } from '@/store/useUserStore'
import {
  parseOAuthCallbackParams,
  resolveOAuthRedirectTarget,
  startOAuthLogin,
  stripOAuthCallbackParams,
} from '@/utils/modules/system/oauth'
import { cn } from '@/lib/utils'
import { releaseBodyScrollLock } from '@/lib/scroll-lock'
import { resetLoginRedirectState, SESSION_EXPIRED_QUERY } from '@/lib/auth-redirect'
import { confirm } from '@/utils/core/modal'

interface LoginInput {
  username: string
  password: string
  captcha: string
}

interface CaptchaState {
  enable: boolean
  key: string
  img_base: string
}

export default function Login() {
  const [psdChecked, setPsdChecked] = useState(true)
  const [loginWay, setLoginWay] = useState<string>('account-login')
  const [submitting, setSubmitting] = useState(false)
  const [captchaLoading, setCaptchaLoading] = useState(false)
  const [captchaState, setCaptchaState] = useState<CaptchaState>({
    enable: false,
    key: '',
    img_base: '',
  })
  const login = useUserStore((s) => s.login)
  const loginWithTokens = useUserStore((s) => s.loginWithTokens)
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const { t } = useTranslation()
  const oauthHandledRef = useRef(false)
  const sessionExpiredShownRef = useRef(false)

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginInput>({
    defaultValues: {
      username: '',
      password: '',
      captcha: '',
    },
  })

  const refreshCaptcha = useCallback(async (resetField = false) => {
    setCaptchaLoading(true)
    try {
      const data = (await getCaptchaApi()) as Partial<CaptchaState> | null
      setCaptchaState({
        enable: data?.enable ?? true,
        key: data?.key || '',
        img_base: data?.img_base || '',
      })
      if (resetField) setValue('captcha', '')
    } catch {
      setCaptchaState({ enable: false, key: '', img_base: '' })
    } finally {
      setCaptchaLoading(false)
    }
  }, [setValue])

  useEffect(() => {
    resetLoginRedirectState()
    releaseBodyScrollLock()

    const params = new URLSearchParams(location.search)
    if (params.get(SESSION_EXPIRED_QUERY) !== '1' || sessionExpiredShownRef.current) return

    sessionExpiredShownRef.current = true
    params.delete(SESSION_EXPIRED_QUERY)
    const nextSearch = params.toString()
    navigate(
      { pathname: location.pathname, search: nextSearch ? `?${nextSearch}` : '' },
      { replace: true },
    )

    confirm({
      title: '提示',
      content: '登录过期，请重新登录',
      okText: '确认',
      hideCancel: true,
      hideIcon: true,
    })
  }, [location.pathname, location.search, navigate])

  useEffect(() => {
    if (isAuthenticated()) {
      navigate(ROUTE_PATHS.HOME, { replace: true })
    }
  }, [navigate])

  useEffect(() => {
    void refreshCaptcha()
  }, [refreshCaptcha])

  useEffect(() => {
    if (oauthHandledRef.current) return

    const { oauthError, accessToken, refreshToken, redirect } = parseOAuthCallbackParams(searchParams)
    if (!oauthError && !(accessToken && refreshToken)) return

    oauthHandledRef.current = true
    setSearchParams(stripOAuthCallbackParams(searchParams), { replace: true })

    if (oauthError) {
      toast.error(decodeURIComponent(oauthError))
      return
    }

    if (!accessToken || !refreshToken) return

    void loginWithTokens(accessToken, refreshToken)
      .then(() => {
        toast.success('第三方账号登录成功')
        navigate(resolveOAuthRedirectTarget(redirect), { replace: true })
      })
      .catch((error) => {
        toast.error(extractErrorMessage(error, '第三方登录失败，请尝试账号密码登录'))
      })
  }, [loginWithTokens, navigate, searchParams, setSearchParams])

  const onSubmit: SubmitHandler<LoginInput> = async (data) => {
    if (captchaState.enable && !data.captcha.trim()) {
      toast.error('请输入验证码')
      return
    }

    setSubmitting(true)
    try {
      await login({
        username: data.username,
        password: data.password,
        captcha: captchaState.enable ? data.captcha.trim() : '',
        captcha_key: captchaState.enable ? captchaState.key : '',
        login_type: 'PC端',
      })
      toast.success('登录成功')
      const params = new URLSearchParams(location.search)
      navigate(resolveOAuthRedirectTarget(params.get('redirect')), { replace: true })
    } catch {
      void refreshCaptcha(true)
    } finally {
      setSubmitting(false)
    }
  }

  const handleOAuth = (provider: OAuthProvider) => {
    startOAuthLogin(provider)
  }

  return (
    <div className="relative flex h-screen overflow-hidden">
      <Image src={loginPortrait} className="hidden h-full w-[58%] shrink-0 object-cover lg:block" />
      <div className="relative flex min-w-0 w-full flex-col lg:w-[42%] lg:shrink-0">
        <div className="absolute top-4 right-4 z-10 flex items-center gap-0.5">
          <LocaleSwitch />
          <ThemeSwitch />
        </div>

        <div className="flex flex-1 flex-col items-center justify-center px-6">
          <Heading as="h3" className="mb-5">
            {t('banner.loginTitle')}
          </Heading>
          <div className="w-full max-w-sm">
            <Segment
              equaledWidth
              className="mb-4 w-full"
              onValueChange={setLoginWay}
              options={[
                { label: t('common.accountLogin'), value: 'account-login' },
                { label: t('common.qrCodeLogin'), value: 'qrcode-login' },
              ]}
            />
            <Show when={loginWay === 'account-login'}>
              <>
                <form onSubmit={handleSubmit(onSubmit)}>
                  <FormField hiddenLabel required errorMsg="请输入用户名" showError={errors.username}>
                    <Input
                      state={errors.username && 'error'}
                      {...register('username', { required: true })}
                      autoComplete="username"
                      placeholder="请输入用户名"
                      prefix={<IconUser size={20} />}
                    />
                  </FormField>
                  <FormField hiddenLabel required errorMsg="请输入密码" showError={errors.password}>
                    <Input
                      state={errors.password && 'error'}
                      {...register('password', { required: true, minLength: 6 })}
                      type="password"
                      autoComplete="current-password"
                      placeholder="请输入密码"
                      prefix={<IconLock size={20} />}
                    />
                  </FormField>

                  {captchaState.enable ? (
                    <FormField hiddenLabel required errorMsg="请输入验证码" showError={errors.captcha}>
                      <div className="flex items-stretch gap-2">
                        <Input
                          className="flex-1"
                          state={errors.captcha && 'error'}
                          {...register('captcha', { required: captchaState.enable })}
                          autoComplete="off"
                          placeholder="请输入验证码"
                          prefix={<IconShieldCheck size={20} />}
                        />
                        <button
                          type="button"
                          title="点击刷新验证码"
                          className="border-line bg-background hover:bg-neutral-50 dark:hover:bg-neutral-800 control-h flex w-28 shrink-0 items-center justify-center overflow-hidden rounded-md border"
                          onClick={() => void refreshCaptcha(true)}
                          disabled={captchaLoading}
                        >
                          {captchaLoading ? (
                            <IconLoader className="animate-spin" size={18} />
                          ) : captchaState.img_base ? (
                            <img src={captchaState.img_base} alt="验证码" className="h-full w-full object-contain" />
                          ) : (
                            <span className="text-description text-xs">点击刷新</span>
                          )}
                        </button>
                      </div>
                    </FormField>
                  ) : null}

                  <div className="mb-8 flex items-center justify-between">
                    <Checkbox checked={psdChecked} onCheckedChange={(v) => setPsdChecked(v === true)}>
                      {t('common.rememberPsd')}
                    </Checkbox>
                    <Link
                      href="/forgot-password"
                      underline={false}
                      onClick={(e) => {
                        e.preventDefault()
                        navigate('/forgot-password')
                      }}
                    >
                      {t('common.forgetPsd')}
                    </Link>
                  </div>
                  <Button className="w-full" type="submit" disabled={submitting}>
                    {submitting ? <IconLoader className="animate-spin" size={18} /> : null}
                    {t('actions.login')}
                  </Button>
                </form>

                <Divider className="my-5">{t('longText.tips.orContinueWith')}</Divider>
                <div className="flex items-center justify-center gap-3">
                  {OAUTH_ITEMS.map(({ key, tip, Icon, className }) => (
                    <Button
                      key={key}
                      asIcon
                      colors="neutral"
                      variant="light"
                      className={cn('size-9')}
                      title={tip}
                      aria-label={tip}
                      onClick={() => handleOAuth(key)}
                    >
                      <Icon className={cn('size-5', className)} />
                    </Button>
                  ))}
                </div>
              </>
            </Show>
            <Show when={loginWay === 'qrcode-login'}>
              <div className="flex flex-col items-center gap-3 py-6">
                <QRCodeSVG value={window.location.origin} size={168} />
                <p className="text-description text-sm">{t('longText.tips.qrcodeLogin')}</p>
              </div>
            </Show>
          </div>
        </div>

        <footer className="text-description flex shrink-0 flex-col items-center gap-1 px-4 py-4 text-center text-xs">
          <p>
            © {new Date().getFullYear()} {config.appName}. All rights reserved.
          </p>
          <a
            href="https://beian.miit.gov.cn/"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-foreground transition-colors"
          >
            黔ICP备2026014539号-1
          </a>
        </footer>
      </div>
    </div>
  )
}
