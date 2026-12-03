import '@/styles/modules/uitest/page.css'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { UiAutoAgentAPI, UiAutoBrowserRemoteAPI } from '@/api/uitest'
import type { UiBrowserRemoteItem } from '@/api/uitest/browserRemote'
import { Button } from '@ntestercui/Button'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import { UI_AUTOMATION_LIST_PAGE_SIZE } from '@/api/uitest/constants'
import type { UiAutoAgent } from '@/api/uitest/types'
import { Link } from 'react-router-dom'
import { unwrapPageItems } from '../utils'

export type CaseExecuteTarget = 'cloud' | 'local' | 'remote'
export type RemoteExecuteResource = 'agent' | 'browser_remote'

export interface CaseExecuteOptions {
  target: CaseExecuteTarget
  browsers: number[]
  browserType: number
  browserInstanceIds?: number[]
  browserRemoteIds?: number[]
}

const BROWSER_OPTIONS = [
  { id: '1', label: 'Chrome', value: '1' },
  { id: '2', label: 'Firefox', value: '2' },
  { id: '3', label: 'Edge', value: '3' },
  { id: '4', label: 'WebKit', value: '4' },
]

const RUN_MODE_OPTIONS = [
  { id: '2', label: '无头模式', value: '2' },
  { id: '1', label: '有头模式', value: '1' },
]

const REMOTE_RUN_MODE_OPTIONS = [
  { id: '1', label: '有头模式（推荐）', value: '1' },
  { id: '2', label: '无头模式', value: '2' },
]

const REMOTE_KIND_LABELS: Record<string, string> = {
  cdp: 'CDP',
  playwright: 'Playwright',
  selenium: 'Selenium',
}

interface CaseExecuteDialogProps {
  open: boolean
  loading?: boolean
  projectId?: number | null
  caseName?: string
  /** case=用例执行 job=任务派发 */
  variant?: 'case' | 'job'
  confirmLabel?: string
  onClose: () => void
  onConfirm: (options: CaseExecuteOptions) => void
}

