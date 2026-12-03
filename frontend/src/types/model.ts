export type ModelType = 'chat' | 'embedding' | 'rerank' | 'imageGeneration' | 'stt' | 'tts'

export type MODEL_META = {
  id: string
  name: string
  group?: string
  providerId: string
  enabled?: boolean
  isCustom?: boolean
  vision?: boolean
  functionCall?: boolean
  reasoning?: boolean
  enableSearch?: boolean
  type?: ModelType
  contextLength?: number
  maxTokens?: number
  userConfig?: ModelConfig
  description?: string
}

export type LLM_PROVIDER = {
  id: string
  name: string
  apiType?: string
  apiKey: string
  apiUrl?: string
  copilotClientId?: string
  baseUrl: string
  models?: MODEL_META[]
  customModels?: MODEL_META[]
  enable: boolean
  enabledModels?: string[]
  disabledModels?: string[]
  custom?: boolean
  authMode?: 'apikey' | 'oauth'
  oauthToken?: string
  rateLimit?: {
    enabled: boolean
    qpsLimit: number
  }
  rateLimitConfig?: {
    enabled: boolean
    qpsLimit: number
  }
}

export type ModelConfig = {
  maxTokens?: number
  contextLength?: number
  temperature?: number
  vision?: boolean
  functionCall?: boolean
  reasoning?: boolean
  type?: ModelType
  apiEndpoint?: string
}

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
