import { fetchUploadFile } from '@/api/monitor/file'
import { fetchUpdateCurrentUserInfo } from '@/api/system/user'

const AVATAR_UPLOAD_FOLDER = 'avatars'

/** 通过文件管理接口上传头像文件，返回访问 URL */
export async function uploadAvatarFile(file: File): Promise<string> {
  const formData = new FormData()
  formData.append('file', file)
  const result = (await fetchUploadFile(formData, AVATAR_UPLOAD_FOLDER)) as { url?: string }
  if (!result?.url) {
    throw new Error('头像上传失败')
  }
  return result.url
}

/** 上传头像并更新当前登录用户资料 */
export async function uploadAndSaveCurrentUserAvatar(file: File): Promise<string> {
  const url = await uploadAvatarFile(file)
  await fetchUpdateCurrentUserInfo({ avatar: url })
  return url
}
