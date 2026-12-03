import { useEffect, useMemo, useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Textarea from '@ntestercui/Textarea'
import Select from '@ntestercui/Select'
import Switch from '@ntestercui/Switch'
import Empty from '@ntestercui/Empty'
import { Tabs, TabsContent, TabsItem, TabsList } from '@ntestercui/Tabs'
import { Checkbox } from '@ntestercui/Checkbox'
import FormField from '@/components/business/FormField'
import { SectionLoading } from '@/components/common/LoadingSpinner'
import {
  createAiAgentApi,
  detailAiAgentApi,
  listAvailableKnowledgeDatasetsApi,
  updateAiAgentApi,
} from '@/api/ai/agent'
import { listSkillsApi } from '@/api/ai/skills'
import { isBuiltinRagflowMcp, listMcpApi } from '@/api/ai/mcp'
import { listInternalToolsApi } from '@/api/ai/tools'
import { getInitDictApi } from '@/api/system/dict'
import { useModelProviderStore } from '@/store/useModelProviderStore'
import AgentCoverBadge from '@/components/ai/AgentCoverBadge'
import { AGENT_CATEGORIES } from '@/config/ai/constants'
import {
  AGENT_COVER_COLOR_OPTIONS,
  AGENT_COVER_ICON_OPTIONS,
  getAgentCoverIcon,
  stringifyAgentCover,
} from '@/utils/modules/ai/agentCover'
import { parseImportedAgentJson } from '@/utils/modules/ai/agentJsonImport'
import toast from '@/utils/core/toast'
import type { MODEL_META } from '@/types/model'

interface AgentFormDialogProps {
  open: boolean
  agentId?: number
  onClose: () => void
  onSuccess?: () => void
}

function AgentFormDialog({ open, agentId, onClose, onSuccess }: AgentFormDialogProps) {
  const form = useForm({
    defaultValues: {
      name: '',
      type: 'internal',
      description: '',
      welcome: '',
      prompt_template: '',
      enableUpload: false,
      enableVoice: false,
      enableSearch: false,
    },
  })
  const [activeTab, setActiveTab] = useState('basic')
  const [submitting, setSubmitting] = useState(false)
  const [categories, setCategories] = useState(AGENT_CATEGORIES)
  const [coverIcon, setCoverIcon] = useState('layout-grid')
  const [coverColor, setCoverColor] = useState('#2563EB')
  const [selectedModelKey, setSelectedModelKey] = useState('')
  const [skillList, setSkillList] = useState<{ name: string; description: string }[]>([])
  const [mcpList, setMcpList] = useState<any[]>([])
  const [internalTools, setInternalTools] = useState<{ name: string; description: string }[]>([])
  const [knowledgeList, setKnowledgeList] = useState<any[]>([])
  const [selectedSkills, setSelectedSkills] = useState<string[]>([])
  const [selectedExternal, setSelectedExternal] = useState<string[]>([])
  const [selectedInternal, setSelectedInternal] = useState<string[]>([])
  const [selectedKnowledgeIds, setSelectedKnowledgeIds] = useState<string[]>([])
  const [metaLoading, setMetaLoading] = useState(false)
  const importInputRef = useRef<HTMLInputElement>(null)
  const modelStore = useModelProviderStore()
  const isEdit = !!agentId

  const modelOptions = useMemo(() => {
    const opts: { key: string; label: string; model: MODEL_META }[] = []
    modelStore.providers
      .filter((p) => p.isEnabled)
      .forEach((p) => {
        p.config.models
          .filter((m) => m.enabled !== false)
          .forEach((m) => {
            opts.push({
              key: `${p.id}::${m.id}`,
              label: `${p.name} / ${m.name || m.id}`,
              model: { ...m, providerId: p.id },
            })
          })
      })
    return opts
  }, [modelStore.providers])

  const coverJson = stringifyAgentCover({ icon: coverIcon, color: coverColor })

  const parseConfig = (raw?: string) => {
    if (!raw) return {}
    try {
      const p = JSON.parse(raw)
      return typeof p === 'object' && p ? p : {}
    } catch {
      return {}
    }
  }

  const loadAgentTypeOptions = async () => {
    try {
      const res = await getInitDictApi('ai_agent_type')
      const list = Array.isArray(res) ? res : (res as any)?.data
      if (Array.isArray(list) && list.length) {
        setCategories(
          list
            .filter((i: any) => i.status === '0')
            .sort((a: any, b: any) => (a.dict_sort || 0) - (b.dict_sort || 0))
            .map((i: any) => ({ id: String(i.dict_value), label: String(i.dict_label) })),
        )
        return
      }
    } catch {
      /* ignore */
    }
    setCategories(AGENT_CATEGORIES)
  }

  const loadMeta = async () => {
    setMetaLoading(true)
    try {
      await modelStore.initModels()
      await loadAgentTypeOptions()
      const [skills, mcp, tools, knowledge] = await Promise.all([
        listSkillsApi(),
        listMcpApi({ page_no: 1, page_size: 100, status: '0' }),
        listInternalToolsApi(),
        listAvailableKnowledgeDatasetsApi({ page: 1, page_size: 100 }).catch(() => ({ data: [] })),
      ])
      setSkillList((skills?.skills || []) as { name: string; description: string }[])
      setMcpList((mcp?.records || (mcp as { items?: unknown[] }).items || []).filter((m: any) => !isBuiltinRagflowMcp(m)))
      setInternalTools((tools?.tools || tools?.data?.tools || []) as { name: string; description: string }[])
      setKnowledgeList(
        (Array.isArray(knowledge) ? knowledge : (knowledge as { data?: unknown[]; items?: unknown[] })?.data || (knowledge as { items?: unknown[] })?.items || []) as {
          dataset_id: string
          name?: string
        }[],
      )
    } finally {
      setMetaLoading(false)
    }
  }

  const fillFromAgent = (agent: any) => {
    const cfg = parseConfig(agent.config)
    form.reset({
      name: agent.name || '',
      type: agent.type || 'internal',
      description: agent.description || '',
      welcome: cfg.welcome || '',
      prompt_template: agent.prompt_template || '',
      enableUpload: !!cfg.enableUpload,
      enableVoice: !!cfg.enableVoice,
      enableSearch: !!cfg.enableSearch,
    })
    const cover = agent.cover ? JSON.parse(agent.cover) : {}
    setCoverIcon(cover.icon || 'layout-grid')
    setCoverColor(cover.color || '#2563EB')
    setSelectedSkills(cfg.mcp?.activeSkills || [])
    setSelectedExternal(cfg.mcp?.externalTools || [])
    setSelectedInternal(cfg.mcp?.internalTools || [])
    setSelectedKnowledgeIds((cfg.mcp?.knowledge || []).map((k: any) => k.dataset_id))
    try {
      const model = agent.model ? JSON.parse(agent.model) : null
      if (model?.providerId && model?.id) {
        setSelectedModelKey(`${model.providerId}::${model.id}`)
      }
    } catch {
      setSelectedModelKey('')
    }
  }

  const resetForm = () => {
    form.reset({
      name: '',
      type: categories[0]?.id || 'internal',
      description: '',
      welcome: '',
      prompt_template: '',
      enableUpload: false,
      enableVoice: false,
      enableSearch: false,
    })
    setCoverIcon('layout-grid')
    setCoverColor('#2563EB')
    setSelectedSkills([])
    setSelectedExternal([])
    setSelectedInternal([])
    setSelectedKnowledgeIds([])
    if (modelOptions.length) setSelectedModelKey(modelOptions[0].key)
  }

  const loadAgent = async () => {
    if (!agentId) {
      resetForm()
      return
    }
    const res = await detailAiAgentApi(agentId)
    fillFromAgent((res as { data?: unknown })?.data || res)
  }

  useEffect(() => {
    if (open) {
      void loadMeta().then(() => loadAgent())
      setActiveTab('basic')
    }
  }, [open, agentId])

  const buildBody = () => {
    const values = form.getValues()
    const picked = modelOptions.find((m) => m.key === selectedModelKey)
    const knowledge = knowledgeList
      .filter((d) => selectedKnowledgeIds.includes(d.dataset_id))
      .map((d) => ({ name: d.name || '', dataset_id: d.dataset_id }))
    const config = {
      welcome: values.welcome || '',
      enableUpload: !!values.enableUpload,
      enableVoice: !!values.enableVoice,
      enableSearch: !!values.enableSearch,
      mcp: {
        activeSkills: selectedSkills,
        externalTools: selectedExternal,
        internalTools: selectedInternal,
        knowledge,
      },
    }
    return {
      name: values.name,
      type: values.type,
      description: values.description,
      prompt_template: values.prompt_template,
      model: picked ? JSON.stringify(picked.model) : undefined,
      config: JSON.stringify(config),
      cover: coverJson,
    }
  }

  const submit = form.handleSubmit(async () => {
    if (!selectedModelKey) {
      toast.warning('请选择模型')
      return
    }
    setSubmitting(true)
    try {
      const body = buildBody()
      if (isEdit && agentId) {
        await updateAiAgentApi(agentId, body)
      } else {
        await createAiAgentApi(body)
      }
      toast.success('保存成功')
      onSuccess?.()
      onClose()
    } catch (e: any) {
      toast.error(e.message || '保存失败')
    } finally {
      setSubmitting(false)
    }
  })

  const onConfigImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const data = parseImportedAgentJson(await file.text())
      const cfg = data.config || {}
      form.reset({
        ...form.getValues(),
        name: data.name,
        type: data.type || form.getValues('type'),
        description: data.description,
        welcome: cfg.welcome,
        prompt_template: data.prompt_template,
        enableUpload: cfg.enableUpload,
        enableVoice: cfg.enableVoice,
        enableSearch: cfg.enableSearch,
      })
      if (data.cover?.icon) setCoverIcon(data.cover.icon)
      if (data.cover?.color) setCoverColor(data.cover.color)
      toast.success('配置已导入')
    } catch (err: any) {
      toast.error(err.message || '导入失败')
    } finally {
      e.target.value = ''
    }
  }

  const renderPicker = (
    items: { key: string; title: string; desc?: string }[],
    selected: string[],
    onChange: (next: string[]) => void,
  ) => (
    <div className="agent-form-picker-group">
      {items.map((item) => {
        const checked = selected.includes(item.key)
        return (
          <label
            key={item.key}
            className={`agent-form-picker-card ${checked ? 'is-checked' : ''}`}
            onClick={() => onChange(checked ? selected.filter((x) => x !== item.key) : [...selected, item.key])}
          >
            <Checkbox checked={checked} className="agent-form-picker-checkbox" />
            <div className="agent-form-picker-body">
              <div className="agent-form-picker-title" title={item.title}>{item.title}</div>
              {item.desc ? (
                <div className="agent-form-picker-desc" title={item.desc}>{item.desc}</div>
              ) : null}
            </div>
          </label>
        )
      })}
    </div>
  )

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      size="lg"
      title={isEdit ? '编辑智能体' : '新建智能体'}
      hideFooter
      footer={
        <div className="flex w-full items-center justify-between gap-2 px-3.5 pt-3">
          <div>
            <Button type="button" variant="light" colors="neutral" onClick={() => importInputRef.current?.click()}>
              从文件导入
            </Button>
            <input ref={importInputRef} type="file" accept=".json" className="hidden" onChange={onConfigImport} />
          </div>
          <div className="flex gap-2">
            <DialogClose>
              <Button colors="neutral" variant="light" disabled={submitting}>
                取消
              </Button>
            </DialogClose>
            <Button disabled={submitting} onClick={() => void submit()}>
              {submitting ? '保存中…' : '保存'}
            </Button>
          </div>
        </div>
      }
    >
      {metaLoading ? (
        <SectionLoading />
      ) : (
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsItem value="basic">基础设定</TabsItem>
            <TabsItem value="funcs">能力</TabsItem>
            <TabsItem value="skills">技能 ({selectedSkills.length})</TabsItem>
            <TabsItem value="mcp">工具 ({selectedExternal.length + selectedInternal.length})</TabsItem>
            <TabsItem value="knowledge">知识库 ({selectedKnowledgeIds.length})</TabsItem>
          </TabsList>
          <TabsContent value="basic">
            <div className="space-y-1 pt-4">
              <FormField name="名称" required showError={form.formState.errors.name} errorMsg="请输入名称">
                <Input {...form.register('name', { required: true })} />
              </FormField>
              <FormField name="智能体类型" required>
                <Controller
                  control={form.control}
                  name="type"
                  rules={{ required: true }}
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      items={categories.map((c) => ({ id: c.id, label: c.label, value: c.id }))}
                      className="w-full"
                    />
                  )}
                />
              </FormField>
              <FormField name="描述">
                <Textarea rows={3} maxLength={500} className="w-full" {...form.register('description')} />
              </FormField>
              <FormField name="开场白">
                <Textarea rows={3} maxLength={200} className="w-full" {...form.register('welcome')} />
              </FormField>
              <FormField name="系统提示词" required showError={form.formState.errors.prompt_template} errorMsg="请输入系统提示词">
                <Textarea rows={5} className="w-full" {...form.register('prompt_template', { required: true })} />
              </FormField>
              <FormField name="模型">
                <Select
                  value={selectedModelKey || undefined}
                  onValueChange={setSelectedModelKey}
                  items={modelOptions.map((m) => ({ id: m.key, label: m.label, value: m.key }))}
                  placeholder="选择模型"
                  className="w-full"
                />
              </FormField>
              <FormField name="封面">
                <div className="agent-form-cover-panel flex gap-4">
                  <AgentCoverBadge cover={coverJson} size={48} />
                  <div>
                    <div className="text-description mb-2 text-xs">图标</div>
                    <div className="flex flex-wrap gap-1">
                      {AGENT_COVER_ICON_OPTIONS.map((icon) => (
                        <span
                          key={icon.id}
                          className={`agent-form-cover-icon-btn ${coverIcon === icon.id ? 'active' : ''}`}
                          onClick={() => setCoverIcon(icon.id)}
                        >
                          {getAgentCoverIcon(icon.id)}
                        </span>
                      ))}
                    </div>
                    <div className="text-description mb-2 mt-3 text-xs">颜色</div>
                    <div className="agent-form-cover-colors flex flex-wrap gap-2">
                      {AGENT_COVER_COLOR_OPTIONS.map((color) => (
                        <button
                          key={color}
                          type="button"
                          className={`agent-form-cover-color-btn ${coverColor === color ? 'active' : ''}`}
                          style={{ background: color }}
                          onClick={() => setCoverColor(color)}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </FormField>
            </div>
          </TabsContent>
          <TabsContent value="funcs">
            <div className="space-y-3 pt-4">
              <FormField name="文件读取">
                <Controller
                  control={form.control}
                  name="enableUpload"
                  render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} />}
                />
              </FormField>
              <FormField name="语音输入">
                <Controller
                  control={form.control}
                  name="enableVoice"
                  render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} />}
                />
              </FormField>
              <FormField name="联网搜索">
                <Controller
                  control={form.control}
                  name="enableSearch"
                  render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} />}
                />
              </FormField>
            </div>
          </TabsContent>
          <TabsContent value="skills">
            <div className="agent-form-picker-scroll pt-4">
              {skillList.length
                ? renderPicker(
                    skillList.map((s) => ({ key: s.name, title: s.name, desc: s.description })),
                    selectedSkills,
                    setSelectedSkills,
                  )
                : (
                  <Empty description="暂无技能" />
                )}
            </div>
          </TabsContent>
          <TabsContent value="mcp">
            <div className="agent-form-picker-scroll space-y-4 pt-4">
              <div>
                <div className="mb-2 font-medium">内置工具</div>
                {internalTools.length
                  ? renderPicker(
                      internalTools.map((t) => ({ key: t.name, title: t.name, desc: t.description })),
                      selectedInternal,
                      setSelectedInternal,
                    )
                  : (
                    <Empty description="暂无内置工具" />
                  )}
              </div>
              <div>
                <div className="mb-2 font-medium">MCP 工具</div>
                {mcpList.length
                  ? renderPicker(
                      mcpList.map((m) => ({ key: m.name, title: m.name!, desc: m.abstract || m.type })),
                      selectedExternal,
                      setSelectedExternal,
                    )
                  : (
                    <Empty description="暂无 MCP 工具" />
                  )}
              </div>
            </div>
          </TabsContent>
          <TabsContent value="knowledge">
            <div className="agent-form-picker-scroll pt-4">
              {knowledgeList.length
                ? renderPicker(
                    knowledgeList.map((d) => ({
                      key: d.dataset_id,
                      title: d.name || d.dataset_id,
                      desc: `文档 ${d.document_count ?? 0} 篇`,
                    })),
                    selectedKnowledgeIds,
                    setSelectedKnowledgeIds,
                  )
                : (
                  <Empty description="暂无可用知识库" />
                )}
            </div>
          </TabsContent>
        </Tabs>
      )}
    </Dialog>
  )
}

export default AgentFormDialog
