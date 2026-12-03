import type { BackendPageResult } from '@/api/adapters/page'
import { adaptBackendPage, toBackendPageParams } from '@/api/adapters/page'
import { request } from '@/api/request'
import { MULTIPART_HEADER } from '@/api/shared/invoke'

type UserSearchParams = Api.SystemModule.UserSearchParams

/** 用户分页列表 */
export async function fetchGetUserList(params?: UserSearchParams) {
  const page = await request<BackendPageResult<Api.SystemModule.User>>({
    method: 'get',
    params: toBackendPageParams(params),
    url: '/system/user/list',
  })

  return adaptBackendPage(page, params ?? {})
}

/** 用户详情 */
export function fetchGetUserDetail(id: number) {
  return request<Api.SystemModule.User>({
    method: 'get',
    url: `/system/user/detail/${id}`,
  })
}

/** 创建用户 */
export function fetchCreateUser(data: Api.SystemModule.UserForm) {
  return request<Api.SystemModule.User>({
    method: 'post',
    url: '/system/user/create',
    data,
  })
}

/** 更新用户 */
export function fetchUpdateUser(id: number, data: Api.SystemModule.UserForm) {
  return request<Api.SystemModule.User>({
    method: 'put',
    url: `/system/user/update/${id}`,
    data,
  })
}

/** 删除用户（支持批量） */
export function fetchDeleteUser(ids: number[]) {
  return request<void>({
    method: 'delete',
    url: '/system/user/delete',
    data: ids,
  })
}

/** 批量修改用户状态 */
export function fetchBatchSetUserStatus(data: Api.SystemModule.BatchSetAvailable) {
  return request<void>({
    method: 'patch',
    url: '/system/user/available/setting',
    data,
  })
}

/** 导出用户 */
export function fetchExportUser(data?: unknown) {
  return request<Blob>({
    method: 'post',
    url: '/system/user/export',
    data,
    responseType: 'blob',
  })
}

/** 当前用户详情 */
export function fetchGetCurrentUserInfo() {
  return request<Api.SystemModule.CurrentUserProfile>({
    method: 'get',
    url: '/system/user/current/info',
  })
}

/** 更新当前用户资料 */
export function fetchUpdateCurrentUserInfo(data: Api.SystemModule.CurrentUserProfileForm) {
  return request<Api.SystemModule.CurrentUserProfile>({
    method: 'put',
    url: '/system/user/current/info/update',
    data,
  })
}

/** 上传当前用户头像 */
export function fetchUploadCurrentUserAvatar(body: FormData) {
  return request<{ file_url: string }>({
    method: 'post',
    url: '/system/user/current/avatar/upload',
    data: body,
    headers: MULTIPART_HEADER,
  })
}

/** 修改当前用户密码 */
export function fetchChangeCurrentUserPassword(data: Api.SystemModule.ChangePasswordForm) {
  return request<void>({
    method: 'put',
    url: '/system/user/current/password/change',
    data,
  })
}

/** 重置用户密码 */
export function fetchResetUserPassword(data: { id: number; password: string }) {
  return request<void>({
    method: 'put',
    url: '/system/user/reset/password',
    data,
  })
}

/** 用户注册 */
export function fetchRegisterUser(data: unknown) {
  return request({ 
    method: 'post', 
    url: '/system/user/register', 
    data 
  })
}

/** 忘记密码 */
export function fetchForgetPassword(data: unknown) {
  return request({ 
    method: 'post', 
    url: '/system/user/forget/password', 
    data 
  })
}

/** 下载用户导入模板 */
export function fetchDownloadUserTemplate() {
  return request<Blob>({
    method: 'post',
    url: '/system/user/import/template',
    responseType: 'blob',
  })
}

/** 导入用户 */
export function fetchImportUser(body: FormData) {
  return request({
    method: 'post',
    url: '/system/user/import/data',
    data: body,
    headers: MULTIPART_HEADER,
  })
}

const UserAPI = {
  listUser: fetchGetUserList,
  detailUser: fetchGetUserDetail,
  createUser: fetchCreateUser,
  updateUser: fetchUpdateUser,
  deleteUser: fetchDeleteUser,
  batchUser: fetchBatchSetUserStatus,
  exportUser: fetchExportUser,
  getCurrentUserInfo: fetchGetCurrentUserInfo,
  updateCurrentUserInfo: fetchUpdateCurrentUserInfo,
  uploadCurrentUserAvatar: fetchUploadCurrentUserAvatar,
  changeCurrentUserPassword: fetchChangeCurrentUserPassword,
  resetUserPassword: fetchResetUserPassword,
  registerUser: fetchRegisterUser,
  forgetPassword: fetchForgetPassword,
  downloadTemplateUser: fetchDownloadUserTemplate,
  importUser: fetchImportUser,
}

export default UserAPI

export const listUserApi = fetchGetUserList
export const getUserDetailApi = fetchGetUserDetail
export const createUserApi = fetchCreateUser
export const updateUserApi = fetchUpdateUser
export const deleteUserApi = fetchDeleteUser
export const batchUserApi = fetchBatchSetUserStatus
export const exportUserApi = fetchExportUser
export const getCurrentUserInfoApi = fetchGetCurrentUserInfo
export const registerUserApi = fetchRegisterUser
export const resetUserPasswordApi = fetchResetUserPassword
export const importUserApi = fetchImportUser
export const downloadUserTemplateApi = fetchDownloadUserTemplate
