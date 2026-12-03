import { useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react'
import { UiAutoElementAPI } from '@/api/uitest'
import type { UiElementPageTreeNode } from '@/api/uitest/types'
import { Button } from '@ntestercui/Button'
import Input from '@ntestercui/Input'
import Select from '@ntestercui/Select'
import { Dialog, DialogClose } from '@ntestercui/Dialog'
import FormField from '@/components/business/FormField'
import toast from '@/utils/core/toast'
import { unwrapData } from '../utils'
import type { CapturedPageElement } from './recorderStepIo'

export type QuickStepAction = 'click' | 'fill' | 'assert'

interface CapturePayload {
  screenshot: string
  elements: CapturedPageElement[]
  viewport: { width: number; height: number; dpr?: number }
  url?: string
}

interface ElementCaptureDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  capture: CapturePayload | null
  projectId?: number
  onGenerateStep?: (action: 'click' | 'fill' | 'assert', element: CapturedPageElement) => void
}

function flattenPages(nodes: UiElementPageTreeNode[], prefix = ''): { id: string; label: string; value: string }[] {
  const out: { id: string; label: string; value: string }[] = []
  nodes.forEach((node) => {
    const label = `${prefix}${node.name}`
    out.push({ id: String(node.id), label, value: String(node.id) })
    if (node.children?.length) out.push(...flattenPages(node.children, `${label} / `))
  })
  return out
}

function mapLocatorStrategy(by: string): string {
  const key = by.toLowerCase()
  if (['css', 'xpath', 'id', 'text', 'role', 'placeholder', 'label'].includes(key)) return key
  return 'css'
}

function guessElementType(tag: string): string {
  const t = tag.toLowerCase()
  if (t === 'button') return 'button'
  if (t === 'a') return 'link'
  if (t === 'select') return 'select'
  if (t === 'textarea') return 'textarea'
  if (t === 'input') return 'input'
  return 'other'
}

function elementLabel(el: CapturedPageElement) {
  const name = el.text || el.accessible_name || el.role_name || ''
  return `${el.tag}${name ? ` · ${name.slice(0, 40)}` : ''}`
}

