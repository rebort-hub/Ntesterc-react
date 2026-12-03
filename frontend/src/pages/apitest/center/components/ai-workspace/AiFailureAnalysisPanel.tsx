import { useState } from 'react'
import { fetchAiFailureDetail, type AiFailureDetail } from '@/api/apitest/aiWorkspace'
import Tag from '@ntestercui/Tag'
import CodeEditor, { guessCodeLanguage } from '@/components/core/editors/CodeEditor'
import toast from '@/utils/core/toast'
import { MethodChip, StudioSubTabs } from '../studio'
import { AiFlowSteps, AiWorkspaceShell } from './AiWorkspaceShell'
import { FailedCasePicker } from './FailedCasePicker'
import type { AiFailedCaseRow } from './types'

const ANALYSIS_STEPS = [
  '选择失败用例',
  '失败详情',
  '根因分析',
  '影响范围',
  '定位建议',
  '修复建议',
]

export function AiFailureAnalysisPanel({ projectId }: { projectId: number }) {
  const [analysisStep, setAnalysisStep] = useState(0)
  const [detailTab, setDetailTab] = useState('body')
  const [selectedId, setSelectedId] = useState<string>()
  const [detail, setDetail] = useState<AiFailureDetail | null>(null)
  const [loading, setLoading] = useState(false)

  const onSelectCase = async (row: AiFailedCaseRow) => {
    setSelectedId(row.id)
    const runLogId = row.run_log_id ?? Number(row.id)
    setLoading(true)
    try {
      const data = await fetchAiFailureDetail(runLogId)
      setDetail(data)
      setAnalysisStep(2)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载失败详情失败')
      setDetail(null)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AiWorkspaceShell
      title="AI 分析失败原因"
      description="对失败用例进行 AI 根因分析，评估影响范围并给出定位与修复建议"
      headerExtra={<AiFlowSteps steps={ANALYSIS_STEPS} active={analysisStep} className="api-ai-flow-steps api-ai-flow-steps--wide" />}
    >
      <div className="api-ai-failure-grid">
        <section className="api-ai-panel">
          <h3 className="api-ai-panel__title">1. 选择失败用例</h3>
          <FailedCasePicker projectId={projectId} selectedId={selectedId} onSelect={(row) => void onSelectCase(row)} />
        </section>

        <section className="api-ai-panel">
          <h3 className="api-ai-panel__title">2. 失败详情</h3>
          {loading ? <p className="api-ai-text-sm">加载中…</p> : null}
          {detail ? (
            <>
              <p className="api-ai-api-line api-ai-mb-1">
                <MethodChip method={detail.method} />
                {detail.path}
                {detail.http_status ? (
                  <Tag size="sm" bordered colors="danger" className="api-ai-ml-2">
                    {detail.http_status}
                  </Tag>
                ) : null}
              </p>
              <StudioSubTabs
                className="studio-sub-tabs"
                items={[
                  { key: 'body', label: 'Body' },
                  { key: 'headers', label: 'Headers' },
                ]}
                active={detailTab}
                onChange={setDetailTab}
              />
              <CodeEditor
                readOnly
                value={detailTab === 'body' ? detail.response_body : detail.response_headers}
                language={guessCodeLanguage(
                  detailTab === 'body' ? detail.response_body : detail.response_headers,
                  'plaintext',
                )}
                minHeight={200}
                className="app-code-editor--fill"
              />
            </>
          ) : (
            <p className="api-ai-text-secondary">请选择失败用例</p>
          )}
        </section>

        <section className="api-ai-panel api-ai-panel--full">
          <h3 className="api-ai-panel__title">3. AI 根因分析</h3>
          {detail ? (
            <>
              <div className="api-ai-alert api-ai-alert--error api-ai-mb-2">
                <strong>失败摘要：</strong>{detail.error_message}
              </div>
              <div className="api-ai-root-cause-box api-ai-mb-2">
                <strong>根因：</strong>{detail.root_cause}
              </div>
              <p className="api-ai-step-label">可能原因（置信度）</p>
              {detail.causes.map((c) => (
                <div key={c.label} className="api-ai-cause-bar">
                  <span className="label">{c.label}</span>
                  <div className="bar">
                    <div className="bar__fill" style={{ width: `${c.percent}%` }} />
                  </div>
                  <span className="pct">{c.percent}%</span>
                </div>
              ))}
            </>
          ) : (
            <p className="api-ai-text-secondary">暂无分析数据</p>
          )}
        </section>

        <section className="api-ai-panel">
          <h3 className="api-ai-panel__title">4. 影响范围分析</h3>
          <div className="api-ai-impact-stats">
            <div className="api-ai-impact-stat"><span className="num">—</span><span className="lbl">影响用例</span></div>
            <div className="api-ai-impact-stat"><span className="num">—</span><span className="lbl">失败率</span></div>
            <div className="api-ai-impact-stat"><span className="num">1</span><span className="lbl">影响接口</span></div>
            <div className="api-ai-impact-stat"><span className="num">{detail?.path?.split('/')[1] || '—'}</span><span className="lbl">影响模块</span></div>
          </div>
        </section>

        <section className="api-ai-panel">
          <h3 className="api-ai-panel__title">5. 定位建议</h3>
          <ol className="api-ai-suggest-list">
            <li>检查接口 {detail?.path || '—'} 的请求参数与鉴权配置</li>
            <li>查看执行环境与依赖服务状态</li>
            <li>对比最近一次成功执行的响应差异</li>
          </ol>

          <h3 className="api-ai-panel__title api-ai-panel__title--spaced">
            6. 修复建议 <Tag size="sm" bordered colors="danger">高</Tag>
          </h3>
          <ol className="api-ai-suggest-list">
            <li>根据根因更新断言或请求参数</li>
            <li>在「AI 修复脚本」中生成并应用补丁</li>
            <li>重新执行用例验证修复效果</li>
          </ol>
        </section>

        {detail ? (
          <section className="api-ai-panel api-ai-panel--full api-ai-panel--logs">
            <h3 className="api-ai-panel__title api-ai-panel__title--logs">相关日志</h3>
            <div className="api-ai-log-viewer">
              {(detail.logs?.length ? detail.logs : [{ time: '', level: 'WARN', msg: '暂无日志记录' }]).map((log, i) => (
                <div key={i} className={`api-ai-log-line api-ai-log-line--${log.level.toLowerCase()}`}>
                  {log.time ? `[${log.time}] ` : ''}[{log.level}] {log.msg}
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </AiWorkspaceShell>
  )
}
