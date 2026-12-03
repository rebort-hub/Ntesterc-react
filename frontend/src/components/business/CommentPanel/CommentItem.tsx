import { useState } from 'react'
import { IconCornerUpLeft, IconPencil, IconTrash } from '@tabler/icons-react'
import { Avatar } from '@ntestercui/Avatar'
import { Button } from '@ntestercui/Button'
import type { CommentAttachment, CommentItem as CommentItemType } from '@/api/comment'
import { resolveUserAvatar } from '@/utils/modules/system/userAvatar'
import { confirm } from '@/utils/core/modal'
import AttachmentThumbs from './AttachmentThumbs'
import CommentComposer from './CommentComposer'
import { authorInitial } from './utils'
import RichHtml from './RichHtml'

type Props = {
  item: CommentItemType
  depth?: number
  onReply: (item: CommentItemType) => void
  onUpdate: (
    id: number,
    payload: { content: string; attachments: CommentAttachment[] },
  ) => Promise<void>
  onDelete: (id: number) => Promise<void>
  replyTargetId?: number | null
  readOnly?: boolean
}

export default function CommentItemView({
  item,
  depth = 0,
  onReply,
  onUpdate,
  onDelete,
  replyTargetId,
  readOnly,
}: Props) {
  const [editing, setEditing] = useState(false)
  const authorName = item.author?.name || item.author?.username || '用户'
  const avatar = resolveUserAvatar(item.author?.avatar || undefined)
  const attachments = item.attachments || []
  const replies = item.replies || []
  const isNested = depth > 0

  return (
    <div className={`comment-item${isNested ? ' is-nested' : ''}`}>
      <Avatar
        size="sm"
        src={avatar}
        alt={authorName}
        fallback={authorInitial(authorName)}
        className="comment-avatar shrink-0"
      />

      <div className="comment-item-body min-w-0 flex-1">
        <div className="comment-item-meta">
          <div className="comment-item-author">
            <span className="comment-author-name">{authorName}</span>
            {item.reply_to?.name || item.reply_to?.username ? (
              <span className="comment-reply-to">
                回复 <em>{item.reply_to.name || item.reply_to.username}</em>
              </span>
            ) : null}
          </div>
          <time className="comment-time">{item.created_time || ''}</time>
        </div>

        {editing ? (
          <CommentComposer
            compact
            autoFocus
            submitLabel="保存"
            initialContent={item.content || ''}
            initialAttachments={attachments}
            onCancel={() => setEditing(false)}
            onSubmit={async (payload) => {
              await onUpdate(item.id, payload)
              setEditing(false)
            }}
          />
        ) : (
          <>
            <RichHtml html={item.content} className="comment-content prose-comment" />
            <AttachmentThumbs items={attachments} />
            {!readOnly ? (
              <div className="comment-item-actions">
                <Button
                  type="button"
                  size="sm"
                  variant="light"
                  colors="neutral"
                  className="comment-action-btn"
                  onClick={() => onReply(item)}
                >
                  <IconCornerUpLeft size={14} />
                  回复
                </Button>
                {item.can_edit ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="light"
                    colors="neutral"
                    className="comment-action-btn"
                    onClick={() => setEditing(true)}
                  >
                    <IconPencil size={14} />
                    编辑
                  </Button>
                ) : null}
                {item.can_delete ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="light"
                    colors="neutral"
                    className="comment-action-btn is-danger"
                    onClick={() => {
                      confirm({
                        title: '删除评论',
                        content: '确定删除该评论吗？其下回复将一并删除。',
                        okType: 'danger',
                        onOk: async () => {
                          await onDelete(item.id)
                        },
                      })
                    }}
                  >
                    <IconTrash size={14} />
                    删除
                  </Button>
                ) : null}
                {replyTargetId === item.id ? (
                  <span className="comment-replying-tag">回复中</span>
                ) : null}
              </div>
            ) : null}
          </>
        )}

        {replies.length > 0 ? (
          <div className="comment-replies">
            {replies.map((child) => (
              <CommentItemView
                key={child.id}
                item={child}
                depth={depth + 1}
                onReply={onReply}
                onUpdate={onUpdate}
                onDelete={onDelete}
                replyTargetId={replyTargetId}
                readOnly={readOnly}
              />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  )
}
