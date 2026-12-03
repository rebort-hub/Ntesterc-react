import { useCallback, useEffect, useState } from 'react'
import { AppAutoAgentAPI } from '@/api/apptest'
import type { AppAgentPairTokenResult, AppDeviceAgentItem } from '@/api/apptest/types'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Tag from '@ntestercui/Tag'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import { confirm } from '@/utils/core/modal'
import toast from '@/utils/core/toast'
import { copyToClipboard } from '@/utils/core/utils'
import { resolveAppAgentApiBase } from '../../utils'

interface AgentPairDialogProps {
  open: boolean
  projectId: number | undefined
  onOpenChange: (open: boolean) => void
}

async function copyText(text: string) {
  if (!text) return
  try {
    await copyToClipboard(text)
    toast.success('已复制')
  } catch {
    toast.error('复制失败，请手动选中')
  }
}

export default function AgentPairDialog({ open, projectId, onOpenChange }: AgentPairDialogProps) {
  const [generating, setGenerating] = useState(false)
  const [loadingAgents, setLoadingAgents] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [agents, setAgents] = useState<AppDeviceAgentItem[]>([])
  const [pair, setPair] = useState<AppAgentPairTokenResult | null>(null)
  const [serverUrl, setServerUrl] = useState('')

  const loadAgents = useCallback(async () => {
    setLoadingAgents(true)
    try {
      const list = await AppAutoAgentAPI.listAgents()
      setAgents(Array.isArray(list) ? list : [])
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载节点失败')
      setAgents([])
    } finally {
      setLoadingAgents(false)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    setPair(null)
    setServerUrl(resolveAppAgentApiBase())
    void loadAgents()
  }, [loadAgents, open])

  const generate = async () => {
    if (!projectId) {
      toast.warning('请先选择项目')
      return
    }
    setGenerating(true)
    try {
      const data = await AppAutoAgentAPI.createPairToken({
        projectId,
        ttlSeconds: 900,
        serverUrl: serverUrl.trim() || undefined,
      })
      if (!data?.pairToken) {
        toast.error('未返回配对码')
        return
      }
      setPair(data)
      setServerUrl(data.serverUrl || resolveAppAgentApiBase())
      toast.success('接入凭证已生成')
      void loadAgents()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '生成失败')
    } finally {
      setGenerating(false)
    }
  }

  const removeAgent = (agent: AppDeviceAgentItem) => {
    confirm({
      title: '删除节点',
      content: `确定删除节点「${agent.name}」？关联设备将标记为离线。`,
      onOk: async () => {
        setDeletingId(agent.id)
        try {
          await AppAutoAgentAPI.deleteAgent(agent.id)
          toast.success('已删除')
          await loadAgents()
        } catch (error) {
          toast.error(error instanceof Error ? error.message : '删除失败')
        } finally {
          setDeletingId(null)
        }
      },
    })
  }

  const pairCmd =
    pair?.windowsPairCmd ||
    (pair?.pairPayload ? `AppStreamNode.exe --pair-payload ${pair.pairPayload}` : '')
  const isLoopback = /127\.0\.0\.1|localhost|\[::1\]/i.test(serverUrl)

  return (
    <Dialog
      hideFooter
      size="lg"
      open={open}
      onOpenChange={onOpenChange}
      title="接入推流节点"
      footer={
        <div className="flex justify-end gap-2 px-3.5 pb-1">
          <DialogClose asChild>
            <Button size="sm" variant="bordered" colors="neutral">关闭</Button>
          </DialogClose>
          <Button size="sm" colors="primary" disabled={generating || !projectId} onClick={() => void generate()}>
            {pair?.pairToken ? '重新生成' : '生成配对码'}
          </Button>
        </div>
      }
    >
      <div className="module-dialog-body agent-pair-dialog">
        <p className="agent-pair-dialog__tip">
          在 USB 主机安装推流节点后，生成配对码并完成一次性接入。节点上线后会自动上报本机连接的手机，平台打开预览即可拉流观看。
        </p>

        {isLoopback ? (
          <p className="agent-pair-dialog__warn">
            当前接入地址是本机回环地址。节点若装在其他电脑，请改成平台可访问的局域网 IP 或域名。
          </p>
        ) : null}

        <label className="agent-pair-dialog__field">
          <span>接入地址</span>
          <Input
            value={serverUrl}
            onChange={(e) => setServerUrl(e.target.value)}
            placeholder="例如 http://192.168.1.100:8001/api/v1"
          />
          <span className="agent-pair-dialog__hint">
            修改地址后需重新生成配对码，载荷与启动命令才会更新。
          </span>
        </label>

        {pair?.pairToken ? (
          <div className="agent-pair-dialog__credential">
            <div className="agent-pair-dialog__row">
              <span className="agent-pair-dialog__label">配对码</span>
              <code className="agent-pair-dialog__code">{pair.pairToken}</code>
              <Button size="sm" variant="bordered" colors="neutral" onClick={() => void copyText(pair.pairToken)}>
                复制
              </Button>
            </div>
            {pair.pairPayload ? (
              <div className="agent-pair-dialog__row">
                <span className="agent-pair-dialog__label">接入载荷</span>
                <code className="agent-pair-dialog__code agent-pair-dialog__code--payload">{pair.pairPayload}</code>
                <Button size="sm" colors="primary" onClick={() => void copyText(pair.pairPayload!)}>
                  复制
                </Button>
              </div>
            ) : null}
            {pairCmd ? (
              <div className="agent-pair-dialog__row">
                <span className="agent-pair-dialog__label">启动命令</span>
                <code className="agent-pair-dialog__code agent-pair-dialog__code--cmd">{pairCmd}</code>
                <Button size="sm" variant="bordered" colors="neutral" onClick={() => void copyText(pairCmd)}>
                  复制
                </Button>
              </div>
            ) : null}
            <p className="agent-pair-dialog__meta">
              有效期约 {Math.round((pair.ttlSeconds || 900) / 60)} 分钟
              {pair.expiresAt ? ` · 至 ${new Date(pair.expiresAt).toLocaleString()}` : ''}
            </p>
            <p className="agent-pair-dialog__hint">
              下载节点安装包后，双击「启动节点.bat」一键接入；或在节点目录运行上方命令并粘贴载荷。
            </p>
          </div>
        ) : (
          <div className="agent-pair-dialog__empty">点击「生成配对码」获取接入凭证</div>
        )}

        <div className="agent-pair-dialog__agents">
          <div className="agent-pair-dialog__agents-head">
            <h4>已注册节点</h4>
            <Button size="sm" variant="bordered" colors="neutral" disabled={loadingAgents} onClick={() => void loadAgents()}>
              刷新
            </Button>
          </div>
          {agents.length === 0 ? (
            <div className="agent-pair-dialog__empty">{loadingAgents ? '加载中…' : '暂无已注册节点'}</div>
          ) : (
            <ul className="agent-pair-dialog__agent-list">
              {agents.map((agent) => (
                <li key={agent.id} className="agent-pair-dialog__agent-item">
                  <div className="agent-pair-dialog__agent-main">
                    <strong>{agent.name}</strong>
                    <span>{agent.hostName || '—'}</span>
                    <Tag size="sm" bordered colors={agent.status === 'online' ? 'secondary' : 'neutral'}>
                      {agent.status || '—'}
                    </Tag>
                    <span className="agent-pair-dialog__agent-meta">{agent.deviceCount ?? 0} 台设备</span>
                  </div>
                  <Button
                    size="sm"
                    variant="bordered"
                    colors="danger"
                    disabled={deletingId === agent.id}
                    onClick={() => removeAgent(agent)}
                  >
                    删除
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Dialog>
  )
}
