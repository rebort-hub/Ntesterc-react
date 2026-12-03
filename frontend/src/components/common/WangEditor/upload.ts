import { uploadCommentAttachmentApi } from '@/api/comment'
import { resolveResourceUrl } from '@/utils/core/resourceUrl'
import toast from '@/utils/core/toast'

export type EditorUploadResult = {
  url: string
  alt?: string
  poster?: string
}

export type EditorUploadFn = (file: File) => Promise<EditorUploadResult>


export const defaultEditorUpload: EditorUploadFn = async (file) => {
  const result = await uploadCommentAttachmentApi(file)
  const url = resolveResourceUrl(result.url || result.path || '')
  if (!url) {
    throw new Error('上传成功但未返回可访问地址')
  }
  return {
    url,
    alt: result.origin_name || result.name || file.name,
  }
}

export async function runEditorUpload(
  file: File,
  upload: EditorUploadFn = defaultEditorUpload,
): Promise<EditorUploadResult> {
  try {
    return await upload(file)
  } catch (e: any) {
    const msg = e?.message || '上传失败'
    toast.error(msg)
    throw e instanceof Error ? e : new Error(msg)
  }
}
