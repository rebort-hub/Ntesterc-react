import { useEffect, useMemo, useRef, useState, type ClipboardEvent } from 'react'
import { Button } from '@ntestercui/Button'
import Textarea from '@ntestercui/Textarea'
import Switch from '@ntestercui/Switch'
import { Popover } from '@ntestercui/Popover'
import {
  IconChevronDown,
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
import { QuickActions } from './QuickActions'
import { OrchestrationScopeBar } from './OrchestrationScopeBar'
import {
  composeOrchestrationMessage,
  createDefaultScope,
  type OrchestrationScope,
} from './orchestrationScope'
import { useApiOrchestrationChat } from './hooks/useApiOrchestrationChat'
import '@/styles/modules/ai/page.css'

interface AiOrchestratePanelProps {
  projectId: number
  projectName?: string
}

export function AiOrchestratePanel({ projectId, projectName }: AiOrchestratePanelProps) {
  const [input, setInput] = useState('')
  const [modelPopoverOpen, setModelPopoverOpen] = useState(false)
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [scope, setScope] = useState<OrchestrationScope>(createDefaultScope)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const previewUrlsRef = useRef<Map<string, string>>(new Map())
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
  } = useApiOrchestrationChat({ projectId })

  const availableModels = useMemo<MODEL_META[]>(
    () =>
      providers
        .filter((provider) => provider.isEnabled)
        .flatMap((provider) =>
          provider.config.models
            .filter((model) => model.enabled !== false && (!model.type || model.type === 'chat'))
            .map((model) => ({ ...model, group: provider.name, providerId: provider.id })),
        ),
    [providers],
  )

  useEffect(() => {
    void useModelProviderStore.getState().initModels()
  }, [])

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
    const composed = composeOrchestrationMessage(text, scope, projectName)
    setInput('')
    setSelectedFiles([])
    void sendMessage(composed.apiText, filesToSend, {
      displayText: composed.displayText,
      scopeLabel: composed.scopeLabel,
    })
  }

  if (loading) {
    return (
      <div className="api-orchestrate-panel api-orchestrate-panel--loading">
        <ContentLoading className="min-h-60" />
      </div>
    )
  }

  return (
    <div className="api-orchestrate-panel">
      <div className="api-orchestrate-panel__header">
        <div className="api-orchestrate-panel__title">API 智能测试编排</div>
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

      <div className="api-orchestrate-panel__messages">
        {displayMessages.map((msg) => (
          <ChatMessageItem
            key={msg.id}
            message={msg}
            userName={userName}
            userAvatar={userAvatar}
            assistantName={bootstrap?.supervisor_agent_name || 'API 测试编排'}
            isAgentMode
          />
        ))}
        <div ref={messagesEndRef} />
      </div>

      <div className="api-orchestrate-panel__composer" onPasteCapture={handlePaste}>
        <OrchestrationScopeBar projectId={projectId} value={scope} onChange={setScope} />
        <QuickActions
          prompts={bootstrap?.quick_prompts || []}
          projectName={projectName}
          scope={scope}
          onSend={(apiText, options) => void sendMessage(apiText, [], options)}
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
            placeholder="输入您的消息..."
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
                variant="light"
                colors="neutral"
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
