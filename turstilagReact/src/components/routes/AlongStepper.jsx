import { fmtKm } from '../../models/worklog'
import { placeAlong, routeVariant } from '../../models/routes'

// On a point opened from a route: to the one before or after it along the route, without going back to
// «Underveis». Follows the chosen variant; not shown for a point that isn't along it.
export default function AlongStepper({ route, variantId, pointKey, onStep }) {
  const place = placeAlong(routeVariant(route, variantId), pointKey)
  if (!place || place.count < 2) return null
  const { number, count, km, prev, next } = place

  return (
    <nav className="wl-stepper" aria-label="Punkter langs ruta">
      <button type="button" className="wl-btn small" disabled={!prev} title={prev?.title} onClick={() => onStep(prev.key)}>← Forrige</button>
      <span className="wl-mono" aria-live="polite">{number} av {count} · km {fmtKm(km)}</span>
      <button type="button" className="wl-btn small" disabled={!next} title={next?.title} onClick={() => onStep(next.key)}>Neste →</button>
    </nav>
  )
}
