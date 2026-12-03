import { useCallback, useEffect, useState } from 'react'
import { Button } from '@ntestercui/Button'
import Tag from '@ntestercui/Tag'
import { ContentLoading } from '@/components/common/LoadingSpinner'
import {
  adoptUiAiWorkspaceDraft,
  fetchUiAiWorkspaceDrafts,
  type UiWorkspaceDraftItem,
} from '@/api/uitest/aiOrchestration'
import toast from '@/utils/core/toast'
import { UiAiPlaywrightScriptsPanel } from './UiAiPlaywrightScriptsPanel'

interface UiAiGeneratePanelProps {
  projectId: number
  paneActive?: boolean
  reloadToken?: number
}

type GenerateTab = 'drafts' | 'playwright'

export function UiAiGeneratePanel({ projectId, paneActive = true, reloadToken = 0 }: UiAiGeneratePanelProps) {
  const [innerTab, setInnerTab] = useState<GenerateTab>('drafts')
  const [loading, setLoading] = useState(true)
  const [items, setItems] = useState<UiWorkspaceDraftItem[]>([])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [specRes, flowRes] = await Promise.all([
        fetchUiAiWorkspaceDrafts(projectId, 'spec'),
        fetchUiAiWorkspaceDrafts(projectId, 'flow'),
      ])
      const spec = (((specRes as any)?.data ?? specRes) as { items?: UiWorkspaceDraftItem[] })?.items || []
      const flow = (((flowRes as any)?.data ?? flowRes) as { items?: UiWorkspaceDraftItem[] })?.items || []
      setItems([...spec, ...flow])
    } catch (err: any) {
      toast.error(err?.message || '加载生成物失败')
    } finally {
      setLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    if (!paneActive || innerTab !== 'drafts') return
    void load()
  }, [innerTab, load, paneActive])

  useEffect(() => {
    if (!paneActive || reloadToken <= 0) return
    if (innerTab === 'drafts') void load()
  }, [innerTab, load, paneActive, reloadToken])

  const handleAdopt = async (draftId: number) => {
    try {
      const res = await adoptUiAiWorkspaceDraft({ draft_id: draftId, mark_active: false })
      const data = ((res as any)?.data ?? res) as { case_count?: number }
      if (data?.case_count && data.case_count > 1) {
        toast.success(`已采纳 ${data.case_count} 条用例，可在用例管理中查看编排`)
      } else {
        toast.success('已采纳为用例（spec 会同步落盘为可执行脚本）')
      }
      await load()
    } catch (err: any) {
      toast.error(err?.message || '采纳失败')
    }
  }

  return (
    <div className="content-card ui-ai-generate-panel">
      <div className="ui-ai-draft-panel__head">
        <h3 className="ui-ai-draft-panel__title">AI 生成</h3>
        {innerTab === 'drafts' ? (
          <Button size="sm" variant="bordered" colors="primary" onClick={() => void load()}>刷新</Button>
        ) : null}
      </div>

      <div className="ui-ai-param-panel__tabs">
        <button
          type="button"
          className={`ui-ai-param-panel__tab ${innerTab === 'drafts' ? 'is-active' : ''}`}
          onClick={() => setInnerTab('drafts')}
        >
          Spec / Flow 草稿
        </button>
        <button
          type="button"
          className={`ui-ai-param-panel__tab ${innerTab === 'playwright' ? 'is-active' : ''}`}
          onClick={() => setInnerTab('playwright')}
        >
          Playwright 脚本
        </button>
      </div>

      {innerTab === 'playwright' ? (
        <UiAiPlaywrightScriptsPanel
          projectId={projectId}
          paneActive={paneActive && innerTab === 'playwright'}
          reloadToken={reloadToken}
        />
      ) : loading ? (
        <ContentLoading className="min-h-40" />
      ) : items.length === 0 ? (
        <p className="ui-ai-draft-panel__empty">
          暂无 spec 或 flow 草稿。测试计划请查看「工作区草稿」；编排生成脚本/用例 flow 后会出现在此处。
        </p>
      ) : (
        <div className="ui-ai-draft-panel__list">
          {items.map((item) => (
            <div key={item.id} className="ui-ai-draft-panel__item">
              <div className="ui-ai-draft-panel__item-head">
                <Tag size="sm">{item.draft_type}</Tag>
                <span className="ui-ai-draft-panel__item-title">{item.title}</span>
              </div>
              {item.preview ? <p className="ui-ai-draft-panel__preview">{item.preview}</p> : null}
              <div className="ui-ai-draft-panel__actions">
                <Button size="sm" onClick={() => void handleAdopt(item.id)}>采纳为用例</Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
