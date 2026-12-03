import { useEffect, useMemo, useState } from 'react';
import { IconPalette, IconBell } from '@tabler/icons-react';
import { cn } from '@/lib/utils';
import { Link } from 'react-router-dom';
import { useLayoutStore } from '@/store/layout';
import { useThemeSettingsStore } from '@/store/themeSettings';
import { Button } from '@ntestercui/Button';
import { Drawer } from '@ntestercui/Drawer';
import ThemeSwitch from '@/components/business/ThemeSwitch';
import LocaleSwitch from '@/components/business/localeSwitch';
import UserDropdown from '@/components/business/UserDropdown';
import HeaderCommunityShortcuts from '@/components/business/HeaderCommunityShortcuts';
import HeaderAiChatShortcut from '@/components/business/HeaderAiChatShortcut';
import Notification from '@/components/business/Notification';
import LayoutBreadcrumb from '@/components/business/LayoutBreadcrumb';
import HorizontalNav from '@/components/business/HorizontalNav';
import ThemeSettingsDrawer from '@/components/business/ThemeSettingsDrawer';
import SidebarToggleIcon, { SidebarPanelIcon } from '@/components/icons/SidebarToggleIcon';
import { useMobile } from '@/hooks';
import MenuList from '@/components/business/Menu';
import logoSvg from '@/assets/images/logo.svg';
import Badge from '@/components/ntestercui/Badge';
import { useNoticeStore } from '@/store/useNoticeStore';
import { mapNoticeListToNotificationData } from '@/utils/modules/system/notice';
import type { CustomRoute } from '@/types/route';
import config from '@/config';

export default function Header({ menus, className }: { className?: string; menus: CustomRoute[] }) {
  const { toggleSideBar, isSideBarOpen } = useLayoutStore();
  const showBreadcrumb = useThemeSettingsStore((s) => s.showBreadcrumb);
  const menuLayout = useThemeSettingsStore((s) => s.menuLayout);
  const isMobile = useMobile();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const isHorizontal = menuLayout === 'horizontal' && !isMobile;
  const noticeList = useNoticeStore((s) => s.noticeList);
  const noticeTotal = useNoticeStore((s) => s.total);
  const readIds = useNoticeStore((s) => s.readIds);
  const getNotice = useNoticeStore((s) => s.getNotice);
  const markAsRead = useNoticeStore((s) => s.markAsRead);
  const markAllAsRead = useNoticeStore((s) => s.markAllAsRead);
  const notificationData = useMemo(() => mapNoticeListToNotificationData(noticeList), [noticeList]);

  useEffect(() => {
    getNotice().catch(() => {});
  }, [getNotice]);

  return (
    <>
      <header
        className={cn(
          'app-header border-line bg-background fixed top-0 right-0 z-20 flex h-(--header-height) items-center justify-between gap-3 border-b px-4',
          className
        )}>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {isMobile ? (
            <MobileSideDrawer menus={menus} onClick={toggleSideBar} />
          ) : isHorizontal ? (
            <Link to="/" className="mr-1 flex shrink-0 items-center gap-2">
              <img src={logoSvg} alt="logo" className="size-7" />
              <span className="hidden text-sm font-semibold sm:inline">{config.appName}</span>
            </Link>
          ) : (
            <Button
              asIcon
              colors="neutral"
              size="sm"
              variant="light"
              className="shrink-0 !size-9"
              title={isSideBarOpen ? '收起菜单' : '展开菜单'}
              onClick={toggleSideBar}
            >
              <SidebarToggleIcon key={isSideBarOpen ? 'open' : 'closed'} collapsed={!isSideBarOpen} size={20} />
            </Button>
          )}

          {isHorizontal ? <HorizontalNav menus={menus} /> : null}

          {showBreadcrumb && !isMobile && !isHorizontal && menuLayout !== 'mixed' ? (
            <div className="hidden min-w-0 md:block">
              <LayoutBreadcrumb />
            </div>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <Button asIcon colors="neutral" variant="light" size="sm" title="Theme Settings" onClick={() => setSettingsOpen(true)}>
            <IconPalette size={17} />
          </Button>

          <LocaleSwitch />
          <ThemeSwitch />
          <HeaderCommunityShortcuts />
          <HeaderAiChatShortcut />
          <Notification
            data={notificationData}
            readIds={readIds}
            onOpenChange={(open) => {
              if (open) getNotice().catch(() => {});
            }}
            onMarkAllAsRead={markAllAsRead}
            onNoticeClick={(id) => markAsRead(id)}
            trigger={
              <Button size="sm" colors="neutral" variant="light" asIcon>
                {noticeTotal > 0 ? (
                  <Badge size="sm" content={noticeTotal > 99 ? '99+' : noticeTotal}>
                    <IconBell size={17} />
                  </Badge>
                ) : (
                  <IconBell size={17} />
                )}
              </Button>
            }
          />
          <UserDropdown className="ml-1" />
        </div>
      </header>

      <ThemeSettingsDrawer open={settingsOpen} onOpenChange={setSettingsOpen} />
    </>
  );
}

function MobileSideDrawer({ menus, onClick }: { menus: CustomRoute[]; onClick?: () => void }) {
  return (
    <Drawer
      className="min-w-[75%] p-2"
      placement="left"
      trigger={
        <Button asIcon colors="neutral" size="sm" variant="light" className="!size-9" title="打开菜单" onClick={onClick}>
          <SidebarPanelIcon size={20} />
        </Button>
      }>
      <div>
        <Link to="/" className="flex h-12 items-center gap-2 px-4 whitespace-nowrap">
          <img src={logoSvg} alt="logo" className="size-7" />
          <span className="font-semibold">{config.appName}</span>
        </Link>
        <MenuList menus={menus} />
      </div>
    </Drawer>
  );
}
