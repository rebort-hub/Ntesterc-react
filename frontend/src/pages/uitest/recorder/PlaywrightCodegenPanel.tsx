import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { UiAutoRecorderAPI } from '@/api/uitest'
import type { UiCodegenPreset, UiRecorderStep } from '@/api/uitest/types'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import Textarea from '@ntestercui/Textarea'
import { IconCopy, IconUpload } from '@tabler/icons-react'
import toast from '@/utils/core/toast'

interface PlaywrightCodegenPanelProps {
  sessionKey: string | null
  startUrl?: string
  onImported?: () => void
  compact?: boolean
}

export function PlaywrightCodegenPanel({
  sessionKey,
  startUrl = '',
  onImported,
  compact = false,
}: PlaywrightCodegenPanelProps) {
  const [presets, setPresets] = useState<UiCodegenPreset[]>([])
  const [presetId, setPresetId] = useState('playwright-test')
  const [outputFile, setOutputFile] = useState('recorded.spec.ts')
  const [command, setCommand] = useState('')
  const [script, setScript] = useState('')
  const [previewSteps, setPreviewSteps] = useState<UiRecorderStep[]>([])
  const [loading, setLoading] = useState(false)
  const [importing, setImporting] = useState(false)

  const activePreset = useMemo(
    () => presets.find((p) => p.id === presetId) ?? presets[0],
    [presets, presetId],
  )

  const loadPresets = useCallback(async () => {
    try {
      const res = await UiAutoRecorderAPI.listCodegenPresets()
      const data = (res as { data?: { presets?: UiCodegenPreset[] } })?.data ?? res
      const items = (data as { presets?: UiCodegenPreset[] }).presets ?? []
      setPresets(items)
      if (items.length && !items.some((p) => p.id === presetId)) {
        setPresetId(items[0].id)
      }
    } catch {
      setPresets([
        { id: 'playwright-test', label: 'Playwright Test (TypeScript)', target: 'playwright-test', extension: 'ts' },
        { id: 'python', label: 'Python', target: 'python', extension: 'py' },
      ])
    }
  }, [presetId])

  const loadCommand = useCallback(async () => {
    const target = activePreset?.target || 'playwright-test'
    try {
      const res = await UiAutoRecorderAPI.buildCodegenCommand({
        url: startUrl,
        target,
        output_file: outputFile,
      })
      const data = (res as { data?: { command?: string } })?.data ?? res
      setCommand(String((data as { command?: string }).command || ''))
    } catch {
      const urlPart = startUrl.trim() ? ` ${startUrl.trim()}` : ''
      setCommand(`npx playwright codegen --target=${target} -o ${outputFile}${urlPart}`)
    }
  }, [activePreset?.target, outputFile, startUrl])

  useEffect(() => {
    void loadPresets()
  }, [loadPresets])

  useEffect(() => {
    if (activePreset?.extension) {
      const ext = activePreset.extension
      setOutputFile(ext === 'ts' ? 'recorded.spec.ts' : `recorded.${ext}`)
    }
  }, [activePreset?.extension])

  useEffect(() => {
    void loadCommand()
  }, [loadCommand])

  const copyCommand = async () => {
    try {
      await navigator.clipboard.writeText(command)
      toast.success('已复制 codegen 命令')
    } catch {
      toast.error('复制失败')
    }
  }

  const previewScript = async () => {
    if (!script.trim()) {
      toast.warning('请粘贴 Playwright codegen 脚本')
      return
    }
    setLoading(true)
    try {
      const res = await UiAutoRecorderAPI.parseCodegenScript(script)
      const data = (res as { data?: { steps?: UiRecorderStep[]; parsed?: number } })?.data ?? res
      const steps = (data as { steps?: UiRecorderStep[] }).steps ?? []
      setPreviewSteps(steps)
      toast.success(`解析到 ${(data as { parsed?: number }).parsed ?? steps.length} 个步骤`)
    } catch (error) {
      setPreviewSteps([])
      toast.error(error instanceof Error ? error.message : '解析失败')
    } finally {
      setLoading(false)
    }
  }

  const importScript = async (replaceExisting = false) => {
    if (!sessionKey) {
      toast.warning('请先创建或选择录制会话')
      return
    }
    if (!script.trim()) {
      toast.warning('请粘贴 Playwright codegen 脚本')
      return
    }
    setImporting(true)
    try {
      const res = await UiAutoRecorderAPI.importCodegenScript(sessionKey, {
        script,
        replace_existing: replaceExisting,
      })
      const data = (res as { data?: { added?: number } })?.data ?? res
      toast.success(`已导入 ${(data as { added?: number }).added ?? 0} 个步骤`)
      setPreviewSteps([])
      onImported?.()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '导入失败')
    } finally {
      setImporting(false)
    }
  }

  return (
    <div className={`ui-recorder-codegen${compact ? ' ui-recorder-codegen--compact' : ''}`}>
      {!compact ? (
        <div className="ui-recorder-codegen__intro">
          <p>
            使用 Playwright 官方录制器在本地浏览器中操作，将生成的脚本粘贴到下方即可解析为平台步骤。
            无需在服务器上启动浏览器，适合 Linux 生产环境二次开发接入。
          </p>
        </div>
      ) : null}

      <div className="ui-recorder-codegen__row">
        <FormLabel label="输出格式">
          <Select
            value={presetId}
            onValueChange={(v) => setPresetId(String(v))}
            items={presets.map((p) => ({ id: p.id, label: p.label, value: p.id }))}
          />
        </FormLabel>
        <FormLabel label="输出文件">
          <Input value={outputFile} onChange={(e) => setOutputFile(e.target.value)} />
        </FormLabel>
      </div>

      <div className="ui-recorder-codegen__command">
        <code>{command || 'npx playwright codegen ...'}</code>
        <Button size="sm" variant="bordered" colors="primary" onClick={() => void copyCommand()}>
          <IconCopy size={14} />
          复制命令
        </Button>
      </div>

      <FormLabel label="Codegen 脚本">
        <Textarea
          rows={compact ? 5 : 10}
          value={script}
          onChange={(e) => setScript(e.target.value)}
          placeholder={`粘贴 Playwright codegen 输出，例如：\nawait page.goto('https://example.com');\nawait page.getByRole('button', { name: '登录' }).click();`}
        />
      </FormLabel>

      <div className="ui-recorder-codegen__actions">
        <Button size="sm" variant="bordered" colors="primary" disabled={loading} onClick={() => void previewScript()}>
          预览解析
        </Button>
        <Button
          size="sm"
          colors="primary"
          disabled={importing || !sessionKey}
          onClick={() => void importScript(false)}
        >
          <IconUpload size={14} />
          导入到会话
        </Button>
        <Button
          size="sm"
          variant="bordered"
          colors="primary"
          disabled={importing || !sessionKey}
          onClick={() => void importScript(true)}
        >
          替换导入
        </Button>
      </div>

      {previewSteps.length ? (
        <div className="ui-recorder-codegen__preview">
          <h4>解析预览 · {previewSteps.length} 步</h4>
          <ul>
            {previewSteps.map((step, index) => (
              <li key={`${step.action}-${index}`}>
                <strong>{step.action}</strong>
                <span>{step.value || step.page_url || JSON.stringify(step.selector || {})}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}

function FormLabel({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="ui-recorder-codegen__field">
      <span>{label}</span>
      {children}
    </label>
  )
}
