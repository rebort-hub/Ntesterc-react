import { create } from 'zustand'
import type { LLM_PROVIDER, MODEL_META } from '@/types/model'
import { getModelsConfig, saveModelsConfig } from '@/api/ai/modelConfig'
import { decrypt, encrypt, isEncryptedApiKey } from '@/utils/core/crypto'
import openaiIcon from '@/assets/llm-icons/openai.svg'
import anthropicIcon from '@/assets/llm-icons/anthropic.svg'
import deepseekIcon from '@/assets/llm-icons/deepseek-color.svg'
import siliconflowIcon from '@/assets/llm-icons/siliconcloud-color.svg'
import ollamaIcon from '@/assets/llm-icons/ollama.svg'
import openaiProtocolIcon from '@/assets/llm-icons/jiekou-color.svg'
import doubaoIcon from '@/assets/llm-icons/doubao-color.svg'
import qwenIcon from '@/assets/llm-icons/qwen-color.svg'
import modelscopeIcon from '@/assets/llm-icons/modelscope-color.svg'
import alibabaCloudIcon from '@/assets/llm-icons/alibabacloud-color.svg'
import xiaomiIcon from '@/assets/llm-icons/xiaomi.png'
import minimaxIcon from '@/assets/llm-icons/minimax-color.svg'
import kimiIcon from '@/assets/llm-icons/kimi-color.svg'
import zhipuIcon from '@/assets/llm-icons/zhipu-color.svg'
import moonshotIcon from '@/assets/llm-icons/moonshot.svg'
import openrouterIcon from '@/assets/llm-icons/openrouter.svg'
import huggingfaceIcon from '@/assets/llm-icons/huggingface-color.svg'
import antgroupIcon from '@/assets/llm-icons/antgroup-color.svg'
import ai302Icon from '@/assets/llm-icons/302ai.svg'
import ProvidersData from '@/assets/resources/providers.json'

export interface ProviderConfig {
  apiUrl?: string
  apiKey?: string
  baseUrl: string
  models: MODEL_META[]
}

export interface ModelProvider {
  id: string
  name: string
  description: string
  isEnabled: boolean
  config: ProviderConfig
}

export const getProviderIcon = (id: string): string => {
  if (!id) return ''
  const rawProviders = (ProvidersData as any)?.providers ?? ProvidersData
  const provider = rawProviders?.[id]
  const providerName = String(provider?.name ?? provider?.display_name ?? id)
  const normalizedId = id.toLowerCase()
  const normalizedName = providerName.toLowerCase()

  if (normalizedId === 'openai') return openaiIcon
  if (normalizedId === 'openai_compatible') return openaiProtocolIcon
  if (normalizedName.includes('openai')) return openaiIcon
  if (normalizedId === 'anthropic' || normalizedName.includes('anthropic')) return anthropicIcon
  if (normalizedId === 'deepseek' || normalizedName.includes('deepseek')) return deepseekIcon
  if (normalizedId === 'siliconflow' || providerName.includes('硅基') || normalizedName.includes('siliconflow'))
    return siliconflowIcon
  if (normalizedId === 'ollama' || normalizedName.includes('ollama')) return ollamaIcon
  if (normalizedId === 'doubao' || providerName.includes('豆包') || normalizedName.includes('doubao')) return doubaoIcon
  if (normalizedId === 'modelscope' || providerName.includes('魔搭') || normalizedName.includes('modelscope'))
    return modelscopeIcon
  if (normalizedId === 'alibaba-cn' || providerName.includes('阿里') || normalizedName.includes('alibaba'))
    return alibabaCloudIcon
  if (normalizedId === 'xiaomi' || providerName.includes('小米') || normalizedName.includes('xiaomi')) return xiaomiIcon
  if (normalizedId.includes('minimax') || normalizedName.includes('minimax')) return minimaxIcon
  if (normalizedId.includes('kimi') || normalizedName.includes('kimi')) return kimiIcon
  if (normalizedId.includes('zhipu') || providerName.includes('智谱') || normalizedName.includes('zhipu')) return zhipuIcon
  if (normalizedId.includes('moonshot') || normalizedName.includes('moonshot')) return moonshotIcon
  if (normalizedId.includes('openrouter') || normalizedName.includes('openrouter')) return openrouterIcon
  if (normalizedId.includes('huggingface') || normalizedName.includes('hugging face')) return huggingfaceIcon
  if (normalizedId.includes('bailing') || normalizedName.includes('bailing')) return antgroupIcon
  if (normalizedId.includes('302') || normalizedName.includes('302')) return ai302Icon
  if (normalizedId.includes('qwen') || providerName.includes('通义') || normalizedName.includes('qwen')) return qwenIcon

  return openaiProtocolIcon
}

