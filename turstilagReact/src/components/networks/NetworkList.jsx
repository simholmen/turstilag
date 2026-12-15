import { LINE_COLORS, networkLengthM, networkMakeup } from '../../models/networks'
import { fmtDist, groupByArea, matchesQuery } from '../../models/worklog'
import ListSearch from '../worklog/ListSearch'

// The colours of a network's paths, each as wide as its share of them
function ColourBar({ network }) {
  const makeup = networkMakeup(network, 'color')
  const label = makeup.map((m) => LINE_COLORS[m.key].meaning).join(', ')
  return (
    <span className="wl-colour-bar" role="img" aria-label={label} title={label}>
      {makeup.map((m) => <span key={m.key} style={{ flexGrow: m.lengthM, background: LINE_COLORS[m.key].color }} />)}
    </span>
  )
}

// Every stinettverk, grouped by turområde in the same quiet rows as the turruter. `onNewNetwork` is
// admin-only.
export default function NetworkList({ networks, areas, query, onQuery, onSelect, onNewNetwork }) {
  const areaName = (id) => areas.find((a) => a.id === id)?.name
  const shown = networks.filter((n) => matchesQuery(query, [n.name, areaName(n.hubId)]))

  return (
    <>
      <div className="wl-heading">
        <h1 className="wl-h1">Stinettverk</h1>
        <span className="wl-mono">{networks.length} nettverk</span>
      </div>

      <ListSearch count={networks.length} query={query} onQuery={onQuery} placeholder="Søk etter stinettverk eller turområde" />

      {onNewNetwork && (
        <div className="wl-pad"><button type="button" className="wl-dashed-btn" onClick={onNewNetwork}>+ Nytt stinettverk</button></div>
      )}

      {groupByArea(shown, areas, (n) => n.name).map(([area, list]) => (
        <section key={area} className="wl-row-group">
          <h2 className="wl-label">{area}</h2>
          {list.map((n) => (
            <button type="button" key={n.id} className="wl-list-row wl-network-row" onClick={() => onSelect(n.id)}>
              <ColourBar network={n} />
              <span className="wl-list-row-name">{n.name}</span>
              <span className="wl-list-row-length">{fmtDist(networkLengthM(n))}</span>
            </button>
          ))}
        </section>
      ))}
      {shown.length === 0 && (
        <p className="wl-empty wl-pad">{networks.length ? `Ingen stinettverk passer med «${query.trim()}».` : 'Ingen stinettverk registrert ennå.'}</p>
      )}
    </>
  )
}
