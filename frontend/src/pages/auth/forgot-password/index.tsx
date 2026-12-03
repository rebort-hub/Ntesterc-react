import { useCallback, useEffect, useState } from 'react'
import { useForm, SubmitHandler } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { Card, CardHeader, CardTitle, CardBody, CardFooter } from '@ntestercui/Card'
import Heading from '@ntestercui/Heading'
import Input from '@ntestercui/Input'
import logoSvg from '@/assets/images/logo.svg'
import FormField from '@/components/business/FormField'
import { mailRegex } from '@/utils/core/regexp'
import { Button } from '@/components/ntestercui/Button'
import Link from '@/components/ntestercui/Link'
import config from '@/config'
import toast from '@/utils/core/toast'
import { extractErrorMessage } from '@/lib/error-message'
import {
  forgetPasswordCheckEmailApi,
  forgetPasswordResetApi,
  forgetPasswordSendCodeApi,
  forgetPasswordVerifyCodeApi,
} from '@/api/system/auth'

type Step = 'email' | 'code' | 'reset'

interface EmailForm {
  email: string
}

interface CodeForm {
  code: string
}

interface ResetForm {
  new_password: string
  confirm_password: string
}

export default function ForgotPassword() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [step, setStep] = useState<Step>('email')
  const [email, setEmail] = useState('')
  const [resetToken, setResetToken] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [resendCountdown, setResendCountdown] = useState(0)

  const emailForm = useForm<EmailForm>()
  const codeForm = useForm<CodeForm>()
  const resetForm = useForm<ResetForm>()

  useEffect(() => {
    if (resendCountdown <= 0) return
    const timer = window.setTimeout(() => setResendCountdown((v) => v - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [resendCountdown])

  const sendCode = useCallback(async (targetEmail: string) => {
    await forgetPasswordCheckEmailApi(targetEmail)
    const res = await forgetPasswordSendCodeApi(targetEmail)
    setResendCountdown(res.resend_interval_seconds ?? 60)
    toast.success(t('longText.notice.codeSent'))
    return res
  }, [t])

  const onEmailSubmit: SubmitHandler<EmailForm> = async (data) => {
    setSubmitting(true)
    try {
      const normalized = data.email.trim()
      await sendCode(normalized)
      setEmail(normalized)
      setStep('code')
      codeForm.reset({ code: '' })
    } catch (error) {
      toast.error(extractErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  const onCodeSubmit: SubmitHandler<CodeForm> = async (data) => {
    setSubmitting(true)
    try {
      const res = await forgetPasswordVerifyCodeApi(email, data.code.trim())
      setResetToken(res.reset_token)
      setStep('reset')
      resetForm.reset({ new_password: '', confirm_password: '' })
      toast.success(t('longText.notice.codeVerified'))
    } catch (error) {
      toast.error(extractErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  const onResetSubmit: SubmitHandler<ResetForm> = async (data) => {
    if (data.new_password !== data.confirm_password) {
      toast.error(t('longText.notice.passwordMismatch'))
      return
    }
    setSubmitting(true)
    try {
      await forgetPasswordResetApi({
        reset_token: resetToken,
        new_password: data.new_password,
        confirm_password: data.confirm_password,
      })
      toast.success(t('longText.notice.resetPasswordSuccess'))
      navigate('/login', { replace: true })
    } catch (error) {
      toast.error(extractErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  const handleResend = async () => {
    if (resendCountdown > 0 || !email) return
    setSubmitting(true)
    try {
      await forgetPasswordSendCodeApi(email)
      setResendCountdown(60)
      toast.success(t('longText.notice.codeSent'))
    } catch (error) {
      toast.error(extractErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  const title =
    step === 'email'
      ? t('longText.notice.forgotPsdTitle')
      : step === 'code'
        ? t('longText.notice.enterEmailCode')
        : t('longText.notice.resetPasswordTitle')

  const description =
    step === 'email'
      ? t('longText.security.forgotPsdText')
      : step === 'code'
        ? t('longText.notice.enterEmailCodeHint', { email })
        : t('longText.notice.resetPasswordHint')

  return (
    <div className="flex h-screen flex-col items-center justify-center">
      <div className="mb-6 flex items-center gap-1">
        <img src={logoSvg} alt="logo" className="size-8" />
        <Heading as="h4">{config.appName}</Heading>
      </div>
      <Card className="md:w-100">
        <CardHeader className="justify-center">
          <CardTitle className="text-lg">{title}?</CardTitle>
        </CardHeader>
        <p className="text-description mb-2 px-4 text-center text-sm">{description}</p>
        <CardBody>
          {step === 'email' && (
            <form onSubmit={emailForm.handleSubmit(onEmailSubmit)}>
              <FormField
                showError={emailForm.formState.errors.email}
                errorMsg={t('longText.notice.invalidEmail')}
              >
                <Input
                  {...emailForm.register('email', { required: true, pattern: mailRegex })}
                  placeholder={t('longText.notice.emailPlaceholder')}
                  type="email"
                  autoComplete="email"
                />
              </FormField>
              <Button type="submit" className="mt-2 w-full" disabled={submitting}>
                {t('actions.submit')}
              </Button>
            </form>
          )}

          {step === 'code' && (
            <form onSubmit={codeForm.handleSubmit(onCodeSubmit)}>
              <FormField
                showError={codeForm.formState.errors.code}
                errorMsg={t('longText.notice.invalidCode')}
              >
                <Input
                  {...codeForm.register('code', {
                    required: true,
                    pattern: /^\d{6}$/,
                  })}
                  placeholder={t('longText.notice.codePlaceholder')}
                  inputMode="numeric"
                  maxLength={6}
                  autoComplete="one-time-code"
                />
              </FormField>
              <Button type="submit" className="mt-2 w-full" disabled={submitting}>
                {t('actions.submit')}
              </Button>
            </form>
          )}

          {step === 'reset' && (
            <form onSubmit={resetForm.handleSubmit(onResetSubmit)}>
              <FormField
                showError={resetForm.formState.errors.new_password}
                errorMsg={t('longText.notice.passwordTooShort')}
              >
                <Input
                  {...resetForm.register('new_password', { required: true, minLength: 6 })}
                  type="password"
                  placeholder={t('longText.notice.newPasswordPlaceholder')}
                  autoComplete="new-password"
                />
              </FormField>
              <FormField
                showError={resetForm.formState.errors.confirm_password}
                errorMsg={t('longText.notice.passwordMismatch')}
                className="mt-3"
              >
                <Input
                  {...resetForm.register('confirm_password', { required: true, minLength: 6 })}
                  type="password"
                  placeholder={t('longText.notice.confirmPasswordPlaceholder')}
                  autoComplete="new-password"
                />
              </FormField>
              <Button type="submit" className="mt-2 w-full" disabled={submitting}>
                {t('longText.notice.resetPasswordAction')}
              </Button>
            </form>
          )}
        </CardBody>
        <CardFooter className="mt-2 flex-col items-center justify-center gap-2 text-sm">
          {step === 'code' && (
            <div className="flex items-center gap-1">
              <span>{t('longText.notice.notReceiveCode')}?</span>
              <button
                type="button"
                className="text-primary disabled:text-muted-foreground"
                disabled={resendCountdown > 0 || submitting}
                onClick={handleResend}
              >
                {resendCountdown > 0
                  ? t('longText.notice.resendIn', { seconds: resendCountdown })
                  : t('actions.resend')}
              </button>
            </div>
          )}
          <Link
            href="/login"
            underline
            onClick={(e) => {
              e.preventDefault()
              navigate('/login')
            }}
          >
            {t('longText.notice.backToLogin')}
          </Link>
        </CardFooter>
      </Card>
    </div>
  )
}
