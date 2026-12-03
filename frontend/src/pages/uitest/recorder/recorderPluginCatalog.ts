export type RecorderPluginStatus = 'available' | 'coming_soon'

export interface RecorderPluginItem {
  id: string
  name: string
  description: string
  platform?: string
  status: RecorderPluginStatus
  /** 相对 /static/ 或外链 */
  downloadPath?: string
  filename?: string
  tags?: string[]
  docHint?: string
}

/** 平台可下载的本地工具（源文件位于仓库 tools/，静态副本在 backend/static/uitest_tools/） */
export const RECORDER_PLUGIN_TOOLS: RecorderPluginItem[] = [
  {
    id: 'cdp-browser',
    name: 'Chrome CDP 调试浏览器',
    description: '启动带远程调试端口（默认 9222）的 Chrome，供「浏览器实例 → 远程浏览器」与录制 CDP 连接使用。',
    platform: 'Windows',
    status: 'available',
    downloadPath: '/static/uitest_tools/cdp-browser.bat',
    filename: 'cdp-browser.bat',
    tags: ['CDP', '远程浏览器'],
    docHint: '下载后双击运行，在浏览器实例页添加 http://本机IP:9222 类型的远程浏览器。',
  },
]

/** 配套能力说明（暂无独立安装包，链到平台内功能） */
export const RECORDER_PLUGIN_GUIDES: RecorderPluginItem[] = [
  {
    id: 'chrome-extension',
    name: 'Chrome 录制扩展',
    description: 'tools/ui-test-recorder · 浏览器扩展实时推送操作步骤。',
    status: 'coming_soon',
    tags: ['扩展', '实时录制'],
  },
  {
    id: 'python-agent',
    name: 'Python 执行 Agent',
    description: 'tools/uitest_agent · 在浏览器实例页生成配对码后本地启动。',
    status: 'coming_soon',
    tags: ['执行节点', '分布式'],
  },
  {
    id: 'desktop-capture',
    name: '桌面 / 视觉采集端',
    description: 'Windows 客户端与 OCR 采集能力，后续开放下载。',
    status: 'coming_soon',
    tags: ['预留'],
  },
]
