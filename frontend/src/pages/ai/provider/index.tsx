import { useState, useEffect } from 'react'
import { Button } from '@ntestercui/Button'
import Switch from '@ntestercui/Switch'
import { Card, CardBody } from '@ntestercui/Card'
import { IconSettings } from '@tabler/icons-react'
import { useModelProviderStore, getProviderIcon } from '@/store/useModelProviderStore'
import ProviderConfigPanel from '@/components/ai/ProviderConfigPanel'
import SystemModelConfigDialog from '@/components/ai/SystemModelConfigDialog'
import { SectionLoading } from '@/components/common/LoadingSpinner'
import toast from '@/utils/core/toast'
import './index.css'

function ModelProviderPage() {
  const modelStore = useModelProviderStore()
  const providers = useModelProviderStore((s) => s.providers)
  const [loading, setLoading] = useState(true)
  const [showSystemModel, setShowSystemModel] = useState(false)
  const [selectedId, setSelectedId] = useState('')

  const selectedProvider = providers.find((p) => p.id === selectedId) ?? null

  const load = async () => {
    setLoading(true)
    try {
      await modelStore.initModels()
      const latest = useModelProviderStore.getState().providers
      if (!selectedId && latest.length > 0) {
        setSelectedId(latest[0].id)
      }
    } catch (e: any) {
      toast.error(e.message || '加载模型配置失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const selectProvider = (id: string) => {
    setSelectedId(id)
  }

  const onProviderSaved = async () => {
    await modelStore.initModels()
  }

  const onQuickToggle = async (id: string) => {
    const provider = providers.find((p) => p.id === id)
    if (!provider) return
    try {
      await modelStore.updateProviderConfig(id, {
        enable: !provider.isEnabled,
        apiKey: provider.config.apiKey,
        baseUrl: provider.config.baseUrl,
        models: provider.config.models,
      })
      await modelStore.initModels()
      toast.success(provider.isEnabled ? '已停用服务商' : '已启用服务商')
    } catch (e: any) {
      toast.error(e.message || '更新失败')
    }
  }

  return (
    <div className="model-provider-page fa-full-height">
      <Card className="page-card">
        <div className="page-header border-line border-b px-4 py-3">
          <div>
            <span className="font-medium">模型服务商</span>
            <p className="header-desc text-description text-sm">管理大模型服务商 API 与模型列表</p>
          </div>
          <Button size="sm" variant="bordered" colors="neutral" onClick={() => setShowSystemModel(true)}>
            <IconSettings size={16} className="mr-1" />
            系统模型
          </Button>
        </div>

        <CardBody className="page-body relative p-0">
          {loading ? (
            <SectionLoading className="py-16" />
          ) : (
            <div className="split-layout">
              <div className="provider-aside">
                {providers.map((p) => (
                  <div
                    key={p.id}
                    className={`provider-item ${selectedId === p.id ? 'active' : ''}`}
                    onClick={() => selectProvider(p.id)}
                  >
                    {getProviderIcon(p.id) ? (
                      <img src={getProviderIcon(p.id)} className="provider-icon" alt="" />
                    ) : null}
                    <div className="provider-meta">
                      <div className="provider-name">{p.name}</div>
                      <div className="provider-status">
                        <span className={`dot ${p.isEnabled ? 'on' : ''}`} />
                        {p.isEnabled ? '已启用' : '未启用'}
                      </div>
                    </div>
                    <Switch
                      size="sm"
                      checked={p.isEnabled}
                      onCheckedChange={() => onQuickToggle(p.id)}
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>
                ))}
              </div>

              <div className="provider-main">
                <ProviderConfigPanel
                  key={selectedId}
                  provider={selectedProvider}
                  onSaved={() => {
                    void onProviderSaved()
                  }}
                />
              </div>
            </div>
          )}
        </CardBody>
      </Card>

      <SystemModelConfigDialog
        visible={showSystemModel}
        onCancel={() => setShowSystemModel(false)}
        onSuccess={() => setShowSystemModel(false)}
      />
    </div>
  )
}

export default ModelProviderPage
