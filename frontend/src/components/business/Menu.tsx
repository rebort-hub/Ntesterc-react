import { cn } from '@/lib/utils'
import Collapsible from '@ntestercui/Collapsible'
import { Button } from '@ntestercui/Button'
import Show from '@ntestercui/Show'
import { IconChevronDown } from '@tabler/icons-react'
import { useLocation, NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import MenuTitle from './MenuTitle'
import { resolveMenuTitle } from '@/utils/framework/menuTitle'
import { CustomRoute } from '@/types/route'

function useMenuLabel(route?: CustomRoute['meta']) {
  const { t } = useTranslation()
  return resolveMenuTitle(t, route)
}

interface MenuListProps {
  menus: CustomRoute[]
  className?: string
}

export default function Menu({ menus, className }: MenuListProps) {
  return (
    <div className={cn('space-y-1', className)}>
      {menus.map((menu) => {
        if (!menu.children?.length) {
          return <MenuLink key={menu.id} path={menu.path} meta={menu.meta} icon={menu.meta?.icon} />
        }
        return <CollapsibleMenu key={menu.id} meta={menu.meta} list={menu.children} icon={menu.meta?.icon} defaultOpen={menu.meta?.defaultOpen} />
      })}
    </div>
  )
}

interface CollapsibleMenuProps {
  list: CustomRoute[]
  meta?: CustomRoute['meta']
  icon?: React.ReactNode
  defaultOpen?: boolean
  className?: string
  triggerClassName?: string
}
function CollapsibleMenu({ meta, icon, triggerClassName, className, defaultOpen, list }: CollapsibleMenuProps) {
  const label = useMenuLabel(meta)
  const { pathname } = useLocation()
  const childrenPaths = list.map((child) => child.path)

  return (
    <Collapsible
      className={className}
      defaultOpen={defaultOpen || childrenPaths.includes(pathname)}
      trigger={
        <Button variant="light" colors="neutral" className={cn('collapsible-trigger-btn group relative w-full justify-between text-sm', triggerClassName)}>
          <div className="flex items-center gap-2">
            <Show when={icon}>
              <i className="menu-icon shrink-0 text-current">{icon}</i>
            </Show>
            <span className="menu-label">{label || <MenuTitle meta={meta} />}</span>
          </div>
          <IconChevronDown size={16} className="menu-chevron transition-transform group-data-[state=open]:rotate-180" />
        </Button>
      }
    >
      {list.map((child) => {
        if (child.children?.length) {
          return (
            <CollapsibleMenu
              className="mb-1 pl-6"
              triggerClassName="w-[calc(100%_-_calc(var(--spacing)*6))] left-[calc(var(--spacing)*6)]"
              key={`submenu-${child.id}`}
              list={child.children}
              meta={child.meta}
              icon={child.meta?.icon}
              defaultOpen={child.meta?.defaultOpen}
            />
          )
        }
        return <MenuLink className="submenu-item pl-6 not-last:mb-0.5 first:mt-1" key={child.id} path={child.path} icon={child.meta?.icon} meta={child.meta} />
      })}
    </Collapsible>
  )
}

interface MenuButtonLinkProps {
  path?: string
  isActive?: boolean
  className?: string
  meta?: CustomRoute['meta']
  icon?: React.ReactNode
}
function MenuLink({ path, meta, icon, className }: MenuButtonLinkProps) {
  const label = useMenuLabel(meta)
  if (!path) return null
  return (
    <NavLink to={path} className={({ isActive }) => cn('nav-link block outline-none', { 'nav-link-active': isActive }, className)}>
      <Button variant="light" colors="neutral" className={cn('menu-link-btn w-full justify-start gap-2 text-sm')}>
        <Show when={icon}>
          <i className="menu-icon shrink-0 text-current">{icon}</i>
        </Show>
        <span className="menu-label sidebar-label">{label || <MenuTitle meta={meta} />}</span>
      </Button>
    </NavLink>
  )
}
