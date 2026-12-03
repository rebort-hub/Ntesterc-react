import { useMemo } from 'react'
import { NavLink } from 'react-router-dom'
import { cn } from '@/lib/utils'
import MenuTitle from './MenuTitle'
import type { CustomRoute } from '@/types/route'
import { useThemeSettingsStore } from '@/store/themeSettings'

function getMenuPath(menu: CustomRoute): string | undefined {
  if (menu.path) return menu.path
  return menu.children?.find((c) => c.path)?.path
}

export default function HorizontalNav({ menus, className }: { menus: CustomRoute[]; className?: string }) {
  const menuLayout = useThemeSettingsStore((s) => s.menuLayout)

  const topMenus = useMemo(() => menus.filter((m) => getMenuPath(m)), [menus])

  if (menuLayout !== 'horizontal') return null

  return (
    <nav className={cn('flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto', className)}>
      {topMenus.map((menu) => {
        const path = getMenuPath(menu)
        if (!path) return null
        return (
          <NavLink
            key={menu.id}
            to={path}
            className={({ isActive }) =>
              cn('rounded-md px-3 py-1.5 text-sm whitespace-nowrap transition-colors', {
                'state-tint-primary font-medium': isActive,
                'text-description hover:bg-neutral/60 hover:text-foreground': !isActive,
              })
            }
          >
            <span className="flex items-center gap-1.5">
              {menu.meta?.icon ? <i className="menu-icon shrink-0 text-current">{menu.meta.icon}</i> : null}
              <MenuTitle meta={menu.meta} />
            </span>
          </NavLink>
        )
      })}
    </nav>
  )
}
