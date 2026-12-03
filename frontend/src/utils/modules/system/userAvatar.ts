import { resolveResourceUrl } from '@/utils/core/resourceUrl'

export const defaultAvatar = '/favicon.svg'

const DEFAULT_STATIC_AVATAR_RE = /\/static\/image\/avatar\.(png|svg|webp|jpg|jpeg)$/i

function isDefaultStaticAvatar(url: string): boolean {
  return DEFAULT_STATIC_AVATAR_RE.test(url || '')
}

export function resolveUserAvatar(avatar?: string): string {
  if (!avatar?.trim() || isDefaultStaticAvatar(avatar)) {
    return defaultAvatar
  }

  const resolved = resolveResourceUrl(avatar)
  if (!resolved || isDefaultStaticAvatar(resolved)) {
    return defaultAvatar
  }

  return resolved
}

export default resolveUserAvatar
