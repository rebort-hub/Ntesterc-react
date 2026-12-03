import type { UiRecorderSession } from '@/api/uitest/types'
import { resolveUiAgentApiBase } from '../utils'

export type BrowserCaptureSource = 'chrome_extension' | 'playwright_codegen' | 'server_embed'

export const BROWSER_CAPTURE_SOURCES: Array<{
  key: BrowserCaptureSource
  label: string
  description: string
}> = [
  {
    key: 'chrome_extension',
    label: 'Chrome 扩展',
    description: '在目标页面实时推送操作步骤',
  },
  {
    key: 'playwright_codegen',
    label: 'Playwright Codegen',
    description: '使用官方录制器生成脚本后粘贴导入',
  },
  {
    key: 'server_embed',
    label: '服务端注入',
    description: 'Agent/CDP 注入采集，含定位器候选与轮询同步',
  },
]

export function buildRecorderExtensionConfig(
  session: UiRecorderSession,
  startUrl?: string,
) {
  const apiBase = resolveUiAgentApiBase()
  return {
    apiBase,
    sessionKey: session.session_key,
    recorderToken: session.recorder_token,
    session_key: session.session_key,
    recorder_token: session.recorder_token,
    project_id: session.project_id,
    recorder_type: session.recorder_type || 'browser',
    capture_source: session.capture_source || 'chrome_extension',
    start_url: session.start_url || startUrl || '',
  }
}
