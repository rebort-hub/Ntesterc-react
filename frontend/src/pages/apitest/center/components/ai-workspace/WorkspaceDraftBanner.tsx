import { useCallback, useEffect, useRef, useState } from 'react'
import {
  fetchAiDismissWorkspaceDraft,
  fetchAiImportDraftCases,
  fetchAiWorkspaceDrafts,
} from '@/api/apitest/aiWorkspace'
import { Button } from '@ntestercui/Button'
import Tag from '@ntestercui/Tag'
import toast from '@/utils/core/toast'
import type { AiGeneratedCaseRow, AiWorkspaceDraftSummary } from './types'

interface WorkspaceDraftBannerProps {
  projectId: number
  refreshKey?: number
  autoImport?: boolean
  hasResults?: boolean
  onImport: (cases: AiGeneratedCaseRow[], draftId: number, title: string) => void
}

export function WorkspaceDraftBanner({
  projectId,
  refreshKey = 0,
  autoImport = true,
  hasResults = false,
  onImport,
}: WorkspaceDraftBannerProps) {
  const [drafts, setDrafts] = useState<AiWorkspaceDraftSummary[]>([])
  const [loading, setLoading] = useState(false)
  const [importingId, setImportingId] = useState<number | null>(null)
  const autoImportedRef = useRef<Set<number>>(new Set())

  const importDraft = useCallback(
    async (draft: AiWorkspaceDraftSummary, silent = false) => {
      setImportingId(draft.id)
      try {
        const res = await fetchAiImportDraftCases(draft.id)
        onImport(res.cases, res.draft_id, res.title)
        autoImportedRef.current.add(draft.id)
        if (!silent) {
          toast.success(`已载入 ${res.total} 条用例（${draft.source === 'orchestration' ? 'AI 编排' : '面板'}）`)
        } else if (res.total > 0) {
          toast.info(`已自动载入 AI 编排草稿：${res.total} 条用例`)
        }
        return true
      } catch (error) {
        if (!silent) {
          toast.error(error instanceof Error ? error.message : '载入草稿失败')
        }
        return false
      } finally {
        setImportingId(null)
      }
    },
    [onImport],
  )

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const list = await fetchAiWorkspaceDrafts(projectId, {
        draft_type: 'cases',
        draft_status: 'pending',
      })
      setDrafts(list)
      if (autoImport && !hasResults && list.length > 0) {
        const latest = list[0]
        if (!autoImportedRef.current.has(latest.id)) {
          await importDraft(latest, true)
        }
      }
    } catch (error) {
      setDrafts([])
      toast.error(error instanceof Error ? error.message : '加载编排草稿失败')
    } finally {
      setLoading(false)
    }
  }, [autoImport, hasResults, importDraft, projectId])

  useEffect(() => {
    void load()
  }, [load, refreshKey])

  const onDismiss = async (draftId: number) => {
    try {
      await fetchAiDismissWorkspaceDraft(draftId)
      toast.success('已忽略该草稿')
      void load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '操作失败')
    }
  }

  if (!loading && drafts.length === 0) {
    return (
      <div className="api-ai-draft-banner api-ai-draft-banner--empty">
        <span className="api-ai-text-sm api-ai-text-secondary">
          暂无待处理的编排用例草稿。在 AI 编排中生成用例后，将自动出现在此处。
        </span>
        <Button size="sm" variant="light" colors="primary" loading={loading} onClick={() => void load()}>
          刷新
        </Button>
      </div>
    )
  }

  return (
    <div className="api-ai-draft-banner">
      <div className="api-ai-draft-banner__head">
        <strong>来自 AI 编排的待处理用例</strong>
        <Button size="sm" variant="light" colors="primary" loading={loading} onClick={() => void load()}>
          刷新
        </Button>
      </div>
      <div className="api-ai-draft-banner__list">
        {drafts.map((draft) => (
          <div key={draft.id} className="api-ai-draft-banner__item">
            <div className="api-ai-draft-banner__meta">
              <span>{draft.title}</span>
              <Tag size="sm" bordered colors={draft.source === 'orchestration' ? 'primary' : 'secondary'}>
                {draft.source === 'orchestration' ? '编排' : '面板'}
              </Tag>
              <span className="api-ai-text-xs api-ai-text-secondary">{draft.created_time}</span>
            </div>
            <div className="api-ai-draft-banner__actions">
              <Button
                size="sm"
                colors="primary"
                loading={importingId === draft.id}
                onClick={() => void importDraft(draft)}
              >
                载入到结果区
              </Button>
              <Button size="sm" variant="bordered" colors="neutral" onClick={() => void onDismiss(draft.id)}>
                忽略
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
