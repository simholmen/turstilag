import { networkLengthM, startStyle } from '../../models/networks'
import { plural } from '../../models/owners'
import { fmtDist, groupByArea } from '../../models/worklog'
import { LineSwatch } from './StylePicker'

// Every stinettverk, grouped by turområde and by name within it; the ones without a turområde last.
// `onNewNetwork` is admin-only.
export default function NetworkList({ networks, areas, onSelect, onNewNetwork }) {
  const sorted = groupByArea(networks, areas, (n) => n.name)

  return (
    <>
      <div className="wl-heading">
        <h1 className="wl-h1">Stinettverk</h1>
        <span className="wl-mono">{plural(networks.length, 'nettverk', 'nettverk')}</span>
      </div>

      {onNewNetwork && (
        <div className="wl-pad"><button type="button" className="wl-dashed-btn" onClick={onNewNetwork}>+ Nytt stinettverk</button></div>
      )}

      {sorted.map(([area, list]) => (
        <section key={area}>
          <h2 className="wl-subheading wl-network-group">
            <span className="wl-h2">{area}</span>
            <span className="wl-mono">{list.length}</span>
          </h2>
          <div className="wl-list">
            {list.map((n) => (
              <button type="button" key={n.id} className="wl-area-row wl-trail-row" onClick={() => onSelect(n.id)}>
                <LineSwatch {...startStyle(n)} width={30} />
                <span className="wl-area-row-main">
                  <span className="wl-area-name">{n.name}</span>
                  <span className="wl-mono">{fmtDist(networkLengthM(n))}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      ))}
      {networks.length === 0 && <div className="wl-list"><p className="wl-empty">Ingen stinettverk registrert ennå.</p></div>}
    </>
  )
}
