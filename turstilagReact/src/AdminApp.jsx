import './App.css'
import 'leaflet/dist/leaflet.css'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import milestoneIcon from 'lucide-static/icons/milestone.svg?raw'
import routeIcon from 'lucide-static/icons/route.svg?raw'
import landPlotIcon from 'lucide-static/icons/land-plot.svg?raw'
import waypointsIcon from 'lucide-static/icons/waypoints.svg?raw'
import wrenchIcon from 'lucide-static/icons/wrench.svg?raw'
import { useWorklog } from './hooks/useWorklog'
import { useOwners } from './hooks/useOwners'
import { useRoutes } from './hooks/useRoutes'
import { useNetworks } from './hooks/useNetworks'
import { useMaintenance } from './hooks/useMaintenance'
import { useIsMobile } from './hooks/useIsMobile'
import { useSidebarWidth } from './hooks/useSidebarWidth'
import { useGeolocation } from './hooks/useGeolocation'
import { useMapClicks } from './hooks/useMapClicks'
import {
  GEOM_MIN, buildAreaViews, deleteArea, deleteEntry, entryGeomType, missingFields, needsRedraw, saveArea, saveEntry,
} from './models/worklog'
import {
  ALTERNATIVE_SNAP_M, ROUTE_LISTS, ROUTE_TOOLS, alternativeConflicts, deleteAlternative, deleteRoute, deleteVariant, missingRouteEditFields, moveVariant,
  nearestOnRoute, routeEditDirty, routeHasDifficulty, routeToolDraft, saveAlternative, saveRoute, saveRouteLine, saveVariant,
  variantsOnlyUsing,
} from './models/routes'
import { canPickStart, nearestOnLine, restartRoute } from './models/routeLine'
import {
  DEFAULT_STYLE, NETWORK_TOOLS, START_SNAP_M, addPath, deleteNetwork, insertNetworkVertex, missingNetworkFields, moveNetworkVertex,
  nearestOnNetwork, networkEditDirty, networkPath, networkStyle, networkToolDraft, picksStretch, readSnapM, removePart, removeStretch, saveNetwork,
  setNetworkGeometry, setNetworkStyle, setNetworkStyleAll, setPartStyle, snapToNode, storeSnapM,
} from './models/networks'
import {
  GROUP_TOOLS, deleteGroup, groupEditDirty, groupToolDraft, missingGroupFields, newGroupDraft, saveGroup, saveGroupPaths, tapPath, tapStretch, undoPaths,
} from './models/maintenance'
import { ALL_KINDS, DEFAULT_LAYERS, LAYER_KEYS, toggleKindIn } from './models/layers'
import {
  OWNER_COLORS, OWNER_LISTS, OWNER_TOOLS, buildOwnerViews, emptyContact, deleteOwner, deleteParcel, missingOwnerEditFields, ownerEditDirty, ownerToolDraft,
  ownersForArea, saveOwner, saveParcel,
} from './models/owners'
import SiteHeader from './components/worklog/SiteHeader'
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
import { RouteEditorFooter, RouteEditorForm } from './components/routes/RouteEditor'
import * as routeTexts from './components/routes/saveLabels'
import { EditFooter, EditForm } from './components/worklog/EditPanel'
import { NewOwnerFooter, NewOwnerForm } from './components/worklog/EditOwnerPanel'
import { OwnerEditorFooter, OwnerEditorForm } from './components/worklog/OwnerEditor'
import * as ownerTexts from './components/worklog/ownerSaveLabels'
import { RouteEditFooter, RouteEditForm } from './components/worklog/RouteEditPanel'
import NetworkList from './components/networks/NetworkList'
import NetworkDetail from './components/networks/NetworkDetail'
import * as networkTexts from './components/networks/saveLabels'
import GroupList from './components/maintenance/GroupList'
import GroupDetail from './components/maintenance/GroupDetail'
import { GroupEditorFooter, GroupEditorForm } from './components/maintenance/GroupEditor'
import * as groupTexts from './components/maintenance/saveLabels'
import UnsavedDialog from './components/worklog/UnsavedDialog'
import { NetworkEditFooter, NetworkEditForm } from './components/networks/NetworkEditPanel'

// Same order as the public page; Stinettverk, the first, is what it opens on. Vedlikeholdsansvar is only in admin.
const MODES = [
  { id: 'stinettverk', label: 'Stinettverk', icon: waypointsIcon },
  { id: 'ruter', label: 'Turruter', icon: routeIcon },
  { id: 'grunneiere', label: 'Eiendommer', icon: landPlotIcon },
  { id: 'finnes', label: 'Hva finnes', icon: milestoneIcon },
  { id: 'vedlikehold', label: 'Vedlikeholdsansvar', icon: wrenchIcon },
]
// DEPRECATED: Arbeidslogg isn't used any more and nothing links to it. The code is kept for now, and it still opens on
// ?modus=arbeidslogg. To remove it: everything behind `worklogMode` here and mode 'arbeidslogg' elsewhere.
const MODE_IDS = ['stinettverk', 'finnes', 'ruter', 'grunneiere', 'vedlikehold', 'arbeidslogg']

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
    group: mode === 'vedlikehold' ? q.get('gruppe') : null,
  }
}

const buildSearch = ({ mode, point, route, variant, network, group }) => {
  const q = new URLSearchParams({ modus: mode })
  if (point) q.set('punkt', point)
  if (route) q.set('rute', route)
  if (route && variant) q.set('variant', variant)
  if (network) q.set('nettverk', network)
  if (group) q.set('gruppe', group)
  return `?${q.toString()}`
}


const today = () => new Date().toISOString().slice(0, 10)

const errorMessage = (error) => {
  if (!error) return 'Ukjent feil'
  const code = error.code ? `[${error.code}] ` : ''
  return `${code}${error.message || 'Ukjent feil'}`
}

const nearestArea = (areas, [lat, lng]) => {
  let best = null
  let bestDistance = Infinity
  areas.forEach((a) => {
    const d = (a.ll[0] - lat) ** 2 + (a.ll[1] - lng) ** 2
    if (d < bestDistance) { bestDistance = d; best = a.id }
  })
  return best
}

// 'owner' without an id (a new eiendom, one form), or a tool of the eiendom editor (OWNER_TOOLS)
const isOwnerEdit = (edit) => Boolean(edit?.kind?.startsWith('owner')) || edit?.kind === 'parcel'
// 'route' without a routeId in its draft (a new route, one form), or a tool of the route editor (ROUTE_TOOLS)
const isRouteEdit = (edit) => Boolean(edit?.kind?.startsWith('route'))
// How far off the route a click for its new start may be: the whole route is in view, so one can't aim well
const START_PICK_M = 150
// Draws the route's line or a stretch: a new route, its line, or an alternative stretch
const drawsRoute = (edit) => edit?.kind === 'route-line' || edit?.kind === 'route-alternative' || (edit?.kind === 'route' && !edit.draft.routeId)
// 'network' (name etc. — plus the first path when new), or another of the stinettverk editor's tools
// (NETWORK_TOOLS)
const isNetworkEdit = (edit) => Boolean(edit?.kind?.startsWith('network'))
// 'group' without an id (a new maintenance group, one form), or a tool of the group editor (GROUP_TOOLS)
const isGroupEdit = (edit) => Boolean(edit?.kind?.startsWith('group'))

