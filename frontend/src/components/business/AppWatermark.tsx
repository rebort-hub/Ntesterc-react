import { useMemo } from 'react'
import { useMediaQuery } from 'usehooks-ts'
import Watermark from '@/components/core/others/Watermark'
import config from '@/config'
import { useThemeSettingsStore } from '@/store/themeSettings'
import { useUserStore } from '@/store/useUserStore'

export default function AppWatermark() {
  const watermarkVisible = useThemeSettingsStore((s) => s.watermarkVisible ?? true)
  const themeMode = useThemeSettingsStore((s) => s.themeMode)
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)')
  const userInfo = useUserStore((s) => s.userInfo)

  const resolvedMode = themeMode === 'system' ? (prefersDark ? 'dark' : 'light') : themeMode

  const content = useMemo(() => {
    const username = String(userInfo?.username || userInfo?.name || '').trim()
    return username ? `${config.appName}@${username}` : config.appName
  }, [userInfo])

  if (!watermarkVisible) return null

  return (
    <Watermark
      content={content}
      visible
      fontSize={15}
      fontColor={resolvedMode === 'dark' ? 'rgba(255, 255, 255, 0.14)' : 'rgba(0, 0, 0, 0.1)'}
      rotate={-22}
      gapX={180}
      gapY={140}
      zIndex={55}
    />
  )
}
