/** Map pointer position to device pixels when media uses object-fit: contain. */
export function mapPointerToNative(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  nativeW: number,
  nativeH: number,
): { x: number; y: number } | null {
  if (nativeW <= 0 || nativeH <= 0) return null
  const elW = rect.width
  const elH = rect.height
  const scale = Math.min(elW / nativeW, elH / nativeH)
  const drawnW = nativeW * scale
  const drawnH = nativeH * scale
  const offsetX = (elW - drawnW) / 2
  const offsetY = (elH - drawnH) / 2
  const localX = clientX - rect.left - offsetX
  const localY = clientY - rect.top - offsetY
  if (localX < 0 || localY < 0 || localX > drawnW || localY > drawnH) return null
  return {
    x: Math.round((localX / drawnW) * nativeW),
    y: Math.round((localY / drawnH) * nativeH),
  }
}
