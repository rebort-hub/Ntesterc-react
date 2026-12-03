import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from '@ntestercui/Button'
import { ContentLoading } from '@/components/common/LoadingSpinner'
import CodeEditor from '@/components/core/editors/CodeEditor'
import {
  fetchUiAiFailedJobDetail,
  fetchUiAiFailedJobs,
} from '@/api/uitest/aiOrchestration'
import toast from '@/utils/core/toast'

interface UiAiHealPanelProps {
  projectId: number
  onAskHeal?: (prompt: string) => void
}

interface FailedJobItem {
  job_id: number
  name: string
  case_id?: number | null
  error_message?: string
  created_time?: string
}

export function UiAiHealPanel({ projectId, onAskHeal }: UiAiHealPanelProps) {
  const [loading, setLoading] = useState(true)
  const [items, setItems] = useState<FailedJobItem[]>([])
  const [selectedJobId, setSelectedJobId] = useState<number | null>(null)
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null)
  const [detailText, setDetailText] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetchUiAiFailedJobs(projectId)
      const data = ((res as any)?.data ?? res) as { items?: FailedJobItem[] }
      setItems(data?.items || [])
    } catch (err: any) {
      toast.error(err?.message || '加载失败任务失败')
    } finally {
      setLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    void load()
  }, [load])

  const loadDetail = async (jobId: number) => {
    setSelectedJobId(jobId)
    try {
      const res = await fetchUiAiFailedJobDetail(jobId)
      const data = ((res as any)?.data ?? res) as Record<string, unknown>
      setDetail(data)
      setDetailText(JSON.stringify(data, null, 2))
    } catch (err: any) {
      toast.error(err?.message || '加载详情失败')
      setDetail(null)
      setDetailText('')
    }
  }

  const handleHeal = () => {
    if (!detail || !onAskHeal) return
    const summary = JSON.stringify(detail.result_summary || {}, null, 2)
    const caseInfo = JSON.stringify(detail.case || {}, null, 2)
    onAskHeal(
      `请修复以下失败的 UI 测试任务（job_id=${detail.job_id}）。\n\n用例信息：\n${caseInfo}\n\n失败摘要：\n${summary}\n\n请委派 ui-healer 分析并输出修复后的 flow 或 spec。`,
    )
  }

  const editorValue = useMemo(() => detailText, [detailText])

  if (loading) {
    return (
      <div className="content-card ui-ai-heal-panel">
        <ContentLoading className="min-h-40" />
      </div>
    )
  }

  return (
    <div className="content-card ui-ai-heal-panel">
      <div className="ui-ai-draft-panel__head">
        <h3 className="ui-ai-draft-panel__title">AI 修复 · 失败任务</h3>
        <Button size="sm" variant="bordered" colors="primary" onClick={() => void load()}>刷新</Button>
      </div>
      {items.length === 0 ? (
        <p className="ui-ai-draft-panel__empty">暂无失败执行任务。</p>
      ) : (
        <div className="ui-ai-heal-panel__split">
          <div className="ui-ai-heal-panel__list">
            {items.map((item) => (
              <button
                key={item.job_id}
                type="button"
                className={`ui-ai-heal-panel__item ${selectedJobId === item.job_id ? 'is-active' : ''}`}
                onClick={() => void loadDetail(item.job_id)}
              >
                <div className="ui-ai-heal-panel__item-title">{item.name}</div>
                <div className="ui-ai-heal-panel__item-meta">
                  Job #{item.job_id}
                  {item.case_id ? ` · Case #${item.case_id}` : ''}
                </div>
                {item.error_message ? (
                  <div className="ui-ai-heal-panel__item-error">{item.error_message}</div>
                ) : null}
              </button>
            ))}
          </div>
          <div className="ui-ai-heal-panel__detail">
            {detail ? (
              <>
                <div className="ui-ai-heal-panel__detail-body">
                  <CodeEditor
                    value={editorValue}
                    language="json"
                    readOnly={false}
                    minHeight={320}
                    onChange={setDetailText}
                  />
                </div>
                {onAskHeal ? (
                  <div className="ui-ai-heal-panel__detail-actions">
                    <Button onClick={handleHeal}>发送到 AI 编排修复</Button>
                  </div>
                ) : null}
              </>
            ) : (
              <p className="ui-ai-draft-panel__empty">选择左侧失败任务查看详情</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
