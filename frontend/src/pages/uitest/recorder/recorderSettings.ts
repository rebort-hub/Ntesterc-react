export interface RecorderRecordSettings {
  /** 步骤同步轮询间隔（秒） */
  syncIntervalSec: number
  /** 录制时自动截取步骤截图 */
  captureScreenshot: boolean
  /** 合并重复点击步骤 */
  dedupeSteps: boolean
}

export interface RecorderPlaybackSettings {
  /** 调试回放默认有头模式 */
  defaultHeaded: boolean
  /** 单步执行间隔（毫秒） */
  stepDelayMs: number
  /** 遇到失败即停止 */
  stopOnFailure: boolean
}

export interface RecorderSettings {
  record: RecorderRecordSettings
  playback: RecorderPlaybackSettings
}

export const DEFAULT_RECORDER_SETTINGS: RecorderSettings = {
  record: {
    syncIntervalSec: 3,
    captureScreenshot: true,
    dedupeSteps: true,
  },
  playback: {
    defaultHeaded: true,
    stepDelayMs: 500,
    stopOnFailure: true,
  },
}

const STORAGE_PREFIX = 'ui-recorder-settings'

function storageKey(projectId?: number | null) {
  return `${STORAGE_PREFIX}:${projectId ?? 'global'}`
}

export function loadRecorderSettings(projectId?: number | null): RecorderSettings {
  try {
    const raw = localStorage.getItem(storageKey(projectId))
    if (!raw) return DEFAULT_RECORDER_SETTINGS
    const parsed = JSON.parse(raw) as Partial<RecorderSettings>
    return {
      record: { ...DEFAULT_RECORDER_SETTINGS.record, ...parsed.record },
      playback: { ...DEFAULT_RECORDER_SETTINGS.playback, ...parsed.playback },
    }
  } catch {
    return DEFAULT_RECORDER_SETTINGS
  }
}

export function saveRecorderSettings(projectId: number | null | undefined, settings: RecorderSettings) {
  localStorage.setItem(storageKey(projectId), JSON.stringify(settings))
}
