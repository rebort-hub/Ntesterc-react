import { useMemo, useState } from 'react'
import type { AppAutoDevice, AppAutoExecution } from '@/api/apptest/types'
import Tag from '@ntestercui/Tag'
import { JsonCodeEditor } from '@/components/core/editors/CodeEditor'
import { AppDeviceUniversalView } from '../../device/components/AppDeviceUniversalView'
import { executionEngineLabel } from '../../constants/executionEngines'
import { appRunStatusLabel, runStatusTone } from '../../utils'
import {
  formatExecutionStepDetail,
  formatExecutionStepStatus,
  formatExecutionStepTitle,
} from '../../utils/stepDisplay'
import {
  buildExecutionLogs,
  formatExecutionDuration,
  parseExecutionSummary,
  resolveStepStatus,
} from '../utils'

interface AppExecutionWorkbenchProps {
  rows: AppAutoExecution[]
  devices: AppAutoDevice[]
  selectedId: number | null
  loading?: boolean
  emptyHint?: string
  showLiveBadge?: boolean
  onSelect: (id: number) => void
}

export function AppExecutionWorkbench({
  rows,
  devices,
  selectedId,
  loading,
  emptyHint = '暂无执行记录',
  showLiveBadge,
  onSelect,
}: AppExecutionWorkbenchProps) {
  const [sidebarTab, setSidebarTab] = useState<'tasks' | 'steps'>('tasks')
  const [selectedStepIndex, setSelectedStepIndex] = useState<number | null>(null)

  const selected = useMemo(
    () => rows.find((r) => r.id === selectedId) ?? null,
    [rows, selectedId],
  )

  const selectedSummary = useMemo(
    () => parseExecutionSummary(selected?.result_summary),
    [selected?.result_summary],
  )

  const steps = selectedSummary?.steps ?? []
  const logs = useMemo(
    () => buildExecutionLogs(selected, selectedSummary),
    [selected, selectedSummary],
  )

  const selectedDevice = useMemo(
    () => devices.find((d) => d.id === selected?.device_id) ?? null,
    [devices, selected?.device_id],
  )

  const isLive = selected?.run_status === 'running' || selected?.run_status === 'pending'

  const selectExecution = (id: number) => {
    onSelect(id)
    setSidebarTab('steps')
    setSelectedStepIndex(null)
  }

  const selectedStep = selectedStepIndex != null
    ? steps.find((s, i) => (s.index ?? i) === selectedStepIndex) ?? null
    : null

  return (
    <div className="app-exec-page__body">
      <aside className="app-exec-sidebar content-card">
        <div className="app-exec-sidebar__tabs">
          <button
            type="button"
            className={sidebarTab === 'tasks' ? 'is-active' : ''}
            onClick={() => setSidebarTab('tasks')}
          >
            任务列表
          </button>
          <button
            type="button"
            className={sidebarTab === 'steps' ? 'is-active' : ''}
            onClick={() => setSidebarTab('steps')}
          >
            执行步骤
          </button>
        </div>

        {sidebarTab === 'tasks' ? (
          <div className="app-exec-panel-scroll">
            {loading && !rows.length ? (
              <p className="app-exec-empty">加载中…</p>
            ) : !rows.length ? (
              <p className="app-exec-empty">{emptyHint}</p>
            ) : (
              <ul className="app-exec-task-list">
                {rows.map((row) => (
                  <li key={row.id}>
                    <button
                      type="button"
                      className={`app-exec-task-card${selectedId === row.id ? ' is-active' : ''}`}
                      onClick={() => selectExecution(row.id)}
                    >
                      <div className="app-exec-task-card__head">
                        <span className="app-exec-task-card__name">{row.name}</span>
                        <Tag size="sm" bordered colors={runStatusTone(row.run_status)}>
                          {appRunStatusLabel(row.run_status)}
                        </Tag>
                      </div>
                      <p className="app-exec-task-card__meta">
                        #{row.id} · {row.platform} · {row.progress}%
                      </p>
                      <p className="app-exec-task-card__meta">
                        {formatExecutionDuration(row.started_at, row.finished_at)}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <div className="app-exec-panel-scroll">
            {!selected ? (
              <p className="app-exec-empty">请从任务列表选择执行记录</p>
            ) : !steps.length ? (
              <p className="app-exec-empty">
                {selected.run_status === 'running' || selected.run_status === 'pending'
                  ? '执行中，请稍候…'
                  : '暂无步骤结果'}
              </p>
            ) : (
              <ul className="app-exec-step-list">
                {steps.map((step, idx) => {
                  const stepIndex = step.index ?? idx
                  const status = resolveStepStatus(step, selected.run_status, idx === steps.length - 1)
                  return (
                    <li key={`${stepIndex}-${step.action}`}>
                      <button
                        type="button"
                        className={`app-exec-step-item app-exec-step-item--${status}${selectedStepIndex === stepIndex ? ' is-active' : ''}`}
                        onClick={() => setSelectedStepIndex(stepIndex)}
                      >
                            <div className="app-exec-step-item__head">
                              <span>#{(stepIndex as number) + 1}</span>
                              <span className={`app-exec-step-status app-exec-step-status--${status}`}>
                                {formatExecutionStepStatus(step, selected.run_status, idx === steps.length - 1)}
                              </span>
                            </div>
                            <p className="app-exec-step-item__title">{formatExecutionStepTitle(step)}</p>
                            <p className="app-exec-step-item__meta">{formatExecutionStepDetail(step)}</p>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )}
      </aside>

      <section className="app-exec-main content-card">
        {selected ? (
          <>
            <header className="app-exec-main__head">
              <div>
                <div className="app-exec-main__title-row">
                  <h2>{selected.name}</h2>
                  {showLiveBadge && isLive ? (
                    <span className="app-exec-live-badge">
                      <span className="app-exec-live-badge__dot" />
                      实时画面
                    </span>
                  ) : null}
                </div>
                <p className="app-exec-main__meta">
                  任务 #{selected.id} · 用例 {selected.case_id ?? '—'} · 设备 {selected.device_id ?? '—'}
                  · 引擎 {executionEngineLabel(selectedSummary?.engine as string) || selectedSummary?.engine_label || '—'}
                  · {formatExecutionDuration(selected.started_at, selected.finished_at)}
                </p>
              </div>
            </header>
            {selectedDevice || selected?.device_id ? (
              <div className="app-exec-main__preview">
                <AppDeviceUniversalView
                  device={selectedDevice}
                  enabled={Boolean(selectedDevice || selected?.device_id)}
                  variant="studio"
                  allowInteraction={false}
                  showMagnify
                  forceOffline={!selectedDevice && Boolean(selected?.device_id)}
                  forceOfflineTitle="设备已离线"
                  forceOfflineDetail={
                    selected?.device_id
                      ? `任务关联设备 #${selected.device_id} 当前不在线，请先在设备管理页确认 USB 连接与推流节点在线`
                      : undefined
                  }
                  floatTitle={selectedDevice ? `${selectedDevice.name} · 执行画面` : '执行画面'}
                />
              </div>
            ) : (
              <p className="app-exec-empty">未关联设备</p>
            )}
          </>
        ) : (
          <p className="app-exec-empty">请从左侧选择执行任务</p>
        )}
      </section>

      <aside className="app-exec-logs content-card">
        <div className="app-exec-logs__head">
          <h3>执行日志</h3>
        </div>
        <div className="app-exec-panel-scroll app-exec-panel-scroll--logs">
          {!logs.length ? (
            <p className="app-exec-empty">暂无日志</p>
          ) : (
            <ul className="app-exec-log-list">
              {logs.map((log) => (
                <li
                  key={log.id}
                  className={`app-exec-log-item${log.level === 'error' ? ' is-error' : ''}${log.level === 'success' ? ' is-success' : ''}`}
                >
                  <span className="app-exec-log-item__time">{log.time}</span>
                  <span className="app-exec-log-item__message">{log.message}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {selectedStep ? (
          <div className="app-exec-step-detail">
            <h4>步骤详情</h4>
            <JsonCodeEditor
              value={JSON.stringify(selectedStep, null, 2)}
              readOnly
              height={160}
            />
          </div>
        ) : null}
      </aside>
    </div>
  )
}
