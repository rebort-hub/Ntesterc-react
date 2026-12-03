import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from '@ntestercui/Button'
import CodeEditor from '@/components/core/editors/CodeEditor'
import Select from '@ntestercui/Select'
import { ContentLoading } from '@/components/common/LoadingSpinner'
import {
  fetchUiAiOrchestrationBootstrap,
  type UiPromptTemplateItem,
} from '@/api/uitest/aiOrchestration'
import toast from '@/utils/core/toast'

interface UiAiExplorePanelProps {
  projectId: number
  onUseTemplate?: (rendered: string, title: string) => void
  onManageRules?: () => void
}

export function UiAiExplorePanel({ projectId, onUseTemplate, onManageRules }: UiAiExplorePanelProps) {
  const [loading, setLoading] = useState(true)
  const [templates, setTemplates] = useState<UiPromptTemplateItem[]>([])
  const [variableSchema, setVariableSchema] = useState<Record<string, string>>({})
  const [selectedId, setSelectedId] = useState('')
  const [variables, setVariables] = useState<Record<string, string>>({})
  const [preview, setPreview] = useState('')
  const [catalogSource, setCatalogSource] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetchUiAiOrchestrationBootstrap(projectId)
      const data = ((res as any)?.data ?? res) as {
        prompt_templates?: { source?: string; templates?: UiPromptTemplateItem[]; variable_schema?: Record<string, string> }
        project_context?: Record<string, unknown>
      }
      const catalog = data.prompt_templates
      setCatalogSource(catalog?.source || 'registry')
      const ctx = (data.project_context || {}) as Record<string, unknown>
      const tplVars = (ctx.template_variables || {}) as Record<string, string>
      setTemplates(catalog?.templates || [])
      setVariableSchema(catalog?.variable_schema || {})
      const defaults: Record<string, string> = {}
      Object.keys(catalog?.variable_schema || {}).forEach((key) => {
        defaults[key] = String(tplVars[key] || '')
      })
      setVariables(defaults)
      const first = catalog?.templates?.[0]
      if (first) setSelectedId(first.id)
    } catch (err: any) {
      toast.error(err?.message || '加载模板失败')
    } finally {
      setLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    void load()
  }, [load])

  const selected = useMemo(
    () => templates.find((t) => t.id === selectedId) || null,
    [templates, selectedId],
  )

  useEffect(() => {
    if (!selected) {
      setPreview('')
      return
    }
    let text = selected.body
    Object.entries(variables).forEach(([key, value]) => {
      if (value) text = text.replaceAll(`{{${key}}}`, value)
    })
    setPreview(text)
  }, [selected, variables])

  if (loading) {
    return (
      <div className="content-card ui-ai-explore-panel">
        <ContentLoading className="min-h-40" />
      </div>
    )
  }

  return (
    <div className="content-card ui-ai-explore-panel">
      <div className="ui-ai-explore-panel__head">
        <div className="ui-ai-explore-panel__head-row">
          <h3 className="ui-ai-explore-panel__title">
            AI 探索 · 约束提示词模板
            {catalogSource === 'database' ? (
              <span className="ui-ai-explore-panel__badge">数据库</span>
            ) : null}
          </h3>
          {onManageRules ? (
            <Button size="sm" variant="bordered" colors="primary" onClick={onManageRules}>
              管理提示词规则
            </Button>
          ) : null}
        </div>
        <p className="ui-ai-explore-panel__desc">
          规则由平台数据库统一管理（首次访问自动从内置注册表种子同步），可在「提示词规则」标签页中编辑。
        </p>
      </div>
      <div className="ui-ai-explore-panel__grid">
        <div className="ui-ai-explore-panel__aside">
          <label className="ui-ai-explore-panel__label">选择模板</label>
          <Select
            value={selectedId}
            onValueChange={(v) => setSelectedId(String(v))}
            items={templates.map((t) => ({ id: t.id, label: t.title, value: t.id }))}
          />
          {selected?.variables?.length ? (
            <div className="ui-ai-explore-panel__vars">
              <div className="ui-ai-explore-panel__label">变量填充</div>
              {selected.variables.map((key) => (
                <div key={key} className="ui-ai-explore-panel__var-row">
                  <span
                    className="ui-ai-explore-panel__var-key"
                    title={variableSchema[key] ? `${key} — ${variableSchema[key]}` : key}
                  >
                    {key}
                  </span>
                  <input
                    className="ui-ai-explore-panel__var-input"
                    value={variables[key] || ''}
                    onChange={(e) => setVariables((prev) => ({ ...prev, [key]: e.target.value }))}
                    placeholder={variableSchema[key] || key}
                  />
                </div>
              ))}
            </div>
          ) : null}
          {onUseTemplate && selected ? (
            <div className="ui-ai-explore-panel__actions">
              <Button onClick={() => onUseTemplate(preview, selected.title)}>
                发送到 AI 编排
              </Button>
            </div>
          ) : null}
        </div>
        <div className="ui-ai-explore-panel__preview">
          <CodeEditor
            value={preview || '# 请选择模板'}
            language="markdown"
            readOnly={false}
            minHeight={360}
            onChange={setPreview}
          />
        </div>
      </div>
    </div>
  )
}
