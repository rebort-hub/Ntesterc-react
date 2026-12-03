import { useCallback, useEffect, useMemo, useState } from 'react'
import { IconRefresh } from '@tabler/icons-react'
import { AppAutoRecorderAPI } from '@/api/apptest'
import type { AppRecorderUiElement } from '@/api/apptest/types'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import FormField from '@/components/business/FormField'
import toast from '@/utils/core/toast'
import { unwrapData } from '../../utils'

export interface ElementPickSelection {
  locator_type: string
  locator_value: string
  element: AppRecorderUiElement
}

interface AppRecorderElementPickDialogProps {
  open: boolean
  deviceId: number | null
  onOpenChange: (open: boolean) => void
  onPick: (selection: ElementPickSelection) => void
}

function elementLabel(el: AppRecorderUiElement): string {
  const parts = [el.resource_id, el.text, el.content_desc].filter(Boolean)
  return parts.join(' · ') || el.class || '(未知控件)'
}

export function AppRecorderElementPickDialog({
  open,
  deviceId,
  onOpenChange,
  onPick,
}: AppRecorderElementPickDialogProps) {
  const [loading, setLoading] = useState(false)
  const [elements, setElements] = useState<AppRecorderUiElement[]>([])
  const [filter, setFilter] = useState('')

  const load = useCallback(async () => {
    if (!deviceId) return
    setLoading(true)
    try {
      const res = await AppAutoRecorderAPI.listDeviceElements(deviceId, 200)
      const data = unwrapData<{ elements?: AppRecorderUiElement[] }>(res)
      setElements(data?.elements ?? [])
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '抓取控件失败')
      setElements([])
    } finally {
      setLoading(false)
    }
  }, [deviceId])

  useEffect(() => {
    if (open && deviceId) void load()
  }, [open, deviceId, load])

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase()
    if (!q) return elements
    return elements.filter((el) => elementLabel(el).toLowerCase().includes(q))
  }, [elements, filter])

  const selectElement = (el: AppRecorderUiElement) => {
    let locator_type = 'id'
    let locator_value = el.resource_id || ''
    if (!locator_value && el.text) {
      locator_type = 'text'
      locator_value = el.text
    } else if (!locator_value && el.content_desc) {
      locator_type = 'accessibility_id'
      locator_value = el.content_desc
    }
    if (!locator_value) {
      toast.error('该控件缺少可用的定位属性')
      return
    }
    onPick({ locator_type, locator_value, element: el })
    onOpenChange(false)
  }

  return (
    <Dialog hideFooter open={open} onOpenChange={onOpenChange} title="拾取界面元素">
      <div className="flex flex-col gap-3 p-1">
        {!deviceId ? (
          <p className="text-description text-sm">请先选择录制设备并保存会话设置。</p>
        ) : (
          <>
            <div className="flex gap-2">
              <FormField name="筛选" className="flex-1">
                <Input
                  size="sm"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  placeholder="resource-id / text / desc"
                />
              </FormField>
              <Button size="sm" variant="bordered" disabled={loading} onClick={() => void load()}>
                <IconRefresh size={14} />
              </Button>
            </div>
            <p className="text-description text-xs">
              {loading
                ? '抓取中…'
                : `共 ${filtered.length} 个可定位控件（Android uiautomator dump）`}
              {!loading && !filtered.length ? (
                <span className="block mt-1">
                  若为空，请确认已占用云真机会话、Agent 在线，且当前为 Android 设备。
                </span>
              ) : null}
            </p>
            <ul className="app-recorder-pick-list">
              {filtered.map((el, idx) => (
                <li key={`${el.bounds}-${idx}`}>
                  <button type="button" className="app-recorder-pick-item" onClick={() => selectElement(el)}>
                    <span className="font-medium text-sm">{elementLabel(el)}</span>
                    <span className="text-description text-xs">{el.class}</span>
                    {el.clickable ? <span className="text-primary text-xs">可点击</span> : null}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="flex justify-end">
          <DialogClose asChild>
            <Button size="sm" variant="bordered">关闭</Button>
          </DialogClose>
        </div>
      </div>
    </Dialog>
  )
}
