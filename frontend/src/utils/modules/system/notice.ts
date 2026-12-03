import type { Notification, NoticeItem } from '@/types/system';

interface ApiNoticeItem {
  id?: number | string;
  notice_title?: string;
  notice_content?: string;
  notice_type?: string;
  created_time?: string;
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function toUnixSeconds(time?: string): number {
  if (!time) return Math.floor(Date.now() / 1000);
  const ts = Date.parse(time.includes('T') ? time : time.replace(' ', 'T'));
  return Number.isNaN(ts) ? Math.floor(Date.now() / 1000) : Math.floor(ts / 1000);
}

export function mapNoticeListToNotificationData(items: ApiNoticeItem[]): Notification {
  const notice: NoticeItem[] = items.map((item) => ({
    id: String(item.id ?? ''),
    title: item.notice_title || '',
    content: stripHtml(item.notice_content || ''),
    htmlContent: item.notice_content || '',
    tag: item.notice_type === '2' ? '公告' : '通知',
    tagLevel: item.notice_type === '2' ? 'low' : 'medium',
    createAt: toUnixSeconds(item.created_time),
  }));

  return { message: [], notice, todo: [] };
}
