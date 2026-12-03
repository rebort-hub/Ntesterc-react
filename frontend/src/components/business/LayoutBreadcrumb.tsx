import { useMemo } from 'react'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Breadcrumb, BreadcrumbItem } from '@ntestercui/Breadcrumb'
import { resolveMenuTitle } from '@/utils/framework/menuTitle'
import { findRouteBreadcrumbs, getAppRouteTree } from '@/utils/framework/routes'

export default function LayoutBreadcrumb() {
  const { pathname } = useLocation()
  const { t } = useTranslation()

  const breadcrumbs = useMemo(() => findRouteBreadcrumbs(getAppRouteTree(), pathname) ?? [], [pathname])

  if (!breadcrumbs.length) {
    return <span className="text-foreground text-sm font-medium">{resolveMenuTitle(t, 'workbench')}</span>
  }

  return (
    <Breadcrumb size="sm">
      {breadcrumbs.map((item, index) => (
        <BreadcrumbItem key={item.id} disabled={index === breadcrumbs.length - 1}>
          {resolveMenuTitle(t, { name: item.name, label: item.label }) || item.path}
        </BreadcrumbItem>
      ))}
    </Breadcrumb>
  )
}
