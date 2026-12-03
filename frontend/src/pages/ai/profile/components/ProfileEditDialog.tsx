import { useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import { IconX } from '@tabler/icons-react'
import FormField from '@/components/business/FormField'
import UserAvatarUpload from '@/components/user/UserAvatarUpload'
import UserAPI from '@/api/system/user'
import { GENDER_OPTIONS } from '@/constants/systemManage'
import { mailRegex } from '@/utils/core/regexp'
import { uploadAndSaveCurrentUserAvatar } from '@/utils/modules/system/uploadUserAvatar'
import toast from '@/utils/core/toast'
import type { ProfileUser } from '../hooks/useProfilePage'

type ProfileEditForm = {
  name: string
  mobile: string
  email: string
  gender: Api.SystemModule.UserGender
}

interface ProfileEditDialogProps {
  open: boolean
  profile: ProfileUser | null
  onClose: () => void
  onSuccess: () => void | Promise<void>
}

const genderItems = GENDER_OPTIONS.map((item) => ({
  id: String(item.value),
  label: item.label,
  value: String(item.value),
}))

export default function ProfileEditDialog({ open, profile, onClose, onSuccess }: ProfileEditDialogProps) {
  const form = useForm<ProfileEditForm>({
    defaultValues: { name: '', mobile: '', email: '', gender: '1' },
  })
  const [avatar, setAvatar] = useState(profile?.avatar || '')

  useEffect(() => {
    if (!open || !profile) return
    setAvatar(profile.avatar || '')
    form.reset({
      name: profile.name || '',
      mobile: profile.mobile || '',
      email: profile.email || '',
      gender: (profile.gender as ProfileEditForm['gender']) || '1',
    })
  }, [open, profile, form])

  const handleSubmit = form.handleSubmit(async (values) => {
    await UserAPI.updateCurrentUserInfo({
      name: values.name,
      mobile: values.mobile,
      email: values.email,
      gender: values.gender,
      avatar: avatar || profile?.avatar || undefined,
    })
    toast.success('资料已保存')
    await onSuccess()
    onClose()
  })

  const displayName = form.watch('name') || profile?.username || '用户'

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()} size="md" hideFooter hideCloseButton>
      <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-4">
        <h3 className="text-base font-semibold">编辑资料</h3>
        <DialogClose>
          <Button asIcon size="sm" variant="light" colors="neutral" aria-label="关闭">
            <IconX size={16} />
          </Button>
        </DialogClose>
      </div>
      <form className="space-y-1 px-5 py-4" onSubmit={(e) => void handleSubmit(e)}>
        <div className="mb-4 flex items-center gap-4">
          <UserAvatarUpload
            value={avatar}
            size={72}
            fallbackText={displayName}
            onUpload={uploadAndSaveCurrentUserAvatar}
            onChange={(url) => setAvatar(url)}
          />
          <div className="text-description text-sm">点击头像可更换</div>
        </div>
        <FormField name="姓名" required showError={form.formState.errors.name} errorMsg="请输入姓名">
          <Input {...form.register('name', { required: '请输入姓名' })} />
        </FormField>
        <FormField name="手机">
          <Input {...form.register('mobile')} placeholder="请输入手机号" />
        </FormField>
        <FormField
          name="邮箱"
          showError={form.formState.errors.email}
          errorMsg={form.formState.errors.email?.message || '请输入有效邮箱'}
        >
          <Input
            {...form.register('email', {
              pattern: { value: mailRegex, message: '请输入有效的邮箱地址' },
            })}
            placeholder="请输入邮箱"
          />
        </FormField>
        <FormField name="性别">
          <Controller
            control={form.control}
            name="gender"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange} items={genderItems} className="w-full" />
            )}
          />
        </FormField>
        <div className="flex justify-end gap-2 border-t border-[var(--line)] pt-4">
          <Button type="button" variant="light" colors="neutral" onClick={onClose}>
            取消
          </Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? '保存中…' : '保存'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
