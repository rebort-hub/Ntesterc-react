import { NavLink } from 'react-router-dom'
import { cn } from '@/lib/utils'
import MenuTitle from './MenuTitle'
import type { CustomRoute } from '@/types/route'

function getMenuPath(menu: CustomRoute): string | undefined {
  if (menu.path) return menu.path
  return menu.children?.find((c) => c.path)?.path
}

export default function MixedTopNav({ menus, className }: { menus: CustomRoute[]; className?: string }) {
  return (
    <nav
      className={cn(
        'mixed-top-nav border-line bg-background fixed top-(--header-height) right-0 z-10 flex h-10 items-center gap-1 overflow-x-auto border-b px-3',
        className
      )}
    >
      {menus.map((menu) => {
        const path = getMenuPath(menu)
        if (!path) return null
        return (
          <NavLink
            key={menu.id}
            to={path}
            className={({ isActive }) =>
              cn('flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm whitespace-nowrap transition-colors', {
                'state-tint-primary font-medium': isActive,
                'text-description hover:bg-neutral/50 hover:text-foreground': !isActive,
              })
            }
          >
            {menu.meta?.icon ? <i className="menu-icon shrink-0 text-current">{menu.meta.icon}</i> : null}
            <MenuTitle meta={menu.meta} />
          </NavLink>
        )
      })}
    </nav>
  )
}
