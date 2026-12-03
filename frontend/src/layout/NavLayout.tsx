import { Outlet, useLocation } from 'react-router-dom';
import { Suspense, useEffect, useMemo } from 'react';
import { useLayoutStore } from '@/store/layout';
import { useThemeSettingsStore } from '@/store/themeSettings';
import { useTabsStore } from '@/store/tabs';
import Header from './Header';
import SideBar from './SideBar';
import { cn } from '@/lib/utils';
import { useAppMenus, useMobile } from '@/hooks';
import { getMixedSidebarMenus } from '@/utils/framework/routes';
import TopProgressBar from '@/components/ntestercui/TopProgressBar';
import MultiTabs from '@/components/business/MultiTabs';
import MixedTopNav from '@/components/business/MixedTopNav';
import AppFooter from '@/components/common/AppFooter';
import { ContentLoading } from '@/components/common/LoadingSpinner';

export default function NavLayout() {
  const { isSideBarOpen } = useLayoutStore();
  const { menuLayout, multiTabs, showProgressBar } = useThemeSettingsStore();
  const { refreshKey, isContentFullscreen, setContentFullscreen } = useTabsStore();
  const isMobile = useMobile();
  const location = useLocation();
  const menus = useAppMenus();

  useEffect(() => {
    if (!isContentFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setContentFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isContentFullscreen, setContentFullscreen]);

  const isMixed = menuLayout === 'mixed' && !isMobile;
  const mixedChildMenus = useMemo(
    () => (isMixed ? getMixedSidebarMenus(menus, location.pathname) : []),
    [isMixed, menus, location.pathname]
  );

  const hasSidebar = !isMobile && menuLayout !== 'horizontal' && !isContentFullscreen;
  const mainOffset = hasSidebar && isSideBarOpen;

  return (
    <div className={cn({ 'multi-tabs-fullscreen': isContentFullscreen })}>
      {showProgressBar && !isContentFullscreen ? <TopProgressBar /> : null}
      {!isContentFullscreen ? <SideBar menus={menus} mixedChildMenus={mixedChildMenus} /> : null}
      {!isContentFullscreen ? (
        <Header
          className={cn({
            'w-[calc(100%_-_var(--sidebar-width))]': mainOffset
          })}
          menus={menus}
        />
      ) : null}

      {isMixed && !isContentFullscreen ? (
        <MixedTopNav
          menus={menus}
          className={cn('transition-[left]', {
            'left-(--sidebar-width) w-[calc(100%_-_var(--sidebar-width))]': mainOffset,
            'left-0 w-full': !mainOffset
          })}
        />
      ) : null}

      <main
        className={cn('app-main relative transition-[padding-left] duration-300', {
          'pl-(--sidebar-width)': mainOffset,
          'pl-0': isContentFullscreen
        })}>
        {!isContentFullscreen ? <div className="h-(--header-height) shrink-0" /> : null}
        {isMixed && !isContentFullscreen ? <div className="h-10 shrink-0" /> : null}
        {multiTabs && !isContentFullscreen ? <MultiTabs /> : null}
        <section
          className={cn('relative flex min-h-0 flex-1 flex-col p-4 md:p-5', {
            'p-3 md:p-4': isContentFullscreen
          })}>
          <div className="page-container flex min-h-0 flex-1 flex-col">
            <Suspense fallback={<ContentLoading />}>
              <div key={multiTabs ? `${location.pathname}-${refreshKey}` : location.pathname} className="page-content flex-1">
                <Outlet />
              </div>
            </Suspense>
            {!isContentFullscreen ? <AppFooter /> : null}
          </div>
        </section>
      </main>
    </div>
  );
}
