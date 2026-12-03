import { useCallback, useEffect, useState } from 'react'
import { Button } from '@ntestercui/Button'
import Tag from '@ntestercui/Tag'
import { ContentLoading } from '@/components/common/LoadingSpinner'
import {
  adoptUiAiWorkspaceDraft,
  dismissUiAiWorkspaceDraft,
  fetchUiAiWorkspaceDrafts,
  type UiWorkspaceDraftItem,
} from '@/api/uitest/aiOrchestration'
import toast from '@/utils/core/toast'

interface UiAiDraftPanelProps {
  projectId: number
  paneActive?: boolean
  reloadToken?: number
}

const TYPE_LABEL: Record<string, string> = {
  plan: '测试计划',
  spec: 'Playwright Spec',
  flow: '编排用例',
}

export function UiAiDraftPanel({ projectId, paneActive = true, reloadToken = 0 }: UiAiDraftPanelProps) {
  const [loading, setLoading] = useState(true)
  const [items, setItems] = useState<UiWorkspaceDraftItem[]>([])

  const loadDrafts = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetchUiAiWorkspaceDrafts(projectId)
      const data = ((res as any)?.data ?? res) as { items?: UiWorkspaceDraftItem[] }
      setItems(data?.items || [])
    } catch (err: any) {
      toast.error(err?.message || '加载草稿失败')
    } finally {
      setLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    if (!paneActive) return
    void loadDrafts()
  }, [loadDrafts, paneActive])

  useEffect(() => {
    if (!paneActive || reloadToken <= 0) return
    void loadDrafts()
  }, [loadDrafts, paneActive, reloadToken])

  const handleAdopt = async (draftId: number) => {
    try {
      await adoptUiAiWorkspaceDraft({ draft_id: draftId, mark_active: false })
      toast.success('已采纳为用例')
      await loadDrafts()
    } catch (err: any) {
      toast.error(err?.message || '采纳失败')
    }
  }

  const handleDismiss = async (draftId: number) => {
    try {
      await dismissUiAiWorkspaceDraft(draftId)
      toast.success('已忽略')
      await loadDrafts()
    } catch (err: any) {
      toast.error(err?.message || '操作失败')
    }
  }

  if (loading) {
    return (
      <div className="content-card ui-ai-draft-panel">
        <ContentLoading className="min-h-40" />
      </div>
    )
  }

  return (
    <div className="content-card ui-ai-draft-panel">
      <div className="ui-ai-draft-panel__head">
        <h3 className="ui-ai-draft-panel__title">工作区草稿</h3>
        <Button size="sm" variant="bordered" colors="primary" onClick={() => void loadDrafts()}>
          刷新
        </Button>
      </div>
      {items.length === 0 ? (
        <p className="ui-ai-draft-panel__empty">暂无待处理草稿。AI 编排生成的测试计划、脚本或用例将出现在此处。</p>
      ) : (
        <div className="ui-ai-draft-panel__list">
          {items.map((item) => (
            <div key={item.id} className="ui-ai-draft-panel__item">
              <div className="ui-ai-draft-panel__item-head">
                <Tag size="sm">{TYPE_LABEL[item.draft_type] || item.draft_type}</Tag>
                <span className="ui-ai-draft-panel__item-title">{item.title}</span>
              </div>
              {item.preview ? <p className="ui-ai-draft-panel__preview">{item.preview}</p> : null}
              <div className="ui-ai-draft-panel__actions">
                <Button size="sm" onClick={() => void handleAdopt(item.id)}>采纳为用例</Button>
                <Button size="sm" variant="bordered" colors="primary" onClick={() => void handleDismiss(item.id)}>
                  忽略
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
