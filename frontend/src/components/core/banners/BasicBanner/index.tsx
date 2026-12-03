import { useEffect, useState } from 'react'

interface Meteor {
  x: number
  speed: number
  delay: number
}

interface ButtonConfig {
  show: boolean
  text: string
  color?: string
  textColor?: string
  radius?: string
}

interface MeteorConfig {
  enabled: boolean
  count?: number
}

interface ImageConfig {
  src: string
  width?: string
  bottom?: string
  right?: string
}

interface BasicBannerProps {
  height?: string
  title?: string
  subtitle?: string
  boxStyle?: string
  decoration?: boolean
  buttonConfig?: ButtonConfig
  meteorConfig?: MeteorConfig
  imageConfig?: ImageConfig
  titleColor?: string
  subtitleColor?: string
  isDark?: boolean
  onClick?: () => void
  onButtonClick?: () => void
  className?: string
  style?: React.CSSProperties
}

function BasicBanner({
  height = '11rem',
  title,
  subtitle,
  boxStyle = '!bg-blue-500/60',
  decoration = true,
  buttonConfig = { show: true, text: '查看', color: '#fff', textColor: '#333', radius: '6px' },
  meteorConfig = { enabled: false, count: 10 },
  imageConfig = { src: '', width: '12rem', bottom: '-3rem', right: '0' },
  titleColor = 'white',
  subtitleColor = 'white',
  isDark = false,
  onClick,
  onButtonClick,
  className = '',
  style,
}: BasicBannerProps) {
  const [meteors, setMeteors] = useState<Meteor[]>([])

  useEffect(() => {
    if (meteorConfig.enabled && isDark) {
      setMeteors(generateMeteors(meteorConfig.count || 10))
    }
  }, [meteorConfig.enabled, meteorConfig.count, isDark])

  const generateMeteors = (count: number): Meteor[] => {
    const segmentWidth = 100 / count
    return Array.from({ length: count }, (_, index) => {
      const segmentStart = index * segmentWidth
      const x = segmentStart + Math.random() * segmentWidth
      const isSlow = Math.random() > 0.5
      return {
        x,
        speed: isSlow ? 5 + Math.random() * 3 : 2 + Math.random() * 2,
        delay: Math.random() * 5,
      }
    })
  }

  const handleBannerClick = () => {
    onClick?.()
  }

  const handleButtonClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    onButtonClick?.()
  }

  return (
    <div
      className={`app-card basic-banner relative flex flex-col justify-center p-8 overflow-hidden text-white ${decoration ? 'has-decoration' : ''} ${boxStyle} ${className}`}
      style={{ height, ...style }}
      onClick={handleBannerClick}
    >
      {/* 流星效果 */}
      {meteorConfig.enabled && isDark && (
        <div className="basic-banner__meteors absolute top-0 left-0 z-0 w-full h-full pointer-events-none">
          {meteors.map((meteor, index) => (
            <span
              key={index}
              className="meteor absolute w-0.5 h-15 bg-gradient-to-t from-white/40 via-white/10 to-transparent opacity-0"
              style={{
                top: '-60px',
                left: `${meteor.x}%`,
                animationDuration: `${meteor.speed}s`,
                animationDelay: `${meteor.delay}s`,
                animationName: 'meteor-fall',
                animationTimingFunction: 'linear',
                animationIterationCount: 'infinite',
                transformOrigin: 'top left',
              }}
            >
              <span className="absolute right-0 bottom-0 w-0.5 h-0.5 bg-white/50" />
            </span>
          ))}
        </div>
      )}

      <div className="basic-banner__content relative z-10">
        {/* title */}
        {title && (
          <p className="basic-banner__title mb-2 text-2xl font-semibold" style={{ color: titleColor }}>
            {title}
          </p>
        )}

        {/* subtitle */}
        {subtitle && (
          <p className="basic-banner__subtitle relative z-10 mb-6 text-sm opacity-90" style={{ color: subtitleColor }}>
            {subtitle}
          </p>
        )}

        {/* button */}
        {buttonConfig.show && (
          <div
            className="basic-banner__button inline-block min-w-20 h-10 px-3 text-sm text-center cursor-pointer select-none transition-all hover:opacity-80"
            style={{
              backgroundColor: buttonConfig.color,
              color: buttonConfig.textColor,
              borderRadius: buttonConfig.radius,
            }}
            onClick={handleButtonClick}
          >
            {buttonConfig.text}
          </div>
        )}

        {/* background image */}
        {imageConfig.src && (
          <img
            className="basic-banner__background-image absolute right-0 bottom-0 z-0"
            src={imageConfig.src}
            style={{ width: imageConfig.width, bottom: imageConfig.bottom, right: imageConfig.right }}
            loading="lazy"
            alt="背景图片"
          />
        )}
      </div>

      <style>{`
        @keyframes meteor-fall {
          0% {
            opacity: 1;
            transform: translate(0, -60px) rotate(-45deg);
          }
          100% {
            opacity: 0;
            transform: translate(400px, 340px) rotate(-45deg);
          }
        }
        .basic-banner.has-decoration::after {
          position: absolute;
          right: -10%;
          bottom: -20%;
          width: 60%;
          height: 140%;
          content: '';
          background: rgb(255 255 255 / 10%);
          border-radius: 30%;
          transform: rotate(-20deg);
        }
      `}</style>
    </div>
  )
}

export default BasicBanner
