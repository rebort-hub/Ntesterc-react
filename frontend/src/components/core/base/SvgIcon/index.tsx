import { useEffect, useMemo, useState } from 'react'
import { getIconifyUrl, resolveIconifyId } from '@/utils/framework/menuIcon'
import { prepareInlineSvg, resolveLocalIconRaw, resolveLocalIconUrl } from '@/utils/framework/localIcons'
import { cn } from '@/lib/utils'

interface SvgIconProps {
  icon?: string
  className?: string
  style?: React.CSSProperties
  size?: number | string
}

function SvgIcon({ icon, className = '', style, size = 16 }: SvgIconProps) {
  const [failed, setFailed] = useState(false)
  const trimmed = icon?.trim()

  useEffect(() => {
    setFailed(false)
  }, [trimmed])

  const localRaw = useMemo(() => (trimmed ? resolveLocalIconRaw(trimmed) : undefined), [trimmed])
  const localInline = useMemo(() => (localRaw ? prepareInlineSvg(localRaw) : ''), [localRaw])

  if (!trimmed || failed) return null

  const dimension = typeof size === 'number' ? `${size}px` : size

  // 本地 SVG：内联渲染，保证 currentColor / 彩色图标都能显示
  if (localInline) {
    return (
      <span
        aria-hidden
        className={cn(
          'app-svg-icon app-svg-icon--local inline-flex shrink-0 items-center justify-center overflow-hidden text-current [&_svg]:size-full',
          className
        )}
        style={{ width: dimension, height: dimension, color: 'currentColor', ...style }}
        dangerouslySetInnerHTML={{ __html: localInline }}
      />
    )
  }

  const localUrl = resolveLocalIconUrl(trimmed)
  if (localUrl) {
    return (
      <img
        src={localUrl}
        alt=""
        aria-hidden
        className={cn('app-svg-icon app-svg-icon--local inline-block shrink-0 object-contain', className)}
        style={{ width: dimension, height: dimension, ...style }}
        onError={() => setFailed(true)}
      />
    )
  }

  const iconifyId = resolveIconifyId(trimmed)
  const baseUrl = getIconifyUrl(iconifyId)
  if (!baseUrl) return null

  const iconifyUrl = baseUrl

  return (
    <img
      src={iconifyUrl}
      alt=""
      aria-hidden
      className={cn('app-svg-icon app-svg-icon--remote inline-block shrink-0 object-contain', className)}
      style={{ width: dimension, height: dimension, ...style }}
      onError={() => setFailed(true)}
    />
  )
}

export default SvgIcon
