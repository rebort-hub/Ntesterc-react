import { useMemo } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Link } from 'react-router-dom';
import { useLayoutStore } from '@/store/layout';
import { useThemeSettingsStore } from '@/store/themeSettings';
import logoSvg from '@/assets/images/logo.svg';
import Menu from '@/components/business/Menu';
import MenuTitle from '@/components/business/MenuTitle';
import { findActiveTopLevelRoute, flattenChildRoutes } from '@/utils/framework/routes';
import { CustomRoute } from '@/types/route';
import { useMobile } from '@/hooks';
import config from '@/config';

function TopLevelLink({ route, compact }: { route: CustomRoute; compact?: boolean }) {
  const path = route.path ?? route.children?.find((c) => c.path)?.path;
  if (!path) return null;

  return (
    <NavLink
      to={path}
      title={route.meta?.label || route.meta?.name}
      className={({ isActive }) =>
        cn('flex items-center rounded-md transition-colors', compact ? 'justify-center p-2' : 'gap-2 px-3 py-2 text-sm', {
          'state-tint-primary font-medium': isActive,
          'text-description hover:bg-neutral/50 hover:text-foreground': !isActive
        })
      }>
      {route.meta?.icon ? <i className="menu-icon shrink-0 text-current">{route.meta.icon}</i> : null}
      {!compact && (route.meta?.name || route.meta?.label) ? (
        <span className="truncate">
          <MenuTitle meta={route.meta} />
        </span>
      ) : null}
    </NavLink>
  );
}

interface SideBarProps {
  menus: CustomRoute[];
  mixedChildMenus?: CustomRoute[];
}

export default function SideBar({ menus, mixedChildMenus = [] }: SideBarProps) {
  const { isSideBarOpen } = useLayoutStore();
  const menuLayout = useThemeSettingsStore((s) => s.menuLayout);
  const isMobile = useMobile();
  const { pathname } = useLocation();

  const activeTop = useMemo(() => findActiveTopLevelRoute(menus, pathname), [menus, pathname]);

  const panelMenus = useMemo(() => {
    if (menuLayout === 'mixed') {
      return mixedChildMenus;
    }
    if (menuLayout === 'dual') {
      const children = flattenChildRoutes(activeTop);
      return children.length ? children : menus;
    }
    return menus;
  }, [menuLayout, menus, activeTop, mixedChildMenus]);

  if (isMobile || menuLayout === 'horizontal') return null;

  if (menuLayout === 'dual') {
    return (
      <aside
        className={cn('app-sidebar border-line fixed top-0 left-0 z-30 flex h-screen overflow-hidden border-r bg-background transition-transform duration-300', {
          '-translate-x-full': !isSideBarOpen
        })}
        style={{ width: 'var(--sidebar-width)' }}>
        <div className="border-line flex w-14 shrink-0 flex-col items-center border-r py-3">
          <Link to="/" className="mb-4 flex size-9 items-center justify-center">
            <img src={logoSvg} alt="logo" className="size-7" />
          </Link>
          <div className="flex w-full flex-col gap-1 px-1">
            {menus.map((item) => (
              <TopLevelLink key={item.id} route={item} compact />
            ))}
          </div>
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-(--header-height) items-center px-4">
            <span className="truncate text-sm font-semibold">
              {activeTop?.meta ? <MenuTitle meta={activeTop.meta} /> : config.appName}
            </span>
          </div>
          <Menu className="flex-1 overflow-y-auto px-2 pb-3" menus={panelMenus} />
        </div>
      </aside>
    );
  }

  if (menuLayout === 'mixed') {
    return (
      <aside
        className={cn(
          'app-sidebar border-line fixed top-0 left-0 z-30 flex h-screen flex-col overflow-hidden border-r bg-background transition-transform duration-300',
          { '-translate-x-full': !isSideBarOpen }
        )}
        style={{ width: 'var(--sidebar-width)' }}>
        <Link to="/" className="sidebar-brand flex h-(--header-height) shrink-0 items-center gap-2.5 px-4 whitespace-nowrap">
          <img src={logoSvg} alt="logo" className="size-8 shrink-0" width={32} height={32} />
          <span className="sidebar-logo-text text-lg font-semibold tracking-tight">{config.appName}</span>
        </Link>
        <div className="via-line mx-4 h-px shrink-0 bg-gradient-to-r from-transparent to-transparent" />
        {panelMenus.length > 0 ? <Menu className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-3" menus={panelMenus} /> : <div className="flex-1" />}
      </aside>
    );
  }

  return (
    <aside
      className={cn(
        'app-sidebar border-line fixed top-0 left-0 z-30 flex h-screen flex-col overflow-hidden border-r bg-background transition-transform duration-300',
        { '-translate-x-full': !isSideBarOpen }
      )}
      style={{ width: 'var(--sidebar-width)' }}>
      <Link to="/" className="sidebar-brand flex h-(--header-height) shrink-0 items-center gap-2.5 px-4 whitespace-nowrap">
        <img src={logoSvg} alt="logo" className="size-8 shrink-0" width={32} height={32} />
        <span className="sidebar-logo-text text-lg font-semibold tracking-tight">{config.appName}</span>
      </Link>
      <div className="via-line mx-4 h-px bg-gradient-to-r from-transparent to-transparent" />
      <Menu className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-3" menus={panelMenus} />
    </aside>
  );
}
