import { useEffect, useRef, useState } from 'react'
import { IconDownload, IconExternalLink, IconPlus, IconSettings, IconTrash } from '@tabler/icons-react'
import Input from '@ntestercui/Input'
import { Button } from '@ntestercui/Button'
import Switch from '@ntestercui/Switch'
import Tag from '@ntestercui/Tag'
import Empty from '@ntestercui/Empty'
import FormField from '@/components/business/FormField'
import { confirm } from '@/utils/core/modal'
import { useModelProviderStore } from '@/store/useModelProviderStore'
import type { ModelProvider } from '@/store/useModelProviderStore'
import type { MODEL_META, ModelType, ModelConfig } from '@/types/model'
import ModelAddDialog from '../ModelAddDialog'
import ModelUserConfigDialog, { type ModelUserConfigDialogRef } from '../ModelUserConfigDialog'
import toast from '@/utils/core/toast'
import './index.css'

interface ProviderConfigPanelProps {
  provider: ModelProvider | null
  onSaved: (payload: { providerId: string; enabled: boolean }) => void
}

type Draft = {
  apiKey: string
  baseUrl: string
  models: MODEL_META[]
}

function typeLabel(type?: ModelType) {
  const map: Record<string, string> = {
    chat: '对话chat',
    embedding: '向量embedding',
    rerank: '重排序rerank',
    imageGeneration: '生图image',
  }
  return map[type || ''] || type || '未知'
}

function typeTagColor(type?: ModelType): 'primary' | 'secondary' | 'warning' | 'danger' | 'neutral' {
  if (type === 'chat') return 'primary'
  if (type === 'embedding') return 'secondary'
  if (type === 'rerank') return 'warning'
  if (type === 'imageGeneration') return 'danger'
  return 'neutral'
}

