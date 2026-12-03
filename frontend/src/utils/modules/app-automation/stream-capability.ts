/** 浏览器 H.264 解码能力探测 */

export function canUseWebCodecsH264(): boolean {
  return window.isSecureContext && 'VideoDecoder' in window
}

export function canUseMseH264(): boolean {
  return 'MediaSource' in window && typeof MediaSource.isTypeSupported === 'function'
}

/** 主解码器：HTTPS → WebCodecs；HTTP → JMuxer/MSE（浏览器 GPU 硬解） */
export function preferredH264Decoder(): 'webcodecs' | 'mse' {
  if (canUseWebCodecsH264()) return 'webcodecs'
  if (canUseMseH264()) return 'mse'
  return 'mse'
}

export function h264DecodeHint(): string {
  if (canUseWebCodecsH264()) return 'H.264 硬件解码 (WebCodecs)'
  if (canUseMseH264()) return 'H.264 硬件解码 (MSE)'
  return '当前浏览器无法解码 H.264，请使用 Chrome/Edge 或配置 HTTPS'
}
