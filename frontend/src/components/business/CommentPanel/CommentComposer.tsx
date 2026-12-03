import { useRef, useState } from 'react'
import { IconPaperclip, IconSend, IconX } from '@tabler/icons-react'
import { Button } from '@ntestercui/Button'
import type { CommentAttachment } from '@/api/comment'
import { uploadCommentAttachmentApi } from '@/api/comment'
import WangEditor, { isWangEditorEmpty } from '@/components/common/WangEditor'
import toast from '@/utils/core/toast'
import AttachmentThumbs from './AttachmentThumbs'

type Props = {
  placeholder?: string
  submitLabel?: string
  initialContent?: string
  initialAttachments?: CommentAttachment[]
  replyHint?: string | null
  onCancelReply?: () => void
  onCancel?: () => void
  onSubmit: (payload: { content: string; attachments: CommentAttachment[] }) => Promise<void>
  autoFocus?: boolean
  compact?: boolean
}

const MAX_FILES = 20
const ACCEPT =
  'image/*,video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.pdf,.doc,.docx,.xls,.xlsx,.txt,.csv,.zip'

const EMPTY_HINT = '<p>（见附件）</p>'
const EMPTY_ATTACHMENTS: CommentAttachment[] = []

export default function CommentComposer({
  placeholder = '写下你的评论…',
  submitLabel = '发送',
  initialContent = '',
  initialAttachments = EMPTY_ATTACHMENTS,
  replyHint,
  onCancelReply,
  onCancel,
  onSubmit,
  compact,
}: Props) {
  const [html, setHtml] = useState(initialContent)
  const [attachments, setAttachments] = useState<CommentAttachment[]>(
    initialAttachments.length ? initialAttachments : [],
  )
  const [uploading, setUploading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [editorKey, setEditorKey] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const canSubmit =
    (!isWangEditorEmpty(html) || attachments.length > 0) && !uploading && !submitting

  const uploadFiles = async (files: File[]) => {
    if (!files.length) return
    const remain = MAX_FILES - attachments.length
    if (remain <= 0) {
      toast.warning(`最多上传 ${MAX_FILES} 个附件`)
      return
    }
    const list = files.slice(0, remain)
    setUploading(true)
    try {
      const uploaded: CommentAttachment[] = []
      for (const file of list) {
        const result = await uploadCommentAttachmentApi(file)
        uploaded.push(result)
      }
      setAttachments((prev) => [...prev, ...uploaded])
      if (uploaded.length) toast.success(`已添加 ${uploaded.length} 个附件`)
    } catch (e: any) {
      toast.error(e?.message || '附件上传失败')
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const handleUpload = async (files: FileList | null) => {
    if (!files?.length) return
    await uploadFiles(Array.from(files))
  }

  const handleSubmit = async () => {
    if (!canSubmit) return
    const content = isWangEditorEmpty(html)
      ? attachments.length
        ? EMPTY_HINT
        : ''
      : html
    if (!content && !attachments.length) {
      toast.warning('请输入评论内容或上传附件')
      return
    }
    setSubmitting(true)
    try {
      await onSubmit({ content, attachments })
      setHtml('')
      setAttachments([])
      setEditorKey((k) => k + 1)
    } catch (e: any) {
      toast.error(e?.message || '发送失败')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className={`comment-composer${compact ? ' is-compact' : ''}`}>
      {replyHint ? (
        <div className="comment-reply-hint">
          <span>
            回复 <strong>{replyHint}</strong>
          </span>
          {onCancelReply ? (
            <button type="button" className="comment-link-btn" onClick={onCancelReply}>
              <IconX size={14} />
              取消
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="comment-composer-editor">
        <WangEditor
          key={editorKey}
          value={html}
          onChange={setHtml}
          placeholder={placeholder}
          height={compact ? 180 : 240}
          mode="default"
        />
      </div>

      <AttachmentThumbs
        items={attachments}
        editable
        onRemove={(index) => setAttachments((prev) => prev.filter((_, i) => i !== index))}
      />

      <div className="comment-composer-toolbar">
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            multiple
            accept={ACCEPT}
            className="hidden"
            onChange={(e) => void handleUpload(e.target.files)}
          />
          <Button
            type="button"
            size="sm"
            variant="light"
            colors="neutral"
            disabled={uploading || submitting}
            onClick={() => inputRef.current?.click()}
          >
            <IconPaperclip size={16} />
            {uploading ? '上传中…' : '附件'}
          </Button>
        </div>
        <div className="flex items-center gap-2">
          {onCancel ? (
            <Button
              type="button"
              size="sm"
              variant="light"
              colors="neutral"
              disabled={submitting}
              onClick={onCancel}
            >
              取消
            </Button>
          ) : null}
          <Button type="button" size="sm" disabled={!canSubmit} onClick={() => void handleSubmit()}>
            <IconSend size={15} />
            {submitting ? '发送中…' : submitLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}
