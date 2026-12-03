import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from '@ntestercui/Button'
import Select from '@ntestercui/Select'
import Tag from '@ntestercui/Tag'
import CodeEditor from '@/components/core/editors/CodeEditor'
import { ContentLoading } from '@/components/common/LoadingSpinner'
import {
  createUiAiPromptRule,
  fetchUiAiPromptRules,
  updateUiAiPromptRule,
  type UiPromptRuleItem,
} from '@/api/uitest/aiOrchestration'
import toast from '@/utils/core/toast'

type RuleTypeFilter = 'all' | 'variable' | 'template'

interface RuleFormState {
  rule_type: string
  rule_key: string
  title: string
  content: string
  variables_json: string
  category: string
  sort_order: number
  status: string
  description: string
}

const EMPTY_FORM: RuleFormState = {
  rule_type: 'template',
  rule_key: '',
  title: '',
  content: '',
  variables_json: '',
  category: '自定义',
  sort_order: 0,
  status: '0',
  description: '',
}

const TYPE_LABEL: Record<string, string> = {
  variable: '约定变量',
  template: '约束模板',
}

function toForm(rule: UiPromptRuleItem): RuleFormState {
  return {
    rule_type: rule.rule_type,
    rule_key: rule.rule_key,
    title: rule.title || '',
    content: rule.content || '',
    variables_json: (rule.variables_json || []).join(', '),
    category: rule.category || '',
    sort_order: rule.sort_order ?? 0,
    status: rule.status || '0',
    description: rule.description || '',
  }
}