function ProviderConfigPanel({ provider, onSaved }: ProviderConfigPanelProps) {
  const [saving, setSaving] = useState(false)
  const [fetchingSystem, setFetchingSystem] = useState(false)
  const [addVisible, setAddVisible] = useState(false)
  const [userConfigVisible, setUserConfigVisible] = useState(false)
  const [editingModelId, setEditingModelId] = useState('')
  const [draftEnabled, setDraftEnabled] = useState(false)
  const [draft, setDraft] = useState<Draft>({ apiKey: '', baseUrl: '', models: [] })
  const userConfigRef = useRef<ModelUserConfigDialogRef>(null)
  const modelStore = useModelProviderStore()

  const cloneDraft = (p: ModelProvider): Draft => ({
    apiKey: p.config.apiKey ?? '',
    baseUrl: p.config.baseUrl ?? '',
    models: (p.config.models ?? []).map((m) => ({
      ...m,
      userConfig: m.userConfig ? { ...m.userConfig } : undefined,
    })),
  })

  useEffect(() => {
    if (!provider) return
    setDraft(cloneDraft(provider))
    setDraftEnabled(provider.isEnabled)
  }, [provider?.id, provider?.isEnabled, provider?.config.apiKey, provider?.config.baseUrl])

  const sortedModels = [...draft.models].sort((a, b) => {
    const ae = a.enabled !== false
    const be = b.enabled !== false
    if (ae !== be) return ae ? -1 : 1
    return a.id.localeCompare(b.id)
  })

  const setModelEnabled = (m: MODEL_META, enabled: boolean) => {
    setDraft((prev) => ({
      ...prev,
      models: prev.models.map((x) => (x.id === m.id ? { ...x, enabled } : x)),
    }))
  }

  const removeModel = (id: string) => {
    confirm({
      title: '提示',
      content: `确定删除模型「${id}」？`,
      onOk: () => {
        setDraft((prev) => ({
          ...prev,
          models: prev.models.filter((m) => m.id !== id),
        }))
      },
    })
  }

  const onAddModel = (payload: { id: string; type: ModelType; isCustom: boolean }) => {
    if (draft.models.some((m) => m.id === payload.id)) return
    setDraft((prev) => ({
      ...prev,
      models: [
        ...prev.models,
        {
          id: payload.id,
          name: payload.id,
          providerId: provider!.id,
          type: payload.type,
          enabled: true,
          isCustom: payload.isCustom,
        },
      ],
    }))
  }

  const openUserConfig = (id: string) => {
    setEditingModelId(id)
    setUserConfigVisible(true)
    setTimeout(() => {
      userConfigRef.current?.open(id)
    }, 0)
  }

  const onSaveUserConfig = (config: ModelConfig) => {
    setDraft((prev) => ({
      ...prev,
      models: prev.models.map((m) =>
        m.id === editingModelId ? { ...m, userConfig: { ...config } } : m,
      ),
    }))
  }

  const fetchSystemModels = async () => {
    if (!provider) return
    const initCount = modelStore.initProviders[provider.id]?.config?.models?.length ?? 0
    if (!initCount) {
      toast.warning('该服务商暂无内置模型目录')
      return
    }
    confirm({
      title: '获取系统模型',
      content: `将从系统内置目录合并 ${initCount} 个模型，已存在的模型将保留启用状态与参数配置，是否继续？`,
      onOk: async () => {
        setFetchingSystem(true)
        try {
          const before = draft.models.length
          const mergedModels = modelStore.mergeSystemModels(provider.id, draft.models)
          setDraft((prev) => ({ ...prev, models: mergedModels }))
          const added = mergedModels.length - before
          toast.success(added > 0 ? `已合并系统模型，新增 ${added} 个` : '已同步系统模型目录')
        } finally {
          setFetchingSystem(false)
        }
      },
    })
  }

  const handleSave = async () => {
    if (!provider) return
    const savedEnabled = draftEnabled
    setSaving(true)
    try {
      await modelStore.updateProviderConfig(provider.id, {
        enable: savedEnabled,
        apiKey: draft.apiKey,
        baseUrl: draft.baseUrl,
        models: draft.models.map((m) => ({ ...m })),
      })
      setDraftEnabled(savedEnabled)
      toast.success('保存成功')
      onSaved({ providerId: provider.id, enabled: savedEnabled })
    } catch (e: any) {
      toast.error(e.message || '保存失败')
    } finally {
      setSaving(false)
    }
  }

  if (!provider) {
    return <Empty description="请从左侧选择服务商" />
  }

  return (
    <div className="provider-panel">
      <div className="panel-header">
        <div>
          <h3 className="panel-title">{provider.name}</h3>
          <p className="panel-desc">{provider.description || `配置 ${provider.name} 的 API 与模型`}</p>
        </div>
        <div className="panel-header-actions">
          <Button disabled={saving} onClick={() => void handleSave()}>
            {saving ? '保存中…' : '保存配置'}
          </Button>
          <div className="panel-enable">
            <span className="enable-text">{draftEnabled ? '已启用' : '未启用'}</span>
            <Switch checked={draftEnabled} onCheckedChange={setDraftEnabled} />
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <FormField name="API Key">
          <Input
            type="password"
            value={draft.apiKey}
            onChange={(e) => setDraft((prev) => ({ ...prev, apiKey: e.target.value }))}
            placeholder="请输入 API Key"
          />
          {provider.config.apiUrl ? (
            <div className="form-tip">
              <span className="form-tip-label">获取地址：</span>
              <a className="form-tip-link" href={provider.config.apiUrl} target="_blank" rel="noopener noreferrer">
                {provider.name} 控制台
                <IconExternalLink size={13} className="form-tip-link__icon" />
              </a>
            </div>
          ) : null}
        </FormField>
        <FormField name="Base URL">
          <Input
            value={draft.baseUrl}
            onChange={(e) => setDraft((prev) => ({ ...prev, baseUrl: e.target.value }))}
            placeholder="代理或中转地址"
          />
        </FormField>
        <FormField name="模型列表">
          <div className="model-list-wrap">
            <div className="model-list-toolbar">
              <span className="text-sm text-gray-500">共 {sortedModels.length} 个</span>
              <div className="toolbar-actions">
                <Button size="sm" variant="light" colors="neutral" disabled={fetchingSystem} onClick={() => void fetchSystemModels()}>
                  <IconDownload size={16} />
                  获取系统模型
                </Button>
                <Button size="sm" onClick={() => setAddVisible(true)}>
                  <IconPlus size={16} />
                  自定义
                </Button>
              </div>
            </div>
            <div className="model-list-content">
              {sortedModels.map((m) => (
                <div key={m.id} className="model-row">
                  <div className="model-row-left">
                    <span className={m.enabled === false ? 'text-gray-400' : ''}>{m.name || m.id}</span>
                    <Tag colors={typeTagColor(m.type)} size="sm" bordered>
                      {typeLabel(m.type)}
                    </Tag>
                    {m.isCustom ? (
                      <Button asIcon size="sm" variant="light" colors="danger" onClick={() => removeModel(m.id)}>
                        <IconTrash size={16} />
                      </Button>
                    ) : null}
                  </div>
                  <div className="model-row-right">
                    <span className="status-text">{m.enabled !== false ? '已启用' : '已禁用'}</span>
                    <Switch checked={m.enabled !== false} onCheckedChange={(v) => setModelEnabled(m, v)} />
                    <Button asIcon size="sm" variant="light" colors="neutral" title="模型参数" onClick={() => openUserConfig(m.id)}>
                      <IconSettings size={16} />
                    </Button>
                  </div>
                </div>
              ))}
              {!sortedModels.length ? <Empty description="暂无模型，可点击「自定义」添加" /> : null}
            </div>
          </div>
        </FormField>
      </div>

      <ModelAddDialog
        visible={addVisible}
        onCancel={() => setAddVisible(false)}
        onConfirm={onAddModel}
        existingIds={draft.models.map((m) => m.id)}
      />
      <ModelUserConfigDialog
        ref={userConfigRef}
        visible={userConfigVisible}
        onCancel={() => setUserConfigVisible(false)}
        getModel={() => draft.models.find((m) => m.id === editingModelId)}
        onSave={onSaveUserConfig}
      />
    </div>
  )
}

export default ProviderConfigPanel
