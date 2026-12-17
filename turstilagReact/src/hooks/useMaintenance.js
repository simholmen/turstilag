import { useCallback, useEffect, useState } from 'react'
import { loadGroups } from '../models/maintenance'

export function useMaintenance() {
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Resolves to the loaded groups, or null when loading failed
  const refresh = useCallback(async () => {
    try {
      setError(null)
      const loaded = await loadGroups()
      setGroups(loaded)
      return loaded
    } catch (loadError) {
      console.error('Loading maintenance groups failed:', loadError)
      setError(loadError)
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  return { groups, loading, error, refresh }
}