function parseVariables(raw: string): string[] | null {
  const items = raw
    .split(/[,，\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
  return items.length ? items : null
}

interface UiAiPromptRulesPanelProps {
  onNavigateExplore?: () => void
}

export function UiAiPromptRulesPanel({ onNavigateExplore }: UiAiPromptRulesPanelProps) {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [items, setItems] = useState<UiPromptRuleItem[]>([])
  const [typeFilter, setTypeFilter] = useState<RuleTypeFilter>('all')
  const [keyword, setKeyword] = useState('')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [createMode, setCreateMode] = useState(false)
  const [form, setForm] = useState<RuleFormState>(EMPTY_FORM)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetchUiAiPromptRules({
        rule_type: typeFilter === 'all' ? undefined : typeFilter,
      })
      const data = ((res as any)?.data ?? res) as { items?: UiPromptRuleItem[] }
      setItems(data?.items || [])
    } catch (err: any) {
      toast.error(err?.message || '加载提示词规则失败')
    } finally {
      setLoading(false)
    }
  }, [typeFilter])

  useEffect(() => {
    void load()
  }, [load])

  const filteredItems = useMemo(() => {
    const kw = keyword.trim().toLowerCase()
    if (!kw) return items
    return items.filter(
      (item) =>
        item.rule_key.toLowerCase().includes(kw) ||
        (item.title || '').toLowerCase().includes(kw) ||
        (item.category || '').toLowerCase().includes(kw),
    )
  }, [items, keyword])

  const selected = useMemo(
    () => items.find((item) => item.id === selectedId) || null,
    [items, selectedId],
  )

  useEffect(() => {
    if (createMode) return
    if (selected) {
      setForm(toForm(selected))
    }
  }, [selected, createMode])

  const handleSelect = (rule: UiPromptRuleItem) => {
    setCreateMode(false)
    setSelectedId(rule.id)
    setForm(toForm(rule))
  }

  const handleCreate = () => {
    setCreateMode(true)
    setSelectedId(null)
    setForm({ ...EMPTY_FORM, rule_type: typeFilter === 'variable' ? 'variable' : 'template' })
  }

  const buildPayload = () => ({
    rule_type: form.rule_type,
    rule_key: form.rule_key.trim(),
    title: form.title.trim(),
    content: form.content,
    variables_json: form.rule_type === 'template' ? parseVariables(form.variables_json) : null,
    category: form.category.trim() || null,
    sort_order: form.sort_order,
    is_builtin: selected?.is_builtin ?? false,
    status: form.status,
    description: form.description.trim() || null,
  })

  const handleSave = async () => {
    if (!form.rule_key.trim()) {
      toast.error('请填写规则键（变量名或模板 ID）')
      return
    }
    if (!form.content.trim()) {
      toast.error('请填写规则内容')
      return
    }
    setSaving(true)
    try {
      const payload = buildPayload()
      if (createMode) {
        const res = await createUiAiPromptRule(payload)
        const created = ((res as any)?.data ?? res) as UiPromptRuleItem
        toast.success('规则已创建')
        setCreateMode(false)
        setSelectedId(created.id)
        await load()
      } else if (selectedId) {
        await updateUiAiPromptRule(selectedId, payload)
        toast.success('规则已保存')
        await load()
      }
    } catch (err: any) {
      toast.error(err?.message || '保存失败')
    } finally {
      setSaving(false)
    }
  }

  const handleDisable = async () => {
    if (!selectedId || !selected) return
    setSaving(true)
    try {
      await updateUiAiPromptRule(selectedId, {
        ...buildPayload(),
        status: form.status === '0' ? '1' : '0',
      })
      toast.success(form.status === '0' ? '已禁用' : '已启用')
      await load()
    } catch (err: any) {
      toast.error(err?.message || '操作失败')
    } finally {
      setSaving(false)
    }
  }

  if (loading && items.length === 0) {
    return (
      <div className="content-card ui-ai-prompt-rules-panel">
        <ContentLoading className="min-h-40" />
      </div>
    )
  }

  return (
    <div className="content-card ui-ai-prompt-rules-panel">
      <div className="ui-ai-prompt-rules-panel__head">
        <div>
          <h3 className="ui-ai-prompt-rules-panel__title">提示词规则</h3>
          <p className="ui-ai-prompt-rules-panel__desc">
            管理平台约定变量与约束模板，修改后 AI 探索与编排将即时使用数据库中的最新规则。
          </p>
        </div>
        <div className="ui-ai-prompt-rules-panel__head-actions">
          {onNavigateExplore ? (
            <Button size="sm" variant="bordered" colors="primary" onClick={onNavigateExplore}>
              前往 AI 探索
            </Button>
          ) : null}
          <Button size="sm" variant="bordered" colors="primary" onClick={() => void load()}>
            刷新
          </Button>
          <Button size="sm" onClick={handleCreate}>
            新建规则
          </Button>
        </div>
      </div>

      <div className="ui-ai-prompt-rules-panel__toolbar">
        <div className="ui-ai-prompt-rules-panel__filters">
          {(['all', 'variable', 'template'] as RuleTypeFilter[]).map((key) => (
            <button
              key={key}
              type="button"
              className={`ui-ai-prompt-rules-panel__filter ${typeFilter === key ? 'is-active' : ''}`}
              onClick={() => setTypeFilter(key)}
            >
              {key === 'all' ? '全部' : TYPE_LABEL[key]}
            </button>
          ))}
        </div>
        <input
          className="ui-ai-prompt-rules-panel__search"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="搜索键名、标题…"
        />
      </div>

      <div className="ui-ai-prompt-rules-panel__split">
        <div className="ui-ai-prompt-rules-panel__list">
          {filteredItems.length === 0 ? (
            <p className="ui-ai-draft-panel__empty">暂无规则，点击「新建规则」添加。</p>
          ) : (
            filteredItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`ui-ai-prompt-rules-panel__item ${selectedId === item.id && !createMode ? 'is-active' : ''}`}
                onClick={() => handleSelect(item)}
              >
                <div className="ui-ai-prompt-rules-panel__item-head">
                  <Tag size="sm">{TYPE_LABEL[item.rule_type] || item.rule_type}</Tag>
                  {item.is_builtin ? <span className="ui-ai-prompt-rules-panel__builtin">内置</span> : null}
                  {item.status === '1' ? <span className="ui-ai-prompt-rules-panel__disabled">已禁用</span> : null}
                </div>
                <div className="ui-ai-prompt-rules-panel__item-title">{item.title || item.rule_key}</div>
                <div className="ui-ai-prompt-rules-panel__item-meta">{item.rule_key}</div>
                {item.category ? (
                  <div className="ui-ai-prompt-rules-panel__item-meta">{item.category}</div>
                ) : null}
              </button>
            ))
          )}
        </div>

        <div className="ui-ai-prompt-rules-panel__editor">
          {createMode || selected ? (
            <>
              <div className="ui-ai-prompt-rules-panel__form-grid">
                <label className="ui-ai-prompt-rules-panel__field">
                  <span>规则类型</span>
                  <Select
                    value={form.rule_type}
                    onValueChange={(v) => setForm((prev) => ({ ...prev, rule_type: String(v) }))}
                    items={[
                      { id: 'variable', label: '约定变量', value: 'variable' },
                      { id: 'template', label: '约束模板', value: 'template' },
                    ]}
                    disabled={!createMode && Boolean(selected?.is_builtin)}
                  />
                </label>
                <label className="ui-ai-prompt-rules-panel__field">
                  <span>规则键</span>
                  <input
                    className="ui-ai-explore-panel__var-input"
                    value={form.rule_key}
                    onChange={(e) => setForm((prev) => ({ ...prev, rule_key: e.target.value }))}
                    placeholder={form.rule_type === 'variable' ? 'BASE_URL' : 'login-flow-template'}
                    disabled={!createMode && Boolean(selected?.is_builtin)}
                  />
                </label>
                <label className="ui-ai-prompt-rules-panel__field">
                  <span>标题</span>
                  <input
                    className="ui-ai-explore-panel__var-input"
                    value={form.title}
                    onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                  />
                </label>
                <label className="ui-ai-prompt-rules-panel__field">
                  <span>分类</span>
                  <input
                    className="ui-ai-explore-panel__var-input"
                    value={form.category}
                    onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                  />
                </label>
                {form.rule_type === 'template' ? (
                  <label className="ui-ai-prompt-rules-panel__field ui-ai-prompt-rules-panel__field--full">
                    <span>模板变量（逗号分隔）</span>
                    <input
                      className="ui-ai-explore-panel__var-input"
                      value={form.variables_json}
                      onChange={(e) => setForm((prev) => ({ ...prev, variables_json: e.target.value }))}
                      placeholder="BASE_URL, LOGIN_PATH, PAGE_NAME"
                    />
                  </label>
                ) : null}
                <label className="ui-ai-prompt-rules-panel__field ui-ai-prompt-rules-panel__field--full">
                  <span>{form.rule_type === 'variable' ? '变量说明' : '模板正文'}</span>
                  <div className="ui-ai-prompt-rules-panel__editor">
                    <CodeEditor
                      language="markdown"
                      minHeight={360}
                      value={form.content}
                      onChange={(content) => setForm((prev) => ({ ...prev, content }))}
                    />
                  </div>
                </label>
                <label className="ui-ai-prompt-rules-panel__field">
                  <span>排序</span>
                  <input
                    type="number"
                    className="ui-ai-explore-panel__var-input"
                    value={form.sort_order}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, sort_order: Number(e.target.value) || 0 }))
                    }
                  />
                </label>
                <label className="ui-ai-prompt-rules-panel__field">
                  <span>备注</span>
                  <input
                    className="ui-ai-explore-panel__var-input"
                    value={form.description}
                    onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                  />
                </label>
              </div>
              <div className="ui-ai-prompt-rules-panel__actions">
                <Button onClick={() => void handleSave()} disabled={saving}>
                  {createMode ? '创建' : '保存'}
                </Button>
                {!createMode && selected ? (
                  <Button variant="bordered" colors="primary" onClick={() => void handleDisable()} disabled={saving}>
                    {form.status === '0' ? '禁用' : '启用'}
                  </Button>
                ) : null}
                {createMode ? (
                  <Button
                    variant="bordered"
                    colors="primary"
                    onClick={() => {
                      setCreateMode(false)
                      setForm(EMPTY_FORM)
                    }}
                  >
                    取消
                  </Button>
                ) : null}
              </div>
            </>
          ) : (
            <p className="ui-ai-draft-panel__empty">从左侧选择规则进行编辑，或点击「新建规则」。</p>
          )}
        </div>
      </div>
    </div>
  )
}
