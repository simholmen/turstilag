import { useState } from 'react'
import { daaText, plural } from '../../models/owners'
import { groupByArea, matchesQuery } from '../../models/worklog'
import ListSearch from './ListSearch'

const SORTS = [['area', 'Etter turområde'], ['daa', 'Størst areal']]

const areaNames = (owner, areas) => owner.hubIds.map((id) => areas.find((a) => a.id === id)?.name).filter(Boolean)

// One eiendom: its colour on the map, name, teiger · dyr · turområder, and total daa. `hideAreas` where the
// heading above already says which turområde.
export function OwnerRow({ owner, areas, hideAreas, onSelect }) {
  const sub = [
    plural(owner.parcels.length, 'teig', 'teiger'),
    owner.dyr && `Dyr: ${owner.dyr}`,
    !hideAreas && areaNames(owner, areas).join(', '),
  ].filter(Boolean).join(' · ')
  return (
    <button type="button" className="wl-list-row" onClick={() => onSelect(owner.id)}>
      <span className="wl-diff-swatch" style={{ background: owner.color }} />
      <span className="wl-list-row-main">
        <span className="wl-list-row-name">{owner.name}</span>
        <span className="wl-list-row-sub">{sub}</span>
      </span>
      <span className="wl-list-row-length">{daaText(owner.daa)} daa</span>
    </button>
  )
}

// Every eiendom, for the Eiendommer mode, in the same quiet rows as the turruter and stinettverk: under each
// turområde it lies in, or all together by size. `owners` are view models from buildOwnerViews.
// `onNewOwner` is only passed in admin.
export default function OwnerList({ owners, areas, query, onQuery, onSelect, onNewOwner }) {
  const [sort, setSort] = useState('area')
  const shown = owners.filter((o) => matchesQuery(query, [o.name, o.dyr, ...areaNames(o, areas)]))
  const perArea = shown.flatMap((o) => (o.hubIds.length ? o.hubIds : [null]).map((hubId) => ({ ...o, hubId })))

  return (
    <>
      <div className="wl-heading">
        <h1 className="wl-h1">Eiendommer</h1>
        <span className="wl-mono">{plural(shown.length, 'eiendom', 'eiendommer')}</span>
      </div>

      <ListSearch count={owners.length} query={query} onQuery={onQuery} placeholder="Søk etter eiendom, turområde eller dyr" />

      <div className="wl-row wl-wrap wl-pad wl-diff-chips">
        {SORTS.map(([key, label]) => (
          <button key={key} type="button" className={`wl-chip pill ${sort === key ? 'on' : ''}`} aria-pressed={sort === key} onClick={() => setSort(key)}>
            {label}
          </button>
        ))}
      </div>

      {onNewOwner && (
        <div className="wl-pad"><button type="button" className="wl-dashed-btn" onClick={onNewOwner}>+ Ny eiendom</button></div>
      )}

      {sort === 'area' && groupByArea(perArea, areas, (o) => o.name).map(([area, list]) => (
        <section key={area} className="wl-row-group">
          <h2 className="wl-label">{area}</h2>
          {list.map((o) => <OwnerRow key={o.id} owner={o} areas={areas} hideAreas onSelect={onSelect} />)}
        </section>
      ))}
      {sort === 'daa' && (
        <div className="wl-row-group">
          {[...shown].sort((a, b) => b.daa - a.daa).map((o) => <OwnerRow key={o.id} owner={o} areas={areas} onSelect={onSelect} />)}
        </div>
      )}
      {shown.length === 0 && (
        <p className="wl-empty wl-pad">{owners.length ? `Ingen eiendommer passer med «${query.trim()}».` : 'Ingen eiendommer registrert ennå.'}</p>
      )}
    </>
  )
}
