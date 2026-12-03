import { useEffect, useMemo, useState } from 'react'
import {
  fetchAiApplyRepairPatch,
  fetchAiFailureDetail,
  fetchAiGenerateRepairPatch,
  type AiFailureDetail,
  type AiRepairPatchResult,
} from '@/api/apitest/aiWorkspace'
import { Button } from '@ntestercui/Button'
import { Checkbox } from '@ntestercui/Checkbox'
import Textarea from '@ntestercui/Textarea'
import { Radio, RadioGroup } from '@ntestercui/RadioGroup'
import CodeEditor, { guessCodeLanguage } from '@/components/core/editors/CodeEditor'
import toast from '@/utils/core/toast'
import { StudioSubTabs } from '../studio'
import { AiFlowSteps, AiWorkspaceShell } from './AiWorkspaceShell'
import { FailedCasePicker } from './FailedCasePicker'
import type { AiFailedCaseRow } from './types'

const FLOW_STEPS = ['选择失败用例', '分析原因', '修复方案', '应用修复', '验证结果']

export function AiRepairScriptPanel({ projectId }: { projectId: number }) {
  const [flowStep, setFlowStep] = useState(0)
  const [selectedFailedId, setSelectedFailedId] = useState<string>()
  const [planTab, setPlanTab] = useState('rec')
  const [repairAll, setRepairAll] = useState(true)
  const [applyScope, setApplyScope] = useState('single')
  const [commitMsg, setCommitMsg] = useState('')
  const [verified, setVerified] = useState(false)
  const [detail, setDetail] = useState<AiFailureDetail | null>(null)
  const [patch, setPatch] = useState<AiRepairPatchResult | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [generatingPatch, setGeneratingPatch] = useState(false)
  const [applying, setApplying] = useState(false)

  const loadDetail = async (row: AiFailedCaseRow) => {
    const runLogId = row.run_log_id ?? Number(row.id)
    if (!Number.isFinite(runLogId)) return
    setLoadingDetail(true)
    setPatch(null)
    setVerified(false)
    try {
      const data = await fetchAiFailureDetail(runLogId)
      setDetail(data)
      setFlowStep(2)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载失败详情失败')
      setDetail(null)
    } finally {
      setLoadingDetail(false)
    }
  }

  useEffect(() => {
    setDetail(null)
    setPatch(null)
    setVerified(false)
    setFlowStep(0)
    setSelectedFailedId(undefined)
  }, [projectId])

  const onSelectFailed = (row: AiFailedCaseRow) => {
    setSelectedFailedId(row.id)
    setFlowStep(1)
    void loadDetail(row)
  }

  const onGeneratePatch = async () => {
    if (!detail?.run_log_id) return
    setGeneratingPatch(true)
    try {
      const result = await fetchAiGenerateRepairPatch({
        run_log_id: detail.run_log_id,
        repair_all: repairAll,
      })
      setPatch(result)
      setPlanTab('rec')
      setFlowStep(3)
      toast.success('修复补丁已生成')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '生成修复补丁失败')
    } finally {
      setGeneratingPatch(false)
    }
  }

  const onApply = async () => {
    if (!detail?.run_log_id || !patch?.after) {
      toast.warning('请先生成修复补丁')
      return
    }
    setApplying(true)
    try {
      const res = await fetchAiApplyRepairPatch({
        run_log_id: detail.run_log_id,
        patch_after: activeAfter,
        apply_scope: applyScope as 'single' | 'all',
        commit_msg: commitMsg,
      })
      setVerified(true)
      setFlowStep(4)
      toast.success(res.message || '修复已应用到用例')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '应用修复失败')
    } finally {
      setApplying(false)
    }
  }

  const planTabs = useMemo(() => {
    if (!patch) return [{ key: 'rec', label: '推荐方案' }]
    const items = [{ key: 'rec', label: '推荐方案' }]
    patch.alternatives.forEach((alt, index) => {
      items.push({ key: `alt${index}`, label: alt.label || `备选 ${index + 1}` })
    })
    return items
  }, [patch])

  const activeAfter = useMemo(() => {
    if (!patch) return ''
    if (planTab === 'rec') return patch.after
    const altIndex = Number(planTab.replace('alt', ''))
    if (!Number.isNaN(altIndex) && patch.alternatives[altIndex]) {
      return patch.alternatives[altIndex].after
    }
    return patch.after
  }, [patch, planTab])

  const activeSummary = useMemo(() => {
    if (!patch) return ''
    if (planTab === 'rec') return patch.summary
    const altIndex = Number(planTab.replace('alt', ''))
    if (!Number.isNaN(altIndex) && patch.alternatives[altIndex]) {
      return patch.alternatives[altIndex].summary
    }
    return patch.summary
  }, [patch, planTab])

  const diffBefore = patch?.before ?? ''
  const diffAfter = activeAfter

  return (
    <AiWorkspaceShell
      title="AI 修复脚本"
      description="基于失败信息与 AI 分析，自动定位问题并生成修复补丁"
      headerExtra={<AiFlowSteps steps={FLOW_STEPS} active={flowStep} />}
    >
      <div className="api-ai-repair-stack">
        <section className="api-ai-repair-card">
          <h3 className="api-ai-panel__title">
            <span className="api-ai-repair-card__num">1</span>选择失败用例
          </h3>
          <FailedCasePicker projectId={projectId} selectedId={selectedFailedId} onSelect={onSelectFailed} />
        </section>

        <div className="api-ai-grid-2">
          <section className="api-ai-repair-card">
            <div className="api-ai-card-head">
              <h3 className="api-ai-panel__title">
                <span className="api-ai-repair-card__num">2</span>AI 分析失败原因
              </h3>
              <Button
                size="sm"
                variant="bordered"
                colors="primary"
                disabled={!selectedFailedId || loadingDetail}
                onClick={() => {
                  if (selectedFailedId) {
                    void loadDetail({
                      id: selectedFailedId,
                      run_log_id: Number(selectedFailedId),
                      name: '',
                      method: 'GET',
                      path: '/',
                      status: 'failed',
                      failedAt: '',
                      errorMessage: '',
                    })
                  }
                }}
              >
                重新分析
              </Button>
            </div>
            {loadingDetail ? <p className="api-ai-text-sm">分析中…</p> : null}
            {detail ? (
              <>
                <div className="api-ai-alert api-ai-alert--error">根因：{detail.root_cause}</div>
                <ul className="api-ai-analysis-list">
                  <li>失败位置：{detail.path}</li>
                  <li>HTTP 状态：{detail.http_status || '—'}</li>
                  <li>错误信息：{detail.error_message}</li>
                </ul>
                <p className="api-ai-step-label">实际响应</p>
                <CodeEditor
                  readOnly
                  value={detail.response_body}
                  language={guessCodeLanguage(detail.response_body, 'plaintext')}
                  minHeight={200}
                  className="app-code-editor--fill"
                />
              </>
            ) : (
              <p className="api-ai-text-secondary">请选择失败用例后查看分析结果</p>
            )}
          </section>

          <section className="api-ai-repair-card">
            <h3 className="api-ai-panel__title">
              <span className="api-ai-repair-card__num">3</span>生成修复方案
            </h3>
            {patch ? (
              <>
                <StudioSubTabs
                  className="studio-sub-tabs"
                  items={planTabs}
                  active={planTab}
                  onChange={setPlanTab}
                />
                <p className="api-ai-text-sm api-ai-mb-2">{activeSummary}</p>
                <div className="api-ai-diff">
                  <div className="line-del">- {diffBefore.split('\n')[0] || '（无）'}</div>
                  <div className="line-add">+ {diffAfter.split('\n')[0] || '（无）'}</div>
                </div>
              </>
            ) : (
              <p className="api-ai-text-secondary api-ai-mb-2">
                选择失败用例后，点击下方按钮根据实际错误与响应生成修复方案
              </p>
            )}
            <Checkbox checked={repairAll} onCheckedChange={(v) => setRepairAll(v === true)} className="api-ai-mt-2">
              修复所有关联用例
            </Checkbox>
            <Button
              colors="primary"
              size="sm"
              className="api-ai-mt-2"
              loading={generatingPatch}
              disabled={!detail}
              onClick={() => void onGeneratePatch()}
            >
              生成修复补丁
            </Button>
          </section>
        </div>

        <div className="api-ai-grid-2">
          <section className="api-ai-repair-card">
            <h3 className="api-ai-panel__title">
              <span className="api-ai-repair-card__num">4</span>预览与应用修复
            </h3>
            {patch ? (
              <>
                <div className="api-ai-grid-2-inner">
                  <div>
                    <p className="api-ai-text-xs api-ai-text-secondary">修复前</p>
                    <CodeEditor
                      readOnly
                      value={diffBefore}
                      language={guessCodeLanguage(diffBefore, 'plaintext')}
                      minHeight={240}
                      className="app-code-editor--fill"
                    />
                  </div>
                  <div>
                    <p className="api-ai-text-xs api-ai-text-secondary">修复后</p>
                    <CodeEditor
                      readOnly
                      value={diffAfter}
                      language={guessCodeLanguage(diffAfter, 'plaintext')}
                      minHeight={240}
                      className="app-code-editor--fill"
                    />
                  </div>
                </div>
                <RadioGroup value={applyScope} onValueChange={setApplyScope} className="api-ai-mt-2">
                  <Radio value="single">仅当前失败用例</Radio>
                  <Radio value="all">应用到所有关联用例</Radio>
                </RadioGroup>
                <Textarea
                  value={commitMsg}
                  onChange={(e) => setCommitMsg(e.target.value)}
                  rows={2}
                  placeholder="提交说明（可选）"
                  className="api-ai-mt-2"
                />
                <div className="api-ai-inline-links api-ai-mt-2">
                  <Button variant="bordered" colors="neutral" onClick={() => setPatch(null)}>清除</Button>
                  <Button colors="primary" loading={applying} onClick={() => void onApply()}>应用修复</Button>
                </div>
              </>
            ) : (
              <p className="api-ai-text-secondary">生成修复补丁后可在此预览并应用</p>
            )}
          </section>

          <section className="api-ai-repair-card">
            <h3 className="api-ai-panel__title">
              <span className="api-ai-repair-card__num">5</span>验证修复结果
            </h3>
            {verified ? (
              <div className="api-ai-alert api-ai-alert--success api-ai-mb-2">
                修复已写入用例，请重新执行用例验证结果
              </div>
            ) : (
              <p className="api-ai-text-secondary">应用修复后可在此查看验证结果</p>
            )}
          </section>
        </div>
      </div>
    </AiWorkspaceShell>
  )
}
