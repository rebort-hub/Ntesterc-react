import { useState, useEffect } from 'react'

interface ThemeSvgProps {
  size?: string | number
  themeColor?: string
  src?: string
  className?: string
  style?: React.CSSProperties
}

function ThemeSvg({
  size = 500,
  src,
  className = '',
  style,
}: ThemeSvgProps) {
  const [svgContent, setSvgContent] = useState('')

  const sizeStyle: React.CSSProperties = {
    width: typeof size === 'number' ? `${size}px` : size,
    height: typeof size === 'number' ? `${size}px` : size,
  }

  const COLOR_MAPPINGS: Record<string, string> = {
    '#C7DEFF': 'var(--el-color-primary-light-6)',
    '#071F4D': 'var(--el-color-primary-dark-2)',
    '#00E4E5': 'var(--el-color-primary-light-1)',
    '#006EFF': 'var(--el-color-primary)',
    '#fff': 'var(--app-surface)',
    '#ffffff': 'var(--app-surface)',
    '#DEEBFC': 'var(--el-color-primary-light-7)',
  }

  const applyThemeToSvg = (content: string): string => {
    return Object.entries(COLOR_MAPPINGS).reduce(
      (processedContent, [originalColor, themeColor]) => {
        const fillRegex = new RegExp(`fill="${originalColor}"`, 'gi')
        const strokeRegex = new RegExp(`stroke="${originalColor}"`, 'gi')

        return processedContent
          .replace(fillRegex, `fill="${themeColor}"`)
          .replace(strokeRegex, `stroke="${themeColor}"`)
      },
      content
    )
  }

  const loadSvgContent = async () => {
    if (!src) {
      setSvgContent('')
      return
    }

    try {
      const response = await fetch(src)
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const content = await response.text()
      setSvgContent(applyThemeToSvg(content))
    } catch (error) {
      console.error('Failed to load SVG:', error)
      setSvgContent('')
    }
  }

  useEffect(() => {
    loadSvgContent()
  }, [src])

  return (
    <div className={`theme-svg inline-block ${className}`} style={{ ...sizeStyle, ...style }}>
      {src && (
        <div
          className="svg-container w-full h-full"
          dangerouslySetInnerHTML={{ __html: svgContent }}
        />
      )}
    </div>
  )
}

export default ThemeSvg
