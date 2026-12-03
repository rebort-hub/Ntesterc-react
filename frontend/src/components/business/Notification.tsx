import { useMemo, useState, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { formatDate } from '@/utils/core/date';
import { Dialog, DialogClose } from '@ntestercui/Dialog';
import { ToolbarButton } from '@/components/core/toolbar';
import { Popover } from '../ntestercui/Popover';
import Tag from '../ntestercui/Tag';
import type { Notification as NotificationData, NoticeItem } from '@/types/system';

interface NotificationProps extends ComponentProps<typeof Popover> {
  data?: NotificationData;
  readIds?: Array<number | string>;
  onMarkAllAsRead?: () => void;
  onNoticeClick?: (id: string) => void;
}

type PanelCategory = 'all' | 'notice' | 'message' | 'todo';

type PanelItem = NoticeItem & {
  kind: 'notice' | 'message' | 'todo';
};

const CATEGORY_LABEL: Record<Exclude<PanelCategory, 'all'>, string> = {
  notice: '公告',
  message: '消息',
  todo: '待办',
};

const CONTENT_PREVIEW_THRESHOLD = 90;

function formatItemTime(createAt: string | number) {
  const raw = typeof createAt === 'number' ? createAt * 1000 : Number(createAt) * 1000;
  const date = Number.isNaN(raw) ? new Date() : new Date(raw);
  return formatDate(date, { formatStr: 'yyyy/MM/dd HH:mm' });
}

function needsContentExpand(item: PanelItem) {
  const plain = item.content?.trim() ?? '';
  const html = item.htmlContent?.trim() ?? '';
  return plain.length > CONTENT_PREVIEW_THRESHOLD || html.length > CONTENT_PREVIEW_THRESHOLD;
}

function isItemRead(readIds: Array<number | string>, id: string) {
  return readIds.some((readId) => String(readId) === String(id));
}

export default function Notification({
  trigger,
  data,
  readIds = [],
  onMarkAllAsRead,
  onNoticeClick,
  ...popoverProps
}: NotificationProps) {
  const { t } = useTranslation();
  const [activeCategory, setActiveCategory] = useState<PanelCategory>('all');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [detailItem, setDetailItem] = useState<PanelItem | null>(null);

  const countUnread = (items: Array<{ id: string }>) =>
    items.filter((item) => item.id && !isItemRead(readIds, item.id)).length;

  const categories = useMemo(() => {
    const list: Array<{ key: PanelCategory; label: string; count: number; total: number }> = [];
    const noticeItems = data?.notice ?? [];
    const messageItems = data?.message ?? [];
    const todoItems = data?.todo ?? [];
    const noticeUnread = countUnread(noticeItems);
    const messageUnread = countUnread(messageItems);
    const todoUnread = countUnread(todoItems);
    const totalItems = noticeItems.length + messageItems.length + todoItems.length;
    const totalUnread = noticeUnread + messageUnread + todoUnread;

    if (totalItems > 0) {
      list.push({ key: 'all', label: '全部', count: totalUnread, total: totalItems });
    }
    if (noticeItems.length > 0) {
      list.push({ key: 'notice', label: CATEGORY_LABEL.notice, count: noticeUnread, total: noticeItems.length });
    }
    if (messageItems.length > 0) {
      list.push({ key: 'message', label: CATEGORY_LABEL.message, count: messageUnread, total: messageItems.length });
    }
    if (todoItems.length > 0) {
      list.push({ key: 'todo', label: CATEGORY_LABEL.todo, count: todoUnread, total: todoItems.length });
    }
    return list;
  }, [data, readIds]);

  const displayItems = useMemo<PanelItem[]>(() => {
    const notice = (data?.notice ?? []).map((item) => ({ ...item, kind: 'notice' as const }));
    const message = (data?.message ?? []).map((item) => ({
      id: item.id,
      title: item.username,
      content: item.content,
      htmlContent: item.content,
      tag: item.emphasis || '消息',
      tagLevel: 'medium' as const,
      createAt: item.createAt,
      kind: 'message' as const,
    }));
    const todo = (data?.todo ?? []).map((item) => ({ ...item, kind: 'todo' as const }));
    if (activeCategory === 'notice') return notice;
    if (activeCategory === 'message') return message;
    if (activeCategory === 'todo') return todo;
    return [...notice, ...message, ...todo].sort(
      (a, b) => Number(b.createAt) - Number(a.createAt),
    );
  }, [activeCategory, data]);

  const hasUnread = useMemo(() => {
    const ids = [
      ...(data?.notice ?? []).map((item) => item.id),
      ...(data?.message ?? []).map((item) => item.id),
      ...(data?.todo ?? []).map((item) => item.id),
    ];
    return ids.some((id) => id && !isItemRead(readIds, id));
  }, [data, readIds]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const openDetail = (item: PanelItem) => {
    setDetailItem(item);
  };

  const tagColors: Record<'low' | 'medium' | 'high', ComponentProps<typeof Tag>['colors']> = {
    low: 'neutral',
    medium: 'primary',
    high: 'danger',
  };

  const detailHtml = detailItem?.htmlContent?.trim() || detailItem?.content || '';
  const detailIsHtml = Boolean(detailItem?.htmlContent?.includes('<'));

  return (
    <>
      <Popover
        hiddenArrow
        className="header-notify-panel origin-top-right !p-0"
        align="end"
        alignOffset={-8}
        sideOffset={8}
        trigger={trigger}
        {...popoverProps}
      >
        <div className="header-notify-panel__head">
          <span className="header-notify-panel__title">{t('common.notifications')}</span>
          <button
            type="button"
            className="header-notify-panel__mark-all"
            disabled={!hasUnread}
            onClick={onMarkAllAsRead}
          >
            {t('common.markAsRead')}
          </button>
        </div>

        {categories.length > 1 ? (
          <div className="header-notify-panel__tabs">
            {categories.map((cat) => (
              <button
                key={cat.key}
                type="button"
                className={cn('header-notify-panel__tab', activeCategory === cat.key && 'is-active')}
                onClick={() => setActiveCategory(cat.key)}
              >
                <span>{cat.label}</span>
                {cat.count > 0 ? (
                  <span className="header-notify-panel__tab-badge">
                    {cat.count > 99 ? '99+' : cat.count}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        ) : null}

        <div className="header-notify-panel__body">
          {!displayItems.length ? (
            <div className="header-notify-panel__empty">暂无新消息</div>
          ) : (
            displayItems.map((item) => {
              const expanded = expandedIds.has(item.id);
              const expandable = needsContentExpand(item);
              const tagLevel = item.tagLevel ?? 'low';
              const unread = !isItemRead(readIds, item.id);
              return (
                <div
                  key={`${item.kind}-${item.id}`}
                  className={cn('header-notify-panel__item', unread ? 'is-unread' : 'is-read')}
                >
                  <div className="header-notify-panel__item-head">
                    <div
                      className={cn(
                        'header-notify-panel__item-title',
                        !expanded && 'is-clamped',
                        onNoticeClick && unread && 'is-link',
                      )}
                      onClick={() => unread && onNoticeClick?.(item.id)}
                    >
                      {item.title}
                    </div>
                    {onNoticeClick && unread ? (
                      <button
                        type="button"
                        className="header-notify-panel__confirm-btn"
                        onClick={() => onNoticeClick(item.id)}
                      >
                        确认
                      </button>
                    ) : onNoticeClick && !unread ? (
                      <Tag size="sm" colors="secondary" bordered className="header-notify-panel__read-tag">
                        已读
                      </Tag>
                    ) : null}
                  </div>

                  <div className="header-notify-panel__item-meta">
                    {item.tag ? (
                      <Tag size="sm" colors={tagColors[tagLevel]} className="header-notify-panel__item-tag">
                        {item.tag}
                      </Tag>
                    ) : null}
                    <span className="header-notify-panel__item-time">{formatItemTime(item.createAt)}</span>
                  </div>

                  {item.content ? (
                    <div
                      className={cn(
                        'header-notify-panel__item-content-wrap',
                        expandable && (expanded ? 'is-expanded' : 'is-collapsed'),
                      )}
                    >
                      <div className="header-notify-panel__item-content">{item.content}</div>
                    </div>
                  ) : null}

                  {expandable ? (
                    <div className="header-notify-panel__item-actions">
                      <button
                        type="button"
                        className="header-notify-panel__action-btn"
                        onClick={() => toggleExpand(item.id)}
                      >
                        {expanded ? '收起' : '展开'}
                      </button>
                      <button
                        type="button"
                        className="header-notify-panel__action-btn is-primary"
                        onClick={() => openDetail(item)}
                      >
                        详情
                      </button>
                    </div>
                  ) : item.content ? (
                    <div className="header-notify-panel__item-actions">
                      <button
                        type="button"
                        className="header-notify-panel__action-btn is-primary"
                        onClick={() => openDetail(item)}
                      >
                        详情
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      </Popover>

      <Dialog
        hideFooter
        open={Boolean(detailItem)}
        onOpenChange={(open) => {
          if (!open) setDetailItem(null);
        }}
        title="消息详情"
        size="lg"
      >
        {detailItem ? (
          <div className="module-dialog-body">
            <div className="header-notify-detail__meta">
              <div className="header-notify-detail__meta-item is-wide">
                <span className="header-notify-detail__meta-label">消息标题</span>
                <span className="header-notify-detail__meta-value">{detailItem.title || '—'}</span>
              </div>
              <div className="header-notify-detail__meta-item">
                <span className="header-notify-detail__meta-label">消息类型</span>
                <span className="header-notify-detail__meta-value">{detailItem.tag || '—'}</span>
              </div>
              <div className="header-notify-detail__meta-item">
                <span className="header-notify-detail__meta-label">发送时间</span>
                <span className="header-notify-detail__meta-value">
                  {formatItemTime(detailItem.createAt)}
                </span>
              </div>
            </div>

            <div className="header-notify-detail__content-title">消息内容</div>
            {detailIsHtml ? (
              <div
                className="header-notify-detail__content"
                dangerouslySetInnerHTML={{ __html: detailHtml }}
              />
            ) : (
              <div className="header-notify-detail__content whitespace-pre-wrap">{detailHtml}</div>
            )}

            <div className="flex justify-end">
              <DialogClose asChild>
                <ToolbarButton action="cancel">关闭</ToolbarButton>
              </DialogClose>
            </div>
          </div>
        ) : null}
      </Dialog>
    </>
  );
}
