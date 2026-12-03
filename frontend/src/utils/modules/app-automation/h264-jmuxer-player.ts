/**
 * H.264 实时流 — JMuxer + MSE（ws-scrcpy 同类方案，HTTP 下可用，GPU 硬解）
 */
import { FRAME_H264, FRAME_META, toAnnexB } from './h264-nal-utils'

type JMuxerInstance = {
  feed: (data: { video?: Uint8Array }) => void
  destroy: () => void
  reset: () => void
}

type JMuxerCtor = new (options: {
  node: HTMLVideoElement
  mode?: 'video'
  flushingTime?: number
  fps?: number
  clearBuffer?: boolean
  onReady?: () => void
  onError?: (err: unknown) => void
}) => JMuxerInstance

let loadPromise: Promise<JMuxerCtor> | null = null

function loadJmuxer(): Promise<JMuxerCtor> {
  if (loadPromise) return loadPromise
  loadPromise = new Promise((resolve, reject) => {
    const w = window as Window & { JMuxer?: JMuxerCtor }
    if (w.JMuxer) {
      resolve(w.JMuxer)
      return
    }
    const script = document.createElement('script')
    script.src = '/vendor/jmuxer.min.js'
    script.async = true
    script.onload = () => {
      if (w.JMuxer) resolve(w.JMuxer)
      else reject(new Error('JMuxer load failed'))
    }
    script.onerror = () => reject(new Error('JMuxer script error'))
    document.head.appendChild(script)
  })
  return loadPromise
}

export class H264JmuxerPlayer {
  private jmuxer: JMuxerInstance | null = null
  private initPromise: Promise<void> | null = null
  private frameCount = 0
  private pending: Uint8Array[] = []

  constructor(
    private video: HTMLVideoElement,
    private onDecoded: () => void
  ) {
    video.muted = true
    video.autoplay = true
    video.playsInline = true
    video.setAttribute('playsinline', 'true')
    video.addEventListener(
      'playing',
      () => this.onDecoded(),
      { passive: true }
    )
    video.addEventListener(
      'timeupdate',
      () => {
        if (this.video.videoWidth > 0) this.onDecoded()
      },
      { passive: true }
    )
  }

  private async ensureInit() {
    if (this.jmuxer) return
    if (!this.initPromise) {
      this.initPromise = loadJmuxer().then((JMuxer) => {
        this.jmuxer = new JMuxer({
          node: this.video,
          mode: 'video',
          flushingTime: 0,
          fps: 30,
          clearBuffer: true,
          onError: (err) => console.warn('[H264/JMuxer]', err)
        })
        void this.video.play().catch(() => {})
      })
    }
    await this.initPromise
  }

  private feedNal(payload: Uint8Array) {
    if (!this.jmuxer || !payload.length) return
    const annexB = toAnnexB(payload)
    if (!annexB.length) return
    try {
      this.jmuxer.feed({ video: annexB })
      this.frameCount++
      if (this.video.videoWidth > 0) this.onDecoded()
    } catch (e) {
      console.warn('[H264/JMuxer] feed error', e)
    }
  }

  feed(view: Uint8Array) {
    const frameType = view[0]
    if (frameType === FRAME_META) return

    if (frameType !== FRAME_H264) return

    const flags = view[1]
    const payload = view.subarray(2)
    const isConfig = (flags & 0x01) !== 0

    const run = async () => {
      await this.ensureInit()
      if (isConfig) {
        this.feedNal(payload)
        return
      }
      this.feedNal(payload)
    }

    void run().catch((e) => console.warn('[H264/JMuxer] init error', e))
  }

  destroy() {
    this.pending.length = 0
    try {
      this.jmuxer?.destroy()
    } catch {
      /* ignore */
    }
    this.jmuxer = null
    this.initPromise = null
    this.frameCount = 0
    this.video.removeAttribute('src')
    this.video.load()
  }
}
