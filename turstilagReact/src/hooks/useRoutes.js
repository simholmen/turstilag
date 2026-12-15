import { useCallback, useEffect, useState } from 'react'
import { loadRoutes } from '../models/routes'

export function useRoutes() {
  const [routes, setRoutes] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Resolves to the loaded routes, or null when loading failed
  const refresh = useCallback(async () => {
    try {
      setError(null)
      const loaded = await loadRoutes()
      setRoutes(loaded)
      return loaded
    } catch (loadError) {
      console.error('Loading routes failed:', loadError)
      setError(loadError)
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  return { routes, loading, error, refresh }
}
