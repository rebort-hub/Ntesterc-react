import { create } from 'zustand';
import { isFrontendMode } from '@/constants/access';
import { ROUTE_PATH_ALIAS, ROUTE_TAB_LABELS } from '@/constants/menu';
import { frontendRouteChildren } from '@/routes/frontend.routes';
import { usePermissionStore } from '@/store/usePermissionStore';
import { findRouteBreadcrumbs, findRouteByPath, getAppRouteTree } from '@/utils/framework/routes';
import { stripAppBase } from '@/utils/core/appBase';

export interface TabItem {
  path: string;
  name?: string;
  pinned?: boolean;
}

interface TabsStore {
  tabs: TabItem[];
  activeTab: string;
  refreshKey: number;
  isContentFullscreen: boolean;
  addTab: (path: string) => void;
  removeTab: (path: string) => string | null;
  setActiveTab: (path: string) => void;
  refreshTab: (path: string) => void;
  togglePin: (path: string) => void;
  closeLeft: (path: string) => string | null;
  closeRight: (path: string) => string | null;
  closeOthers: (path: string) => string | null;
  closeAll: () => string | null;
  toggleContentFullscreen: () => void;
  setContentFullscreen: (value: boolean) => void;
}

function normalizeTabPath(path: string): string {
  const stripped = stripAppBase(path.split('?')[0] || path);
  return stripped.startsWith('/') ? stripped : `/${stripped}`;
}

function getTabName(path: string): string | undefined {
  const resolvedPath = ROUTE_PATH_ALIAS[normalizeTabPath(path)] ?? normalizeTabPath(path);
  const tabLabel = ROUTE_TAB_LABELS[resolvedPath];
  if (tabLabel) return tabLabel;

  const trail = findRouteBreadcrumbs(getAppRouteTree(), resolvedPath);
  const last = trail?.[trail.length - 1];
  if (last?.label) return last.label;
  if (last?.name) return last.name;

  const pageRoutes = isFrontendMode() ? frontendRouteChildren : usePermissionStore.getState().pageRoutes;
  const page = findRouteByPath(pageRoutes, resolvedPath);
  if (page?.meta?.name && page.meta.name.includes('.')) {
    return page.meta.name;
  }
  return page?.meta?.label || page?.meta?.name;
}

function sortTabs(tabs: TabItem[]): TabItem[] {
  const pinned = tabs.filter((t) => t.pinned);
  const unpinned = tabs.filter((t) => !t.pinned);
  return [...pinned, ...unpinned];
}

function canClose(tab: TabItem): boolean {
  return !tab.pinned;
}

function resolveActivePath(tabs: TabItem[], currentActive: string): string {
  if (tabs.some((t) => t.path === currentActive)) return currentActive;
  return tabs[tabs.length - 1]?.path ?? '/workbench';
}

export const useTabsStore = create<TabsStore>((set, get) => ({
  tabs: [],
  activeTab: '/workbench',
  refreshKey: 0,
  isContentFullscreen: false,

  addTab: (path) => {
    const { tabs } = get();
    const normalized = normalizeTabPath(path);
    const name = getTabName(normalized);
    const existing = tabs.find((t) => t.path === normalized);
    if (existing) {
      if (!existing.name && name) {
        set({ tabs: tabs.map((t) => (t.path === normalized ? { ...t, name } : t)) });
      }
      return;
    }
    set({ tabs: sortTabs([...tabs, { path: normalized, name, pinned: false }]) });
  },

  removeTab: (path) => {
    const { tabs, activeTab } = get();
    const normalized = normalizeTabPath(path);
    const target = tabs.find((t) => t.path === normalized);
    if (!target || !canClose(target)) return activeTab;

    const index = tabs.findIndex((t) => t.path === normalized);
    const newTabs = tabs.filter((t) => t.path !== normalized);
    let nextPath: string | null = null;

    if (normalized === activeTab && newTabs.length) {
      nextPath = newTabs[Math.min(index, newTabs.length - 1)]?.path ?? newTabs[0].path;
    }

    set({ tabs: newTabs, activeTab: nextPath ?? resolveActivePath(newTabs, activeTab) });
    return nextPath;
  },

  setActiveTab: (path) => set({ activeTab: normalizeTabPath(path) }),

  refreshTab: (path) => {
    const { activeTab } = get();
    if (path === activeTab) {
      set({ refreshKey: Date.now() });
    }
  },

  togglePin: (path) => {
    const { tabs } = get();
    set({
      tabs: sortTabs(tabs.map((t) => (t.path === path ? { ...t, pinned: !t.pinned } : t)))
    });
  },

  closeLeft: (path) => {
    const { tabs, activeTab } = get();
    const index = tabs.findIndex((t) => t.path === path);
    if (index <= 0) return null;

    const newTabs = tabs.filter((t, i) => i >= index || t.pinned);
    let nextPath: string | null = null;
    if (!newTabs.some((t) => t.path === activeTab)) {
      nextPath = path;
    }
    set({ tabs: newTabs, activeTab: nextPath ?? resolveActivePath(newTabs, activeTab) });
    return nextPath;
  },

  closeRight: (path) => {
    const { tabs, activeTab } = get();
    const index = tabs.findIndex((t) => t.path === path);
    if (index < 0 || index >= tabs.length - 1) return null;

    const newTabs = tabs.filter((t, i) => i <= index || t.pinned);
    let nextPath: string | null = null;
    if (!newTabs.some((t) => t.path === activeTab)) {
      nextPath = path;
    }
    set({ tabs: newTabs, activeTab: nextPath ?? resolveActivePath(newTabs, activeTab) });
    return nextPath;
  },

  closeOthers: (path) => {
    const { tabs, activeTab } = get();
    const newTabs = tabs.filter((t) => t.path === path || t.pinned);
    let nextPath: string | null = null;
    if (!newTabs.some((t) => t.path === activeTab)) {
      nextPath = path;
    }
    set({ tabs: sortTabs(newTabs), activeTab: nextPath ?? path });
    return nextPath;
  },

  closeAll: () => {
    const { tabs, activeTab } = get();
    const newTabs = tabs.filter((t) => t.pinned);
    if (!newTabs.length) {
      set({ tabs: [], activeTab: '/workbench' });
      return '/workbench';
    }
    const nextPath = newTabs.some((t) => t.path === activeTab) ? null : newTabs[0].path;
    set({ tabs: newTabs, activeTab: nextPath ?? activeTab });
    return nextPath;
  },

  toggleContentFullscreen: () => set((s) => ({ isContentFullscreen: !s.isContentFullscreen })),
  setContentFullscreen: (value) => set({ isContentFullscreen: value })
}));

export function getTabIcon(path: string) {
  const resolvedPath = ROUTE_PATH_ALIAS[normalizeTabPath(path)] ?? normalizeTabPath(path);
  return findRouteByPath(getAppRouteTree(), resolvedPath)?.meta?.icon;
}
