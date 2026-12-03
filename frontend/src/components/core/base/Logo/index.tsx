import { useState } from 'react'
import { defaultAppLogo } from '@/constants/brand'

interface LogoProps {
  /** logo 大小 */
  size?: number | string
  /** 自定义图片地址，默认读取 src/assets/favicon.ico */
  src?: string
  className?: string
  style?: React.CSSProperties
}

function Logo({ size = 32, src, className = '', style }: LogoProps) {
  const [useFallback, setUseFallback] = useState(false)
  const resolvedSrc = useFallback ? defaultAppLogo : src?.trim() || defaultAppLogo
  const logoStyle = {
    width: typeof size === 'number' ? `${size}px` : size,
    height: typeof size === 'number' ? `${size}px` : size,
    ...style,
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden ${className}`}
      style={logoStyle}
    >
      <img
        src={resolvedSrc}
        alt="logo"
        className="h-full w-full object-contain"
        onError={() => setUseFallback(true)}
      />
    </div>
  )
}

export default Logo
