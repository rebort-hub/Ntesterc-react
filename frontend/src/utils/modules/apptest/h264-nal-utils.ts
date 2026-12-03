/** H.264 NAL 解析与 Annex-B / AVCC 互转（scrcpy / MediaCodec 输出） */

export const FRAME_H264 = 0x01
export const FRAME_JPEG = 0x02
export const FRAME_META = 0x03

export function isAnnexB(data: Uint8Array): boolean {
  return data.length >= 4 && data[0] === 0 && data[1] === 0 && (data[2] === 1 || (data[2] === 0 && data[3] === 1))
}

export function splitAnnexBNals(buffer: Uint8Array): Uint8Array[] {
  const nals: Uint8Array[] = []
  const len = buffer.length
  let i = 0
  while (i < len - 3) {
    if (buffer[i] === 0 && buffer[i + 1] === 0) {
      let nalStart = -1
      if (buffer[i + 2] === 1) nalStart = i + 3
      else if (i + 3 < len && buffer[i + 2] === 0 && buffer[i + 3] === 1) nalStart = i + 4
      if (nalStart < 0) {
        i++
        continue
      }
      let j = nalStart
      while (j < len - 3) {
        if (
          buffer[j] === 0 &&
          buffer[j + 1] === 0 &&
          (buffer[j + 2] === 1 || (buffer[j + 2] === 0 && buffer[j + 3] === 1))
        ) {
          break
        }
        j++
      }
      nals.push(buffer.subarray(nalStart, j))
      i = j
    } else {
      i++
    }
  }
  return nals
}

export function parseAvccNals(payload: Uint8Array): Uint8Array[] {
  const nals: Uint8Array[] = []
  let o = 0
  while (o + 4 <= payload.length) {
    const len = (payload[o] << 24) | (payload[o + 1] << 16) | (payload[o + 2] << 8) | payload[o + 3]
    o += 4
    if (len <= 0 || o + len > payload.length) break
    nals.push(payload.subarray(o, o + len))
    o += len
  }
  return nals
}

export function extractNals(payload: Uint8Array): Uint8Array[] {
  if (isAnnexB(payload)) return splitAnnexBNals(payload)
  const avcc = parseAvccNals(payload)
  if (avcc.length) return avcc
  return payload.length ? [payload] : []
}

/** AVCC / 裸 NAL 列表 → Annex-B（JMuxer / MSE 需要） */
export function toAnnexB(payload: Uint8Array): Uint8Array {
  if (isAnnexB(payload)) return payload
  const nals = extractNals(payload)
  if (!nals.length) return payload
  const total = nals.reduce((sum, nal) => sum + 4 + nal.length, 0)
  const out = new Uint8Array(total)
  let o = 0
  for (const nal of nals) {
    out[o++] = 0
    out[o++] = 0
    out[o++] = 0
    out[o++] = 1
    out.set(nal, o)
    o += nal.length
  }
  return out
}

export function buildAvcCDescription(sps: Uint8Array, pps: Uint8Array): Uint8Array {
  const out = new Uint8Array(11 + sps.length + pps.length)
  let o = 0
  out[o++] = 1
  out[o++] = sps[1]
  out[o++] = sps[2]
  out[o++] = sps[3]
  out[o++] = 0xff
  out[o++] = 0xe1
  out[o++] = (sps.length >> 8) & 0xff
  out[o++] = sps.length & 0xff
  out.set(sps, o)
  o += sps.length
  out[o++] = 1
  out[o++] = (pps.length >> 8) & 0xff
  out[o++] = pps.length & 0xff
  out.set(pps, o)
  return out
}

export function configToAvcCDescription(payload: Uint8Array): Uint8Array | null {
  if (payload.length >= 6 && payload[0] === 1) return payload
  const nals = extractNals(payload)
  const sps = nals.find((n) => (n[0] & 0x1f) === 7)
  const pps = nals.find((n) => (n[0] & 0x1f) === 8)
  if (!sps || !pps) return null
  return buildAvcCDescription(sps, pps)
}

export function parseAvccCodec(avcc: Uint8Array): string {
  if (avcc.length < 4) return 'avc1.42E01E'
  const profile = avcc[1].toString(16).padStart(2, '0')
  const compat = avcc[2].toString(16).padStart(2, '0')
  const level = avcc[3].toString(16).padStart(2, '0')
  return `avc1.${profile}${compat}${level}`
}
