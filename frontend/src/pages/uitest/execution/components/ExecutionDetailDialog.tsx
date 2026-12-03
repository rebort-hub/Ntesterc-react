import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { IconDownload, IconPhoto, IconPlayerPlay } from '@tabler/icons-react'
import { Button } from '@ntestercui/Button'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import Tag from '@ntestercui/Tag'
import { UiAutoJobAPI } from '@/api/uitest'
import type { UiJobRuntime, UiJobRuntimeStep } from '@/api/uitest/types'
import VideoPlayer from '@/components/core/media/VideoPlayer'
import { JsonCodeEditor } from '@/components/core/editors/CodeEditor'
import resolveResourceUrl from '@/utils/core/resourceUrl'
import toast from '@/utils/core/toast'
import { uiJobStatusLabel, unwrapData } from '../../utils'
import {
  executionProgress,
  mergeExecutionSteps,
  stepStatusLabel,
  stepStatusTone,
} from '../utils'

interface ExecutionDetailDialogProps {
  open: boolean
  jobId: number | null
  onOpenChange: (open: boolean) => void
  onTerminated?: () => void
}

function ShotPanel({ title, url }: { title: string; url?: string }) {
  const resolved = resolveResourceUrl(url)
  return (
    <div className="ui-exec-detail__shot">
      <p className="ui-exec-detail__shot-title">{title}</p>
      {resolved ? (
        <a href={resolved} target="_blank" rel="noreferrer" className="ui-exec-detail__shot-link">
          <img src={resolved} alt={title} className="ui-exec-detail__shot-img" />
        </a>
      ) : (
        <div className="ui-exec-detail__shot-empty">
          <IconPhoto size={28} stroke={1.5} />
          <span>暂无截图</span>
        </div>
      )}
    </div>
  )
}

