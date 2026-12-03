import type { WheelEvent, TouchEvent } from 'react'

/** 下拉面板固定高度，内部滚动 */
export const SELECT_PANEL_HEIGHT_CLASS = 'h-64'

export const SELECT_PANEL_SCROLL_CLASS = `${SELECT_PANEL_HEIGHT_CLASS} overflow-y-auto overflow-x-hidden`

export function stopScrollBubble(event: WheelEvent<HTMLElement> | TouchEvent<HTMLElement>) {
  event.stopPropagation()
}
