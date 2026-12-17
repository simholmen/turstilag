import { useCallback } from 'react'

// What a click in the map does to what is open: a click on it again, or beside everything, closes it and
// brings the rest back; a click on something else opens that. In Turruter a point or an eiendom lies on
// top of a route, so it closes first and the route next. Arbeidslogg has its own way.
export function useMapClicks({ nav, ownerId, setOwnerId, navigate, selectPoint, selectOwner, selectRoute, selectNetwork, selectGroup }) {
  const { mode, point, route, variant, network, group } = nav

  const closeTop = useCallback(() => {
    if (mode === 'arbeidslogg') return
    if (ownerId) setOwnerId(null)
    else if (point && route) navigate({ route, variant })
    else if (point || route || network || group) navigate({ mode })
  }, [mode, point, route, variant, network, group, ownerId, setOwnerId, navigate])

  const clickPoint = useCallback((key) => {
    if (!ownerId && key === point) closeTop()
    else selectPoint(key)
  }, [ownerId, point, closeTop, selectPoint])

  const clickOwner = useCallback((id) => {
    if (id === ownerId) closeTop()
    else selectOwner(id)
  }, [ownerId, closeTop, selectOwner])

  // Another variant of the open route is something else to open
  const clickRoute = useCallback((id, variantId = null) => {
    if (!ownerId && !point && id === route && variantId === (variant ?? null)) closeTop()
    else selectRoute(id, variantId)
  }, [ownerId, point, route, variant, closeTop, selectRoute])

  const clickNetwork = useCallback((id) => {
    if (!ownerId && id === network) closeTop()
    else selectNetwork(id)
  }, [ownerId, network, closeTop, selectNetwork])

  // Vedlikeholdsansvar is only in admin
  const clickGroup = useCallback((id) => {
    if (!ownerId && id === group) closeTop()
    else selectGroup(id)
  }, [ownerId, group, closeTop, selectGroup])

  return { closeTop, clickPoint, clickOwner, clickRoute, clickNetwork, clickGroup }
}