const buildInitialProviders = (): Record<string, ModelProvider> => {
  const rawProviders = (ProvidersData as any)?.providers ?? ProvidersData
  if (!rawProviders || typeof rawProviders !== 'object') return {}

  return Object.entries(rawProviders as Record<string, any>).reduce<Record<string, ModelProvider>>((acc, [key, provider]) => {
    if (!provider || typeof provider !== 'object') return acc
    const providerId = String(provider.id ?? key)
    const providerName = String(provider.name ?? providerId)
    const description = String(provider.description ?? provider.display_name ?? provider.name ?? provider.doc ?? '')
    const apiUrl = provider.doc ?? provider.apiUrl ?? provider.api_url
    const baseUrl = provider.api ?? provider.baseUrl ?? provider.base_url ?? ''
    const models = Array.isArray(provider.models)
      ? (provider.models
          .map((model: any) => {
            const modelId = String(model?.id ?? '')
            if (!modelId) return null
            const inputModalities = model?.modalities?.input
            const hasVision =
              Array.isArray(inputModalities) &&
              inputModalities.some((item: string) => item === 'image' || item === 'video')
            return {
              id: modelId,
              name: String(model.display_name ?? model.name ?? modelId),
              providerId,
              enabled: false,
              type: model.type || 'chat',
              contextLength: model.limit?.context,
              maxTokens: model.limit?.output,
              vision: hasVision || undefined,
              functionCall: model.tool_call ?? undefined,
              reasoning: model.reasoning?.supported ?? undefined,
              description: model.display_name ?? model.name,
            } as MODEL_META
          })
          .filter((model: MODEL_META | null) => model !== null) as MODEL_META[])
      : []

    acc[providerId] = {
      id: providerId,
      name: providerName,
      description,
      isEnabled: provider.isEnabled ?? provider.enable ?? providerId === 'openai',
      config: {
        apiUrl,
        baseUrl,
        models,
      },
    }

    return acc
  }, {})
}

const initialProviders: Record<string, ModelProvider> = buildInitialProviders()

interface ModelProviderStore {
  initProviders: Record<string, ModelProvider>
  llmProviders: LLM_PROVIDER[]
  providers: ModelProvider[]
  updateProviders: () => void
  initModels: () => Promise<void>
  saveModels: () => Promise<void>
  toggleProvider: (providerId: string) => void
  updateProviderConfig: (providerId: string, config: Partial<ProviderConfig> & { enable?: boolean }) => Promise<void>
  mergeSystemModels: (providerId: string, currentModels: MODEL_META[]) => MODEL_META[]
  updateModelConfig: (providerId: string, model: MODEL_META, save?: boolean) => Promise<void>
}

const computeProviders = (initProviders: Record<string, ModelProvider>, llmProviders: LLM_PROVIDER[]): ModelProvider[] => {
  return Object.values(initProviders).map((init) => {
    const remote = llmProviders.find((p) => p.id === init.id)
    if (!remote) return init
    const sourceModels = remote.models?.length ? remote.models : init.config.models
    const models = sourceModels.map((model) => ({
      ...model,
      providerId: model.providerId || init.id,
      enabled: model.enabled ?? (model as { enable?: boolean }).enable ?? true,
      type: model.type || model.userConfig?.type,
    }))
    return {
      ...init,
      isEnabled: Boolean(remote.enable ?? (remote as { enabled?: boolean }).enabled),
      config: {
        ...init.config,
        apiKey: decrypt(remote.apiKey || ''),
        baseUrl: remote.baseUrl || init.config.baseUrl,
        models,
      },
    }
  })
}

export function getDefaultModelFromStore(): { providerId: string; modelId: string } | null {
  const { llmProviders } = useModelProviderStore.getState()
  const provider = llmProviders.find((p) => p.enable)
  if (!provider?.models?.length) return null
  const model = provider.models.find((m) => m.enabled)
  if (!model) return null
  return { providerId: provider.id, modelId: model.id }
}

const defaultLlmProviders = Object.values(initialProviders).map((provider) => ({
  id: provider.id,
  name: provider.name,
  apiKey: '',
  apiUrl: provider.config.apiUrl,
  baseUrl: provider.config.baseUrl,
  models: provider.config.models.map((m) => ({ ...m })),
  enable: false,
})) as LLM_PROVIDER[]

