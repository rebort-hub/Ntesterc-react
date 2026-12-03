import { Button } from '@ntestercui/Button'
import { IconDownload, IconPlayerPlay, IconUpload } from '@tabler/icons-react'

interface RecorderStudioBarProps {
  onExport?: () => void
  onImport?: () => void
  onDebug?: () => void
  onExecute?: () => void
  onCaptureElements?: () => void
  captureDisabled?: boolean
  pickModeActive?: boolean
  pointerReady?: boolean
  stepsCount: number
}

export function RecorderStudioBar({
  onExport,
  onImport,
  onDebug,
  onExecute,
  onCaptureElements,
  captureDisabled,
  pickModeActive,
  pointerReady,
  stepsCount,
}: RecorderStudioBarProps) {
  return (
    <div className="ui-recorder-studio-bar">
      <div className="ui-recorder-studio-bar__left">
        <span className="ui-recorder-studio-bar__title">录制工作台</span>
        <span className="ui-auto-page__hint">
          已录 {stepsCount} 步
          {pointerReady
            ? ' · 左侧画面点击录制（CDP 反控）'
            : ' · 启动嵌入式录制后可在画面点击'}
        </span>
      </div>
      <div className="ui-recorder-studio-bar__actions">
        <Button
          size="sm"
          variant={pickModeActive ? 'solid' : 'bordered'}
          colors="primary"
          disabled={captureDisabled && !pointerReady}
          onClick={() => onCaptureElements?.()}
        >
          {pickModeActive ? '拾取中…' : '拾取元素'}
        </Button>
        <Button size="sm" variant="bordered" colors="primary" onClick={onDebug}>
          调试
        </Button>
        <Button size="sm" variant="bordered" colors="primary" onClick={onExecute}>
          <IconPlayerPlay size={14} />
          执行
        </Button>
        <Button size="sm" variant="bordered" colors="primary" disabled={!stepsCount} onClick={onImport}>
          <IconUpload size={14} />
          导入 JSON
        </Button>
        <Button size="sm" variant="bordered" colors="primary" disabled={!stepsCount} onClick={onExport}>
          <IconDownload size={14} />
          导出 JSON
        </Button>
      </div>
    </div>
  )
}
