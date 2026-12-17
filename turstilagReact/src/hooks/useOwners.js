import { useCallback, useEffect, useState } from 'react'
import { loadOwnersAndParcels } from '../models/owners'

export function useOwners() {
  const [data, setData] = useState({ owners: [], parcels: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Returns what was loaded, for a caller that can't wait for the next render
  const refresh = useCallback(async () => {
    try {
      setError(null)
      const fresh = await loadOwnersAndParcels()
      setData(fresh)
      return fresh
    } catch (loadError) {
      console.error('Loading owners failed:', loadError)
      setError(loadError)
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  return { ...data, loading, error, refresh }
}
