import { useEffect, useMemo, useRef, useState, type ClipboardEvent } from 'react'
import { Button } from '@ntestercui/Button'
import Textarea from '@ntestercui/Textarea'
import Switch from '@ntestercui/Switch'
import { Popover } from '@ntestercui/Popover'
import Tag from '@ntestercui/Tag'
import {
  IconChevronDown,
  IconChevronUp,
  IconFile,
  IconPlus,
  IconSend,
  IconSquare,
  IconX,
} from '@tabler/icons-react'
import ChatMessageItem from '@/components/ai/ChatMessageItem'
import ModelSelector from '@/components/ai/ModelSelector'
import { ContentLoading } from '@/components/common/LoadingSpinner'
import { useModelProviderStore } from '@/store/useModelProviderStore'
import { useUserStore } from '@/store/useUserStore'
import type { MODEL_META } from '@/types/model'
import {
  collectPastedFiles,
  fileKey,
  isImageFile,
  mergeSelectedFiles,
} from '@/utils/modules/ai/chatFiles'
import type { UiMcpStatus } from '@/api/uitest/aiOrchestration'
import { QuickActions } from './QuickActions'
import { useUiOrchestrationChat } from './hooks/useUiOrchestrationChat'
import '@/styles/modules/ai/page.css'
import '@/styles/modules/apitest/studio-layout.css'

interface UiAiOrchestratePanelProps {
  projectId: number
  projectName?: string
  refreshToken?: number
  seedMessage?: string
  onSeedConsumed?: () => void
  onWorkspaceUpdated?: () => void
}

function UiAiStatusBar({
  context,
  mcpStatus,
}: {
  context: Record<string, unknown> | null | undefined
  mcpStatus: UiMcpStatus | null | undefined
}) {
  const [expanded, setExpanded] = useState(false)
  const configured = mcpStatus?.configured_servers || []
  const available = mcpStatus?.browser_automation_available || []
  const setupHint = mcpStatus?.setup_hint?.trim()
  const baseUrl = String(context?.base_url || '').trim()
  const localPath = String(context?.local_path || '').trim()
  const showExpand = Boolean(setupHint)

  return (
    <div className={`ui-ai-status-bar${expanded ? ' is-expanded' : ''}`}>
      <div className="ui-ai-status-bar__row">
        <span className="ui-ai-status-bar__item">
          base_url: {baseUrl || '未配置'}
        </span>
        {localPath ? (
          <span className="ui-ai-status-bar__item ui-ai-status-bar__item--path" title={localPath}>
            路径: {localPath}
          </span>
        ) : null}
        <span className="ui-ai-status-bar__item">用例: {String(context?.case_count ?? 0)}</span>
        <span className="ui-ai-status-bar__item">元素: {String(context?.element_count ?? 0)}</span>
        <span className="ui-ai-status-bar__divider" aria-hidden />
        <span className="ui-ai-status-bar__item">
          MCP:
          {configured.length ? (
            configured.map((item) => (
              <Tag key={item.name} size="sm" colors="primary" className="ui-ai-status-bar__tag">
                {item.name}
              </Tag>
            ))
          ) : (
            <span className="ui-ai-status-bar__muted">未绑定</span>
          )}
        </span>
        {available.length ? (
          <span className="ui-ai-status-bar__item">
            可用:
            {available.map((item) => (
              <Tag key={item.name} size="sm" className="ui-ai-status-bar__tag">
                {item.name}
              </Tag>
            ))}
          </span>
        ) : (
          <span className="ui-ai-status-bar__muted">浏览器 MCP 未配置</span>
        )}
        {showExpand ? (
          <button
            type="button"
            className="ui-ai-status-bar__toggle"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
          >
            {expanded ? '收起' : '配置说明'}
            {expanded ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />}
          </button>
        ) : null}
      </div>
      {expanded && setupHint ? <p className="ui-ai-status-bar__hint">{setupHint}</p> : null}
    </div>
  )
}

