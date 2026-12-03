export function delay(ms: number): Promise<void>;
export function delay<T>(ms: number, fn: () => T): Promise<T>;
export function delay<T>(ms: number, fn?: () => T): Promise<T | void> {
  return new Promise((resolve) => {
    setTimeout(() => {
      if (fn) {
        resolve(fn());
      } else {
        resolve();
      }
    }, ms);
  });
}

export function copyToClipboard(text: string): Promise<void> {
  const value = String(text ?? '')
  if (!value) return Promise.reject(new Error('empty'))

  const fallback = () => {
    const textarea = document.createElement('textarea')
    textarea.value = value
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.top = '0'
    textarea.style.left = '0'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.focus()
    textarea.select()
    textarea.setSelectionRange(0, textarea.value.length)
    const ok = document.execCommand('copy')
    document.body.removeChild(textarea)
    if (!ok) throw new Error('copy failed')
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(value).catch(() => {
      fallback()
    })
  }

  return Promise.resolve().then(fallback)
}
