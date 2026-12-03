import { createAiAgentApi } from '@/api/ai/agent'
import { stringifyAgentCover } from '@/utils/modules/ai/agentCover'

export interface ImportedAgentConfig {
  name?: string
  description?: string
  type?: string
  prompt_template?: string
  model?: unknown
  config?: {
    welcome?: string
    mcp?: {
      activeSkills?: string[]
      externalTools?: string[]
      internalTools?: string[]
      knowledge?: { name: string; dataset_id: string }[]
    }
    enableSearch?: boolean
    enableUpload?: boolean
    enableVoice?: boolean
  }
  cover?: {
    icon?: string
    color?: string
  }
}

export const normalizeExternalTools = (value: unknown): string[] => {
  if (!Array.isArray(value)) return []
  return Array.from(
    new Set(
      value
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => item.trim()),
    ),
  )
}

export function parseImportedAgentJson(text: string): ImportedAgentConfig {
  const data = JSON.parse(text) as ImportedAgentConfig
  if (!data.name?.trim() || !data.prompt_template?.trim()) {
    throw new Error('导入的文件缺少必要字段（name 或 prompt_template）')
  }
  return data
}

export function buildAgentFormBodyFromImport(data: ImportedAgentConfig) {
  const config = {
    welcome: data.config?.welcome ?? '',
    mcp: {
      activeSkills: data.config?.mcp?.activeSkills ?? [],
      externalTools: normalizeExternalTools(data.config?.mcp?.externalTools),
      internalTools: data.config?.mcp?.internalTools ?? [],
      knowledge: data.config?.mcp?.knowledge ?? [],
    },
    enableSearch: data.config?.enableSearch ?? false,
    enableUpload: data.config?.enableUpload ?? false,
    enableVoice: data.config?.enableVoice ?? false,
  }
  return {
    name: data.name!.trim(),
    description: data.description || '',
    type: data.type || 'internal',
    prompt_template: data.prompt_template!.trim(),
    model: JSON.stringify(data.model ?? null),
    config: JSON.stringify(config),
    cover: stringifyAgentCover({
      icon: data.cover?.icon || 'layout-grid',
      color: data.cover?.color || '#2563EB',
    }),
  }
}

export async function createAgentFromImportedFile(file: File): Promise<void> {
  const text = await file.text()
  const imported = parseImportedAgentJson(text)
  const body = buildAgentFormBodyFromImport(imported)
  await createAiAgentApi(body)
}