export const useModelProviderStore = create<ModelProviderStore>((set, get) => ({
  initProviders: initialProviders,
  llmProviders: defaultLlmProviders,
  providers: computeProviders(initialProviders, defaultLlmProviders),

  updateProviders() {
    const state = get()
    set({ providers: computeProviders(state.initProviders, state.llmProviders) })
  },

  async initModels() {
    try {
      const remote = await getModelsConfig()
      if (!Array.isArray(remote)) return

      set((state) => {
        const llmProviders = state.llmProviders.map((provider) => ({
          ...provider,
          models: [...(provider.models || [])],
        }))

        remote.forEach((item) => {
          const id = String(item?.id ?? '')
          if (!id) return
          const idx = llmProviders.findIndex((provider) => provider.id === id)
          if (idx < 0) return

          const local = llmProviders[idx]
          const merged = new Map<string, MODEL_META>()
          ;(local.models || []).forEach((model) => merged.set(model.id, { ...model }))
          ;(item?.models || []).forEach((model: any) => {
            if (!model?.id) return
            const modelId = String(model.id)
            merged.set(modelId, {
              ...(merged.get(modelId) || {}),
              ...model,
              id: modelId,
              providerId: id,
              enabled: model?.enabled ?? model?.enable ?? merged.get(modelId)?.enabled ?? true,
              type: model?.type || merged.get(modelId)?.type || model?.userConfig?.type,
            })
          })

          llmProviders[idx] = {
            ...local,
            enable: Boolean(item?.enable ?? item?.isEnabled ?? local.enable),
            apiKey: String(item?.apiKey || local.apiKey || ''),
            baseUrl: String(item?.baseUrl || local.baseUrl || ''),
            models: Array.from(merged.values()),
          }
        })

        return { llmProviders }
      })

      get().updateProviders()
    } catch (error) {
      console.error('Failed to init models from remote:', error)
      throw error
    }
  },

  async saveModels() {
    try {
      const payload = get()
        .llmProviders.filter((provider) => provider.enable || Boolean(provider.apiKey?.trim()))
        .map((provider) => ({
          id: provider.id,
          enable: provider.enable,
          apiKey: provider.apiKey,
          baseUrl: provider.baseUrl,
          models: (provider.models || []).filter((model) => model.enabled !== false),
        }))

      await saveModelsConfig(payload)
    } catch (error) {
      console.error('Failed to save models to remote:', error)
      throw error
    }
  },

  toggleProvider(providerId: string) {
    set((state) => ({
      llmProviders: state.llmProviders.map((provider) =>
        provider.id === providerId ? { ...provider, enable: !provider.enable } : provider,
      ),
    }))
    get().updateProviders()
  },

  async updateProviderConfig(providerId: string, config: Partial<ProviderConfig> & { enable?: boolean }) {
    set((state) => ({
      llmProviders: state.llmProviders.map((provider) => {
        if (provider.id !== providerId) return provider

        const updatedProvider = { ...provider }
        if (config.enable !== undefined) {
          updatedProvider.enable = config.enable
        }
        if (config.apiKey !== undefined && config.apiKey.trim()) {
          const trimmed = config.apiKey.trim()
          updatedProvider.apiKey = isEncryptedApiKey(trimmed) ? trimmed : encrypt(trimmed)
        }
        if (config.baseUrl !== undefined) {
          updatedProvider.baseUrl = config.baseUrl
        }
        if (config.models) {
          updatedProvider.models = config.models.map((m) => ({
            ...m,
            providerId: m.providerId || providerId,
          }))
        }
        return updatedProvider
      }),
    }))
    get().updateProviders()
    await get().saveModels()
  },

  mergeSystemModels(providerId: string, currentModels: MODEL_META[]): MODEL_META[] {
    const state = get()
    const init = state.initProviders[providerId]
    const systemModels = init?.config?.models ?? []
    if (!systemModels.length) return [...currentModels]

    const map = new Map<string, MODEL_META>()
    currentModels.forEach((m) => map.set(m.id, { ...m }))

    systemModels.forEach((sys) => {
      const existing = map.get(sys.id)
      if (existing) {
        map.set(sys.id, {
          ...sys,
          ...existing,
          name: existing.name || sys.name,
          providerId,
          enabled: existing.enabled,
          isCustom: existing.isCustom,
          userConfig: existing.userConfig,
        })
      } else {
        map.set(sys.id, {
          ...sys,
          providerId,
          enabled: sys.enabled ?? false,
        })
      }
    })

    return Array.from(map.values())
  },

  async updateModelConfig(providerId: string, model: MODEL_META, save = true) {
    set((state) => ({
      llmProviders: state.llmProviders.map((provider) => {
        if (provider.id !== providerId) return provider

        const updatedModels = provider.models ? [...provider.models] : []
        const index = updatedModels.findIndex((m) => m.id === model.id)
        if (index !== -1) {
          updatedModels[index] = { ...updatedModels[index], ...model }
        } else {
          updatedModels.push(model)
        }

        return { ...provider, models: updatedModels }
      }),
    }))

    get().updateProviders()

    if (save) {
      await get().saveModels()
    }
  },
}))

export default useModelProviderStore
