import { listNoticeAvailableApi } from '@/api/system/notice';
import { STORAGE_KEYS } from '@/constants/app';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface NoticeItem {
  id?: number | string;
  [key: string]: unknown;
}

interface NoticeStore {
  noticeList: NoticeItem[];
  total: number;
  isNoticeLoaded: boolean;
  readIds: Array<number | string>;
  getNotice: () => Promise<void>;
  isRead: (id: number | string) => boolean;
  markAsRead: (id: number | string) => void;
  markAllAsRead: (ids?: Array<number | string>) => void;
  clearReadState: (id: number | string) => void;
  clearUserInfo: () => void;
}

function countUnread(items: NoticeItem[], readIds: Array<number | string>) {
  return items.filter(
    (item) =>
      item.id != null && !readIds.some((readId) => String(readId) === String(item.id)),
  ).length;
}

export const useNoticeStore = create<NoticeStore>()(
  persist(
    (set, get) => ({
      noticeList: [],
      total: 0,
      isNoticeLoaded: false,
      readIds: [],

      getNotice: async () => {
        const res = (await listNoticeAvailableApi()) as { records?: NoticeItem[]; items?: NoticeItem[] };
        const items = (res?.records ?? res?.items ?? []).filter((item) => item.id != null);
        const itemIdSet = new Set(items.map((item) => String(item.id)));
        const readIds = get().readIds.filter((id) => itemIdSet.has(String(id)));
        set({
          noticeList: items,
          total: countUnread(items, readIds),
          isNoticeLoaded: true,
          readIds,
        });
      },

      isRead: (id) => {
        if (id == null) return true;
        return get().readIds.some((readId) => String(readId) === String(id));
      },

      markAsRead: (id) => {
        if (id == null) return;
        const readIds = get().readIds.some((readId) => String(readId) === String(id))
          ? get().readIds
          : [...get().readIds, id];
        const noticeList = get().noticeList;
        set({ readIds, total: countUnread(noticeList, readIds) });
      },

      markAllAsRead: (ids = []) => {
        const targets = ids.length
          ? ids
          : get().noticeList.map((item) => item.id).filter((id) => id != null);
        const readSet = new Set(get().readIds.map((id) => String(id)));
        targets.forEach((id) => readSet.add(String(id)));
        const readIds = [...readSet];
        const noticeList = get().noticeList;
        set({ readIds, total: countUnread(noticeList, readIds) });
      },

      clearReadState: (id) => {
        if (id == null) return;
        const readIds = get().readIds.filter((readId) => String(readId) !== String(id));
        const noticeList = get().noticeList;
        set({
          readIds,
          total: countUnread(noticeList, readIds),
        });
      },

      clearUserInfo: () => {
        set({
          noticeList: [],
          total: 0,
          isNoticeLoaded: false,
          readIds: []
        });
      }
    }),
    {
      name: STORAGE_KEYS.NOTICE_READ,
      partialize: (state) => ({ readIds: state.readIds })
    }
  )
);

export default useNoticeStore;
