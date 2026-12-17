import { UNASSIGNED_COLOR, groupLengthM, groupNetworks, unassignedLengthM } from '../../models/maintenance'
import { fmtDist, matchesQuery } from '../../models/worklog'

// Every maintenance group with its people, and how much of the paths no group looks after. The search finds a
// person, a group or a place.
export default function GroupList({ groups, networks, loading, error, query, onQuery, onSelect, onNewGroup }) {
  const shown = groups.filter((g) => matchesQuery(query, [g.name, ...g.members.flatMap((m) => [m.name, m.phone, m.email]), ...groupNetworks(g, networks).map((n) => n.network.name)]))
  const searchLabel = 'Søk etter person, gruppe eller sted'

  return (
    <>
      <div className="wl-heading">
        <h1 className="wl-h1">Vedlikeholdsansvar</h1>
        <span className="wl-mono">{groups.length} {groups.length === 1 ? 'gruppe' : 'grupper'}</span>
      </div>

      {error ? <p className="wl-error wl-pad">Kunne ikke hente gruppene. Last siden på nytt for å prøve igjen.</p> : (
        <>
          {groups.length > 0 && (
            <div className="wl-pad">
              <input type="search" className="wl-input" value={query} onChange={(event) => onQuery(event.target.value)} placeholder={searchLabel} aria-label={searchLabel} />
            </div>
          )}
          <div className="wl-pad"><button type="button" className="wl-dashed-btn" onClick={onNewGroup}>+ Ny gruppe</button></div>

          <div className="wl-list">
            {shown.map((g) => (
              <button type="button" key={g.id} className="wl-list-row" onClick={() => onSelect(g.id)}>
                <span className="wl-diff-swatch" style={{ background: g.color }} />
                <span className="wl-list-row-main">
                  <span className="wl-list-row-name">{g.name}</span>
                  <span className="wl-list-row-sub">{g.members.map((m) => m.name).join(', ') || 'Ingen personer lagt til'}</span>
                </span>
                <span className="wl-list-row-length">{g.stretches.length ? fmtDist(groupLengthM(g)) : 'Ingen stier'}</span>
              </button>
            ))}
            {groups.length > 0 && !query.trim() && (
              <div className="wl-list-row wl-group-none">
                <span className="wl-diff-swatch" style={{ background: UNASSIGNED_COLOR }} />
                <span className="wl-list-row-main">Uten gruppe</span>
                <span className="wl-list-row-length">{fmtDist(unassignedLengthM(networks, groups))}</span>
              </div>
            )}
          </div>
          {!loading && groups.length === 0 && <p className="wl-empty wl-pad">Ingen grupper ennå. Lag en gruppe, og trykk på stiene den har ansvar for.</p>}
          {groups.length > 0 && shown.length === 0 && <p className="wl-empty wl-pad">Ingen passer med «{query.trim()}».</p>}
        </>
      )}
    </>
  )
}
