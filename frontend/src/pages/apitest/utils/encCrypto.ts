/** 加密接口调通：浏览器端 AES / HMAC 预览 */

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64.replace(/\s/g, ''))
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function bytesToB64(bytes: ArrayBuffer | Uint8Array): string {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  let s = ''
  for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i])
  return btoa(s)
}

export function randomBytesB64(byteLen: number): string {
  const u8 = new Uint8Array(byteLen)
  crypto.getRandomValues(u8)
  return bytesToB64(u8)
}

export function randomHex(len: number): string {
  const u8 = new Uint8Array(len)
  crypto.getRandomValues(u8)
  return Array.from(u8, (b) => b.toString(16).padStart(2, '0')).join('')
}

async function importAesKey(keyB64: string): Promise<CryptoKey> {
  const raw = b64ToBytes(keyB64)
  if (raw.length !== 32) throw new Error('AES-256 需要 32 字节密钥（Base64 解码后）')
  return crypto.subtle.importKey('raw', raw, { name: 'AES-CBC' }, false, ['encrypt'])
}

export async function encryptAes256Cbc(
  plainText: string,
  keyB64: string,
  ivB64: string,
): Promise<string> {
  const iv = b64ToBytes(ivB64)
  if (iv.length !== 16) throw new Error('IV 需为 16 字节（Base64 解码后）')
  const key = await importAesKey(keyB64)
  const enc = new TextEncoder().encode(plainText)
  const cipher = await crypto.subtle.encrypt({ name: 'AES-CBC', iv }, key, enc)
  return bytesToB64(cipher)
}

export async function hmacSha256Hex(message: string, secret: string): Promise<string> {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message))
  const u8 = new Uint8Array(sig)
  return Array.from(u8, (b) => b.toString(16).padStart(2, '0')).join('')
}

export interface EncryptedPayload {
  ciphertext: string
  iv: string
  version: string
  timestamp: string
  sign: string
  keyId: string
}

export async function buildEncryptedBody(opts: {
  plainBody: string
  aesKeyB64: string
  aesIvB64: string
  signSecret: string
  keyId: string
  version?: string
}): Promise<EncryptedPayload> {
  const timestamp = String(Date.now())
  const ciphertext = await encryptAes256Cbc(opts.plainBody, opts.aesKeyB64, opts.aesIvB64)
  const signBase = `${ciphertext}|${timestamp}|${opts.keyId}`
  const sign = await hmacSha256Hex(signBase, opts.signSecret)
  return {
    ciphertext,
    iv: opts.aesIvB64,
    version: opts.version || '1.0',
    timestamp,
    sign,
    keyId: opts.keyId,
  }
}
