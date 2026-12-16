import './App.css'
import 'leaflet/dist/leaflet.css'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import milestoneIcon from 'lucide-static/icons/milestone.svg?raw'
import routeIcon from 'lucide-static/icons/route.svg?raw'
import landPlotIcon from 'lucide-static/icons/land-plot.svg?raw'
import waypointsIcon from 'lucide-static/icons/waypoints.svg?raw'
import { useWorklog } from './hooks/useWorklog'
import { useOwners } from './hooks/useOwners'
import { useRoutes } from './hooks/useRoutes'
import { routeHasDifficulty } from './models/routes'
import { useNetworks } from './hooks/useNetworks'
import { useIsMobile } from './hooks/useIsMobile'
import { useSheetDrag } from './hooks/useSheetDrag'
import { useSidebarWidth } from './hooks/useSidebarWidth'
import { useGeolocation } from './hooks/useGeolocation'
import { countRoute, countTab } from './lib/analytics'
import { useMapClicks } from './hooks/useMapClicks'
import { buildAreaViews } from './models/worklog'
import { ALL_KINDS, DEFAULT_LAYERS, LAYER_KEYS, toggleKindIn } from './models/layers'
import { buildOwnerViews, ownersForArea } from './models/owners'
import SiteHeader from './components/worklog/SiteHeader'
import StatisticsNote from './components/StatisticsNote'
import WorklogMap from './components/worklog/WorklogMap'
import MapLegend from './components/worklog/MapLegend'
import MapLayerChips from './components/worklog/MapLayerChips'
import MapAreaFilter from './components/worklog/MapAreaFilter'
import MapFilterMenu from './components/worklog/MapFilterMenu'
import AreaList from './components/worklog/AreaList'
import AreaDetail from './components/worklog/AreaDetail'
import OwnerDetail from './components/worklog/OwnerDetail'
import OwnerList from './components/worklog/OwnerList'
import InfoList from './components/info/InfoList'
import PointDetail from './components/info/PointDetail'
import RouteList from './components/routes/RouteList'
import RouteDetail from './components/routes/RouteDetail'
import AlongStepper from './components/routes/AlongStepper'
import NetworkList from './components/networks/NetworkList'
import NetworkDetail from './components/networks/NetworkDetail'

// In order of what matters most out on a walk; Stinettverk, the first, is what the page opens on
const MODES = [
  { id: 'stinettverk', label: 'Stinettverk', icon: waypointsIcon },
  { id: 'ruter', label: 'Turruter', icon: routeIcon },
  { id: 'grunneiere', label: 'Eiendommer', icon: landPlotIcon },
  { id: 'finnes', label: 'Hva finnes', icon: milestoneIcon },
]
// Arbeidslogg is still reachable (?modus=arbeidslogg), just not one of the primary tabs
const MODE_IDS = ['stinettverk', 'finnes', 'ruter', 'grunneiere', 'arbeidslogg']

// Mode and the selected point/route/network live in the URL so they survive reloads and Back works
const readUrl = () => {
  const q = new URLSearchParams(window.location.search)
  const mode = MODE_IDS.includes(q.get('modus')) ? q.get('modus') : MODES[0].id
  return {
    mode,
    point: mode === 'finnes' || mode === 'ruter' ? q.get('punkt') : null,
    route: mode === 'ruter' ? q.get('rute') : null,
    variant: mode === 'ruter' && q.get('rute') ? q.get('variant') : null,
    network: mode === 'stinettverk' ? q.get('nettverk') : null,
  }
}

const buildSearch = ({ mode, point, route, variant, network }) => {
  const q = new URLSearchParams({ modus: mode })
  if (point) q.set('punkt', point)
  if (route) q.set('rute', route)
  if (route && variant) q.set('variant', variant)
  if (network) q.set('nettverk', network)
  return `?${q.toString()}`
}


