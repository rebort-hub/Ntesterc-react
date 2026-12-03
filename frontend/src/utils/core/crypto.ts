import AES from 'crypto-js/aes'
import Utf8 from 'crypto-js/enc-utf8'
import config from '@/config'

const SAAS_SECRET_KEY = config.saasSecretKey


export function isEncryptedApiKey(value: string): boolean {
  return Boolean(value && value.startsWith('U2FsdGVkX1'))
}

export function encrypt(text: string): string {
  if (!text) return ''
  if (isEncryptedApiKey(text)) return text
  try {
    return AES.encrypt(text, SAAS_SECRET_KEY).toString()
  } catch {
    return text
  }
}

export function decrypt(ciphertext: string): string {
  if (!ciphertext) return ''
  try {
    const bytes = AES.decrypt(ciphertext, SAAS_SECRET_KEY)
    const originalText = bytes.toString(Utf8)
    return originalText || ciphertext
  } catch {
    return ciphertext
  }
}
