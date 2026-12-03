import { request } from '@/api/request'

/** 获取我的偏好设置 */
export function fetchGetMyPreference(prefKey: string) {
  return request<{ pref_value?: string; data?: { pref_value?: string } }>({
    method: 'get',
    url: `/ex/ex_user_preference/my/key/${encodeURIComponent(prefKey)}`,
    skipErrorToast: true,
  })
}

/** 设置我的偏好 */
export function fetchSetMyPreference(prefKey: string, body: { pref_value: string }) {
  return request({ 
    method: 'put', 
    url: `/ex/ex_user_preference/my/key/${encodeURIComponent(prefKey)}`, 
    data: body 
  })
}

const UserPreferenceAPI = {
  getMyPreference: fetchGetMyPreference,
  setMyPreference: fetchSetMyPreference,
}

export default UserPreferenceAPI

export const getMyPreferenceApi = fetchGetMyPreference
export const setMyPreferenceApi = fetchSetMyPreference
