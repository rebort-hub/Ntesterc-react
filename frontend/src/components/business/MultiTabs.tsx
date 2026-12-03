import { useEffect, useMemo, useCallback, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { ContextMenu, DropdownMenu } from 'radix-ui';
import {
  IconArrowsMaximize,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconPin,
  IconRefresh,
  IconX,
  IconCircleX
} from '@tabler/icons-react';
import { cn } from '@/lib/utils';
import { getTabIcon, useTabsStore } from '@/store/tabs';
import type { TabItem } from '@/store/tabs';
import MenuTitle from './MenuTitle';
import { Button } from '@ntestercui/Button';

export default function MultiTabs() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const {
    tabs,
    activeTab,
    isContentFullscreen,
    addTab,
    removeTab,
    setActiveTab,
    refreshTab,
    togglePin,
    closeLeft,
    closeRight,
    closeOthers,
    closeAll,
    toggleContentFullscreen
  } = useTabsStore();

  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    addTab(pathname);
    setActiveTab(pathname);
  }, [pathname, addTab, setActiveTab]);

  useEffect(() => {
    const list = listRef.current;
    if (!list || !activeTab) return;
    const activeEl = list.querySelector<HTMLElement>(`[data-tab-path="${CSS.escape(activeTab)}"]`);
    activeEl?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
  }, [activeTab, tabs.length]);

  const handleTabsWheel = useCallback((event: React.WheelEvent<HTMLDivElement>) => {
    const list = listRef.current;
    if (!list || list.scrollWidth <= list.clientWidth) return;
    if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    event.preventDefault();
    list.scrollLeft += event.deltaY;
  }, []);

  const handleNavigate = useCallback(
    (path: string | null) => {
      if (path) navigate(path);
    },
    [navigate]
  );

  const handleClose = (path: string) => {
    const nextPath = removeTab(path);
    if (nextPath && path === pathname) navigate(nextPath);
  };

  const currentTabPath = activeTab ?? tabs[0]?.path ?? '';
  const currentTabIndex = tabs.findIndex((tab) => tab.path === currentTabPath);
  const currentTab = tabs[currentTabIndex];

  const tabActions = useMemo(
    () =>
      currentTab
        ? buildTabActions({
            tab: currentTab,
            tabIndex: currentTabIndex,
            tabsLength: tabs.length,
            pathname,
            t,
            navigate,
            refreshTab,
            togglePin,
            toggleContentFullscreen,
            closeLeft,
            closeRight,
            closeOthers,
            closeAll,
            handleNavigate
          })
        : [],
    [
      closeAll,
      closeLeft,
      closeOthers,
      closeRight,
      currentTab,
      currentTabIndex,
      handleNavigate,
      navigate,
      pathname,
      refreshTab,
      t,
      tabs.length,
      toggleContentFullscreen,
      togglePin
    ]
  );

  if (!tabs.length) return null;

  return (
    <div className="multi-tabs-bar">
      <div ref={listRef} className="multi-tabs-list" onWheel={handleTabsWheel}>
        {tabs.map((tab) => {
          const isActive = tab.path === activeTab;
          const icon = getTabIcon(tab.path);
          const tabIndex = tabs.findIndex((item) => item.path === tab.path);
          const actions = buildTabActions({
            tab,
            tabIndex,
            tabsLength: tabs.length,
            pathname,
            t,
            navigate,
            refreshTab,
            togglePin,
            toggleContentFullscreen,
            closeLeft,
            closeRight,
            closeOthers,
            closeAll,
            handleNavigate
          });

          return (
            <ContextMenu.Root key={tab.path}>
              <ContextMenu.Trigger asChild>
                <div
                  data-tab-path={tab.path}
                  className={cn('multi-tab-item group', { 'multi-tab-item--active': isActive, 'multi-tab-item--pinned': tab.pinned })}
                  onClick={() => navigate(tab.path)}>
                  {tab.pinned ? <IconPin size={11} className="text-primary shrink-0" /> : null}
                  {icon ? <i className="multi-tab-icon menu-icon shrink-0 text-current">{icon}</i> : null}
                  <span className="truncate">
                    {tab.name ? <MenuTitle name={tab.name} fallback={tab.path} /> : tab.path}
                  </span>
                  {canCloseTab(tab, tabs) ? (
                    <button
                      type="button"
                      className="multi-tab-close"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleClose(tab.path);
                      }}>
                      <IconX size={12} />
                    </button>
                  ) : null}
                </div>
              </ContextMenu.Trigger>

              <ContextMenu.Portal>
                <ContextMenu.Content className="context-menu-content min-w-40" alignOffset={-4}>
                  {actions.map((action) =>
                    action.type === 'separator' ? (
                      <ContextMenu.Separator key={action.key} className="context-menu-separator" />
                    ) : (
                      <ContextMenuItem
                        key={action.key}
                        icon={action.icon}
                        label={action.label}
                        disabled={action.disabled}
                        onSelect={action.onSelect}
                      />
                    )
                  )}
                </ContextMenu.Content>
              </ContextMenu.Portal>
            </ContextMenu.Root>
          );
        })}
      </div>

      <div className="multi-tabs-actions">
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <Button asIcon colors="neutral" size="sm" variant="light" className="size-7" title={t('tabs.quickActions')}>
              <IconChevronDown size={15} />
            </Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content align="end" sideOffset={6} className="dropdown-menu--content min-w-40">
              {tabActions.map((action) =>
                action.type === 'separator' ? (
                  <DropdownMenu.Separator key={action.key} className="bg-line my-1 h-px" />
                ) : (
                  <DropdownMenuItem
                    key={action.key}
                    icon={action.icon}
                    label={action.label}
                    disabled={action.disabled}
                    onSelect={action.onSelect}
                  />
                )
              )}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
        <Button
          asIcon
          colors="neutral"
          size="sm"
          variant="light"
          className="size-7"
          title={t('tabs.contentFullscreen')}
          onClick={toggleContentFullscreen}>
          <IconArrowsMaximize size={15} className={cn({ 'text-primary': isContentFullscreen })} />
        </Button>
      </div>
    </div>
  );
}

