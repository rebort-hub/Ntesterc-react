import { useEffect, useMemo, useState } from 'react'
import { IconCircleCheck } from '@tabler/icons-react'
import Empty from '@ntestercui/Empty'
import { ContentLoading } from '@/components/common/LoadingSpinner'
import { useModelProviderStore, getProviderIcon } from '@/store/useModelProviderStore'
import type { MODEL_META, ModelType } from '@/types/model'
import './index.css'

interface ModelSelectorProps {
  value: MODEL_META | null
  onChange: (model: MODEL_META) => void
  modelType?: ModelType | null
  className?: string
  style?: React.CSSProperties
}

function ModelSelector({ value, onChange, modelType = null, className = '', style }: ModelSelectorProps) {
  const providers = useModelProviderStore((s) => s.providers)
  const initModels = useModelProviderStore((s) => s.initModels)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    void initModels().finally(() => {
      if (active) setLoading(false)
    })
    return () => {
      active = false
    }
  }, [initModels])

  const availableModels = useMemo<MODEL_META[]>(() => {
    return providers
      .filter((provider) => provider.isEnabled)
      .flatMap((provider) =>
        provider.config.models
          .filter((model) => {
            if (model.enabled === false) return false
            const resolvedType = model.type || model.userConfig?.type
            if (modelType) return resolvedType === modelType
            return !resolvedType || resolvedType === 'chat'
          })
          .map((model) => ({ ...model, group: provider.name, providerId: provider.id })),
      )
  }, [providers, modelType])

  const groupedModels = useMemo(() => {
    const groups: Record<string, { providerId: string; name: string; models: MODEL_META[] }> = {}
    availableModels.forEach((model) => {
      const groupId = model.providerId || 'other'
      if (!groups[groupId]) {
        groups[groupId] = {
          providerId: groupId,
          name: model.group || groupId,
          models: [],
        }
      }
      groups[groupId].models.push(model)
    })
    return Object.values(groups)
  }, [availableModels])

  const isSelected = (model: MODEL_META) =>
    value?.id === model.id && value?.providerId === model.providerId

  return (
    <div className={`model-selector ${className}`} style={style}>
      {loading ? <ContentLoading className="min-h-24" /> : null}
      {!loading &&
        groupedModels.map((group) => (
        <div key={group.providerId} className="model-group">
          <div className="model-group-title">
            {getProviderIcon(group.providerId) ? (
              <img src={getProviderIcon(group.providerId)} className="provider-icon" alt="" />
            ) : null}
            <span>{group.name}</span>
          </div>
          {group.models.map((model) => (
            <div
              key={`${model.providerId}-${model.id}`}
              className={`model-item ${isSelected(model) ? 'active' : ''}`}
              onClick={() => onChange(model)}
            >
              <span className="model-name">{model.name || model.id}</span>
              {isSelected(model) ? <IconCircleCheck size={18} className="check-icon" /> : null}
            </div>
          ))}
        </div>
      ))}
      {!loading && !availableModels.length ? (
        <Empty description="暂无可用模型，请先启用服务商并配置模型" />
      ) : null}
    </div>
  )
}

export default ModelSelector