function App() {
  const { areas, entries, loading, error, version } = useWorklog()
  const { owners, parcels, loading: ownersLoading } = useOwners()
  const { routes } = useRoutes()
  const { networks } = useNetworks()
  const isMobile = useIsMobile()
  const geo = useGeolocation()
  const { width: sidebarWidth, dragging: resizing, startResize } = useSidebarWidth()
  const [nav, setNav] = useState(readUrl)
  const [areaId, setAreaId] = useState(null)
  const [ownerId, setOwnerId] = useState(null)
  const [entryId, setEntryId] = useState(null)
  const [filter, setFilter] = useState(null)
  const [sort, setSort] = useState('recent')
  const [layersByMode, setLayersByMode] = useState(DEFAULT_LAYERS)
  const [infoSort, setInfoSort] = useState(null)
  const [openInfoGroups, setOpenInfoGroups] = useState(() => new Set())
  const [infoAreas, setInfoAreas] = useState([])
  const [difficulty, setDifficulty] = useState(null)
  const [routeQuery, setRouteQuery] = useState('')
  const [networkQuery, setNetworkQuery] = useState('')
  const [ownerQuery, setOwnerQuery] = useState('')
  const [noDataDismissed, setNoDataDismissed] = useState(false)
  // Mobile only: fold the bottom panel away so the map fills the screen. Remembers the selection
  // it was folded on, so picking something else on the map opens the panel again.
  const [collapsedAt, setCollapsedAt] = useState(null)
  const scrollRef = useRef(null)
  const bodyRef = useRef(null)

  const { mode } = nav
  const layers = layersByMode[mode]
  const worklogMode = mode === 'arbeidslogg'

  const areaViews = useMemo(() => buildAreaViews(areas, entries), [areas, entries])
  const ownerViews = useMemo(() => buildOwnerViews(owners, parcels, entries), [owners, parcels, entries])
  const area = areaViews.find((a) => a.id === areaId)
  const owner = ownerViews.find((o) => o.id === ownerId)
  const areaOwners = useMemo(() => (area ? ownersForArea(owners, parcels, area.id) : []), [area, owners, parcels])
  const usedTypes = useMemo(() => new Set(entries.map((e) => e.type)), [entries])
  const showNoDataPopup = !loading && (error || areas.length === 0) && !noDataDismissed

  // Hva finnes filters: area first (drives the chip counts), then kind and subtype. The kinds are
  // the map's kind toggles, so the sidebar chips and the map chips are one filter.
  const activeKinds = layers.kinds
  const infoEntries = useMemo(() => entries.filter((e) => activeKinds.includes(e.type)
    && (!infoAreas.length || infoAreas.includes(e.area))), [entries, activeKinds, infoAreas])
  // Eiendommer in the list follow the map's Eiendommer toggle and the area filter
  const infoOwners = useMemo(() => (layers.owners
    ? ownerViews.filter((o) => !infoAreas.length || o.hubIds.some((id) => infoAreas.includes(id)))
    : []), [layers.owners, ownerViews, infoAreas])
  // On mobile "Nærmest meg" is the default once a position is known
  const effectiveInfoSort = infoSort ?? (isMobile && geo.userLocation ? 'near' : 'type')

  const point = mode === 'finnes' || mode === 'ruter' ? entries.find((e) => e.key === nav.point) : null
  const route = mode === 'ruter' ? routes.find((r) => r.id === nav.route) : null
  const network = mode === 'stinettverk' ? networks.find((n) => n.id === nav.network) : null
  const shownRoutes = difficulty ? routes.filter((r) => routeHasDifficulty(r, difficulty)) : routes

  // Visitor statistics: which tabs are used, and which routes are opened
  useEffect(() => { countTab(mode) }, [mode])
  const openRoute = useRef(null)
  useEffect(() => {
    if (route && openRoute.current !== route.id) countRoute(route)
    openRoute.current = route?.id ?? null
  }, [route])

  // `replace` swaps the current step in the browser history instead of adding one
  const navigate = useCallback((patch, { replace = false } = {}) => {
    setNav((prev) => {
      const next = { ...prev, point: null, route: null, variant: null, network: null, ...patch }
      const search = buildSearch(next)
      if (search !== window.location.search) window.history[replace ? 'replaceState' : 'pushState'](null, '', search)
      return next
    })
  }, [])

  useEffect(() => {
    const onPop = () => {
      setNav(readUrl())
      setOwnerId(null)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // Nothing stays selected in a mode that can't show it (reset during render, not in an effect)
  const [shownMode, setShownMode] = useState(mode)
  if (shownMode !== mode) {
    setShownMode(mode)
    setAreaId(null)
    setOwnerId(null)
    setEntryId(null)
    setFilter(null)
  }

  const changeMode = useCallback((next) => navigate({ mode: next }), [navigate])

  const selectArea = useCallback((id) => {
    setAreaId(id)
    setOwnerId(null)
    setEntryId(null)
    setFilter(null)
  }, [])

  const selectOwner = useCallback((id) => {
    setOwnerId(id)
    setAreaId(null)
    setEntryId(null)
  }, [])

  // In Turruter a point opens there, over the route it was picked from; elsewhere in Hva finnes
  const { route: navRoute, variant: navVariant } = nav
  const selectPoint = useCallback((key) => {
    setOwnerId(null)
    navigate(mode === 'ruter' ? { route: navRoute, variant: navVariant, point: key } : { mode: 'finnes', point: key })
  }, [navigate, mode, navRoute, navVariant])

  // `variant` picks one of the route's variants; none is Standard
  const selectRoute = useCallback((id, variant = null) => {
    setOwnerId(null)
    navigate({ mode: 'ruter', route: id, variant })
  }, [navigate])

  const selectNetwork = useCallback((id) => {
    setOwnerId(null)
    navigate({ mode: 'stinettverk', network: id })
  }, [navigate])

  const { closeTop, clickPoint, clickOwner, clickRoute, clickNetwork } = useMapClicks({
    nav, ownerId, setOwnerId, navigate, selectPoint, selectOwner, selectRoute, selectNetwork,
  })

  const toggleEntry = useCallback((key) => setEntryId((prev) => (prev === key ? null : key)), [])
  const toggleLayer = useCallback((key) => setLayersByMode((prev) => ({ ...prev, [mode]: { ...prev[mode], [key]: !prev[mode][key] } })), [mode])

  const toggleKind = useCallback((kind) => {
    setLayersByMode((prev) => ({ ...prev, [mode]: { ...prev[mode], kinds: toggleKindIn(prev[mode].kinds, kind) } }))
  }, [mode])

  const showAllKinds = useCallback((show) => {
    setLayersByMode((prev) => ({ ...prev, [mode]: { ...prev[mode], kinds: show ? ALL_KINDS : [] } }))
  }, [mode])

  const onMapEntryClick = worklogMode ? toggleEntry : clickPoint

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }, [areaId, ownerId, mode, nav.point, nav.route, nav.network])

  const selectionKey = [mode, areaId, ownerId, entryId, nav.point, nav.route, nav.network].join('|')
  const panelCollapsed = collapsedAt === selectionKey
  const { mapH: sheetMapH, handleProps: sheetHandleProps } = useSheetDrag({
    bodyRef,
    collapsed: panelCollapsed,
    setCollapsed: (fold) => setCollapsedAt(fold ? selectionKey : null),
  })

  const renderAside = () => {
    if (owner) {
      return (
        <OwnerDetail
          owner={owner}
          areas={areaViews}
          routes={routes}
          entryId={entryId}
          backLabel={worklogMode ? '← Alle områder' : mode === 'grunneiere' ? '← Alle eiendommer' : '← Tilbake'}
          onBack={() => selectOwner(null)}
          onToggleEntry={toggleEntry}
          onSelectPoint={worklogMode ? undefined : selectPoint}
          userLocation={geo.userLocation}
          onSelectArea={worklogMode ? selectArea : (id) => { setOwnerId(null); setInfoAreas([id]); navigate({ mode: 'finnes' }) }}
          onSelectRoute={selectRoute}
        />
      )
    }

    if (mode === 'finnes') {
      if (point) {
        return (
          <PointDetail
            entry={point}
            areas={areas}
            owners={ownerViews}
            parcels={parcels}
            routes={routes}
            onBack={() => navigate({ mode: 'finnes' })}
            onSelectArea={(id) => { setInfoAreas([id]); navigate({ mode: 'finnes' }) }}
            onSelectOwner={selectOwner}
            onSelectRoute={selectRoute}
          />
        )
      }
      return (
        <InfoList
          entries={infoEntries}
          owners={infoOwners}
          areas={areas}
          sort={effectiveInfoSort}
          onSort={setInfoSort}
          openGroups={openInfoGroups}
          onOpenGroups={setOpenInfoGroups}
          userLocation={geo.userLocation}
          geoError={geo.geoError}
          onRequestLocation={geo.requestLocation}
          onSelect={selectPoint}
          onSelectOwner={selectOwner}
        />
      )
    }

    if (mode === 'stinettverk') {
      if (network) {
        return <NetworkDetail network={network} areas={areas} onBack={() => navigate({ mode: 'stinettverk' })} />
      }
      return <NetworkList networks={networks} areas={areas} query={networkQuery} onQuery={setNetworkQuery} onSelect={selectNetwork} />
    }

    if (mode === 'ruter') {
      if (point) {
        return (
          <PointDetail
            entry={point}
            areas={areas}
            owners={ownerViews}
            parcels={parcels}
            routes={routes}
            backLabel={route ? '← Tilbake til ruta' : '← Alle turruter'}
            stepper={route && (
              <AlongStepper
                route={route}
                variantId={nav.variant}
                pointKey={point.key}
                // Replaces, so the browser's back goes to the route however many points were stepped through
                onStep={(key) => navigate({ route: nav.route, variant: nav.variant, point: key }, { replace: true })}
              />
            )}
            onBack={() => navigate({ route: nav.route, variant: nav.variant })}
            onSelectArea={(id) => { setInfoAreas([id]); navigate({ mode: 'finnes' }) }}
            onSelectOwner={selectOwner}
            onSelectRoute={selectRoute}
          />
        )
      }
      if (route) {
        return (
          <RouteDetail
            route={route}
            variantId={nav.variant}
            onSelectVariant={(variant) => selectRoute(route.id, variant)}
            entries={entries}
            owners={ownerViews}
            onBack={() => navigate({ mode: 'ruter' })}
            onSelectPoint={selectPoint}
            onSelectOwner={selectOwner}
          />
        )
      }
      return <RouteList routes={routes} areas={areas} entries={entries} difficulty={difficulty} onDifficulty={setDifficulty} query={routeQuery} onQuery={setRouteQuery} onSelect={selectRoute} />
    }

    if (mode === 'grunneiere') return <OwnerList owners={ownerViews} areas={areas} query={ownerQuery} onQuery={setOwnerQuery} onSelect={selectOwner} />

    if (area) {
      return (
        <AreaDetail
          area={area}
          areaOwners={areaOwners}
          layers={layers}
          entryId={entryId}
          filter={filter}
          onBack={() => selectArea(null)}
          onFilter={(key) => { setFilter(key); setEntryId(null) }}
          onToggleEntry={toggleEntry}
          onSelectOwner={selectOwner}
        />
      )
    }
    return (
      <AreaList
        areas={areaViews}
        entryCount={entries.length}
        sort={sort}
        onSort={setSort}
        onSelect={selectArea}
      />
    )
  }

  return (
    <div className={`wl-app wl-mode-${mode}`}>
      <SiteHeader modes={MODES} mode={worklogMode ? null : mode} onMode={changeMode}>
        {worklogMode
          ? <span className="wl-mono">Arbeidslogg</span>
          : !isMobile && <a href="?modus=arbeidslogg" className="wl-header-link" onClick={(event) => { event.preventDefault(); changeMode('arbeidslogg') }}>Arbeidslogg</a>}
      </SiteHeader>

      <div
        ref={bodyRef}
        className={`wl-body ${isMobile && panelCollapsed ? 'panel-collapsed' : ''} ${isMobile && sheetMapH !== null ? 'sheet-sized' : ''}`}
        style={sheetMapH !== null ? { '--map-h': `${sheetMapH}px` } : undefined}
      >
        <aside className="wl-aside" style={{ '--aside-w': `${sidebarWidth}px` }}>
          {!isMobile && (
            <div className={`wl-resize-handle ${resizing ? 'active' : ''}`} title="Dra for å gjøre feltet bredere eller smalere" role="separator" aria-orientation="vertical" onMouseDown={startResize} onTouchStart={startResize} />
          )}
          {isMobile && (
            <div
              role="button"
              tabIndex={0}
              className="wl-sheet-handle"
              aria-expanded={!panelCollapsed}
              aria-label={panelCollapsed ? 'Vis panel' : 'Skjul panel'}
              {...sheetHandleProps}
            >
              <span className="wl-sheet-grip" />
            </div>
          )}
          <div className="wl-scroll" ref={scrollRef}>
            {renderAside()}
            {(loading || ownersLoading) && <p className="wl-empty">Laster inn…</p>}
            {!loading && !areaId && !ownerId && !nav.point && !nav.route && !nav.network && <StatisticsNote />}
          </div>
        </aside>

        <WorklogMap
          mode={mode}
          areas={areas}
          entries={mode === 'finnes' ? infoEntries : entries}
          parcels={parcels}
          owners={ownerViews}
          routes={mode === 'ruter' ? shownRoutes : routes}
          networks={networks}
          layers={layers}
          areaId={areaId}
          entryId={worklogMode ? entryId : nav.point}
          ownerId={ownerId}
          routeId={nav.route}
          variantId={nav.variant}
          networkId={nav.network}
          filter={filter}
          version={version}
          isMobile={isMobile}
          geo={geo}
          onAreaClick={selectArea}
          onEntryClick={onMapEntryClick}
          onBackgroundClick={closeTop}
          onOwnerClick={worklogMode ? selectOwner : clickOwner}
          onRouteClick={clickRoute}
          onNetworkClick={clickNetwork}
        >
          {isMobile ? (
            <MapFilterMenu
              areas={areas}
              areaValue={infoAreas}
              onAreaChange={setInfoAreas}
              showAreas={mode === 'finnes'}
              layers={layers}
              usedTypes={usedTypes}
              onToggle={toggleLayer}
              onToggleKind={toggleKind}
              onShowAllKinds={showAllKinds}
              keys={LAYER_KEYS[mode]}
              hasOwners={owners.length > 0}
              mode={mode}
              routeOpen={mode === 'ruter' && Boolean(nav.route)}
            />
          ) : (
            <>
              <div className="wl-map-overlay-left">
                <MapLegend isMobile={isMobile} usedTypes={usedTypes} layers={layers} hasOwners={owners.length > 0} mode={mode} routeOpen={mode === 'ruter' && Boolean(nav.route)} />
              </div>
              <MapLayerChips layers={layers} usedTypes={usedTypes} onToggle={toggleLayer} onToggleKind={toggleKind} onShowAllKinds={showAllKinds} keys={LAYER_KEYS[mode]} />
              {mode === 'finnes' && <MapAreaFilter areas={areas} value={infoAreas} onChange={setInfoAreas} />}
            </>
          )}
        </WorklogMap>
      </div>

      {showNoDataPopup && (
        <div className="no-data-overlay" role="alertdialog" aria-labelledby="no-data-title">
          <div className="no-data-popup">
            <h2 id="no-data-title">Ingen data lastet inn</h2>
            <p>
              Ta kontakt med Simen på{' '}
              <a href="mailto:simen.emil.wiig@gmail.com">simen.emil.wiig@gmail.com</a>
            </p>
            <button type="button" className="wl-btn primary" onClick={() => setNoDataDismissed(true)}>Lukk</button>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
