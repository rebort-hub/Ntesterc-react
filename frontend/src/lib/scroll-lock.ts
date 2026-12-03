const SCROLL_LOCK_CLASSES = ['width-before-scroll-bar', 'right-scroll-bar-position', 'with-scroll-bars-hidden'] as const

function stripScrollLockFromElement(el: HTMLElement) {
  el.style.overflow = ''
  el.style.paddingRight = ''
  el.style.paddingLeft = ''
  el.style.paddingTop = ''
  el.style.marginRight = ''
  el.style.marginLeft = ''
  el.style.marginTop = ''
  el.style.position = ''
  el.style.touchAction = ''
  el.style.overscrollBehavior = ''
  el.removeAttribute('data-scroll-locked')
  el.style.removeProperty('--removed-body-scroll-bar-size')

  SCROLL_LOCK_CLASSES.forEach((className) => el.classList.remove(className))

  Array.from(el.classList).forEach((className) => {
    if (className.startsWith('block-interactivity-') || className.startsWith('allow-interactivity-')) {
      el.classList.remove(className)
    }
  })
}

function stripStaleAriaHidden() {
  const root = document.getElementById('root')
  if (root?.getAttribute('aria-hidden') === 'true') {
    root.removeAttribute('aria-hidden')
  }
}

/** 释放 Radix / react-remove-scroll 锁滚动后可能残留的 body 样式与 class */
export function releaseBodyScrollLock() {
  stripScrollLockFromElement(document.body)
  stripScrollLockFromElement(document.documentElement)
  stripStaleAriaHidden()
}

/** 等待弹层关闭动画后再执行（非认证跳转场景使用） */
export function afterOverlayClosed(callback: () => void, delayMs = 280) {
  window.setTimeout(() => {
    releaseBodyScrollLock()
    callback()
  }, delayMs)
}
