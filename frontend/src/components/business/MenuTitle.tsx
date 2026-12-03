import { useTranslation } from 'react-i18next'
import { resolveMenuTitle } from '@/utils/framework/menuTitle'

type MenuMetaLike = {
  name?: string
  label?: string
}

interface MenuTitleProps {
  meta?: MenuMetaLike | null
  name?: string
  fallback?: string
}

export default function MenuTitle({ meta, name, fallback = '' }: MenuTitleProps) {
  const { t } = useTranslation()
  const title = resolveMenuTitle(t, meta ?? name) || fallback
  return <>{title}</>
}