export function ElementCaptureDialog({
  open,
  onOpenChange,
  capture,
  projectId,
  onGenerateStep,
}: ElementCaptureDialogProps) {
  const [filter, setFilter] = useState('')
  const [activeIdx, setActiveIdx] = useState<number | null>(null)
  const [pageTree, setPageTree] = useState<UiElementPageTreeNode[]>([])
  const [saveOpen, setSaveOpen] = useState(false)
  const [saveTarget, setSaveTarget] = useState<CapturedPageElement | null>(null)
  const [saveName, setSaveName] = useState('')
  const [savePageId, setSavePageId] = useState('')
  const [saving, setSaving] = useState(false)

  const elements = capture?.elements ?? []
  const viewport = capture?.viewport ?? { width: 1, height: 1 }

  const pageOptions = useMemo(() => flattenPages(pageTree), [pageTree])

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase()
    if (!q) return elements
    return elements.filter((el) => {
      const hay = `${el.tag} ${el.text || ''} ${el.selector} ${el.accessible_name || ''} ${el.role_name || ''}`.toLowerCase()
      return hay.includes(q)
    })
  }, [elements, filter])

  const active = activeIdx != null ? elements[activeIdx] : null

  const boxStyle = useMemo(() => {
    if (!active?.rect) return null
    const vw = viewport.width || 1
    const vh = viewport.height || 1
    const [l, t, r, b] = active.rect
    return {
      left: `${(l / vw) * 100}%`,
      top: `${(t / vh) * 100}%`,
      width: `${((r - l) / vw) * 100}%`,
      height: `${((b - t) / vh) * 100}%`,
    }
  }, [active, viewport])

  const loadPages = useCallback(async () => {
    if (!projectId) {
      setPageTree([])
      return
    }
    try {
      const res = await UiAutoElementAPI.pageTree(projectId)
      setPageTree(unwrapData<UiElementPageTreeNode[]>(res) ?? [])
    } catch {
      setPageTree([])
    }
  }, [projectId])

  useEffect(() => {
    if (open) void loadPages()
  }, [open, loadPages])

  useEffect(() => {
    if (!open) {
      setFilter('')
      setActiveIdx(null)
      setSaveOpen(false)
      setSaveTarget(null)
    }
  }, [open])

  const pickAtPoint = (event: MouseEvent<HTMLImageElement>) => {
    const img = event.currentTarget
    const rect = img.getBoundingClientRect()
    const vw = viewport.width || img.naturalWidth || rect.width
    const vh = viewport.height || img.naturalHeight || rect.height
    const px = (event.clientX - rect.left) * (vw / rect.width)
    const py = (event.clientY - rect.top) * (vh / rect.height)
    const hits = elements.filter((el) => {
      const b = el.rect
      if (!b) return false
      return px >= b[0] && px <= b[2] && py >= b[1] && py <= b[3]
    })
    if (!hits.length) return
    hits.sort((a, b) => {
      const areaA = (a.rect![2] - a.rect![0]) * (a.rect![3] - a.rect![1])
      const areaB = (b.rect![2] - b.rect![0]) * (b.rect![3] - b.rect![1])
      return areaA - areaB
    })
    const idx = elements.indexOf(hits[0])
    setActiveIdx(idx)
  }

  const selectElement = (el: CapturedPageElement) => {
    const idx = elements.indexOf(el)
    if (idx >= 0) setActiveIdx(idx)
  }

  const copyLocator = async (el: CapturedPageElement) => {
    const text = `${el.by}=${el.selector}`
    try {
      await navigator.clipboard.writeText(text)
      toast.success('已复制定位器')
    } catch {
      toast.info(text)
    }
  }

  const openSave = (el: CapturedPageElement) => {
    if (!projectId) {
      toast.warning('请先选择项目')
      return
    }
    setSaveTarget(el)
    const base = el.text || el.accessible_name || el.role_name || el.tag
    setSaveName(base.replace(/\s+/g, '_').slice(0, 48) || el.tag)
    setSavePageId(pageOptions[0]?.value ?? '')
    setSaveOpen(true)
  }

  const saveToLibrary = async () => {
    if (!projectId || !saveTarget) return
    if (!saveName.trim()) {
      toast.warning('请填写元素编码/名称')
      return
    }
    setSaving(true)
    try {
      await UiAutoElementAPI.createElement({
        project_id: projectId,
        page_id: savePageId ? Number(savePageId) : null,
        name: saveName.trim(),
        locator_strategy: mapLocatorStrategy(saveTarget.by),
        locator_value: saveTarget.selector,
        element_type: guessElementType(saveTarget.tag),
        element_status: 'enabled',
        description: saveTarget.text || saveTarget.accessible_name || null,
      })
      toast.success('已存入元素库')
      setSaveOpen(false)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Dialog hideFooter open={open} onOpenChange={onOpenChange} className="ui-element-capture-dialog">
        <div className="module-dialog-body ui-element-capture">
          <div className="ui-element-capture__head">
            <div>
              <h3 className="text-base font-semibold">抓取页面元素</h3>
              <p className="ui-auto-page__hint">
                共 {elements.length} 个可交互元素
                {capture?.url ? ` · ${capture.url}` : ''}
              </p>
            </div>
            <DialogClose asChild>
              <Button size="sm" variant="bordered" colors="primary">关闭</Button>
            </DialogClose>
          </div>

          <div className="ui-element-capture__body">
            <div className="ui-element-capture__preview">
              {capture?.screenshot ? (
                <div className="ui-element-capture__stage">
                  <img
                    src={capture.screenshot}
                    alt="页面截图"
                    onClick={pickAtPoint}
                    draggable={false}
                  />
                  {boxStyle ? (
                    <div className="ui-element-pick__box" style={boxStyle}>
                      <span>{active?.by}:{active?.selector}</span>
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="ui-auto-page__empty">无截图</div>
              )}
            </div>

            <div className="ui-element-capture__list-panel">
              <Input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="按文本 / 选择器过滤…"
                className="ui-element-capture__filter"
              />
              <div className="ui-element-capture__list">
                {filtered.length ? (
                  filtered.map((el) => {
                    const idx = elements.indexOf(el)
                    const isActive = idx === activeIdx
                    return (
                      <div
                        key={`${el.by}-${el.selector}-${idx}`}
                        className={`ui-element-capture__item${isActive ? ' is-active' : ''}`}
                      >
                        <button type="button" className="ui-element-capture__item-main" onClick={() => selectElement(el)}>
                          <strong>{el.tag}</strong>
                          <span>{el.text || el.accessible_name || el.role_name || el.selector}</span>
                          <code>{el.by}={el.selector}</code>
                        </button>
                        <div className="ui-element-capture__item-actions">
                          <button type="button" onClick={() => selectElement(el)}>选中</button>
                          <button type="button" onClick={() => onGenerateStep?.('click', el)}>点击</button>
                          <button type="button" onClick={() => onGenerateStep?.('fill', el)}>输入</button>
                          <button type="button" onClick={() => onGenerateStep?.('assert', el)}>断言</button>
                          <button type="button" onClick={() => void copyLocator(el)}>复制</button>
                          <button type="button" onClick={() => openSave(el)}>存元素库</button>
                        </div>
                      </div>
                    )
                  })
                ) : (
                  <div className="ui-auto-page__empty">无匹配元素</div>
                )}
              </div>
            </div>
          </div>

          {active ? (
            <div className="ui-element-capture__footer">
              <span>
                当前：<strong>{elementLabel(active)}</strong>
              </span>
              <div className="ui-element-capture__footer-actions">
                <Button size="sm" variant="bordered" colors="primary" onClick={() => onGenerateStep?.('click', active)}>
                  点击
                </Button>
                <Button size="sm" variant="bordered" colors="primary" onClick={() => onGenerateStep?.('fill', active)}>
                  输入
                </Button>
                <Button size="sm" variant="bordered" colors="primary" onClick={() => onGenerateStep?.('assert', active)}>
                  断言
                </Button>
                <Button size="sm" variant="bordered" colors="primary" onClick={() => void copyLocator(active)}>
                  复制定位器
                </Button>
                <Button size="sm" colors="primary" onClick={() => openSave(active)}>
                  存元素库
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </Dialog>

      <Dialog hideFooter open={saveOpen} onOpenChange={setSaveOpen}>
        <div className="module-dialog-body">
          <h3 className="text-base font-semibold">存入元素库</h3>
          <FormField name="元素编码/名称" required>
            <Input value={saveName} onChange={(e) => setSaveName(e.target.value)} placeholder="如：btn_login" />
          </FormField>
          <FormField name="所属模块（页面）">
            <Select
              value={savePageId}
              onValueChange={(v) => setSavePageId(String(v))}
              items={pageOptions}
              placeholder="选择页面/模块"
            />
          </FormField>
          {saveTarget ? (
            <p className="ui-auto-page__hint">
              定位：{saveTarget.by}={saveTarget.selector}
            </p>
          ) : null}
          <div className="flex justify-end gap-2 pt-2">
            <DialogClose asChild>
              <Button size="sm" variant="bordered" colors="primary">取消</Button>
            </DialogClose>
            <Button size="sm" colors="primary" disabled={saving} onClick={() => void saveToLibrary()}>
              保存
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  )
}
