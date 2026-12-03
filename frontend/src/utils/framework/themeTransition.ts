import { flushSync } from 'react-dom'

/**
 * 从点击位置圆形扩散的视图过渡
 * 依赖 document.startViewTransition，不支持时直接执行回调
 */
export function runViewTransition(callback: () => void, event?: MouseEvent): ViewTransition | null {
  const x = event?.clientX ?? window.innerWidth / 2
  const y = event?.clientY ?? window.innerHeight / 2
  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  )

  const root = document.documentElement
  root.style.setProperty('--x', `${x}px`)
  root.style.setProperty('--y', `${y}px`)
  root.style.setProperty('--r', `${endRadius}px`)
  root.classList.add('theme-changing')

  const apply = () => {
    flushSync(() => {
      callback()
    })
  }

  const cleanup = () => {
    window.setTimeout(() => {
      root.classList.remove('theme-changing')
    }, 520)
  }

  if (typeof document.startViewTransition === 'function') {
    const transition = document.startViewTransition(apply)
    transition.finished.then(cleanup).catch(cleanup)
    return transition
  }

  apply()
  cleanup()
  return null
}

/** 同步主题色到 CSS 变量，供水印/自定义样式使用 */
export function applyPrimaryCssVars(color: string): void {
  document.documentElement.style.setProperty('--color-primary', color)
}

export default runViewTransition
