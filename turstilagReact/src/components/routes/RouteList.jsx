import { useMemo } from 'react'
import { fmtKm, groupByArea } from '../../models/worklog'
import { DIFFICULTY, SHAPES, routeHasDifficulty, startParking } from '../../models/routes'

// With fewer routes than this the list is quicker to look through than to search
const SEARCH_FROM = 8

// The shortest and longest variant, or the one length when they're the same
const kmText = ([min, max]) => (fmtKm(min) === fmtKm(max) ? fmtKm(min) : `${fmtKm(min)}–${fmtKm(max)}`)

// Every turrute, grouped by turområde: one quiet row each, with what sets routes apart when choosing. The
// rest is on the route's page. `query` matches the names of routes, variants, turområder and where they start. `onNewRoute`
// is admin-only.
export default function RouteList({ routes, areas, entries, difficulty, onDifficulty, query, onQuery, onSelect, onNewRoute }) {
  const areaName = (id) => areas.find((a) => a.id === id)?.name || ''
  const startOf = useMemo(() => new Map(routes.map((r) => [r.id, startParking(r, entries)?.title || ''])), [routes, entries])
  const words = query.toLocaleLowerCase('nb').split(/\s+/).filter(Boolean)
  const matches = (r) => {
    const text = [r.title, areaName(r.hubId), startOf.get(r.id), ...r.variants.filter((v) => v.id).map((v) => v.name)].join(' ').toLocaleLowerCase('nb')
    return words.every((word) => text.includes(word))
  }
  const shown = routes.filter((r) => routeHasDifficulty(r, difficulty) && matches(r))
  const levels = Object.entries(DIFFICULTY)
    .map(([key, d]) => ({ key, ...d, count: routes.filter((r) => routeHasDifficulty(r, key)).length }))
    .filter((d) => d.count > 0 || d.key === difficulty)

  return (
    <>
      <div className="wl-heading">
        <h1 className="wl-h1">Turruter</h1>
        <span className="wl-mono">{routes.length} {routes.length === 1 ? 'rute' : 'ruter'}</span>
      </div>

      {(routes.length >= SEARCH_FROM || query) && (
        <div className="wl-pad">
          <input type="search" className="wl-input" value={query} onChange={(event) => onQuery(event.target.value)} placeholder="Søk etter rute eller turområde" aria-label="Søk etter rute eller turområde" />
        </div>
      )}

      {levels.length > 1 && (
        <div className="wl-row wl-pad wl-diff-chips">
          {levels.map((d) => (
            <button
              key={d.key}
              type="button"
              className={`wl-chip pill ${difficulty === d.key ? 'on' : ''}`}
              aria-pressed={difficulty === d.key}
              onClick={() => onDifficulty(difficulty === d.key ? null : d.key)}
            >
              <span className="wl-diff-swatch" style={{ background: d.color }} />{d.label}
              <span className="wl-mono-inline">{d.count}</span>
            </button>
          ))}
        </div>
      )}

      {onNewRoute && (
        <div className="wl-pad"><button type="button" className="wl-dashed-btn" onClick={onNewRoute}>+ Ny turrute</button></div>
      )}

      {groupByArea(shown, areas, (r) => r.title).map(([area, list]) => (
        <section key={area} className="wl-route-group">
          <h2 className="wl-label">{area}</h2>
          {list.map((route) => (
            <button type="button" key={route.id} className="wl-route-row" onClick={() => onSelect(route.id)}>
              <span className="wl-diff-swatch" role="img" aria-label={DIFFICULTY[route.difficulty].label} title={DIFFICULTY[route.difficulty].label} style={{ background: DIFFICULTY[route.difficulty].color }} />
              <span className="wl-route-row-main">
                <span className="wl-route-row-name">{route.title}</span>
                <span className="wl-route-row-sub">{SHAPES[route.shape]}{route.variants.length > 1 && ` · ${route.variants.length} varianter`}{startOf.get(route.id) && ` · Start: ${startOf.get(route.id)}`}</span>
              </span>
              <span className="wl-route-row-km">{kmText(route.kmRange)} km</span>
            </button>
          ))}
        </section>
      ))}
      {shown.length === 0 && (
        <p className="wl-empty wl-pad">{!routes.length ? 'Ingen turruter registrert ennå.' : words.length ? `Ingen ruter passer med «${query.trim()}».` : 'Ingen ruter med valgt vanskelighetsgrad.'}</p>
      )}
    </>
  )
}
