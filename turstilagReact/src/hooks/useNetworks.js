import { useCallback, useEffect, useState } from 'react'
import { loadNetworks } from '../models/networks'

export function useNetworks() {
  const [networks, setNetworks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Resolves to the loaded networks, or null when loading failed
  const refresh = useCallback(async () => {
    try {
      setError(null)
      const loaded = await loadNetworks()
      setNetworks(loaded)
      return loaded
    } catch (loadError) {
      console.error('Loading trail networks failed:', loadError)
      setError(loadError)
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  return { networks, loading, error, refresh }
}
