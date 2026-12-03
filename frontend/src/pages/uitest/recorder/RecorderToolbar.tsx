import {
  IconBox,
  IconPlayerPlay,
  IconPlayerRecord,
  IconPuzzle,
  IconRobot,
  IconTerminal2,
  IconTimeline,
  IconVariable,
} from '@tabler/icons-react'
import type { ComponentType } from 'react'
import Tag from '@ntestercui/Tag'
import {
  RECORDER_MODES,
  RECORDER_TOOLBAR_ACTIONS,
  type RecorderMode,
  type RecorderToolbarAction,
} from './recorderTypes'

const ACTION_ICONS: Record<RecorderToolbarAction, ComponentType<{ size?: number | string; stroke?: number }>> = {
  start: IconPlayerPlay,
  element: IconBox,
  param: IconVariable,
  logs: IconTimeline,
  'record-settings': IconPlayerRecord,
  'playback-settings': IconPlayerPlay,
  plugin: IconPuzzle,
  commands: IconTerminal2,
  'ai-commands': IconRobot,
}

interface RecorderToolbarProps {
  mode: RecorderMode
  onModeChange: (mode: RecorderMode) => void
  onAction: (action: RecorderToolbarAction) => void
  starting?: boolean
}

export function RecorderToolbar({ mode, onModeChange, onAction, starting }: RecorderToolbarProps) {
  return (
    <div className="ui-recorder-toolbar content-card">
      <div className="ui-recorder-toolbar__modes">
        {RECORDER_MODES.map((item) => {
          const Icon = item.icon
          const active = mode === item.key
          return (
            <button
              key={item.key}
              type="button"
              className={`ui-recorder-toolbar__mode${active ? ' is-active' : ''}${item.implemented ? '' : ' is-reserved'}`}
              onClick={() => onModeChange(item.key)}
            >
              <span className="ui-recorder-toolbar__mode-icon">
                <Icon size={22} stroke={1.6} />
              </span>
              <span className="ui-recorder-toolbar__mode-label">{item.label}</span>
              {!item.implemented ? (
                <Tag size="sm" bordered colors="primary" className="ui-recorder-toolbar__badge">
                  预留
                </Tag>
              ) : null}
            </button>
          )
        })}
      </div>

      <div className="ui-recorder-toolbar__divider" aria-hidden />

      <div className="ui-recorder-toolbar__actions">
        {RECORDER_TOOLBAR_ACTIONS.map((action) => {
          const Icon = ACTION_ICONS[action.key]
          const isPrimary = action.emphasis === 'primary'
          const isAi = action.emphasis === 'ai'
          return (
            <button
              key={action.key}
              type="button"
              title={action.hint}
              className={`ui-recorder-toolbar__action${
                isPrimary ? ' is-primary' : ''
              }${isAi ? ' is-ai' : ''}${!action.implemented ? ' is-reserved' : ''}`}
              disabled={action.key === 'start' && starting}
              onClick={() => onAction(action.key)}
            >
              <span className="ui-recorder-toolbar__action-icon">
                <Icon size={18} stroke={1.7} />
              </span>
              <span className="ui-recorder-toolbar__action-label">{action.label}</span>
              {!action.implemented ? <span className="ui-recorder-toolbar__dot" /> : null}
            </button>
          )
        })}
      </div>
    </div>
  )
}

interface RecorderContextBarProps {
  mode: RecorderMode
  startUrl: string
  targetObject: string
  appPath: string
  onStartUrlChange: (value: string) => void
  onTargetObjectChange: (value: string) => void
  onAppPathChange: (value: string) => void
}

export function RecorderContextBar({
  mode,
  startUrl,
  targetObject,
  appPath,
  onStartUrlChange,
  onTargetObjectChange,
  onAppPathChange,
}: RecorderContextBarProps) {
  const modeDef = RECORDER_MODES.find((m) => m.key === mode)!

  return (
    <div className="ui-recorder-context content-card">
      <p className="ui-recorder-context__desc">{modeDef.description}</p>
      <div className="ui-recorder-context__fields">
        {modeDef.contextFields.includes('url') ? (
          <label className="ui-recorder-context__field">
            <span>网址</span>
            <input
              type="text"
              value={startUrl}
              onChange={(e) => onStartUrlChange(e.target.value)}
              placeholder="https://example.com/login"
            />
          </label>
        ) : null}
        {modeDef.contextFields.includes('app') ? (
          <label className="ui-recorder-context__field">
            <span>应用程序</span>
            <input
              type="text"
              value={appPath}
              onChange={(e) => onAppPathChange(e.target.value)}
              placeholder="C:\Program Files\App\client.exe"
              disabled={!modeDef.implemented}
            />
          </label>
        ) : null}
        {modeDef.contextFields.includes('object') ? (
          <label className="ui-recorder-context__field">
            <span>对象</span>
            <input
              type="text"
              value={targetObject}
              onChange={(e) => onTargetObjectChange(e.target.value)}
              placeholder={mode === 'visual' ? '模板区域 / 控件名称' : 'INPUT 用户名'}
              disabled={!modeDef.implemented}
            />
          </label>
        ) : null}
      </div>
    </div>
  )
}