export function CaseExecuteDialog({
  open,
  loading = false,
  projectId,
  caseName,
  variant = 'case',
  confirmLabel,
  onClose,
  onConfirm,
}: CaseExecuteDialogProps) {
  const titlePrefix = variant === 'job' ? '派发执行' : '执行用例'
  const actionLabel = confirmLabel ?? (variant === 'job' ? '派发执行' : '开始执行')
  const [environment, setEnvironment] = useState<'cloud' | 'remote'>('cloud')
  const [remoteResource, setRemoteResource] = useState<RemoteExecuteResource>('agent')
  const [browser, setBrowser] = useState('1')
  const [browserType, setBrowserType] = useState('2')
  const [browserInstanceIds, setBrowserInstanceIds] = useState<string[]>([])
  const [browserRemoteId, setBrowserRemoteId] = useState<string>('')
  const [instancesLoading, setInstancesLoading] = useState(false)
  const [remotesLoading, setRemotesLoading] = useState(false)
  const [instances, setInstances] = useState<UiAutoAgent[]>([])
  const [remotes, setRemotes] = useState<UiBrowserRemoteItem[]>([])

  const onlineInstances = useMemo(
    () => instances.filter((item) => item.is_online || item.agent_status === 'online' || item.agent_status === 'busy'),
    [instances],
  )

  const activeRemotes = useMemo(
    () => remotes.filter((item) => item.is_active),
    [remotes],
  )

  const cdpRemotes = useMemo(
    () => activeRemotes.filter((item) => item.endpoint_kind === 'cdp'),
    [activeRemotes],
  )

  const canSubmit = useMemo(() => {
    if (environment === 'cloud') return true
    if (remoteResource === 'agent') return browserInstanceIds.length > 0
    return Boolean(browserRemoteId)
  }, [browserInstanceIds.length, browserRemoteId, environment, remoteResource])

  const resetForm = useCallback(() => {
    setEnvironment('cloud')
    setRemoteResource('agent')
    setBrowser('1')
    setBrowserType('2')
    setBrowserInstanceIds([])
    setBrowserRemoteId('')
  }, [])

  const loadInstances = useCallback(async () => {
    setInstancesLoading(true)
    try {
      const res = await UiAutoAgentAPI.listAgent({ page_no: 1, page_size: UI_AUTOMATION_LIST_PAGE_SIZE })
      setInstances(unwrapPageItems<UiAutoAgent>(res))
    } catch {
      setInstances([])
    } finally {
      setInstancesLoading(false)
    }
  }, [])

  const loadRemotes = useCallback(async () => {
    setRemotesLoading(true)
    try {
      const res = await UiAutoBrowserRemoteAPI.list({ projectId: projectId ?? undefined })
      const data = (res as { data?: { items?: UiBrowserRemoteItem[] } })?.data ?? res
      setRemotes((data as { items?: UiBrowserRemoteItem[] }).items ?? [])
    } catch {
      setRemotes([])
    } finally {
      setRemotesLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    if (open) {
      resetForm()
      void loadInstances()
      void loadRemotes()
    }
  }, [open, loadInstances, loadRemotes, resetForm])

  useEffect(() => {
    if (remoteResource !== 'browser_remote') return
    if (browserRemoteId && activeRemotes.some((item) => String(item.id) === browserRemoteId)) return
    const preferred = cdpRemotes[0] ?? activeRemotes[0]
    setBrowserRemoteId(preferred ? String(preferred.id) : '')
  }, [activeRemotes, browserRemoteId, cdpRemotes, remoteResource])

  const submit = () => {
    if (!canSubmit) return
    const runMode = Number(browserType)
    if (environment === 'cloud') {
      onConfirm({
        target: 'cloud',
        browsers: [Number(browser)],
        browserType: runMode,
      })
      return
    }
    if (remoteResource === 'agent') {
      onConfirm({
        target: 'local',
        browsers: [1],
        browserType: runMode,
        browserInstanceIds: browserInstanceIds.map(Number),
      })
      return
    }
    onConfirm({
      target: 'remote',
      browsers: [1],
      browserType: runMode,
      browserRemoteIds: [Number(browserRemoteId)],
    })
  }

  return (
    <Dialog hideFooter open={open} onOpenChange={(v) => !v && onClose()}>
      <div className="module-dialog-body ui-case-exec-dialog">
        <h3 className="text-base font-semibold">{titlePrefix}{caseName ? ` · ${caseName}` : ''}</h3>

        <FormField name="执行环境" required>
          <div className="ui-case-exec-dialog__env">
            <label className="ui-case-exec-dialog__env-option">
              <input
                type="radio"
                checked={environment === 'cloud'}
                onChange={() => setEnvironment('cloud')}
              />
              <span>
                <strong>平台托管</strong>
                <small>由服务端启动浏览器执行</small>
              </span>
            </label>
            <label className="ui-case-exec-dialog__env-option">
              <input
                type="radio"
                checked={environment === 'remote'}
                onChange={() => setEnvironment('remote')}
              />
              <span>
                <strong>远程执行</strong>
                <small>派发至执行节点或远程浏览器</small>
              </span>
            </label>
          </div>
        </FormField>

        {environment === 'cloud' ? (
          <>
            <FormField name="浏览器" required>
              <Select value={browser} onValueChange={setBrowser} items={BROWSER_OPTIONS} />
            </FormField>
            <FormField name="执行方式" required>
              <Select value={browserType} onValueChange={setBrowserType} items={RUN_MODE_OPTIONS} />
            </FormField>
          </>
        ) : (
          <>
            <FormField name="执行资源" required>
              <div className="flex flex-wrap gap-4">
                <label className="inline-flex items-center gap-1.5 text-sm cursor-pointer">
                  <input
                    type="radio"
                    checked={remoteResource === 'agent'}
                    onChange={() => setRemoteResource('agent')}
                  />
                  执行节点
                </label>
                <label className="inline-flex items-center gap-1.5 text-sm cursor-pointer">
                  <input
                    type="radio"
                    checked={remoteResource === 'browser_remote'}
                    onChange={() => setRemoteResource('browser_remote')}
                  />
                  远程浏览器
                </label>
              </div>
            </FormField>

            {remoteResource === 'agent' ? (
              <FormField name="执行节点" required>
                {instancesLoading ? (
                  <p className="text-sm text-muted-foreground">加载中…</p>
                ) : onlineInstances.length ? (
                  <div className="ui-case-exec-dialog__resource-list">
                    {onlineInstances.map((item) => {
                      const id = String(item.id)
                      const checked = browserInstanceIds.includes(id)
                      return (
                        <label key={id} className="ui-case-exec-dialog__resource-item">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              setBrowserInstanceIds((prev) =>
                                checked ? prev.filter((v) => v !== id) : [...prev, id],
                              )
                            }}
                          />
                          <span className="ui-case-exec-dialog__resource-name">{item.name}</span>
                          {item.host_name ? <span className="ui-case-exec-dialog__resource-meta">{item.host_name}</span> : null}
                          <Tag size="sm" bordered colors={item.agent_status === 'busy' ? 'warning' : 'secondary'}>
                            {item.agent_status === 'busy' ? '忙碌' : '在线'}
                          </Tag>
                        </label>
                      )
                    })}
                  </div>
                ) : (
                  <p className="ui-auto-page__hint">
                    暂无在线执行节点。请前往
                    {' '}
                    <Link to="/uitest/browser">浏览器实例</Link>
                    {' '}
                    生成配对码并启动 Agent。
                  </p>
                )}
              </FormField>
            ) : (
              <FormField name="远程浏览器" required>
                {remotesLoading ? (
                  <p className="text-sm text-muted-foreground">加载中…</p>
                ) : activeRemotes.length ? (
                  <div className="ui-case-exec-dialog__resource-list">
                    {activeRemotes.map((item) => {
                      const id = String(item.id)
                      const checked = browserRemoteId === id
                      const executable = item.endpoint_kind === 'cdp'
                      return (
                        <label
                          key={id}
                          className={`ui-case-exec-dialog__resource-item${executable ? '' : ' is-disabled'}`}
                        >
                          <input
                            type="radio"
                            name="browser-remote"
                            checked={checked}
                            disabled={!executable}
                            onChange={() => setBrowserRemoteId(id)}
                          />
                          <span className="ui-case-exec-dialog__resource-name">{item.name}</span>
                          <span className="ui-case-exec-dialog__resource-meta">{item.endpoint_url}</span>
                          <Tag size="sm" bordered colors="primary">
                            {REMOTE_KIND_LABELS[item.endpoint_kind] || item.endpoint_kind}
                          </Tag>
                          {item.last_check_status === 'ok' ? (
                            <Tag size="sm" bordered colors="secondary">可用</Tag>
                          ) : null}
                        </label>
                      )
                    })}
                  </div>
                ) : (
                  <p className="ui-auto-page__hint">
                    暂无可用远程浏览器。请前往
                    {' '}
                    <Link to="/uitest/browser">浏览器实例</Link>
                    {' '}
                    配置 CDP / Playwright / Grid 连接。
                  </p>
                )}
                {activeRemotes.length > 0 && !cdpRemotes.length ? (
                  <p className="ui-auto-page__hint">任务执行当前仅支持 CDP 类型远程浏览器。</p>
                ) : null}
              </FormField>
            )}

            <FormField name="执行方式">
              <Select value={browserType} onValueChange={setBrowserType} items={REMOTE_RUN_MODE_OPTIONS} />
            </FormField>
          </>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <DialogClose asChild>
            <Button size="sm" variant="bordered" colors="primary" onClick={onClose}>取消</Button>
          </DialogClose>
          <Button size="sm" colors="primary" disabled={loading || !canSubmit} onClick={submit}>
            {actionLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
