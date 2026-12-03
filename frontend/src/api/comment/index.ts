import { request } from '@/api/request'

export type CommentAttachment = {
  name: string
  origin_name: string
  url: string
  path?: string | null
  size?: number | null
  content_type?: string | null
}

export type CommentAuthor = {
  id?: number | null
  name?: string | null
  username?: string | null
  avatar?: string | null
}

export type CommentItem = {
  id: number
  entity_type: string
  entity_id: number
  parent_id?: number | null
  root_id?: number | null
  content: string
  attachments?: CommentAttachment[]
  author?: CommentAuthor | null
  reply_to?: CommentAuthor | null
  replies?: CommentItem[]
  can_edit?: boolean
  can_delete?: boolean
  created_time?: string
  updated_time?: string
  created_id?: number | null
}

export type CommentTree = {
  entity_type: string
  entity_id: number
  total: number
  items: CommentItem[]
}

export type CommentCreatePayload = {
  entity_type: string
  entity_id: number
  parent_id?: number | null
  content: string
  attachments?: CommentAttachment[]
  status?: string
  description?: string | null
}

export type CommentUpdatePayload = {
  content: string
  attachments?: CommentAttachment[]
  status?: string
  description?: string | null
}

const BASE = '/comment'

export function getCommentTreeApi(entityType: string, entityId: number) {
  return request<CommentTree>({
    method: 'get',
    url: `${BASE}/tree`,
    params: { entity_type: entityType, entity_id: entityId },
  })
}

export function getCommentDetailApi(id: number) {
  return request<CommentItem>({
    method: 'get',
    url: `${BASE}/detail/${id}`,
  })
}

export function createCommentApi(data: CommentCreatePayload) {
  return request<CommentItem>({
    method: 'post',
    url: `${BASE}/create`,
    data,
  })
}

export function updateCommentApi(id: number, data: CommentUpdatePayload) {
  return request<CommentItem>({
    method: 'put',
    url: `${BASE}/update/${id}`,
    data,
  })
}

export function deleteCommentApi(ids: number[]) {
  return request<void>({
    method: 'delete',
    url: `${BASE}/delete`,
    data: ids,
  })
}

export function uploadCommentAttachmentApi(file: File) {
  const form = new FormData()
  form.append('file', file)
  return request<CommentAttachment>({
    method: 'post',
    url: `${BASE}/upload`,
    data: form,
  })
}