// A network edit draws a path when it adds one: always for 'network-path', and for a new network
const drawsPath = (edit) => edit?.kind === 'network-path' || (edit?.kind === 'network' && !edit.id)

// The edit's geometry is built from several clicked vertices rather than a single point
const accumulatesPoints = (edit) => edit?.kind === 'parcel' || drawsRoute(edit) || drawsPath(edit)
  || (edit?.kind === 'entry' && Boolean(edit.draft.type) && entryGeomType(edit.draft) !== 'point')

// 'poly' for closed shapes, 'line' for open ones — drives vertex minimums and the map preview
const drawnGeomType = (edit) => (edit.kind === 'parcel' ? 'poly'
  : drawsRoute(edit) || drawsPath(edit) ? 'line' : entryGeomType(edit.draft))

// An eiendom with its teiger, from freshly loaded data
const ownerWithParcels = (data, id) => {
  const found = data?.owners.find((o) => o.id === id)
  return found && { ...found, parcels: data.parcels.filter((p) => p.ownerId === id) }
}

const toDraftPoints = (entry) => (entry.geomType === 'poly' ? entry.latLngs.slice(0, -1) : entry.geomType === 'line' ? entry.latLngs : [])

export default function AdminApp({ userEmail, onSignOut }) {
  const { areas, entries, loading, version, refresh } = useWorklog()
  const { owners, parcels, loading: ownersLoading, refresh: refreshOwners } = useOwners()
  const { routes, refresh: refreshRoutes } = useRoutes()
  const { networks, refresh: refreshNetworks } = useNetworks()
  const { groups, loading: groupsLoading, error: groupsError, refresh: refreshGroups } = useMaintenance()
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
  const [groupQuery, setGroupQuery] = useState('')

  const [edit, setEdit] = useState(null)
  const [placing, setPlacing] = useState(false)
  const [tried, setTried] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [saveError, setSaveError] = useState(null)
  const [toast, setToast] = useState(null)
  const [snapM, setSnapM] = useState(readSnapM)
  const scrollRef = useRef(null)
  const toastTimer = useRef(null)

  const { mode } = nav
  const layers = layersByMode[mode]
  const worklogMode = mode === 'arbeidslogg'

  const areaViews = useMemo(() => buildAreaViews(areas, entries), [areas, entries])
  const ownerViews = useMemo(() => buildOwnerViews(owners, parcels, entries), [owners, parcels, entries])
  const area = areaViews.find((a) => a.id === areaId)
  const owner = ownerViews.find((o) => o.id === ownerId)
  const areaOwners = useMemo(() => (area ? ownersForArea(owners, parcels, area.id) : []), [area, owners, parcels])
  const usedTypes = useMemo(() => new Set(entries.map((e) => e.type)), [entries])

  // Hva finnes filters: area first (drives the chip counts), then kind and subtype. The kinds are
  // the map's kind toggles, so the sidebar chips and the map chips are one filter.
  const activeKinds = layers.kinds
  const infoEntries = useMemo(() => entries.filter((e) => activeKinds.includes(e.type)
    && (!infoAreas.length || infoAreas.includes(e.area))), [entries, activeKinds, infoAreas])
  // Eiendommer in the list follow the map's Eiendommer toggle and the area filter
  const infoOwners = useMemo(() => (layers.owners
    ? ownerViews.filter((o) => !infoAreas.length || o.hubIds.some((id) => infoAreas.includes(id)))
    : []), [layers.owners, ownerViews, infoAreas])
  const effectiveInfoSort = infoSort ?? (isMobile && geo.userLocation ? 'near' : 'type')

  const point = mode === 'finnes' || mode === 'ruter' ? entries.find((e) => e.key === nav.point) : null
  const route = mode === 'ruter' ? routes.find((r) => r.id === nav.route) : null
  const network = mode === 'stinettverk' ? networks.find((n) => n.id === nav.network) : null
  const group = mode === 'vedlikehold' ? groups.find((g) => g.id === nav.group) : null
  const shownRoutes = difficulty ? routes.filter((r) => routeHasDifficulty(r, difficulty)) : routes

  // The network, route or eiendom open in its editor, and whether the open tool has something unsaved
  const editedNetwork = isNetworkEdit(edit) && edit.id ? networks.find((n) => n.id === edit.id) : null
  const editedRoute = isRouteEdit(edit) && edit.draft.routeId ? routes.find((r) => r.id === edit.draft.routeId) : null
  const editedOwnerId = edit?.kind === 'parcel' ? edit.draft.inOwnerId : isOwnerEdit(edit) ? edit.id : null
  const editedOwner = editedOwnerId ? ownerViews.find((o) => o.id === editedOwnerId) : null
  const editedGroup = isGroupEdit(edit) && edit.id ? groups.find((g) => g.id === edit.id) : null
  const edited = editedNetwork || editedRoute || editedOwner || editedGroup
  const unsavedEdit = editedGroup ? groupEditDirty(edit, editedGroup) : editedNetwork ? networkEditDirty(edit, editedNetwork)
    : editedRoute ? routeEditDirty(edit, editedRoute)
      : editedOwner ? ownerEditDirty(edit, editedOwner) : false

  // Closing the tab or following a link away: the browser asks in its own words
  useEffect(() => {
    if (!unsavedEdit) return undefined
    const warn = (event) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsavedEdit])

  // `replace` swaps the current step in the browser history instead of adding one
  const navigate = useCallback((patch, { replace = false } = {}) => {
    setNav((prev) => {
      const next = { ...prev, point: null, route: null, variant: null, network: null, group: null, ...patch }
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

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }, [areaId, ownerId, mode, nav.point, nav.route, nav.network, nav.group, edit?.kind, edit?.id])

  useEffect(() => () => clearTimeout(toastTimer.current), [])

  const flash = useCallback((message) => {
    clearTimeout(toastTimer.current)
    setToast(message)
    toastTimer.current = setTimeout(() => setToast(null), 2400)
  }, [])

  const cancelEdit = () => {
    setEdit(null)
    setPlacing(false)
    setTried(false)
    setConfirmDelete(false)
  }

  // Nothing stays selected — and no edit stays open — in a mode that can't show it
  const [shownMode, setShownMode] = useState(mode)
  if (shownMode !== mode) {
    setShownMode(mode)
    setAreaId(null)
    setOwnerId(null)
    setEntryId(null)
    setFilter(null)
    cancelEdit()
  }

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

  const selectGroup = useCallback((id) => {
    setOwnerId(null)
    navigate({ mode: 'vedlikehold', group: id })
  }, [navigate])

  const { closeTop, clickPoint, clickOwner, clickRoute, clickNetwork, clickGroup } = useMapClicks({
    nav, ownerId, setOwnerId, navigate, selectPoint, selectOwner, selectRoute, selectNetwork, selectGroup,
  })

  const toggleEntry = useCallback((key) => setEntryId((prev) => (prev === key ? null : key)), [])
  const toggleLayer = useCallback((key) => setLayersByMode((prev) => ({ ...prev, [mode]: { ...prev[mode], [key]: !prev[mode][key] } })), [mode])

  const toggleKind = useCallback((kind) => {
    setLayersByMode((prev) => ({ ...prev, [mode]: { ...prev[mode], kinds: toggleKindIn(prev[mode].kinds, kind) } }))
  }, [mode])

  const showAllKinds = useCallback((show) => {
    setLayersByMode((prev) => ({ ...prev, [mode]: { ...prev[mode], kinds: show ? ALL_KINDS : [] } }))
  }, [mode])

  // `placing` defaults to "start placing immediately" for single-point kinds without a location yet,
  // and is explicit for parcels (multi-point) since an existing polygon shouldn't reopen drawing.
  const startEdit = (kind, id, draft, options = {}) => {
    const fly = options.initialLL ?? draft.ll ?? null
    setEdit({ kind, id, draft, initialLL: fly, initialFit: options.initialFit, startedAt: Date.now() })
    setPlacing(options.placing ?? ((kind === 'area' || kind === 'entry') && !draft.ll))
    setTried(false)
    setConfirmDelete(false)
    setSaveError(null)
  }

  const newEntry = () => startEdit('entry', null, {
    area: areaId || '', type: null, subtypes: [], subtypeOther: '', hund: '', plasser: '', title: '', date: today(), desc: '', images: [], ll: null,
    geomType: 'point', geomChosen: false, points: [],
  })

  const newArea = () => {
    selectArea(null)
    startEdit('area', null, { name: '', desc: '', images: [], ll: null })
  }

  const editArea = () => startEdit('area', area.id, { name: area.name, desc: area.desc, images: [...area.images], ll: area.ll })

  const editEntry = (entry) => {
    setEntryId(entry.key)
    startEdit('entry', entry.key, {
      area: entry.area, type: entry.type, subtypes: [...entry.subtypes], subtypeOther: entry.subtypeOther, hund: entry.hund, plasser: entry.plasser,
      title: entry.title, date: entry.date || '', desc: entry.desc, images: [...entry.images], ll: entry.ll,
      geomType: entry.geomType, geomChosen: true, points: toDraftPoints(entry),
      oldGeom: needsRedraw(entry) ? { type: entry.type, geomType: entry.geomType } : null,
    })
  }

  // Opens the entry being edited — unsaved changes included — as a new, unsaved entry. Its images are
  // marked shared and only copied in storage on save (see saveEntry). A point copy starts in placing
  // mode so the next map click puts it where it belongs; lines and areas keep their shape to be
  // dragged into place.
  const duplicateEntry = () => {
    const { draft } = edit
    setEntryId(null)
    startEdit('entry', null, {
      ...draft, title: `${draft.title} (kopi)`, images: [...draft.images], sharedImages: [...draft.images], points: [...(draft.points || [])],
    }, {
      initialLL: draft.ll,
      placing: draft.geomType === 'point',
    })
    flash(draft.geomType === 'point' ? 'Kopi laget – klikk i kartet for å plassere den' : 'Kopi laget – flytt den og lagre')
  }

  const newOwner = () => {
    selectOwner(null)
    startEdit('owner', null, {
      name: '', hubIds: areaId ? [areaId] : [], color: OWNER_COLORS[owners.length % OWNER_COLORS.length],
      contacts: [emptyContact()], note: '', dyr: '',
    })
  }

  // Opens one of the eiendom editor's tools, or the teig `id` (null for a new one). The map shows all its
  // teiger, or the one opened.
  const openOwnerTool = (o, tool, id = null) => {
    const draft = ownerToolDraft(tool, o, id)
    startEdit(tool, OWNER_LISTS[tool] ? id : o.id, draft, {
      placing: tool === 'parcel' && !id,
      initialLL: tool === 'parcel' && !id ? o.parcels[0]?.center : null,
      initialFit: tool === 'parcel' ? draft.points : tool === 'owner-parcels' ? o.parcels.flatMap((p) => p.latLngRings.flat(2)) : null,
    })
  }

  const newRoute = () => {
    startEdit('route', null, {
      title: '', difficulty: 'gronn', shape: 'rundtur', hub: '', direction: '', desc: '', images: [], points: [],
    }, { placing: true, initialLL: area?.ll || null })
  }

  // Opens one of the route editor's tools, or the stretch or variant `id` (null for a new one)
  const openRouteTool = (r, tool, id = null) => startEdit(tool, ROUTE_LISTS[tool] ? id : r.id, routeToolDraft(tool, r, id), {
    placing: (tool === 'route-alternative' && !id) || (tool === 'route-ends' && canPickStart(r)),
  })

  const handleMoveVariant = async (r, variantId, step) => {
    try {
      await moveVariant(r, variantId, step)
      await refreshRoutes()
    } catch (error) {
      console.error('Moving variant failed:', error)
      flash(`Kunne ikke flytte: ${errorMessage(error)}`)
    }
  }

  const newNetwork = () => {
    startEdit('network', null, { name: '', hub: '', desc: '', points: [], ...DEFAULT_STYLE }, { placing: true, initialLL: area?.ll || null })
  }

  // Opens one of the stinettverk editor's tools on an existing network
  const openNetworkTool = (n, tool, options = {}) => {
    const draft = networkToolDraft(tool, n, options)
    startEdit(tool, n.id, draft, { placing: tool === 'network-path' || picksStretch({ kind: tool, draft }) })
  }

  const newGroup = () => {
    setOwnerId(null)
    startEdit('group', null, newGroupDraft(groups))
  }

  const openGroupTool = (g, tool, options) => {
    const draft = groupToolDraft(tool, g, options)
    startEdit(tool, g.id, draft, { placing: draft.scope === 'stretch' })
  }

  // `target` is the network, route, eiendom or group. `to` is { tool, whole, part } or { tool, id }, { mode } for another of
  // the main tabs, or {} to close the editor; { cancel } when the change is to be thrown away
  const goToTool = (target, to) => {
    if (to.tool && target) {
      if (to.tool.startsWith('route')) openRouteTool(target, to.tool, to.id)
      else if (to.tool.startsWith('owner') || to.tool === 'parcel') openOwnerTool(target, to.tool, to.id)
      else if (to.tool.startsWith('group')) openGroupTool(target, to.tool, to)
      else openNetworkTool(target, to.tool, to)
    } else {
      cancelEdit()
    }
    if (to.mode) navigate({ mode: to.mode })
  }

  // Leaving a tool with something unsaved keeps it open with `leaveTo` set, which shows UnsavedDialog
  const leaveTool = (to) => {
    if (unsavedEdit) setEdit((prev) => prev && { ...prev, leaveTo: to })
    else goToTool(edited, to)
  }

  const changeMode = (next) => {
    if (next === mode) return
    if (unsavedEdit) leaveTool({ mode: next })
    else navigate({ mode: next })
  }

  const restartStretch = () => {
    updateDraft({ from: null, to: null })
    setPlacing(true)
  }

  // "Legg til sti" starts on the network: the first vertex goes onto its nearest line, or nowhere if
  // the click is too far off. The rest stay where they are put, so a path can run close to the network
  // as it leaves it; the database ties an end that stops near the network onto it. Returns null for a
  // click that should be ignored.
  const snapVertex = useCallback((current, ll, index) => {
    // An alternative stretch starts on its route the same way
    if (current?.kind === 'route-alternative' && index === 0) {
      const r = routes.find((x) => x.id === current.draft.routeId)
      const near = r && nearestOnRoute(ll, r)
      return near && near.distM <= ALTERNATIVE_SNAP_M ? near.ll : null
    }
    if (current?.kind !== 'network-path' || index !== 0) return ll
    const target = networks.find((n) => n.id === current.id)
    const near = target && nearestOnNetwork(ll, target.parts)
    return near && near.distM <= START_SNAP_M ? near.ll : null
  }, [networks, routes])

  const updateDraft = useCallback((patch) => {
    setEdit((prev) => prev && { ...prev, draft: { ...prev.draft, ...patch } })
  }, [])

  // A path clicked in the map: the one to remove in «Fjern sti», else the one to open in the editor. Kept
  // in a ref so the map isn't redrawn for every render.
  const partClickRef = useRef(null)
  useEffect(() => {
    partClickRef.current = (part) => {
      if (saving) return
      if (edit?.kind === 'network-remove') updateDraft({ part })
      else if (!edit && network) openNetworkTool(network, 'network-part', { part })
      else if (edit?.kind === 'network-part' && edit.draft.part !== part) leaveTool({ tool: 'network-part', part })
    }
  })
  const handlePartClick = useCallback((part) => partClickRef.current?.(part), [])
  const alternativeClickRef = useRef(null)
  useEffect(() => {
    alternativeClickRef.current = (id) => leaveTool({ tool: 'route-alternative', id })
  })
  const handleAlternativeClick = useCallback((id) => alternativeClickRef.current?.(id), [])
  const parcelClickRef = useRef(null)
  useEffect(() => {
    parcelClickRef.current = (id) => leaveTool({ tool: 'parcel', id })
  })
  const handleParcelClick = useCallback((id) => parcelClickRef.current?.(id), [])

  // A path tapped in Vedlikeholdsansvar: given to the group being edited, else its group is opened. `id` is the
  // group that has it.
  const groupPathClickRef = useRef(null)
  useEffect(() => {
    groupPathClickRef.current = (networkId, part, id) => {
      if (saving) return
      if (edit?.kind === 'group-paths') updateDraft(tapPath(edit.draft, networks.find((n) => n.id === networkId), part))
      else if (edit) return
      else if (id) clickGroup(id)
      else if (nav.group) closeTop()
      else flash('Ingen gruppe har ansvar for denne stien')
    }
  })
  const handleGroupPathClick = useCallback((...click) => groupPathClickRef.current?.(...click), [])
  const changeGroupDraft = (patch) => {
    updateDraft(patch)
    if (patch.scope) setPlacing(patch.scope === 'stretch')
  }

  // The editor drags the stretches' lines; the styles stay with them
  const handleNetworkVertexMove = useCallback((from, to) => {
    setEdit((prev) => {
      if (!prev) return prev
      const lines = moveNetworkVertex(prev.draft.segments.map((s) => s.line), from, to, snapM)
      return { ...prev, draft: { ...prev.draft, segments: prev.draft.segments.map((s, i) => ({ ...s, line: lines[i] })) } }
    })
  }, [snapM])

  const changeSnapM = (m) => {
    setSnapM(m)
    storeSnapM(m)
  }

  const handleNetworkVertexInsert = useCallback((segmentIndex, index, ll) => {
    setEdit((prev) => {
      if (!prev) return prev
      const lines = insertNetworkVertex(prev.draft.segments.map((s) => s.line), segmentIndex, index, ll)
      return { ...prev, draft: { ...prev.draft, segments: prev.draft.segments.map((s, i) => ({ ...s, line: lines[i] })) } }
    })
  }, [])

  const handlePlace = useCallback((ll, mPerPx) => {
    if (edit?.kind === 'group-paths') {
      const { error, ...patch } = tapStretch(edit.draft, networks, ll, mPerPx)
      if (error) flash(error)
      else updateDraft(patch)
      return
    }
    // Marking a stretch: two clicks on the network, its start and its end
    if (edit && picksStretch(edit)) {
      const target = networks.find((n) => n.id === edit.id)
      const near = target && nearestOnNetwork(ll, target.parts)
      if (!near || near.distM > START_SNAP_M) {
        flash('Trykk på en sti i nettverket')
        return
      }
      const at = edit.kind === 'network-remove' ? snapToNode(near.ll, target.parts, edit.draft.from) : near.ll
      updateDraft(edit.draft.from ? { to: at } : { from: at })
      if (edit.draft.from) setPlacing(false)
      return
    }
    // The new start of a round; a click somewhere else on it moves it again
    if (edit?.kind === 'route-ends') {
      const near = nearestOnLine(ll, routes.find((r) => r.id === edit.id)?.latLngs || [])
      if (near && near.distM <= START_PICK_M) updateDraft({ start: near.ll })
      else flash('Trykk på ruta der den skal starte')
      return
    }
    const vertex = accumulatesPoints(edit) ? snapVertex(edit, ll, edit.draft.points.length) : ll
    if (!vertex) {
      flash(edit.kind === 'route-alternative' ? 'Start med å trykke på ruta' : 'Start med å trykke på en sti i nettverket')
      return
    }
    setEdit((prev) => {
      if (!prev) return prev
      if (accumulatesPoints(prev)) {
        const patch = { points: [...prev.draft.points, vertex] }
        // A line/area entry gets its turområde from its first vertex, like a point does from its position
        if (prev.kind === 'entry' && !prev.draft.area && prev.draft.points.length === 0) patch.area = nearestArea(areas, ll)
        return { ...prev, draft: { ...prev.draft, ...patch } }
      }
      const patch = { ll }
      if (prev.kind === 'entry' && !prev.draft.area) patch.area = nearestArea(areas, ll)
      return { ...prev, draft: { ...prev.draft, ...patch } }
    })
    if (!accumulatesPoints(edit)) setPlacing(false)
  }, [areas, edit, networks, routes, snapVertex, flash, updateDraft])

  const handleDraftMove = useCallback((ll) => updateDraft({ ll }), [updateDraft])

  const handleDraftVertexMove = useCallback((index, ll) => {
    setEdit((prev) => {
      if (!prev) return prev
      const points = [...prev.draft.points]
      points[index] = snapVertex(prev, ll, index) ?? points[index]
      return { ...prev, draft: { ...prev.draft, points } }
    })
  }, [snapVertex])

  const handleInsertVertex = useCallback((index, ll) => {
    setEdit((prev) => {
      if (!prev) return prev
      const points = [...prev.draft.points]
      points.splice(index, 0, snapVertex(prev, ll, index) ?? ll)
      return { ...prev, draft: { ...prev.draft, points } }
    })
  }, [snapVertex])

  const undoPoint = () => setEdit((prev) => prev && ({ ...prev, draft: { ...prev.draft, points: prev.draft.points.slice(0, -1) } }))
  const restartDrawing = () => { setEdit((prev) => prev && ({ ...prev, draft: { ...prev.draft, points: [] } })); setPlacing(true) }
  const finishDrawing = () => setPlacing(false)
  // Clicking the first vertex of a polygon with enough corners closes it
  const handleCloseShape = useCallback(() => setPlacing(false), [])

  // Saves what the open tool changed on network `n`. Returns the message to show.
  const saveNetworkTool = async (n, { kind, draft }) => {
    if (kind === 'network-path') {
      await addPath(n.id, draft.points, snapM, { color: draft.color, kind: draft.kind })
      return 'Stien er lagt til i nettverket'
    }
    if (kind === 'network-style' && draft.whole) {
      // Only what was changed, so picking a colour leaves the line types as they are per stretch
      const had = networkStyle(n)
      await setNetworkStyleAll(n.id, {
        color: draft.color !== had.color ? draft.color : null,
        kind: draft.kind !== had.kind ? draft.kind : null,
      })
      return 'Stinettverket er oppdatert'
    }
    if (kind === 'network-part') {
      await setPartStyle(n, n.parts[draft.part], { color: draft.color, kind: draft.kind })
      return 'Stien er oppdatert'
    }
    if (picksStretch({ kind, draft })) {
      const path = networkPath(n.parts, draft.from, draft.to)
      if (!path) throw new Error('Fant ingen vei langs nettverket mellom de to punktene')
      if (kind === 'network-remove') {
        await removeStretch(n, path)
        return 'Strekningen er fjernet'
      }
      await setNetworkStyle(n.id, path, { color: draft.color, kind: draft.kind })
      return 'Strekningen er oppdatert'
    }
    if (kind === 'network-shape') {
      await setNetworkGeometry(n.id, draft.segments, snapM)
      return 'Linjene er lagret'
    }
    if (kind === 'network-remove') {
      await removePart(n, draft.part, snapM)
      return 'Biten er fjernet'
    }
    await saveNetwork(n, draft)
    return 'Stinettverket er oppdatert'
  }

  // Saves what the open tool changed on route `r`. Returns the message to show.
  const saveRouteTool = async (r, { kind, id, draft }) => {
    if (kind === 'route-line') {
      await saveRouteLine(r, draft.points)
      return 'Ruta er lagret'
    }
    if (kind === 'route-ends') {
      await saveRouteLine(r, restartRoute(r, draft).latLngs)
      return r.direction ? 'Lagret – sjekk at gårretningen fortsatt stemmer' : 'Start og slutt er lagret'
    }
    if (kind === 'route-alternative') {
      const savedId = await saveAlternative(id ? { id } : null, draft, r)
      if (draft.hadVariant && !draft.asVariant) {
        for (const variant of variantsOnlyUsing(r, id)) await deleteVariant(variant)
        // The variant shown may be the one that went
        selectRoute(r.id)
        return 'Lagret – turgåerne kan ikke lenger velge den'
      }
      if (draft.hadVariant || !draft.asVariant) return id ? 'Strekningen er oppdatert' : 'Strekningen er lagt til'
      try {
        await saveVariant(null, { name: draft.label, difficulty: '', desc: '', alternativeIds: [savedId] }, r)
        return 'Lagret – turgåerne kan nå velge den'
      } catch (error) {
        // The stretch itself is saved: saving again would add it twice
        console.error('Making the variant failed:', error)
        return 'Strekningen er lagret, men ikke varianten. Lag den under «Varianter»'
      }
    }
    if (kind === 'route-variant') {
      const variantId = await saveVariant(id ? { id } : null, draft, r)
      selectRoute(r.id, variantId)
      return id ? 'Varianten er oppdatert' : 'Ny variant opprettet'
    }
    await saveRoute(r, { ...draft, hub: draft.hub || nearestArea(areas, r.latLngs[0]) || '' })
    return 'Ruta er oppdatert'
  }

  const handleSave = async () => {
    const missing = isOwnerEdit(edit) ? missingOwnerEditFields(edit)
      : isRouteEdit(edit) ? missingRouteEditFields(edit, editedRoute)
        : isNetworkEdit(edit) ? missingNetworkFields(edit)
          : isGroupEdit(edit) ? missingGroupFields(edit)
            : missingFields(edit)
    if (missing.length) {
      setTried(true)
      return
    }
    setSaving(true)
    setSaveError(null)
    try {
      if (edit.kind === 'entry') {
        const original = edit.id ? entries.find((e) => e.key === edit.id) : null
        const key = await saveEntry(original, edit.draft)
        await Promise.all([refresh(), refreshRoutes()])
        if (worklogMode) {
          setAreaId(edit.draft.area)
          setEntryId(key)
          setFilter(null)
        } else {
          selectPoint(key)
        }
        flash(edit.id ? 'Endringer lagret' : 'Arbeid registrert')
      } else if (edit.kind === 'area') {
        const original = edit.id ? areas.find((a) => a.id === edit.id) : null
        const id = await saveArea(original, edit.draft)
        await refresh()
        selectArea(id)
        flash(edit.id ? 'Området er oppdatert' : 'Nytt område opprettet')
      } else if (editedOwner) {
        const { kind, id, draft } = edit
        const isParcel = kind === 'parcel'
        if (isParcel) await saveParcel(id ? { id } : null, draft)
        else await saveOwner(editedOwner, draft)
        const fresh = ownerWithParcels(await refreshOwners(), editedOwner.id)
        goToTool(fresh, edit.leaveTo || { tool: OWNER_LISTS[kind] || kind })
        const movedTo = isParcel && draft.ownerId !== editedOwner.id && owners.find((o) => o.id === draft.ownerId)
        flash(movedTo ? `Teigen er flyttet til ${movedTo.name}` : isParcel ? (id ? 'Teigen er oppdatert' : 'Ny teig lagt til') : 'Eiendommen er oppdatert')
        return
      } else if (edit.kind === 'owner') {
        const id = await saveOwner(null, edit.draft)
        const fresh = ownerWithParcels(await refreshOwners(), id)
        selectOwner(id)
        // It has no land yet: go straight to drawing its first teig
        goToTool(fresh, { tool: 'parcel' })
        flash('Eiendom opprettet – tegn teigen i kartet')
        return
      } else if (editedRoute) {
        // A stretch redrawn so it overlaps another in a variant: say which, and save only when asked again
        // for the same drawing (the warning is tied to the points it was given for)
        const pointsKey = JSON.stringify(edit.draft.points)
        if (edit.kind === 'route-alternative' && edit.id && edit.draft.overlapWarning?.pointsKey !== pointsKey) {
          const names = await alternativeConflicts({ id: edit.id }, edit.draft, editedRoute)
          if (names.length) {
            setEdit((prev) => prev && { ...prev, leaveTo: null, draft: { ...prev.draft, overlapWarning: { pointsKey, names } } })
            return
          }
        }
        const message = await saveRouteTool(editedRoute, edit)
        // The editor stays open: on the tool asked for, the list the stretch or variant is in, or the same tool
        const fresh = (await refreshRoutes())?.find((r) => r.id === editedRoute.id)
        goToTool(fresh, edit.leaveTo || { tool: ROUTE_LISTS[edit.kind] || edit.kind })
        const loose = edit.kind === 'route-line' ? fresh?.alternatives.filter((a) => a.detached).length : 0
        flash(loose ? `Ruta er lagret, men ${loose} av strekningene må tegnes på nytt` : message)
        return
      } else if (edit.kind === 'route') {
        const draft = { ...edit.draft, hub: edit.draft.hub || nearestArea(areas, edit.draft.points[0]) || '' }
        const id = await saveRoute(null, draft)
        await refreshRoutes()
        selectRoute(id)
        flash('Ny rute opprettet')
      } else if (isNetworkEdit(edit) && edit.id) {
        const message = await saveNetworkTool(networks.find((n) => n.id === edit.id), edit)
        void refreshGroups() // their paths may have moved
        // The editor stays open, on the tool asked for or a fresh go at the same one
        const fresh = (await refreshNetworks())?.find((n) => n.id === edit.id)
        const { color, kind } = edit.draft
        goToTool(fresh, edit.leaveTo || { tool: edit.kind, whole: edit.draft.whole, part: edit.draft.part, style: color && kind ? { color, kind } : undefined })
        flash(message)
        return
      } else if (editedGroup) {
        if (edit.kind === 'group-paths') await saveGroupPaths(editedGroup, edit.draft.stretches)
        else await saveGroup(editedGroup, edit.draft)
        const fresh = (await refreshGroups())?.find((g) => g.id === edit.id)
        goToTool(fresh, edit.leaveTo || { tool: edit.kind, scope: edit.draft.scope })
        flash(edit.kind === 'group-paths' ? 'Stiene er lagret' : 'Gruppa er oppdatert')
        return
      } else if (edit.kind === 'group') {
        const id = await saveGroup(null, edit.draft)
        const fresh = (await refreshGroups())?.find((g) => g.id === id)
        selectGroup(id)
        goToTool(fresh, { tool: 'group-paths' })
        flash('Gruppa er opprettet – trykk på stiene den har ansvar for')
        return
      } else if (edit.kind === 'network') {
        const draft = { ...edit.draft, hub: edit.draft.hub || nearestArea(areas, edit.draft.points[0]) || '' }
        const id = await saveNetwork(null, draft)
        try {
          await addPath(id, edit.draft.points, snapM, { color: edit.draft.color, kind: edit.draft.kind })
        } catch (error) {
          // Don't leave an empty network behind when its first path couldn't be saved
          await deleteNetwork({ id }).catch(() => {})
          throw error
        }
        await refreshNetworks()
        selectNetwork(id)
        flash('Nytt stinettverk opprettet')
      }
      cancelEdit()
    } catch (error) {
      console.error('Saving failed:', error)
      setSaveError(`Kunne ikke lagre: ${errorMessage(error)}`)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true)
      return
    }
    setSaving(true)
    setSaveError(null)
    try {
      if (edit.kind === 'entry') {
        await deleteEntry(entries.find((e) => e.key === edit.id))
        if (worklogMode) setEntryId(null)
        else navigate(mode === 'ruter' ? { route: nav.route, variant: nav.variant } : { mode: 'finnes' })
        flash('Arbeidet er slettet')
        await refresh()
      } else if (edit.kind === 'area') {
        await deleteArea(areas.find((a) => a.id === edit.id))
        selectArea(null)
        flash('Området er slettet')
        await refresh()
      } else if (edit.kind === 'owner') {
        await deleteOwner(owners.find((o) => o.id === edit.id))
        selectOwner(null)
        flash('Eiendommen er slettet')
        await refreshOwners()
      } else if (edit.kind === 'route') {
        await deleteRoute(routes.find((r) => r.id === edit.id))
        navigate({ mode: 'ruter' })
        flash('Ruta er slettet')
        await refreshRoutes()
      } else if (ROUTE_LISTS[edit.kind]) {
        const isVariant = edit.kind === 'route-variant'
        if (isVariant) await deleteVariant({ id: edit.id })
        else await deleteAlternative(editedRoute, { id: edit.id })
        // The variant shown may be the one that went
        selectRoute(editedRoute.id)
        const fresh = (await refreshRoutes())?.find((r) => r.id === editedRoute.id)
        goToTool(fresh, { tool: ROUTE_LISTS[edit.kind] })
        flash(isVariant ? 'Varianten er slettet' : 'Strekningen er slettet')
        return
      } else if (edit.kind === 'network-part') {
        await removePart(editedNetwork, edit.draft.part, snapM)
        void refreshGroups()
        const fresh = (await refreshNetworks())?.find((n) => n.id === edit.id)
        goToTool(fresh, { tool: 'network-part' })
        flash('Stien er fjernet')
        return
      } else if (edit.kind === 'network') {
        await deleteNetwork(networks.find((n) => n.id === edit.id))
        navigate({ mode: 'stinettverk' })
        flash('Stinettverket er slettet')
        await Promise.all([refreshNetworks(), refreshGroups()])
      } else if (edit.kind === 'group') {
        await deleteGroup(editedGroup)
        navigate({ mode: 'vedlikehold' })
        flash('Gruppa er slettet')
        await refreshGroups()
      } else {
        await deleteParcel({ id: edit.id })
        const fresh = ownerWithParcels(await refreshOwners(), editedOwner.id)
        goToTool(fresh, { tool: 'owner-parcels' })
        flash('Teigen er slettet')
        return
      }
      cancelEdit()
    } catch (error) {
      console.error('Deleting failed:', error)
      setSaveError(`Kunne ikke slette: ${errorMessage(error)}`)
    } finally {
      setSaving(false)
    }
  }

  const placeName = edit?.kind === 'entry' ? 'punktet' : 'området'
  const drawing = edit && accumulatesPoints(edit)
  const drawGeom = drawing ? drawnGeomType(edit) : null
  const drawCount = drawing ? edit.draft.points.length : 0
  const blockedDeleteCount = edit?.kind === 'area' && edit.id ? entries.filter((e) => e.area === edit.id).length : 0

  const editorTexts = editedRoute ? routeTexts : editedOwner ? ownerTexts : editedGroup ? groupTexts : networkTexts

  const renderAside = () => {
    if (edit) {
      return editedOwner ? (
        <OwnerEditorForm
          key={edit.startedAt}
          edit={edit}
          owner={editedOwner}
          owners={owners}
          areas={areas}
          placing={placing}
          tried={tried}
          busy={saving}
          onLeave={leaveTool}
          onChange={updateDraft}
          onStartDraw={restartDrawing}
          onUndoPoint={undoPoint}
          onFinishDraw={finishDrawing}
        />
      ) : isOwnerEdit(edit) ? (
        <NewOwnerForm edit={edit} areas={areas} tried={tried} onCancel={cancelEdit} onChange={updateDraft} />
      ) : isGroupEdit(edit) ? (
        <GroupEditorForm
          edit={edit}
          group={editedGroup}
          groups={groups}
          tried={tried}
          saving={saving}
          onLeave={leaveTool}
          onCancel={cancelEdit}
          onChange={changeGroupDraft}
          onUndo={() => updateDraft(undoPaths(edit.draft))}
        />
      ) : isNetworkEdit(edit) ? (
        <NetworkEditForm
          edit={edit}
          network={networks.find((n) => n.id === edit.id)}
          areas={areas}
          snapM={snapM}
          onSnapM={changeSnapM}
          onRestartStretch={restartStretch}
          onLeave={leaveTool}
          saving={saving}
          placing={placing}
          tried={tried}
          onCancel={cancelEdit}
          onChange={updateDraft}
          onStartDraw={restartDrawing}
          onUndoPoint={undoPoint}
          onFinishDraw={finishDrawing}
        />
      ) : editedRoute ? (
        <RouteEditorForm
          key={edit.startedAt}
          edit={edit}
          route={editedRoute}
          areas={areas}
          entries={entries}
          placing={placing}
          tried={tried}
          busy={saving || uploading}
          onLeave={leaveTool}
          onMoveVariant={(id, step) => handleMoveVariant(editedRoute, id, step)}
          onChange={updateDraft}
          onStartDraw={restartDrawing}
          onUndoPoint={undoPoint}
          onFinishDraw={finishDrawing}
          onUploadingChange={setUploading}
        />
      ) : isRouteEdit(edit) ? (
        <RouteEditForm
          edit={edit}
          areas={areas}
          placing={placing}
          tried={tried}
          onCancel={cancelEdit}
          onChange={updateDraft}
          onStartDraw={restartDrawing}
          onUndoPoint={undoPoint}
          onFinishDraw={finishDrawing}
          onUploadingChange={setUploading}
        />
      ) : (
        <EditForm
          key={edit.startedAt}
          edit={edit}
          areas={areas}
          placing={placing}
          tried={tried}
          onCancel={cancelEdit}
          onChange={updateDraft}
          onTogglePlace={() => setPlacing((p) => !p)}
          onSetPlacing={setPlacing}
          onStartDraw={restartDrawing}
          onUndoPoint={undoPoint}
          onFinishDraw={finishDrawing}
          onUploadingChange={setUploading}
        />
      )
    }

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
          onEditOwner={() => openOwnerTool(owner, OWNER_TOOLS[0].kind)}
        />
      )
    }

    if (mode === 'stinettverk') {
      if (network) {
        return (
          <NetworkDetail
            network={network}
            areas={areas}
            onBack={() => navigate({ mode: 'stinettverk' })}
            onEdit={() => openNetworkTool(network, NETWORK_TOOLS[0].kind)}
          />
        )
      }
      return <NetworkList networks={networks} areas={areas} query={networkQuery} onQuery={setNetworkQuery} onSelect={selectNetwork} onNewNetwork={newNetwork} />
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
            onEditEntry={editEntry}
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
          showRedraw
        />
      )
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
            onEditEntry={editEntry}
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
            onEditRoute={() => openRouteTool(route, ROUTE_TOOLS[0].kind)}
          />
        )
      }
      return <RouteList routes={routes} areas={areas} entries={entries} difficulty={difficulty} onDifficulty={setDifficulty} query={routeQuery} onQuery={setRouteQuery} onSelect={selectRoute} onNewRoute={newRoute} />
    }

    if (mode === 'vedlikehold') {
      return group
        ? <GroupDetail group={group} networks={networks} onBack={() => navigate({ mode: 'vedlikehold' })} onEdit={() => openGroupTool(group, GROUP_TOOLS[0].kind)} />
        : <GroupList groups={groups} networks={networks} loading={groupsLoading} error={groupsError} query={groupQuery} onQuery={setGroupQuery} onSelect={selectGroup} onNewGroup={newGroup} />
    }

    if (mode === 'grunneiere') return <OwnerList owners={ownerViews} areas={areas} query={ownerQuery} onQuery={setOwnerQuery} onSelect={selectOwner} onNewOwner={newOwner} />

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
          onEditArea={editArea}
          onNewEntry={newEntry}
          onEditEntry={editEntry}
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
        onNewArea={newArea}
      />
    )
  }

  return (
    <div className={`wl-app wl-mode-${mode}`}>
      <SiteHeader badge="Adminmodus" modes={MODES} mode={worklogMode ? null : mode} onMode={changeMode}>
        {!isMobile && <span className="wl-mono wl-header-email">{userEmail}</span>}
        {worklogMode && <span className="wl-mono">Arbeidslogg</span>}
        <a href="/" className="wl-header-link">Se nettside</a>
        <button type="button" className="wl-btn small" onClick={onSignOut}>Logg ut</button>
      </SiteHeader>

      <div className="wl-body">
        <aside className="wl-aside" style={{ '--aside-w': `${sidebarWidth}px` }}>
          {!isMobile && (
            <div className={`wl-resize-handle ${resizing ? 'active' : ''}`} title="Dra for å gjøre feltet bredere eller smalere" role="separator" aria-orientation="vertical" onMouseDown={startResize} onTouchStart={startResize} />
          )}
          <div className="wl-scroll" ref={scrollRef}>
            {renderAside()}
            {(loading || ownersLoading) && <p className="wl-empty">Laster inn…</p>}
          </div>
          {edit && (
            editedOwner ? (
              <OwnerEditorFooter
                edit={edit}
                owner={editedOwner}
                tried={tried}
                saving={saving}
                confirmDelete={confirmDelete}
                saveError={saveError}
                onSave={handleSave}
                onDelete={handleDelete}
                onLeave={leaveTool}
              />
            ) : isOwnerEdit(edit) ? (
              <NewOwnerFooter edit={edit} tried={tried} saving={saving} saveError={saveError} onSave={handleSave} onCancel={cancelEdit} />
            ) : isGroupEdit(edit) ? (
              <GroupEditorFooter
                edit={edit}
                group={editedGroup}
                tried={tried}
                saving={saving}
                confirmDelete={confirmDelete}
                saveError={saveError}
                onSave={handleSave}
                onDelete={handleDelete}
                onCancel={cancelEdit}
                onLeave={leaveTool}
              />
            ) : isNetworkEdit(edit) ? (
              <NetworkEditFooter
                edit={edit}
                network={editedNetwork}
                onLeave={leaveTool}
                tried={tried}
                saving={saving}
                confirmDelete={confirmDelete}
                saveError={saveError}
                onSave={handleSave}
                onDelete={handleDelete}
                onCancel={cancelEdit}
              />
            ) : editedRoute ? (
              <RouteEditorFooter
                edit={edit}
                route={editedRoute}
                tried={tried}
                saving={saving}
                uploading={uploading}
                confirmDelete={confirmDelete}
                saveError={saveError}
                onSave={handleSave}
                onDelete={handleDelete}
                onLeave={leaveTool}
              />
            ) : isRouteEdit(edit) ? (
              <RouteEditFooter
                edit={edit}
                tried={tried}
                saving={saving}
                uploading={uploading}
                saveError={saveError}
                onSave={handleSave}
                onCancel={cancelEdit}
              />
            ) : (
              <EditFooter
                edit={edit}
                tried={tried}
                saving={saving}
                uploading={uploading}
                confirmDelete={confirmDelete}
                blockedDeleteCount={blockedDeleteCount}
                saveError={saveError}
                onSave={handleSave}
                onDelete={handleDelete}
                onDuplicate={duplicateEntry}
                onCancel={cancelEdit}
              />
            )
          )}
        </aside>

        <WorklogMap
          mode={mode}
          areas={areas}
          entries={mode === 'finnes' ? infoEntries : entries}
          parcels={parcels}
          owners={ownerViews}
          routes={mode === 'ruter' ? shownRoutes : routes}
          networks={networks}
          groups={groups}
          layers={layers}
          areaId={areaId}
          entryId={worklogMode ? entryId : nav.point}
          ownerId={ownerId}
          routeId={nav.route}
          variantId={nav.variant}
          networkId={nav.network}
          groupId={nav.group}
          filter={filter}
          edit={edit}
          drawGeom={drawGeom}
          placing={placing}
          version={version}
          isMobile={isMobile}
          geo={geo}
          onAreaClick={selectArea}
          onEntryClick={worklogMode ? toggleEntry : clickPoint}
          onBackgroundClick={closeTop}
          onOwnerClick={worklogMode ? selectOwner : clickOwner}
          onRouteClick={clickRoute}
          onAlternativeClick={handleAlternativeClick}
          onNetworkClick={clickNetwork}
          onPartClick={handlePartClick}
          onParcelClick={handleParcelClick}
          onGroupPathClick={handleGroupPathClick}
          onNetworkVertexMove={handleNetworkVertexMove}
          onNetworkVertexInsert={handleNetworkVertexInsert}
          onPlace={handlePlace}
          onDraftMove={handleDraftMove}
          onDraftVertexMove={handleDraftVertexMove}
          onInsertVertex={handleInsertVertex}
          onCloseShape={handleCloseShape}
        >
          {isMobile ? (
            <MapFilterMenu
              areas={areas}
              areaValue={infoAreas}
              onAreaChange={setInfoAreas}
              showAreas={mode === 'finnes' && !edit}
              layers={layers}
              usedTypes={usedTypes}
              onToggle={toggleLayer}
              onToggleKind={toggleKind}
              onShowAllKinds={showAllKinds}
              keys={LAYER_KEYS[mode]}
              hasOwners={owners.length > 0}
              mode={mode}
              routeOpen={mode === 'ruter' && Boolean(nav.route)}
              groups={groups}
            />
          ) : (
            <>
              <div className="wl-map-overlay-left">
                <MapLegend isMobile={isMobile} usedTypes={usedTypes} layers={layers} hasOwners={owners.length > 0} mode={mode} routeOpen={mode === 'ruter' && Boolean(nav.route)} groups={groups} />
              </div>
              <MapLayerChips layers={layers} usedTypes={usedTypes} onToggle={toggleLayer} onToggleKind={toggleKind} onShowAllKinds={showAllKinds} keys={LAYER_KEYS[mode]} />
              {mode === 'finnes' && !edit && <MapAreaFilter areas={areas} value={infoAreas} onChange={setInfoAreas} />}
            </>
          )}

          {!edit && (
            <div className="wl-map-actions">
              {(mode === 'finnes' || worklogMode) && <button type="button" className="wl-map-btn dark" onClick={newEntry}>+ Nytt punkt</button>}
              {mode === 'ruter' && <button type="button" className="wl-map-btn" onClick={newRoute}>+ Ny turrute</button>}
              {mode === 'stinettverk' && <button type="button" className="wl-map-btn" onClick={newNetwork}>+ Nytt stinettverk</button>}
              {mode === 'vedlikehold' && !groupsError && <button type="button" className="wl-map-btn" onClick={newGroup}>+ Ny gruppe</button>}
              {worklogMode && <button type="button" className="wl-map-btn" onClick={newArea}>+ Nytt område</button>}
              {(worklogMode || mode === 'grunneiere') && <button type="button" className="wl-map-btn" onClick={newOwner}>+ Ny eiendom</button>}
            </div>
          )}

          {drawing ? (
            <div className={`wl-place-banner ${placing ? 'active' : ''}`}>
              <span>{placing && edit.kind === 'network-path' && drawCount === 0
                ? 'Trykk på en sti i nettverket for å starte'
                : placing && edit.kind === 'route-alternative' && drawCount === 0
                ? 'Trykk på ruta der den skal starte'
                : placing && drawCount === 0
                ? 'Klikk i kartet for å starte'
                : placing
                ? `${drawCount} ${drawCount === 1 ? 'punkt' : 'punkter'} · klikk i kartet for å legge til${drawGeom === 'poly' && drawCount >= GEOM_MIN.poly ? ', eller klikk første punkt for å lukke' : ''}`
                : editedRoute && !unsavedEdit ? 'Dra punktene for å endre linja'
                : editedOwner && !unsavedEdit ? 'Dra punktene for å endre grensen'
                : drawCount ? `${drawCount} punkter plassert · husk å lagre` : 'Ikke tegnet'}</span>
              {placing && drawCount > 0 && <button type="button" onClick={undoPoint}>Angre siste</button>}
              {placing && drawCount >= GEOM_MIN[drawGeom] && <button type="button" onClick={finishDrawing}>Fullfør</button>}
              {!placing && <button type="button" onClick={restartDrawing}>{drawCount ? 'Tegn på nytt' : 'Tegn i kartet'}</button>}
            </div>
          ) : edit?.kind === 'group-paths' ? (
            <div className="wl-place-banner active">
              <span>{edit.draft.scope === 'network' ? 'Trykk på et stinettverk'
                : edit.draft.scope === 'part' ? 'Trykk på stiene gruppa har ansvar for'
                : edit.draft.from ? 'Trykk der strekningen slutter' : 'Trykk der strekningen starter'}</span>
              {(edit.draft.from || edit.draft.history.length > 0) && <button type="button" onClick={() => updateDraft(undoPaths(edit.draft))}>Angre siste</button>}
            </div>
          ) : edit?.kind === 'network-shape' ? (
            <div className="wl-place-banner active">
              <span>Dra punktene for å flytte linjene</span>
            </div>
          ) : edit?.kind === 'network-part' ? (
            <div className="wl-place-banner active">
              <span>{edit.draft.part == null ? 'Trykk på en sti' : 'Sti valgt · trykk på en annen for å bytte'}</span>
            </div>
          ) : edit && picksStretch(edit) ? (
            <div className={`wl-place-banner ${placing ? 'active' : ''}`}>
              <span>{!edit.draft.from ? 'Trykk der strekningen starter' : !edit.draft.to ? 'Trykk der strekningen slutter' : 'Strekning valgt'}</span>
              {!placing && <button type="button" onClick={restartStretch}>Velg på nytt</button>}
            </div>
          ) : edit?.kind === 'network-remove' ? (
            <div className="wl-place-banner active">
              <span>{edit.draft.part == null ? 'Trykk på biten du vil fjerne' : 'Trykk på en annen bit for å velge den i stedet'}</span>
            </div>
          ) : edit?.kind === 'route-ends' && placing ? (
            <div className="wl-place-banner active">
              <span>{edit.draft.start ? 'Ny start valgt · trykk et annet sted for å flytte den' : 'Trykk på ruta der den skal starte'}</span>
            </div>
          ) : edit?.kind === 'route-alternatives' && editedRoute?.alternatives.length ? (
            <div className="wl-place-banner active">
              <span>Trykk på en avstikker eller omvei for å endre den</span>
            </div>
          ) : edit?.kind === 'owner-parcels' && editedOwner?.parcels.length ? (
            <div className="wl-place-banner active">
              <span>Trykk på en teig for å endre den</span>
            </div>
          ) : edit && !isOwnerEdit(edit) && !isNetworkEdit(edit) && !isRouteEdit(edit) && !isGroupEdit(edit) && (
            <div className={`wl-place-banner ${placing ? 'active' : ''}`}>
              <span>{placing ? `Klikk i kartet for å plassere ${placeName}` : `Dra markøren for å justere ${placeName}`}</span>
              <button type="button" onClick={() => setPlacing((p) => !p)}>{placing ? 'Avbryt' : 'Plasser på nytt'}</button>
            </div>
          )}

          {toast && <div className="wl-toast">✓ {toast}</div>}
        </WorklogMap>
      </div>

      {edit?.leaveTo && (
        <UnsavedDialog
          text={editorTexts.UNSAVED[edit.kind]}
          saveLabel={editorTexts.SAVE_LABELS[edit.kind]}
          missing={editedRoute ? missingRouteEditFields(edit, editedRoute) : editedOwner ? missingOwnerEditFields(edit) : editedGroup ? missingGroupFields(edit) : missingNetworkFields(edit)}
          cancelling={Boolean(edit.leaveTo.cancel)}
          saving={saving}
          saveError={saveError}
          onSave={handleSave}
          onStay={() => setEdit((prev) => prev && { ...prev, leaveTo: null })}
          onDiscard={() => goToTool(edited, edit.leaveTo)}
        />
      )}
    </div>
  )
}