type TabActionItem =
  | { type: 'item'; key: string; icon: React.ReactNode; label: string; disabled?: boolean; onSelect: () => void }
  | { type: 'separator'; key: string };

function buildTabActions({
  tab,
  tabIndex,
  tabsLength,
  pathname,
  t,
  navigate,
  refreshTab,
  togglePin,
  toggleContentFullscreen,
  closeLeft,
  closeRight,
  closeOthers,
  closeAll,
  handleNavigate
}: {
  tab: TabItem;
  tabIndex: number;
  tabsLength: number;
  pathname: string;
  t: TFunction;
  navigate: (path: string) => void;
  refreshTab: (path: string) => void;
  togglePin: (path: string) => void;
  toggleContentFullscreen: () => void;
  closeLeft: (path: string) => string | null;
  closeRight: (path: string) => string | null;
  closeOthers: (path: string) => string | null;
  closeAll: () => string | null;
  handleNavigate: (path: string | null) => void;
}): TabActionItem[] {
  const hasLeft = tabIndex > 0;
  const hasRight = tabIndex < tabsLength - 1;
  const hasOthers = tabsLength > 1;

  return [
    {
      type: 'item',
      key: 'refresh',
      icon: <IconRefresh size={15} />,
      label: t('tabs.refresh'),
      onSelect: () => {
        if (tab.path !== pathname) navigate(tab.path);
        window.setTimeout(() => refreshTab(tab.path), 0);
      }
    },
    {
      type: 'item',
      key: 'pin',
      icon: <IconPin size={15} />,
      label: tab.pinned ? t('tabs.unpin') : t('tabs.pin'),
      onSelect: () => togglePin(tab.path)
    },
    {
      type: 'item',
      key: 'fullscreen',
      icon: <IconArrowsMaximize size={15} />,
      label: t('tabs.contentFullscreen'),
      onSelect: () => {
        if (tab.path !== pathname) navigate(tab.path);
        toggleContentFullscreen();
      }
    },
    { type: 'separator', key: 'sep-1' },
    {
      type: 'item',
      key: 'close-left',
      icon: <IconChevronLeft size={15} />,
      label: t('tabs.closeLeft'),
      disabled: !hasLeft,
      onSelect: () => handleNavigate(closeLeft(tab.path))
    },
    {
      type: 'item',
      key: 'close-right',
      icon: <IconChevronRight size={15} />,
      label: t('tabs.closeRight'),
      disabled: !hasRight,
      onSelect: () => handleNavigate(closeRight(tab.path))
    },
    {
      type: 'item',
      key: 'close-others',
      icon: <IconX size={15} />,
      label: t('tabs.closeOthers'),
      disabled: !hasOthers,
      onSelect: () => handleNavigate(closeOthers(tab.path))
    },
    {
      type: 'item',
      key: 'close-all',
      icon: <IconCircleX size={15} />,
      label: t('tabs.closeAll'),
      onSelect: () => handleNavigate(closeAll())
    }
  ];
}

function canCloseTab(tab: { pinned?: boolean }, tabs: unknown[]) {
  if (tab.pinned) return false;
  return tabs.length > 1;
}

function ContextMenuItem({
  icon,
  label,
  disabled,
  onSelect
}: {
  icon: React.ReactNode;
  label: string;
  disabled?: boolean;
  onSelect: () => void;
}) {
  return (
    <ContextMenu.Item className="context-menu-item" disabled={disabled} onSelect={onSelect}>
      <span className="text-description">{icon}</span>
      <span>{label}</span>
    </ContextMenu.Item>
  );
}

function DropdownMenuItem({
  icon,
  label,
  disabled,
  onSelect
}: {
  icon: React.ReactNode;
  label: string;
  disabled?: boolean;
  onSelect: () => void;
}) {
  return (
    <DropdownMenu.Item className="dropdown-menu--item" disabled={disabled} onSelect={onSelect}>
      <span className="text-description">{icon}</span>
      <span>{label}</span>
    </DropdownMenu.Item>
  );
}
