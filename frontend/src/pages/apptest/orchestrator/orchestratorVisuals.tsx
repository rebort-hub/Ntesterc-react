import {
  IconArrowBack,
  IconArrowsVertical,
  IconCamera,
  IconClick,
  IconClock,
  IconDeviceMobile,
  IconDownload,
  IconForms,
  IconHandClick,
  IconHome,
  IconKeyboard,
  IconKeyboardHide,
  IconSearch,
  IconTerminal2,
  IconTextCaption,
  IconApps,
} from '@tabler/icons-react'

const STEP_ICONS: Record<string, typeof IconClick> = {
  启动应用: IconDeviceMobile,
  等待: IconClock,
  点击: IconClick,
  输入文本: IconForms,
  滑动: IconArrowsVertical,
  查找元素: IconSearch,
  断言: IconTextCaption,
  截图: IconCamera,
  返回键: IconArrowBack,
  回到桌面: IconHome,
  进入后台: IconApps,
  长按: IconHandClick,
  滚动: IconArrowsVertical,
  隐藏键盘: IconKeyboardHide,
  获取文本: IconTextCaption,
  安装应用: IconDownload,
  按键: IconKeyboard,
  Shell命令: IconTerminal2,
}

export function getAppStepVisual(name: string) {
  const Icon = STEP_ICONS[name] ?? IconClick
  return { icon: Icon, color: 'var(--color-primary)' }
}