export function UiAiOrchestratePanel({
  projectId,
  projectName,
  refreshToken = 0,
  seedMessage,
  onSeedConsumed,
  onWorkspaceUpdated,
}: UiAiOrchestratePanelProps) {
  const [input, setInput] = useState('')
  const [modelPopoverOpen, setModelPopoverOpen] = useState(false)
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [modelsReady, setModelsReady] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const previewUrlsRef = useRef<Map<string, string>>(new Map())
  const seedSentRef = useRef('')
  const providers = useModelProviderStore((s) => s.providers)
  const userInfo = useUserStore((s) => s.userInfo)

  const userName = useMemo(
    () => String(userInfo?.name || userInfo?.nickname || userInfo?.username || '用户'),
    [userInfo],
  )
  const userAvatar = useMemo(() => userInfo?.avatar as string | undefined, [userInfo])

  const {
    bootstrap,
    loading,
    sending,
    messages,
    sendMessage,
    stopGeneration,
    hideToolCalls,
    setHideToolCalls,
    selectedModel,
    setSelectedModel,
  } = useUiOrchestrationChat({ projectId, refreshToken, onWorkspaceUpdated })

  useEffect(() => {
    let cancelled = false
    void useModelProviderStore
      .getState()
      .initModels()
      .then(() => {
        if (!cancelled) setModelsReady(true)
      })
      .catch(() => {
        if (!cancelled) setModelsReady(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const seed = seedMessage?.trim()
    if (!seed || sending || loading || !bootstrap || !modelsReady || !selectedModel) return
    if (seedSentRef.current === seed) return
    seedSentRef.current = seed
    void sendMessage(seed).finally(() => {
      onSeedConsumed?.()
    })
  }, [
    bootstrap,
    loading,
    modelsReady,
    onSeedConsumed,
    seedMessage,
    selectedModel,
    sendMessage,
    sending,
  ])

  const availableModels = useMemo<MODEL_META[]>(
    () =>
      providers
        .filter((provider) => provider.isEnabled)
        .flatMap((provider) =>
          provider.config.models
            .filter((model) => {
              if (model.enabled === false) return false
              const resolvedType = model.type || model.userConfig?.type
              return !resolvedType || resolvedType === 'chat'
            })
            .map((model) => ({ ...model, group: provider.name, providerId: provider.id })),
        ),
    [providers],
  )

  useEffect(() => {
    if (!selectedModel && availableModels.length > 0) {
      setSelectedModel(availableModels[0])
      return
    }
    if (!selectedModel) return
    const matched = availableModels.some(
      (model) => model.providerId === selectedModel.providerId && model.id === selectedModel.id,
    )
    if (!matched) {
      setSelectedModel(availableModels[0] ?? null)
    }
  }, [availableModels, selectedModel, setSelectedModel])

  useEffect(() => {
    if (!seedMessage?.trim()) {
      seedSentRef.current = ''
    }
  }, [seedMessage])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  useEffect(() => {
    return () => {
      previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
      previewUrlsRef.current.clear()
    }
  }, [])

  const displayMessages = useMemo(
    () =>
      messages.map((msg) => ({
        ...msg,
        blocks: hideToolCalls
          ? msg.blocks?.filter((block) => block.type !== 'tool_call')
          : msg.blocks,
      })),
    [hideToolCalls, messages],
  )

  const getPreviewUrl = (file: File) => {
    const key = fileKey(file)
    const cached = previewUrlsRef.current.get(key)
    if (cached) return cached
    const url = URL.createObjectURL(file)
    previewUrlsRef.current.set(key, url)
    return url
  }

  const addSelectedFiles = (files: FileList | File[]) => {
    setSelectedFiles((prev) => mergeSelectedFiles(prev, files))
  }

  const removeSelectedFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index))
  }

  const handlePaste = (event: ClipboardEvent<HTMLDivElement>) => {
    const pasted = collectPastedFiles(event.clipboardData)
    if (!pasted.length) return
    event.preventDefault()
    addSelectedFiles(pasted)
  }

  const handleSend = () => {
    const text = input.trim()
    if (!text && !selectedFiles.length) return
    const filesToSend = [...selectedFiles]
    setInput('')
    setSelectedFiles([])
    void sendMessage(text, filesToSend)
  }

  if (loading) {
    return (
      <div className="api-orchestrate-panel api-orchestrate-panel--loading">
        <ContentLoading className="min-h-60" />
      </div>
    )
  }

  const ctx = bootstrap?.project_context as Record<string, unknown> | null | undefined

  return (
    <div className="api-orchestrate-panel">
      <div className="api-orchestrate-panel__header">
        <div className="api-orchestrate-panel__title">
          UI 智能测试编排
          {projectName ? <span className="text-muted-foreground text-sm ml-2">· {projectName}</span> : null}
        </div>
        <div className="api-orchestrate-model">
          <span className="api-orchestrate-model__label">模型</span>
          <Popover
            open={modelPopoverOpen}
            onOpenChange={setModelPopoverOpen}
            side="bottom"
            align="end"
            trigger={
              <button type="button" className="api-orchestrate-model__trigger">
                {selectedModel ? (
                  <>
                    <span className="api-orchestrate-model__provider">
                      {selectedModel.group || selectedModel.providerId}
                    </span>
                    <span className="api-orchestrate-model__divider">/</span>
                    <span className="api-orchestrate-model__name">{selectedModel.name}</span>
                  </>
                ) : (
                  <span className="api-orchestrate-model__placeholder">请选择模型</span>
                )}
                <IconChevronDown
                  size={16}
                  className={`api-orchestrate-model__arrow${modelPopoverOpen ? ' is-open' : ''}`}
                />
              </button>
            }
          >
            <ModelSelector
              value={selectedModel}
              onChange={(model) => {
                setSelectedModel(model)
                setModelPopoverOpen(false)
              }}
              modelType="chat"
              className="api-orchestrate-model__selector"
              style={{ width: 300, maxHeight: 360, overflow: 'auto' }}
            />
          </Popover>
        </div>
      </div>

      {ctx || bootstrap?.mcp_status ? (
        <UiAiStatusBar context={ctx} mcpStatus={bootstrap?.mcp_status} />
      ) : null}

      <div className="api-orchestrate-panel__messages">
        {displayMessages.map((msg) => (
          <ChatMessageItem
            key={msg.id}
            message={msg}
            userName={userName}
            userAvatar={userAvatar}
            assistantName={bootstrap?.supervisor_agent_name || 'UI 测试编排'}
            isAgentMode
          />
        ))}
        <div ref={messagesEndRef} />
      </div>

      <div className="api-orchestrate-panel__composer" onPasteCapture={handlePaste}>
        <QuickActions
          prompts={bootstrap?.quick_prompts || []}
          onSend={(prompt) => void sendMessage(prompt)}
          disabled={sending}
        />

        {selectedFiles.length > 0 ? (
          <div className="api-orchestrate-files">
            {selectedFiles.map((file, index) => (
              <div key={`${fileKey(file)}-${index}`} className="api-orchestrate-file-chip">
                {isImageFile(file) ? (
                  <img src={getPreviewUrl(file)} alt="" className="api-orchestrate-file-thumb" />
                ) : (
                  <IconFile size={16} />
                )}
                <span className="api-orchestrate-file-name">{file.name}</span>
                <button
                  type="button"
                  className="api-orchestrate-file-remove"
                  onClick={() => removeSelectedFile(index)}
                  aria-label="移除附件"
                >
                  <IconX size={14} />
                </button>
              </div>
            ))}
          </div>
        ) : null}

        <div className="api-orchestrate-input-box">
          <Textarea
            className="api-orchestrate-panel__input"
            rows={3}
            placeholder="描述 UI 测试需求，例如：探索登录页并生成测试计划..."
            value={input}
            disabled={sending}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                handleSend()
              }
            }}
          />

          <div className="api-orchestrate-panel__toolbar">
            <div className="api-orchestrate-panel__toolbar-left">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png,.gif,.webp,image/*"
                onChange={(e) => {
                  if (e.target.files?.length) addSelectedFiles(e.target.files)
                  e.target.value = ''
                }}
              />
              <Button
                type="button"
                size="sm"
                variant="bordered"
                colors="primary"
                disabled={sending}
                className="api-orchestrate-upload-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                <IconPlus size={16} />
                上传附件
              </Button>
              <label className="api-orchestrate-panel__toggle">
                <Switch checked={hideToolCalls} onCheckedChange={setHideToolCalls} size="sm" />
                <span>隐藏工具执行</span>
              </label>
            </div>
            <Button
              colors={sending ? 'danger' : 'primary'}
              disabled={!sending && !input.trim() && !selectedFiles.length}
              onClick={sending ? stopGeneration : handleSend}
              className="api-orchestrate-panel__send"
            >
              {sending ? <IconSquare size={16} /> : <IconSend size={16} />}
              {sending ? '终止' : '发送'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
