import { useCallback, useEffect, useState } from 'react'
import { getMyPreferenceApi, setMyPreferenceApi } from '@/service/api/ex/userPreference'
import { AGENT_FAVORITE_PREF_KEY } from '@/config/ai/constants'

const parseIds = (raw?: string | null): number[] => {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0)
  } catch {
    return []
  }
}

export function useAgentFavorites() {
  const [favoriteIds, setFavoriteIds] = useState<number[]>([])
  const [loading, setLoading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await getMyPreferenceApi(AGENT_FAVORITE_PREF_KEY)
      setFavoriteIds(parseIds(res?.pref_value ?? res?.data?.pref_value))
    } catch {
      setFavoriteIds([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const isFavorite = useCallback(
    (agentId?: number) => agentId != null && favoriteIds.includes(Number(agentId)),
    [favoriteIds],
  )

  const toggle = useCallback(async (agentId: number) => {
    const id = Number(agentId)
    const next = favoriteIds.includes(id) ? favoriteIds.filter((x) => x !== id) : [...favoriteIds, id]
    await setMyPreferenceApi(AGENT_FAVORITE_PREF_KEY, { pref_value: JSON.stringify(next) })
    setFavoriteIds(next)
    return next.includes(id)
  }, [favoriteIds])

  return { favoriteIds, loading, load, isFavorite, toggle }
}

export default useAgentFavorites
