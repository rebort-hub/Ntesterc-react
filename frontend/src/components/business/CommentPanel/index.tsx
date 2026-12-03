import { useCallback, useEffect, useState } from 'react'
import { IconMessageCircle } from '@tabler/icons-react'
import {
  createCommentApi,
  deleteCommentApi,
  getCommentTreeApi,
  updateCommentApi,
  type CommentAttachment,
  type CommentItem,
} from '@/api/comment'
import toast from '@/utils/core/toast'
import CommentComposer from './CommentComposer'
import CommentItemView from './CommentItem'
import './comment-panel.css'

export type CommentPanelProps = {
  /** 业务实体类型，如 defect / requirement */
  entityType: string
  /** 业务实体主键 */
  entityId?: number | null
  /** 只读模式（隐藏发表与操作） */
  readOnly?: boolean
  /** 额外 class */
  className?: string
  /** 标题，默认「评论」 */
  title?: string
}

export default function CommentPanel({
  entityType,
  entityId,
  readOnly = false,
  className,
  title = '评论',
}: CommentPanelProps) {
  const [loading, setLoading] = useState(false)
  const [total, setTotal] = useState(0)
  const [items, setItems] = useState<CommentItem[]>([])
  const [replyTo, setReplyTo] = useState<CommentItem | null>(null)

  const load = useCallback(async () => {
    if (!entityId) {
      setItems([])
      setTotal(0)
      return
    }
    setLoading(true)
    try {
      const data = await getCommentTreeApi(entityType, entityId)
      setItems(data.items || [])
      setTotal(data.total || 0)
    } catch (e: any) {
      toast.error(e?.message || '加载评论失败')
    } finally {
      setLoading(false)
    }
  }, [entityType, entityId])

  useEffect(() => {
    void load()
  }, [load])

  const handleCreate = async (payload: {
    content: string
    attachments: CommentAttachment[]
  }) => {
    if (!entityId) return
    await createCommentApi({
      entity_type: entityType,
      entity_id: entityId,
      parent_id: replyTo?.id ?? null,
      content: payload.content,
      attachments: payload.attachments,
    })
    setReplyTo(null)
    toast.success(replyTo ? '回复成功' : '评论成功')
    await load()
  }

  const handleUpdate = async (
    id: number,
    payload: { content: string; attachments: CommentAttachment[] },
  ) => {
    await updateCommentApi(id, {
      content: payload.content,
      attachments: payload.attachments,
    })
    toast.success('评论已更新')
    await load()
  }

  const handleDelete = async (id: number) => {
    await deleteCommentApi([id])
    toast.success('评论已删除')
    if (replyTo?.id === id) setReplyTo(null)
    await load()
  }

  if (!entityId) {
    return (
      <section className={`comment-panel ${className || ''}`.trim()}>
        <div className="comment-panel-empty">保存后即可开始讨论</div>
      </section>
    )
  }

  return (
    <section className={`comment-panel ${className || ''}`.trim()}>
      <header className="comment-panel-header">
        <div className="comment-panel-title">
          <IconMessageCircle size={18} stroke={1.6} />
          <h3>{title}</h3>
          <span className="comment-count">{total}</span>
        </div>
        {loading ? <span className="comment-panel-loading">同步中…</span> : null}
      </header>

      <div className="comment-panel-list">
        {!loading && items.length === 0 ? (
          <div className="comment-panel-empty">暂无评论，来写下第一条反馈吧</div>
        ) : (
          items.map((item) => (
            <CommentItemView
              key={item.id}
              item={item}
              onReply={setReplyTo}
              onUpdate={handleUpdate}
              onDelete={handleDelete}
              replyTargetId={replyTo?.id}
              readOnly={readOnly}
            />
          ))
        )}
      </div>

      {!readOnly ? (
        <div className="comment-panel-composer">
          <CommentComposer
            key={replyTo ? `reply-${replyTo.id}` : 'root'}
            placeholder={replyTo ? `回复 ${replyTo.author?.name || '用户'}…` : '针对该问题发表评论或补充材料…'}
            replyHint={
              replyTo
                ? replyTo.author?.name || replyTo.author?.username || '用户'
                : null
            }
            onCancelReply={replyTo ? () => setReplyTo(null) : undefined}
            onSubmit={handleCreate}
          />
        </div>
      ) : null}
    </section>
  )
}