export function ExecutionDetailDialog({
  open,
  jobId,
  onOpenChange,
  onTerminated,
}: ExecutionDetailDialogProps) {
  const [loading, setLoading] = useState(false)
  const [terminating, setTerminating] = useState(false)
  const [runtime, setRuntime] = useState<UiJobRuntime | null>(null)
  const [selectedStepIndex, setSelectedStepIndex] = useState<number | null>(null)
  const [rightTab, setRightTab] = useState<'detail' | 'logs'>('detail')
  const logEndRef = useRef<HTMLDivElement | null>(null)

  const loadRuntime = useCallback(async () => {
    if (!jobId) return
    setLoading(true)
    try {
      const res = await UiAutoJobAPI.jobRuntime(jobId)
      const data = unwrapData<UiJobRuntime>(res) ?? (res as UiJobRuntime)
      setRuntime(data)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载执行详情失败')
      setRuntime(null)
    } finally {
      setLoading(false)
    }
  }, [jobId])

  useEffect(() => {
    if (!open || !jobId) {
      setRuntime(null)
      setSelectedStepIndex(null)
      return
    }
    void loadRuntime()
  }, [open, jobId, loadRuntime])

  const isRunning = runtime?.job?.job_status === 'running' || runtime?.job?.job_status === 'pending'

  useEffect(() => {
    if (!open || !jobId || !isRunning) return undefined
    const timer = window.setInterval(() => void loadRuntime(), 3000)
    return () => window.clearInterval(timer)
  }, [open, jobId, isRunning, loadRuntime])

  const displaySteps = useMemo(() => mergeExecutionSteps(runtime), [runtime])
  const progress = useMemo(() => executionProgress(runtime), [runtime])

  useEffect(() => {
    if (!displaySteps.length) {
      setSelectedStepIndex(null)
      return
    }
    if (selectedStepIndex != null && displaySteps.some((s) => s.index === selectedStepIndex)) return
    const failed = displaySteps.find((s) => s.status === 'fail')
    const running = displaySteps.find((s) => s.status === 'running')
    const lastDone = [...displaySteps].reverse().find((s) => s.status === 'done')
    setSelectedStepIndex((failed || running || lastDone || displaySteps[0]).index)
  }, [displaySteps, selectedStepIndex])

  const selectedStep = useMemo(
    () => displaySteps.find((step) => step.index === selectedStepIndex) ?? null,
    [displaySteps, selectedStepIndex],
  )

  useEffect(() => {
    if (rightTab === 'logs') {
      logEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [runtime?.logs?.length, rightTab])

  const primaryVideo = runtime?.videos?.[0]?.url
  const traceUrl = resolveResourceUrl(runtime?.traceUrl)

  const handleTerminate = async () => {
    if (!jobId) return
    setTerminating(true)
    try {
      await UiAutoJobAPI.terminateJob(jobId)
      toast.success('已请求终止执行')
      await loadRuntime()
      onTerminated?.()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '终止失败')
    } finally {
      setTerminating(false)
    }
  }

  const renderStepItem = (step: UiJobRuntimeStep) => (
    <button
      key={step.index}
      type="button"
      className={`ui-exec-detail__step ${selectedStepIndex === step.index ? 'is-active' : ''} is-${step.status}`}
      onClick={() => {
        setSelectedStepIndex(step.index)
        setRightTab('detail')
      }}
    >
      <span className="ui-exec-detail__step-index">{step.index}</span>
      <div className="ui-exec-detail__step-main">
        <div className="ui-exec-detail__step-title-row">
          <span className="ui-exec-detail__step-title">{step.stepName}</span>
          <Tag size="sm" bordered colors={stepStatusTone(step.status)}>
            {stepStatusLabel(step.status)}
          </Tag>
        </div>
        {step.component ? <p className="ui-exec-detail__step-sub">{step.component}</p> : null}
        {step.log ? <p className="ui-exec-detail__step-log">{step.log}</p> : null}
      </div>
    </button>
  )

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={runtime?.job?.name ? `执行详情 · ${runtime.job.name}` : '执行详情'}
      size="lg"
      className="ui-exec-detail-dialog"
      footer={
        <div className="flex w-full items-center justify-between gap-3 px-3.5 pt-4">
          <div className="ui-exec-detail__footer-meta">
            {runtime?.job ? (
              <Tag size="sm" bordered colors={runtime.job.job_status === 'passed' ? 'secondary' : runtime.job.job_status === 'failed' ? 'danger' : 'warning'}>
                {uiJobStatusLabel(runtime.job.job_status)}
              </Tag>
            ) : null}
            <span>{progress.done}/{progress.total} 步完成</span>
            {progress.fail > 0 ? <span className="ui-exec-detail__fail-count">失败 {progress.fail}</span> : null}
          </div>
          <div className="flex gap-3">
            {isRunning ? (
              <Button variant="bordered" colors="danger" disabled={terminating} onClick={() => void handleTerminate()}>
                终止执行
              </Button>
            ) : null}
            <DialogClose>
              <Button variant="bordered" colors="primary">关闭</Button>
            </DialogClose>
          </div>
        </div>
      }
    >
      {loading && !runtime ? (
        <div className="ui-exec-detail__loading">加载执行详情…</div>
      ) : !runtime ? (
        <div className="ui-exec-detail__loading">暂无执行数据</div>
      ) : (
        <div className="ui-exec-detail">
          <div className="ui-exec-detail__summary">
            <div className="ui-exec-detail__progress">
              <div className="ui-exec-detail__progress-bar">
                <span style={{ width: `${progress.percent}%` }} />
              </div>
              <span className="ui-exec-detail__progress-text">{progress.percent}%</span>
            </div>
            <div className="ui-exec-detail__summary-meta">
              <span>模式：{runtime.dispatchMode === 'local_agent' || runtime.dispatchMode === 'local' ? '本地实例' : '云端执行'}</span>
              {runtime.agentId ? <span>实例 ID：{runtime.agentId}</span> : null}
              {runtime.job.created_time ? <span>开始：{runtime.job.created_time}</span> : null}
            </div>
          </div>

          <div className="ui-exec-detail__body">
            <aside className="ui-exec-detail__steps-panel">
              <div className="ui-exec-detail__panel-head">
                <h4>执行步骤</h4>
                <span>{displaySteps.length} 步</span>
              </div>
              <div className="ui-exec-detail__steps-scroll">
                {displaySteps.length ? displaySteps.map(renderStepItem) : (
                  <p className="ui-exec-detail__empty">暂无步骤，请确认用例已保存编排</p>
                )}
              </div>
            </aside>

            <section className="ui-exec-detail__main">
              <div className="ui-exec-detail__tabs">
                <button
                  type="button"
                  className={`ui-exec-detail__tab ${rightTab === 'detail' ? 'is-active' : ''}`}
                  onClick={() => setRightTab('detail')}
                >
                  步骤详情
                </button>
                <button
                  type="button"
                  className={`ui-exec-detail__tab ${rightTab === 'logs' ? 'is-active' : ''}`}
                  onClick={() => setRightTab('logs')}
                >
                  实时日志
                </button>
              </div>

              {rightTab === 'detail' ? (
                <div className="ui-exec-detail__detail-pane">
                  {selectedStep ? (
                    <>
                      <div className="ui-exec-detail__detail-head">
                        <h4>{selectedStep.stepName}</h4>
                        <Tag size="sm" bordered colors={stepStatusTone(selectedStep.status)}>
                          {stepStatusLabel(selectedStep.status)}
                        </Tag>
                      </div>
                      {selectedStep.log ? (
                        <p className="ui-exec-detail__detail-log">{selectedStep.log}</p>
                      ) : (
                        <p className="ui-exec-detail__detail-log ui-exec-detail__detail-log--muted">暂无步骤日志</p>
                      )}
                      <div className="ui-exec-detail__shots">
                        <ShotPanel title="执行前截图" url={selectedStep.beforeImg} />
                        <ShotPanel title="执行后截图" url={selectedStep.afterImg} />
                      </div>
                      {Array.isArray(selectedStep.assertResult) && selectedStep.assertResult.length > 0 ? (
                        <div className="ui-exec-detail__assert">
                          <h5>断言结果</h5>
                          <JsonCodeEditor
                            readOnly
                            minHeight={160}
                            value={JSON.stringify(selectedStep.assertResult, null, 2)}
                          />
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <p className="ui-exec-detail__empty">请选择左侧步骤查看详情</p>
                  )}

                  {!isRunning && (primaryVideo || traceUrl) ? (
                    <div className="ui-exec-detail__artifacts">
                      {primaryVideo ? (
                        <div className="ui-exec-detail__video">
                          <div className="ui-exec-detail__artifact-head">
                            <h5><IconPlayerPlay size={16} /> 执行录屏</h5>
                          </div>
                          <VideoPlayer
                            className="ui-exec-detail__video-player"
                            videoUrl={resolveResourceUrl(primaryVideo)}
                          />
                        </div>
                      ) : null}
                      {traceUrl ? (
                        <div className="ui-exec-detail__trace">
                          <a href={traceUrl} target="_blank" rel="noreferrer" className="ui-exec-detail__trace-link">
                            <IconDownload size={16} />
                            下载 Playwright Trace
                          </a>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="ui-exec-detail__logs-pane">
                  <ul className="ui-exec-detail__log-list">
                    {(runtime.logs || []).length ? (
                      runtime.logs.map((log, index) => (
                        <li key={`${log.time || 'log'}-${index}`} className="ui-exec-detail__log-item">
                          <time>{log.time || '—'}</time>
                          <span>{log.message || ''}</span>
                        </li>
                      ))
                    ) : (
                      <li className="ui-exec-detail__empty">暂无日志，执行过程中将自动刷新</li>
                    )}
                  </ul>
                  <div ref={logEndRef} />
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </Dialog>
  )
}
