import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  IconArrowBackUp,
  IconHome,
  IconLayoutGrid,
  IconRotate,
  IconVolume,
  IconVolumeOff,
} from '@tabler/icons-react'
import type { AppAutoDevice } from '@/api/apptest/types'
import type { AppDeviceControlAction } from '@/api/apptest/types'
import { broadcastAppGroupControl } from '@/api/apptest/agent'
import { Button } from '@ntestercui/Button'
import { Checkbox } from '@ntestercui/Checkbox'
import Input from '@ntestercui/Input'
import Tag from '@ntestercui/Tag'
import { ToolbarButton } from '@/components/core/toolbar'
import toast from '@/utils/core/toast'
import DeviceGroupControlPreviewTile, { type GroupPreviewGesture } from './DeviceGroupControlPreviewTile'

interface DeviceGroupControlPanelProps {
  devices: AppAutoDevice[]
}

function toRelative(value: number, max: number) {
  if (max <= 0) return 0
  return Math.round(Math.min(10000, Math.max(0, (value / max) * 10000)))
}

export default function DeviceGroupControlPanel({ devices }: DeviceGroupControlPanelProps) {
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [groupText, setGroupText] = useState('')
  const [selectionInitialized, setSelectionInitialized] = useState(false)
  const [isLandscape, setIsLandscape] = useState(false)
  const [isMuted, setIsMuted] = useState(true)

  const onlineDevices = useMemo(
    () => devices.filter((d) => d.connection_status === 'online' || d.connection_status === 'busy'),
    [devices],
  )

  const previewDevices = useMemo(
    () => onlineDevices.filter((d) => selectedIds.includes(d.id)),
    [onlineDevices, selectedIds],
  )

  useEffect(() => {
    if (!selectionInitialized && onlineDevices.length) {
      setSelectedIds(onlineDevices.map((d) => d.id))
      setSelectionInitialized(true)
    }
  }, [onlineDevices, selectionInitialized])

  const toggleDevice = (id: number, checked: boolean) => {
    setSelectedIds((prev) => {
      if (checked) return prev.includes(id) ? prev : [...prev, id]
      return prev.filter((item) => item !== id)
    })
  }

  const selectAll = () => {
    setSelectedIds(onlineDevices.map((d) => d.id))
  }

  const clearSelection = () => {
    setSelectedIds([])
  }

  const broadcast = useCallback(
    async (action: string, extra: Partial<AppDeviceControlAction> = {}) => {
      if (!selectedIds.length) {
        toast.warning('请先选择设备')
        return
      }
      try {
        const res = await broadcastAppGroupControl({
          deviceIds: selectedIds,
          control: { action, ...extra },
        })
        if (action !== 'tap' && action !== 'swipe') {
          toast.success(`群控完成：${res?.success ?? 0}/${res?.total ?? selectedIds.length}`)
        }
      } catch (error) {
        toast.error(error instanceof Error ? error.message : '群控失败')
      }
    },
    [selectedIds],
  )

  const onPreviewGesture = useCallback(
    (_source: AppAutoDevice, payload: GroupPreviewGesture) => {
      if (!selectedIds.length) return
      if (payload.action === 'tap') {
        void broadcast('tap', {
          x: toRelative(payload.x, payload.nativeW),
          y: toRelative(payload.y, payload.nativeH),
          relative: true,
        })
        return
      }
      void broadcast('swipe', {
        x: toRelative(payload.x, payload.nativeW),
        y: toRelative(payload.y, payload.nativeH),
        x2: toRelative(payload.x2 ?? payload.x, payload.nativeW),
        y2: toRelative(payload.y2 ?? payload.y, payload.nativeH),
        duration: payload.duration ?? 300,
        relative: true,
      })
    },
    [broadcast, selectedIds.length],
  )

  const broadcastText = () => {
    const text = groupText.trim()
    if (!text) return
    void broadcast('text', { text })
    setGroupText('')
  }

  const toggleOrientation = async () => {
    const next = !isLandscape
    setIsLandscape(next)
    await broadcast('rotate', { orientation: next ? 1 : 0 })
  }

  const setSpeakerOn = async () => {
    setIsMuted(false)
    await broadcast('volume', { direction: 'up' })
  }

  const toggleMute = async () => {
    const next = !isMuted
    setIsMuted(next)
    await broadcast('volume', { direction: next ? 'mute' : 'up' })
  }

  const quickActions = [
    { id: 'back', label: '返回', icon: IconArrowBackUp, onClick: () => void broadcast('back') },
    { id: 'home', label: '主屏', icon: IconHome, onClick: () => void broadcast('home') },
    { id: 'recent', label: '任务', icon: IconLayoutGrid, onClick: () => void broadcast('recent') },
    { id: 'rotate', label: '旋转', icon: IconRotate, onClick: () => void toggleOrientation() },
    {
      id: 'volume',
      label: isMuted ? '取消静音' : '音量+',
      icon: isMuted ? IconVolumeOff : IconVolume,
      onClick: () => void (isMuted ? setSpeakerOn() : toggleMute()),
    },
  ]

  return (
    <div className="group-control-panel">
      <aside className="group-control-panel__sidebar">
        <div className="group-control-panel__head">
          <span>群控模式</span>
          <Tag size="sm" bordered colors="primary">已选 {selectedIds.length} 台</Tag>
        </div>

        <div className="group-control-panel__select-actions">
          <Button size="sm" variant="light" colors="primary" onClick={selectAll}>全选</Button>
          <Button size="sm" variant="light" colors="primary" onClick={clearSelection}>清空</Button>
        </div>

        <div className="group-control-panel__list">
          {onlineDevices.map((device) => (
            <label key={device.id} className="group-control-panel__item">
              <Checkbox
                checked={selectedIds.includes(device.id)}
                onCheckedChange={(checked) => toggleDevice(device.id, checked === true)}
              />
              <span className="group-control-panel__item-name">{device.name}</span>
              <Tag size="sm" bordered colors="neutral">{device.platform}</Tag>
            </label>
          ))}
          {!onlineDevices.length ? (
            <p className="group-control-panel__empty">暂无在线设备</p>
          ) : null}
        </div>

        <div className="group-control-panel__input-row">
          <Input
            value={groupText}
            size="sm"
            placeholder="输入文本发送到设备"
            disabled={!selectedIds.length}
            onChange={(e) => setGroupText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') broadcastText()
            }}
          />
          <ToolbarButton action="create" disabled={!selectedIds.length} onClick={broadcastText}>
            发送
          </ToolbarButton>
        </div>

        <div className="group-control-panel__keys">
          {quickActions.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                className="group-control-panel__key-btn"
                title={item.label}
                disabled={!selectedIds.length}
                onClick={item.onClick}
              >
                <Icon size={18} stroke={1.75} />
              </button>
            )
          })}
        </div>

        <p className="group-control-panel__hint">右侧画面可点击/滑动，操作同步到所有已选设备</p>
      </aside>

      <section className="group-control-panel__previews">
        {!previewDevices.length ? (
          <div className="group-control-panel__previews-empty">请勾选左侧设备以显示实时画面</div>
        ) : (
          <div className="group-control-panel__grid">
            {previewDevices.map((device) => (
              <DeviceGroupControlPreviewTile
                key={device.id}
                device={device}
                interactive={selectedIds.includes(device.id)}
                onGesture={(payload) => onPreviewGesture(device, payload)}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
