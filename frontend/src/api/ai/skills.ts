import { request } from '@/api/request'
import { MULTIPART_HEADER } from '@/api/shared/invoke'

export interface SkillItem {
  name: string
  description?: string
  version?: string
  tags?: string[]
  author?: string
  skill_type?: string
  scope?: string
  created_time?: string
  updated_time?: string
}

export interface SkillFileItem {
  name: string
  path?: string
  type?: string
  is_dir?: boolean
  size?: number
  modified_time?: string
}

/** 技能列表 */
export function fetchGetSkillsList(forceRefresh = false) {
  return request<{ skills?: SkillItem[] }>({
    method: 'get',
    url: '/ai/ai_skills/list',
    params: { force_refresh: forceRefresh },
  })
}

/** 技能详情 */
export function fetchGetSkillDetail(name: string) {
  return request<{ content?: string }>({
    method: 'get',
    url: `/ai/ai_skills/detail/${name}`,
  })
}

/** 通过文件创建技能 */
export function fetchCreateSkillWithFile(name: string, file: File) {
  const formData = new FormData()
  formData.append('file', file)
  return request({
    method: 'post',
    url: `/ai/ai_skills/create/${name}`,
    data: formData,
    headers: MULTIPART_HEADER,
  })
}

/** 通过 URL 创建技能 */
export function fetchCreateSkillWithUrl(name: string, url: string) {
  return request({
    method: 'post',
    url: `/ai/ai_skills/create/${name}`,
    data: { url },
  })
}

/** 更新技能 */
export function fetchUpdateSkill(name: string, content: string) {
  return request({
    method: 'put',
    url: `/ai/ai_skills/update/${name}`,
    data: { content },
  })
}

/** 删除技能 */
export function fetchDeleteSkill(name: string) {
  return request({
    method: 'delete',
    url: `/ai/ai_skills/delete/${name}`,
  })
}

/** 技能文件列表 */
export function fetchGetSkillFileList(path?: string) {
  return request<{ items?: SkillFileItem[]; current_path?: string }>({
    method: 'get',
    url: '/ai/ai_skills/file/list',
    params: path ? { path } : {},
  })
}

/** 读取技能文件 */
export function fetchReadSkillFile(path: string) {
  return request<{ content?: string; path?: string }>({
    method: 'post',
    url: '/ai/ai_skills/file/read',
    data: { path },
  })
}

export const listSkillsApi = fetchGetSkillsList
export const deleteSkillApi = fetchDeleteSkill
export const getSkillDetailApi = fetchGetSkillDetail
export const createSkillWithFileApi = fetchCreateSkillWithFile
export const createSkillWithUrlApi = fetchCreateSkillWithUrl
export const updateSkillApi = fetchUpdateSkill
export const listSkillFilesApi = fetchGetSkillFileList
export const readSkillFileApi = fetchReadSkillFile

const SkillsAPI = {
  listSkills: fetchGetSkillsList,
  detailSkill: fetchGetSkillDetail,
  createSkillWithFile: fetchCreateSkillWithFile,
  createSkillWithUrl: fetchCreateSkillWithUrl,
  updateSkill: fetchUpdateSkill,
  deleteSkill: fetchDeleteSkill,
  listSkillFiles: fetchGetSkillFileList,
  readSkillFile: fetchReadSkillFile,
}

export default SkillsAPI
