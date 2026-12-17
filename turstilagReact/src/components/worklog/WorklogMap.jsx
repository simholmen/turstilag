import L from 'leaflet'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AttributionControl, MapContainer, TileLayer, useMap, useMapEvent } from 'react-leaflet'
import pinIcon from 'lucide-static/icons/map-pin.svg?raw'
import { TYPES, pointIcon } from '../../models/worklog'
import { directionArrows, restartRoute } from '../../models/routeLine'
import { DIFFICULTY, routeEnds, routeVariant, stretchStyle, variantForAlternative } from '../../models/routes'
import { OWNER_ICON, parcelLabel } from '../../models/owners'
import { LINE_COLORS, LINE_LAYER_ORDER, TRAIL_COLOR, lineLayers, lineScale, networkPath, picksStretch, restyledPart } from '../../models/networks'
import { maintenanceLayers } from '../../models/maintenance'
import { snapLineToStretches } from '../../models/geometry'
import { clusterPoints, placeLabels } from '../../models/declutter'
import { useGeolocation } from '../../hooks/useGeolocation'
import { useFullscreen } from '../../hooks/useFullscreen'
import { UserLocationMarker } from '../UserLocation'
import { BASE_LAYERS } from './baseLayers'
import MapControls from './MapControls'

const CENTER = [58.772, 5.855]
const PIN = pinIcon.slice(pinIcon.indexOf('<svg'))
const LAYER_KEY = 'arbeidslogg-bakgrunnskart'

// The chosen background map is a per-browser preference; storage can be unavailable (e.g. in iframes)
const readLayer = () => {
  try {
    const saved = localStorage.getItem(LAYER_KEY)
    return BASE_LAYERS.some((l) => l.id === saved) ? saved : BASE_LAYERS[0].id
  } catch {
    return BASE_LAYERS[0].id
  }
}

const round = (n) => Number(n.toFixed(5))
const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

const areaHtml = (name, count, small, faded) => `
  <div class="wl-area-pin ${small ? 'small' : ''}" style="opacity:${faded ? 0.7 : 1}">
    <span class="wl-area-pin-count">${count}</span>${escapeHtml(name)}
  </div>`

const draftAreaHtml = (name) => `
  <div class="wl-area-pin draft">
    <span class="wl-area-pin-count"><span class="wl-ico">${PIN}</span></span>${escapeHtml(name || 'Nytt område')}
  </div>`

const entryHtml = ({ type, subtypes }, size, selected, draft) => {
  const t = TYPES[type] || { color: '#5b6259' }
  const ring = draft
    ? '0 0 0 3px #fff,0 0 0 6px #1b2620,0 3px 8px rgba(0,0,0,.4)'
    : `0 0 0 ${selected ? 3 : 2}px #fff,0 0 0 ${selected ? 7 : 2}px ${t.color}55,0 2px 5px rgba(0,0,0,.35)`
  const icon = Math.round(size * 0.56)
  return `
    <div class="wl-entry-pin ${draft ? 'draft' : ''}" style="width:${size}px;height:${size}px;background:${t.color};box-shadow:${ring}">
      <span class="wl-ico" style="width:${icon}px;height:${icon}px">${type ? pointIcon(type, subtypes) : PIN}</span>
    </div>`
}

// "Sign symbol" markers for Hva finnes / Turruter: rounded squares in the kind colour
const squareHtml = ({ type, subtypes }, size, selected, faded) => {
  const t = TYPES[type] || TYPES.annet
  const ring = selected ? `0 0 0 3px ${t.color}55,0 3px 8px rgba(0,0,0,.4)` : '0 2px 5px rgba(0,0,0,.35)'
  const icon = Math.round(size * 0.64)
  return `
    <div class="wl-square-pin" style="width:${size}px;height:${size}px;border-radius:${Math.round(size / 4)}px;background:${t.color};box-shadow:${ring};opacity:${faded ? 0.55 : 1}">
      <span class="wl-ico" style="width:${icon}px;height:${icon}px">${pointIcon(type, subtypes)}</span>
    </div>`
}

// Parcel label: the eiendom symbol in the owner's colour, then their name
// A named teig shows its own name first, the eiendom's (often a person's) after it in smaller type
const ownerLabelHtml = (name, color, hi, faded, parcelName) => `
  <div class="wl-owner-pin ${hi ? 'hi' : ''}" style="opacity:${!hi && faded ? 0.7 : 1}">
    <span class="wl-owner-swatch ${hi ? 'hi' : ''}" style="background:${color}"><span class="wl-ico">${OWNER_ICON}</span></span>${parcelName
      ? `${escapeHtml(parcelName)}<span class="wl-owner-pin-sub">${escapeHtml(name)}</span>`
      : escapeHtml(name)}
  </div>`

// Points too close together to tell apart: how many, in the kind's colour when they are all the same
const clusterHtml = (entries, size) => {
  const type = entries.every((e) => e.type === entries[0].type) ? TYPES[entries[0].type] : null
  return `<div class="wl-cluster-pin" style="width:${size}px;height:${size}px;${type ? `background:${type.color}` : ''}">${entries.length}</div>`
}

// The other points while one is open: small, but still there to tap
const dotHtml = (type) => `<div class="wl-dot-pin"><span style="background:${(TYPES[type] || TYPES.annet).color}"></span></div>`

const CLUSTER_RADIUS = 38
// From this zoom every point is drawn by itself; opening a point zooms to it
const CLUSTER_UNTIL_ZOOM = 16
const DOT_HIT_SIZE = 24

// The size of an eiendom label, close enough to tell whether there is room for it
const LABEL_HEIGHT = 26
const labelWidth = (name, parcelName) => 36 + 6.2 * (name.length + (parcelName ? parcelName.length + 1 : 0))

const vertexHtml = (i) => `<div class="wl-vertex-pin">${i + 1}</div>`
const midpointHtml = () => '<div class="wl-midpoint-pin"></div>'

const routeEndHtml = (label) => `<div class="wl-route-end">${label}</div>`
const arrowHtml = (deg, color) => `<svg class="wl-route-arrow" width="26" height="26" viewBox="0 0 20 20" style="transform:rotate(${deg}deg)"><path d="M10 2.5 16.5 16 10 12.5 3.5 16z" fill="#fff" stroke="${color}" stroke-width="2.4" stroke-linejoin="round"/></svg>`

const areaIcon = (html) => L.divIcon({ className: 'wl-divicon', html, iconSize: [0, 0] })
const entryIcon = (html, size) => L.divIcon({ className: 'wl-divicon', html, iconSize: [size, size], iconAnchor: [size / 2, size / 2] })
const vertexIcon = (html) => L.divIcon({ className: 'wl-divicon', html, iconSize: [22, 22], iconAnchor: [11, 11] })
const midpointIcon = () => L.divIcon({ className: 'wl-divicon', html: midpointHtml(), iconSize: [14, 14], iconAnchor: [7, 7] })
const netVertexIcon = () => L.divIcon({ className: 'wl-divicon', html: '<div class="wl-net-vertex"></div>', iconSize: [14, 14], iconAnchor: [7, 7] })

// Linear entries drawn over route lines, as the stack of styles from stretchStyle. Every layer takes
// the click, so the wide casing is part of the target.
const addStretch = (group, entry, { interactive, onClick, faded, detailed }) => {
  const opacity = faded ? 0.5 : 1
  stretchStyle(entry.type, entry.subtypes, detailed).forEach((style) => {
    const line = L.polyline(entry.latLngs, { lineCap: 'butt', ...style, opacity, interactive })
    if (interactive) line.on('click', onClick)
    line.addTo(group)
  })
}

const addArea = (group, entry, { interactive, onClick, faded }) => {
  const color = (TYPES[entry.type] || TYPES.annet).color
  const poly = L.polygon(entry.latLngs, { color, weight: 2, opacity: faded ? 0.5 : 0.9, fillColor: color, fillOpacity: faded ? 0.08 : 0.2, interactive })
  if (interactive) poly.on('click', onClick)
  poly.addTo(group)
}

const addGeometry = (group, entry, options) => {
  if (entry.geomType === 'line' && entry.latLngs.length >= 2) addStretch(group, entry, options)
  if (entry.geomType === 'poly' && entry.latLngs.length >= 3) addArea(group, entry, options)
}

function Markers({
  mode, areas, entries, parcels, owners, routes, networks, groups, layers, areaId, entryId, ownerId, routeId, variantId, networkId, groupId, filter, edit, drawGeom, placing,
  onAreaClick, onEntryClick, onBackgroundClick, onOwnerClick, onRouteClick, onAlternativeClick, onNetworkClick, onPartClick, onParcelClick, onGroupPathClick, onNetworkVertexMove, onNetworkVertexInsert,
  onPlace, onDraftMove, onDraftVertexMove, onInsertVertex, onCloseShape,
}) {
  const map = useMap()
  const groupRef = useRef(null)
  // The stinettverk lines drawn, each with what it needs to be restyled when the zoom changes
  const styledLinesRef = useRef([])
  // What depends on how much room there is, drawn again when the zoom changes
  const zoomedGroupRef = useRef(null)
  const drawZoomedRef = useRef(null)

  useEffect(() => {
    const group = L.layerGroup().addTo(map)
    const zoomedGroup = L.layerGroup().addTo(map)
    groupRef.current = group
    zoomedGroupRef.current = zoomedGroup
    return () => {
      group.remove()
      zoomedGroup.remove()
    }
  }, [map])

  useMapEvent('click', (event) => {
    if (placing) {
      const beside = map.containerPointToLatLng(event.containerPoint.add([1, 0]))
      onPlace([round(event.latlng.lat), round(event.latlng.lng)], map.distance(event.latlng, beside))
    // A click on a line or an area reaches the map too
    } else if (!edit && !event.originalEvent.target.closest?.('.leaflet-interactive')) onBackgroundClick?.()
  })

  // Lines are sized to the zoom; restyle them in place rather than redraw the map
  useMapEvent('zoomend', () => {
    const scale = lineScale(map.getZoom())
    styledLinesRef.current.forEach(({ polyline, style }) => polyline.setStyle(style(scale)))
    drawZoomedRef.current?.()
  })

  useEffect(() => {
    map.getContainer().style.cursor = placing ? 'crosshair' : ''
  }, [map, placing])

  useEffect(() => {
    const group = groupRef.current
    if (!group) return
    group.clearLayers()
    styledLinesRef.current = []
    const zoomScale = lineScale(map.getZoom())
    // A stinettverk line whose style follows the zoom: `style` gives it for a scale
    const addStyledLine = (line, style, options = {}) => {
      const polyline = L.polyline(line, { ...style(zoomScale), ...options })
      styledLinesRef.current.push({ polyline, style })
      return polyline.addTo(group)
    }

    const interactive = !edit
    const draft = edit?.draft
    const onDragEnd = (marker) => marker.on('dragend', () => {
      const p = marker.getLatLng()
      onDraftMove([round(p.lat), round(p.lng)])
    })

    const selectedArea = areas.find((a) => a.id === areaId)
    if (selectedArea?.polygon && !edit) {
      L.geoJSON(selectedArea.polygon, {
        interactive: false,
        style: { color: '#1b2620', weight: 2, opacity: 0.45, dashArray: '5 5', fillColor: '#2f5d3a', fillOpacity: 0.05 },
      }).addTo(group)
    }

    // In Turruter an opened eiendom or point is shown alone with the route: the other points, stretches and
    // eiendommer are left out whatever the layers say, and the opened one is drawn even if its layer is off
    const focusing = mode === 'ruter' && !edit
    const focusOwnerId = focusing ? ownerId : null
    const focusEntry = focusing && !ownerId ? entries.find((e) => e.key === entryId) : null
    const focused = Boolean(focusOwnerId || focusEntry)

    // In Hva finnes and Eiendommer, where everything can be on at once, names and points give way to each other
    const calm = mode === 'finnes' || mode === 'grunneiere'
    const ownerLabels = []
    // The eiendom open in its editor is drawn whatever the layers say, each teig with its own name
    const editedOwnerId = edit?.kind === 'parcel' ? edit.draft.inOwnerId : edit?.kind?.startsWith('owner') ? edit.id : null

    if (focused ? focusOwnerId : layers.owners || editedOwnerId) {
      const editingParcelId = edit?.kind === 'parcel' ? edit.id : null
      parcels.forEach((parcel) => {
        if (parcel.id === editingParcelId) return
        if (focusOwnerId && parcel.ownerId !== focusOwnerId) return
        const edited = parcel.ownerId === editedOwnerId
        if (editedOwnerId && !edited && !layers.owners) return
        const saved = owners.find((o) => o.id === parcel.ownerId)
        if (!saved || !parcel.latLngRings.length) return
        // A new colour shows while it is being picked
        const owner = edited && edit.draft.color ? { ...saved, color: edit.draft.color } : saved
        const hi = edited || (!edit && ownerId === owner.id)
        const faded = !hi && Boolean(ownerId || edit)
        // In Eiendommer the others are only dimmed a little beside the chosen one
        const dimmed = faded && !edit && mode === 'grunneiere'
        const label = edited ? [parcelLabel(parcel), ''] : [owner.name, parcel.name]
        const opens = edited && edit.kind === 'owner-parcels'
        const clickable = interactive || opens
        const onClick = () => (opens ? onParcelClick?.(parcel.id) : onOwnerClick(owner.id))
        const poly = L.polygon(parcel.latLngRings, {
          color: owner.color,
          weight: hi ? 3 : 2,
          opacity: dimmed ? 0.75 : faded ? 0.55 : 0.95,
          fillColor: owner.color,
          fillOpacity: hi ? 0.3 : dimmed ? 0.12 : faded ? 0.08 : 0.18,
          interactive: clickable,
        })
        if (clickable) poly.on('click', onClick)
        poly.addTo(group)

        if (calm) {
          if (parcel.center && (hi || !(ownerId || editedOwnerId))) ownerLabels.push({ parcel, owner, label, edited, hi, faded, clickable, onClick, bounds: poly.getBounds() })
          // For the teiger there is no room to name
          if (interactive) poly.bindTooltip(escapeHtml(parcel.name || owner.name), { sticky: true, className: 'wl-owner-tip' })
        } else if (parcel.center) {
          const marker = L.marker(parcel.center, { icon: areaIcon(ownerLabelHtml(label[0], owner.color, hi, faded, label[1])), zIndexOffset: hi ? 1500 : 800, interactive: clickable })
          if (clickable) marker.on('click', onClick)
          marker.addTo(group)
        }
      })
    }

    const worklogMode = mode === 'arbeidslogg'
    // Sign-symbol modes: the kinds toggled on in the map chips, plus in Turruter whatever lies along
    // the selected route (Hva finnes passes entries already filtered by its sidebar too)
    const route = mode === 'ruter' && routes.find((r) => r.id === routeId)
    const along = route ? new Set(routeVariant(route, variantId).features.map((f) => f.key)) : null
    const shown = worklogMode ? [] : focused ? [focusEntry].filter(Boolean) : entries.filter((e) => layers.kinds.includes(e.type) || along?.has(e.key))

    // Non-point features first so they sit beneath the route lines
    shown.forEach((entry) => {
      if (edit?.kind === 'entry' && edit.id === entry.key) return
      if (entry.geomType === 'poly') addGeometry(group, entry, { interactive, onClick: () => onEntryClick(entry.key), faded: Boolean(edit) })
    })

    // The stinettverk beneath the routes: each stretch in its colour and line type on a white casing,
    // with no markers at its ends or junctions. While picking a bit to remove, that network is drawn
    // part by part instead, each taking the click, the chosen one in red.
    const editedNetworkId = edit?.kind?.startsWith('network') ? edit.id : null
    const removing = edit?.kind === 'network-remove' && edit.draft.whole
    // "Flytt punkter" makes its lines draggable
    const shaping = edit?.kind === 'network-shape'
    const restyled = (s) => ({ ...s, color: edit.draft.color || s.color, kind: edit.draft.kind || s.kind })
    if (layers.trails || edit?.kind?.startsWith('network')) {
      networks.forEach((n) => {
        const own = editedNetworkId === n.id
        const selected = own || (!edit && networkId === n.id)
        const faded = edit ? !own : Boolean(networkId) && !selected
        const casingOf = (line, clickable) => L.polyline(line, { color: '#fff', weight: selected ? 9 : 7, opacity: faded ? 0.5 : 0.9, interactive: clickable })
        if (own && removing) {
          n.parts.forEach((part, i) => {
            const picked = edit.draft.part === i
            const onClick = () => onPartClick?.(i)
            const casing = casingOf(part, true).on('click', onClick)
            const line = L.polyline(part, { color: picked ? '#c8242b' : TRAIL_COLOR, weight: picked ? 6 : 4, interactive: true }).on('click', onClick)
            casing.addTo(group)
            line.addTo(group)
          })
        } else {
          // While its lines are being dragged or all of it restyled, the network is drawn from the draft
          const segments = own && shaping ? edit.draft.segments : own && edit.kind === 'network-style' && edit.draft.whole ? n.segments.map(restyled) : n.segments
          // Layer by layer across the whole network, so no track or edge covers a neighbouring stretch's line
          const onClick = () => onNetworkClick?.(n.id)
          LINE_LAYER_ORDER.forEach((layer) => segments.forEach((s) => {
            const style = (scale) => {
              const layerStyle = lineLayers(s.kind, LINE_COLORS[s.color].color, selected ? 1.5 : 0, scale)[layer]
              return { ...layerStyle, opacity: layerStyle.opacity * (faded ? 0.45 : 1) }
            }
            const polyline = addStyledLine(s.line, style, { interactive })
            if (interactive) polyline.on('click', onClick)
          }))
          // In admin the paths of the open network can be clicked one by one, with a wide invisible line
          // over each to hit
          if (onPartClick && selected && (!edit || edit.kind === 'network-part')) {
            n.parts.forEach((part, i) => {
              L.polyline(part, { color: '#000', weight: 22, opacity: 0, interactive: true }).on('click', () => onPartClick(i)).addTo(group)
            })
          }
        }
      })
    }

    // Vedlikeholdsansvar: every path in one grey, and over it each group's in the group's colour. The group
    // open or being edited stands out, as drawn so far, with the others dimmed.
    if (mode === 'vedlikehold') {
      const pathDraft = edit?.kind === 'group-paths' ? edit.draft : null
      const focusId = edit ? edit.id : groupId
      const addPaths = (lines, color, { open = false, dim = false } = {}) => LINE_LAYER_ORDER.forEach((layer) => lines.forEach((line) => {
        addStyledLine(line, (scale) => {
          const style = maintenanceLayers(color, open, scale)[layer]
          return { ...style, opacity: style.opacity * (dim ? 0.4 : 1) }
        }, { interactive: false })
      }))
      addPaths(networks.flatMap((n) => n.parts), null, { dim: Boolean(focusId) && !pathDraft })
      const shownGroups = groups.map((g) => (g.id !== focusId ? g
        : { ...g, color: draft?.color || g.color, stretches: pathDraft?.stretches || g.stretches }))
      const drawGroup = (g, open) => addPaths(g.stretches.map((s) => s.line), g.color, { open, dim: Boolean(focusId) && !open })
      shownGroups.filter((g) => g.id !== focusId).forEach((g) => drawGroup(g, false))
      const focus = shownGroups.find((g) => g.id === focusId)
      if (focus) drawGroup(focus, true)

      if (pathDraft?.from) {
        L.circleMarker(pathDraft.from.ll, { radius: 8, color: '#1b2620', weight: 3, fillColor: '#ffd84a', fillOpacity: 1, interactive: false }).addTo(group)
      }
      // Wide invisible lines to tap: the paths, and above them each group's, which says whose they are
      const addTapLine = (line, onClick, name) => {
        const hit = L.polyline(line, { color: '#000', weight: 24, opacity: 0, interactive: true }).on('click', onClick).addTo(group)
        if (name) hit.bindTooltip(escapeHtml(name), { sticky: true, className: 'wl-owner-tip' })
      }
      if (interactive || (pathDraft && !placing)) {
        networks.forEach((n) => n.parts.forEach((part, i) => addTapLine(part, () => onGroupPathClick?.(n.id, i))))
      }
      if (interactive) {
        groups.forEach((g) => g.stretches.forEach((s) => addTapLine(s.line, () => onGroupPathClick?.(s.networkId, null, g.id), g.name)))
      }
    }

    // The path clicked in the map, in the style it is being given
    const clickedIn = edit?.kind === 'network-part' ? networks.find((n) => n.id === edit.id) : null
    const clickedPart = clickedIn?.parts[edit.draft.part]
    if (clickedPart) {
      const pieces = restyledPart(clickedIn, clickedPart, edit.draft)
      L.polyline(clickedPart, { color: '#ffd84a', weight: 16, opacity: 0.9, interactive: false }).addTo(group)
      LINE_LAYER_ORDER.forEach((layer) => pieces.forEach((s) => addStyledLine(s.line, (scale) => lineLayers(s.kind, LINE_COLORS[s.color].color, 1, scale)[layer], { interactive: false })))
    }

    // The stretch being marked, from its first click to its second, along the network: in its new style, or
    // in red when it is to be removed
    if (edit && picksStretch(edit)) {
      const target = networks.find((n) => n.id === edit.id)
      const { from, to, color, kind } = edit.draft
      const path = target && from && to ? networkPath(target.parts, from, to) : null
      if (path && edit.kind === 'network-remove') {
        L.polyline(path, { color: '#ffd84a', weight: 18, interactive: false }).addTo(group)
        L.polyline(path, { color: '#c8242b', weight: 8, interactive: false }).addTo(group)
      } else if (path) {
        L.polyline(path, { color: '#ffd84a', weight: 14, opacity: 0.85, interactive: false }).addTo(group)
        LINE_LAYER_ORDER.forEach((layer) => addStyledLine(path, (scale) => lineLayers(kind, LINE_COLORS[color]?.color || TRAIL_COLOR, 1, scale)[layer], { interactive: false }))
      }
      ;[from, to].filter(Boolean).forEach((ll) => {
        L.circleMarker(ll, { radius: 7, color: '#1b2620', weight: 3, fillColor: '#ffd84a', fillOpacity: 1, interactive: false }).addTo(group)
      })
    }

    // Every vertex of the network being reshaped is a handle — one per coordinate, so dragging a junction
    // or a change of style moves all the stretches that meet there — plus a midpoint on each stretch
    // for adding a vertex
    if (shaping) {
      const vertices = new Map()
      edit.draft.segments.forEach((s) => s.line.forEach((ll) => vertices.set(`${ll[0]},${ll[1]}`, ll)))
      vertices.forEach((ll) => {
        const marker = L.marker(ll, { icon: netVertexIcon(), draggable: true, zIndexOffset: 3000 })
        marker.on('dragend', () => {
          const p = marker.getLatLng()
          onNetworkVertexMove(ll, [round(p.lat), round(p.lng)])
        })
        marker.addTo(group)
      })
      edit.draft.segments.forEach(({ line: part }, i) => {
        for (let j = 1; j < part.length; j += 1) {
          const mid = [(part[j - 1][0] + part[j][0]) / 2, (part[j - 1][1] + part[j][1]) / 2]
          const marker = L.marker(mid, { icon: midpointIcon(), draggable: true, zIndexOffset: 2800 })
          marker.on('dragend', () => {
            const p = marker.getLatLng()
            onNetworkVertexInsert(i, j, [round(p.lat), round(p.lng)])
          })
          marker.addTo(group)
        }
      })
    }

    if (layers.routes) {
      const entryByKey = new Map(entries.map((e) => [e.key, e]))
      // A thin line in the route's colour, dashed, with a wide invisible line over it to tap: the ways
      // the selected route can be walked other than the chosen one
      const addOtherWay = (latLngs, color, onClick) => {
        L.polyline(latLngs, { color: '#fff', weight: 6, opacity: 0.9, interactive: false }).addTo(group)
        L.polyline(latLngs, { color, weight: 3, dashArray: '6 6', opacity: 0.9, interactive: false }).addTo(group)
        if (interactive) L.polyline(latLngs, { color, weight: 22, opacity: 0, interactive }).on('click', onClick).addTo(group)
      }
      // While anything but the line of a route is edited, only that route shows: as drawn, its stretches
      // dashed, and for a variant the line it makes on top. While its line is, the other routes stay,
      // faded, to trace by.
      const subEdit = edit?.kind?.startsWith('route') && edit.kind !== 'route-line' && edit.draft.routeId ? edit : null
      const addStretchLine = (latLngs, color, weight) => {
        L.polyline(latLngs, { color: '#fff', weight: 6, opacity: 0.9, interactive: false }).addTo(group)
        L.polyline(latLngs, { color, weight, dashArray: '6 6', opacity: 0.9, interactive: false }).addTo(group)
      }
      routes.forEach((wholeRoute) => {
        if (subEdit) {
          if (wholeRoute.id !== subEdit.draft.routeId || wholeRoute.latLngs.length < 2) return
          const color = DIFFICULTY[wholeRoute.difficulty].color
          L.polyline(wholeRoute.latLngs, { color: '#fff', weight: 8, opacity: 0.8, interactive: false }).addTo(group)
          L.polyline(wholeRoute.latLngs, { color, weight: 4, opacity: 0.7, interactive: false }).addTo(group)
          wholeRoute.alternatives.forEach((alt) => {
            if (alt.latLngs.length < 2 || (subEdit.kind === 'route-alternative' && alt.id === subEdit.id)) return
            const on = subEdit.kind === 'route-variant' && subEdit.draft.alternativeIds.includes(alt.id)
            addStretchLine(alt.latLngs, color, on ? 4 : 3)
            if (subEdit.kind === 'route-alternatives') {
              L.polyline(alt.latLngs, { color, weight: 22, opacity: 0, interactive: true }).on('click', () => onAlternativeClick?.(alt.id)).addTo(group)
            }
          })
          if (subEdit.kind === 'route-ends') {
            const { latLngs } = restartRoute(wholeRoute, subEdit.draft)
            L.polyline(latLngs, { color: '#fff', weight: 11, interactive: false }).addTo(group)
            L.polyline(latLngs, { color, weight: 6, interactive: false }).addTo(group)
            directionArrows(latLngs).forEach(({ ll, deg }) => {
              L.marker(ll, { icon: entryIcon(arrowHtml(deg, color), 26), zIndexOffset: 1000, interactive: false }).addTo(group)
            })
            routeEnds({ latLngs, shape: wholeRoute.shape }).forEach(({ ll, label }) => {
              L.marker(ll, { icon: areaIcon(routeEndHtml(label)), zIndexOffset: 1200, interactive: false }).addTo(group)
            })
          }
          const preview = subEdit.kind === 'route-variant' && subEdit.draft.alternativeIds.length ? subEdit.draft.preview?.latLngs : null
          if (preview?.length >= 2) {
            const previewColor = DIFFICULTY[subEdit.draft.difficulty || wholeRoute.difficulty].color
            L.polyline(preview, { color: '#fff', weight: 11, interactive: false }).addTo(group)
            L.polyline(preview, { color: previewColor, weight: 6, interactive: false }).addTo(group)
          }
          return
        }
        if (edit?.kind === 'route-line' && edit.id === wholeRoute.id) {
          wholeRoute.alternatives.filter((alt) => alt.latLngs.length >= 2).forEach((alt) => addStretchLine(alt.latLngs, edit.draft.color, 3))
          return
        }
        const selected = routeId === wholeRoute.id
        // With a route selected the others are hidden, not faded: a faded line drawn later would sit
        // on top of the selected one where they share a path. While editing they stay, faded, to trace by.
        if (routeId && !selected && !edit) return
        // The selected route is drawn as its chosen variant walks it, the others as Standard
        const route = selected ? routeVariant(wholeRoute, variantId) : wholeRoute
        if (route.latLngs.length < 2) return
        const faded = Boolean(edit)
        const color = DIFFICULTY[route.difficulty].color

        if (selected && !edit && wholeRoute.variants.length > 1) {
          // Standard under a variant, so the bits the variant leaves out can be tapped back to
          if (route.variantId) addOtherWay(wholeRoute.latLngs, DIFFICULTY[wholeRoute.difficulty].color, () => onRouteClick?.(wholeRoute.id, null))
          const chosen = new Set(wholeRoute.variants.find((v) => v.id === route.variantId)?.alternativeIds || [])
          wholeRoute.alternatives.forEach((alt) => {
            const variant = variantForAlternative(wholeRoute, alt.id)
            if (chosen.has(alt.id) || !variant || alt.latLngs.length < 2) return
            const v = wholeRoute.variants.find((x) => x.id === variant)
            addOtherWay(alt.latLngs, DIFFICULTY[v.difficulty || wholeRoute.difficulty].color, () => onRouteClick?.(wholeRoute.id, variant))
          })
        }

        // Drawn through the exact vertices of the facilitated stretches along it, so the two
        // don't show up as parallel lines where they were digitised a few metres apart
        const stretches = route.features
          .filter((f) => f.kind === 'stiforbedring' && f.kmFra != null)
          .map((f) => entryByKey.get(f.key))
          .filter((e) => e?.geomType === 'line' && !(edit?.kind === 'entry' && edit.id === e.key))
          .map((e) => e.latLngs)
        const latLngs = snapLineToStretches(route.latLngs, stretches)
        // White casing underneath so the route separates from the basemap's own paths
        const casing = L.polyline(latLngs, { color: '#fff', weight: selected ? 11 : 8, opacity: faded ? 0.6 : 1, interactive })
        const line = L.polyline(latLngs, { color, weight: selected ? 6 : 4, opacity: faded ? 0.45 : 1, interactive })
        // Tapping the chosen line keeps the variant. It gets a tap area as wide as the other ways', on
        // top, so a tap beside it where they share a path doesn't switch to one of them.
        const onClick = () => onRouteClick?.(wholeRoute.id, selected ? route.variantId : null)
        const hit = interactive && selected && L.polyline(latLngs, { color, weight: 22, opacity: 0, interactive }).on('click', onClick)
        if (interactive) {
          casing.on('click', onClick)
          line.on('click', onClick)
        }
        casing.addTo(group)
        line.addTo(group)
        if (hit) hit.addTo(group)
        if (selected) { casing.bringToFront(); line.bringToFront(); if (hit) hit.bringToFront() }
        // Above the point rather than on it: there is often a parking marker to tap there
        if (selected && !edit && !focused) {
          routeEnds(route).forEach(({ ll, label }) => {
            L.marker(ll, { icon: areaIcon(routeEndHtml(label)), zIndexOffset: 1200, interactive: false }).addTo(group)
          })
        }
      })
    }

    if (!worklogMode) {
      const stretches = shown.filter((e) => e.geomType === 'line')
      stretches.forEach((entry) => {
        if (edit?.kind === 'entry' && edit.id === entry.key) return
        addStretch(group, entry, { interactive, onClick: () => onEntryClick(entry.key), faded: Boolean(edit), detailed: mode !== 'ruter' })
      })

      const addPoint = (entry, target) => {
        const selected = entryId === entry.key
        const size = selected ? 36 : 28
        const marker = L.marker(entry.ll, { icon: entryIcon(squareHtml(entry, size, selected, Boolean(edit)), size), zIndexOffset: selected ? 2000 : 500, interactive })
        if (interactive) marker.on('click', () => onEntryClick(entry.key))
        marker.addTo(target)
      }
      const points = shown.filter((e) => !(edit?.kind === 'entry' && edit.id === e.key))
      if (!calm) points.forEach((entry) => addPoint(entry, group))

      drawZoomedRef.current = calm ? () => {
        const target = zoomedGroupRef.current
        target.clearLayers()
        const zoom = map.getZoom()
        const at = (ll) => map.project(ll, zoom)
        const obstacles = []
        const draw = (entry) => {
          addPoint(entry, target)
          obstacles.push({ ...at(entry.ll), width: 28, height: 28 })
        }

        const open = !edit && points.find((e) => e.key === entryId)
        if (open) {
          points.filter((e) => e !== open).forEach((entry) => {
            L.marker(entry.ll, { icon: entryIcon(dotHtml(entry.type), DOT_HIT_SIZE), zIndexOffset: 300 })
              .on('click', () => onEntryClick(entry.key)).addTo(target)
          })
          draw(open)
        } else if (edit || zoom >= CLUSTER_UNTIL_ZOOM) {
          points.forEach(draw)
        } else {
          clusterPoints(points.map((e) => ({ ...at(e.ll), item: e })), CLUSTER_RADIUS).forEach((c) => {
            if (c.items.length === 1) {
              draw(c.items[0])
              return
            }
            const size = c.items.length < 10 ? 30 : 36
            obstacles.push({ x: c.x, y: c.y, width: size, height: size })
            const bounds = L.latLngBounds(c.items.map((e) => e.ll))
            L.marker(map.unproject([c.x, c.y], zoom), { icon: entryIcon(clusterHtml(c.items, size), size), title: `${c.items.length} punkter`, zIndexOffset: 600 })
              // Always at least one step in, so a tap never does nothing
              .on('click', () => map.setView(bounds.getCenter(), Math.max(map.getZoom() + 1, Math.min(CLUSTER_UNTIL_ZOOM, map.getBoundsZoom(bounds, false, L.point(60, 60))))))
              .addTo(target)
          })
        }

        // An open point says which eiendom it is on, so the map needn't name them
        const labels = (open ? [] : ownerLabels).map(({ bounds, ...it }) => ({
          ...it, ...at(it.parcel.center), group: it.edited ? it.parcel.id : it.owner.id, always: it.hi, height: LABEL_HEIGHT,
          width: labelWidth(...it.label), room: at(bounds.getNorthEast()).x - at(bounds.getSouthWest()).x,
        })).sort((a, b) => b.parcel.daa - a.parcel.daa)
        placeLabels(labels, obstacles).forEach(({ parcel, owner, label, hi, faded, clickable, onClick }) => {
          const marker = L.marker(parcel.center, { icon: areaIcon(ownerLabelHtml(label[0], owner.color, hi, faded, label[1])), zIndexOffset: hi ? 1500 : 400, interactive: clickable })
          if (clickable) marker.on('click', onClick)
          marker.addTo(target)
        })
      } : null
    } else {
      drawZoomedRef.current = null
    }
    zoomedGroupRef.current.clearLayers()
    drawZoomedRef.current?.()

    if (worklogMode && layers.work) {
      areas.forEach((area) => {
        if (area.id === areaId) return
        if (edit?.kind === 'area' && edit.id === area.id) return
        const count = entries.filter((e) => e.area === area.id).length
        const small = Boolean(areaId) || edit?.kind === 'entry'
        const marker = L.marker(area.ll, { icon: areaIcon(areaHtml(area.name, count, small, Boolean(edit))), zIndexOffset: 1000, interactive })
        if (interactive) marker.on('click', () => onAreaClick(area.id))
        marker.addTo(group)
      })
    }

    if (edit?.kind === 'area' && draft.ll) {
      const marker = L.marker(draft.ll, { icon: areaIcon(draftAreaHtml(draft.name)), draggable: true, zIndexOffset: 3000 })
      onDragEnd(marker)
      marker.addTo(group)
    }

    if (worklogMode && layers.work) {
      const shownArea = edit?.kind === 'entry' ? draft.area : areaId
      entries.forEach((entry) => {
        if (!shownArea || entry.area !== shownArea) return
        if (!edit && filter && entry.type !== filter) return
        if (edit?.kind === 'entry' && edit.id === entry.key) return
        addGeometry(group, entry, { interactive, onClick: () => onEntryClick(entry.key), faded: Boolean(edit), detailed: true })
        const selected = !edit && entryId === entry.key
        const size = selected ? 36 : 28
        const html = `<div style="opacity:${edit ? 0.55 : 1}">${entryHtml(entry, size, selected)}</div>`
        const marker = L.marker(entry.ll, { icon: entryIcon(html, size), zIndexOffset: selected ? 2000 : 500, interactive })
        if (interactive) marker.on('click', () => onEntryClick(entry.key))
        marker.addTo(group)
      })
    }

    if (edit?.kind === 'entry' && !drawGeom && draft.ll) {
      const marker = L.marker(draft.ll, { icon: entryIcon(entryHtml(draft, 38, true, true), 38), draggable: true, zIndexOffset: 3000 })
      onDragEnd(marker)
      marker.addTo(group)
    }

    // An old stiforbedring point being redrawn as a line stays visible as a guide
    if (edit?.kind === 'entry' && drawGeom && draft.oldGeom?.geomType === 'point' && draft.ll) {
      L.marker(draft.ll, { icon: entryIcon(squareHtml(draft, 28, false, true), 28), interactive: false, zIndexOffset: 400 }).addTo(group)
    }

    // Multi-vertex drafts: parcels and area entries are closed shapes, routes and line entries open
    if (edit && drawGeom) {
      const closed = drawGeom === 'poly'
      const points = draft.points || []
      const color = edit.kind === 'route' ? DIFFICULTY[draft.difficulty]?.color
        : edit.kind === 'entry' ? (TYPES[draft.type] || TYPES.annet).color : draft.color || '#1b2620'
      if (points.length >= 2) {
        const style = { color, weight: closed ? 2 : 4, dashArray: '5 5', fillColor: color, fillOpacity: 0.12, interactive: false }
        ;(closed ? L.polygon(points, style) : L.polyline(points, style)).addTo(group)
      }
      points.forEach((point, i) => {
        const marker = L.marker(point, { icon: vertexIcon(vertexHtml(i)), draggable: true, zIndexOffset: 3000 })
        marker.on('dragend', () => {
          const p = marker.getLatLng()
          onDraftVertexMove(i, [round(p.lat), round(p.lng)])
        })
        if (i === 0 && closed) marker.on('click', () => { if (placing && points.length >= 3) onCloseShape?.() })
        marker.addTo(group)
      })
      // Once drawn, a handle on each segment lets you drag it outward — dropping it inserts a new
      // vertex there. An open line has no closing segment, so no handle between last and first.
      if (!placing && points.length >= (closed ? 3 : 2)) {
        const segments = closed ? points.length : points.length - 1
        for (let i = 0; i < segments; i += 1) {
          const point = points[i]
          const next = points[(i + 1) % points.length]
          const mid = [(point[0] + next[0]) / 2, (point[1] + next[1]) / 2]
          const marker = L.marker(mid, { icon: midpointIcon(), draggable: true, zIndexOffset: 2800 })
          marker.on('dragend', () => {
            const p = marker.getLatLng()
            onInsertVertex(i + 1, [round(p.lat), round(p.lng)])
          })
          marker.addTo(group)
        }
      }
    }
  }, [mode, areas, entries, parcels, owners, routes, networks, groups, layers, areaId, entryId, ownerId, routeId, variantId, networkId, groupId, filter, edit, drawGeom, placing, onAreaClick, onEntryClick, onOwnerClick, onRouteClick, onAlternativeClick, onNetworkClick, onPartClick, onParcelClick, onGroupPathClick, onNetworkVertexMove, onNetworkVertexInsert, onDraftMove, onDraftVertexMove, onInsertVertex, onCloseShape, map])

  return null
}

// The tab whose whole overview a view shows, nothing being open in it
const overviewMode = (key) => key?.match(/^fit:(finnes|stinettverk|ruter|grunneiere|vedlikehold):/)?.[1] || null

// Moves the map whenever `view.key` changes: fits to a set of points or flies to one
function Viewport({ view, isMobile }) {
  const map = useMap()
  const lastKey = useRef(null)
  // Where the map was before something was opened, to go back to when it is closed
  const overviewRef = useRef(null)

  useEffect(() => {
    const container = map.getContainer()
    const observer = new ResizeObserver(() => map.invalidateSize())
    observer.observe(container)
    return () => observer.disconnect()
  }, [map])

  useEffect(() => {
    if (lastKey.current === view.key) return
    const from = overviewMode(lastKey.current)
    const to = overviewMode(view.key)
    lastKey.current = view.key
    const overview = to && !from && overviewRef.current?.mode === to ? overviewRef.current : null
    if (to) overviewRef.current = null
    else if (from) overviewRef.current = { mode: from, center: map.getCenter(), zoom: map.getZoom() }
    if (overview) {
      map.flyTo(overview.center, overview.zoom, { duration: 0.6 })
    } else if (view.fly) {
      map.flyTo(view.fly, view.zoom, { duration: 0.6 })
    } else if (view.fit?.length) {
      const padding = isMobile ? [36, 36] : [60, 60]
      map.fitBounds(L.latLngBounds(view.fit), { padding, maxZoom: 16 })
    }
  }, [map, view, isMobile])

  return null
}

// `mode` is 'arbeidslogg' (area pins with counts, circular markers — also the admin view), or one of
// the sign-symbol modes: 'finnes', 'ruter' (route lines, and what lies along the selected route) and
// 'grunneiere' (parcels), 'stinettverk' (trail networks and their nodes) and 'vedlikehold' (the same paths by who
// looks after them, admin only). In those, square markers are
// drawn for the kinds in `layers.kinds`. `drawGeom` is set while an edit is being drawn vertex by vertex.
export default function WorklogMap({
  mode = 'arbeidslogg', areas, entries, parcels = [], owners = [], routes = [], networks = [], groups = [], layers = { kinds: [], work: true, owners: true, routes: false },
  areaId, entryId, ownerId, routeId, variantId, networkId, groupId, filter, edit, drawGeom, placing, version, isMobile, geo,
  onAreaClick, onEntryClick, onBackgroundClick, onOwnerClick, onRouteClick, onAlternativeClick, onNetworkClick, onPartClick, onParcelClick, onGroupPathClick, onNetworkVertexMove, onNetworkVertexInsert,
  onPlace, onDraftMove, onDraftVertexMove, onInsertVertex, onCloseShape, children,
}) {
  const view = useMemo(() => {
    if (edit) {
      // An eiendom's teiger, or the one opened
      if (edit.initialFit?.length) return { key: `edit:${edit.kind}:${edit.id}:${edit.startedAt}`, fit: edit.initialFit }
      if (drawGeom) {
        // Move the map once, before any vertices are placed, to get the admin looking at
        // roughly the right spot — then leave it alone. Re-fitting on every click would fight
        // the admin's own panning/zooming while they place points.
        if ((edit.draft.points || []).length === 0 && edit.initialLL) {
          return { key: `edit:${edit.kind}:${edit.id ?? 'new'}:${edit.startedAt}:start`, fly: edit.initialLL, zoom: 15 }
        }
        return { key: `edit:${edit.kind}:${edit.id ?? 'new'}:${edit.startedAt}:drawing` }
      }
      const ll = edit.initialLL
      return { key: `edit:${edit.kind}:${edit.id ?? 'new'}:${edit.startedAt}`, fly: ll, zoom: edit.kind === 'area' ? 14 : 16 }
    }
    const owner = ownerId && owners.find((o) => o.id === ownerId)
    const ownerView = owner && { key: `owner:${ownerId}`, fit: parcels.filter((p) => p.ownerId === owner.id).flatMap((p) => p.latLngRings.flat()) }
    // In Turruter an eiendom opens on top of the route or point it was picked from
    if (ownerView && mode === 'ruter') return ownerView

    const entry = entryId && entries.find((e) => e.key === entryId)
    if (entry) {
      if (entry.geomType !== 'point' && entry.latLngs.length > 1) return { key: `entry:${entryId}`, fit: entry.latLngs }
      return { key: `entry:${entryId}`, fly: entry.ll, zoom: 16 }
    }

    const route = routeId && routes.find((r) => r.id === routeId)
    // The whole route with every alternative stretch; picking a variant doesn't move the map
    if (route) return { key: `route:${routeId}`, fit: [...route.latLngs, ...route.alternatives.flatMap((a) => a.latLngs)] }

    const network = networkId && networks.find((n) => n.id === networkId)
    if (network?.parts.length) return { key: `network:${networkId}`, fit: network.parts.flat() }

    const group = groupId && groups.find((g) => g.id === groupId)
    if (group?.stretches.length) return { key: `group:${groupId}`, fit: group.stretches.flatMap((s) => s.line) }

    if (ownerView) return ownerView

    if (mode === 'finnes') {
      return { key: `fit:finnes:${version}`, fit: entries.map((e) => e.ll) }
    }
    if (mode === 'stinettverk') {
      return { key: `fit:stinettverk:${version}:${networks.length}`, fit: networks.flatMap((n) => n.parts.flat()) }
    }
    if (mode === 'vedlikehold') {
      return { key: `fit:vedlikehold:${version}:${networks.length}`, fit: networks.flatMap((n) => n.parts.flat()) }
    }
    if (mode === 'ruter') {
      return { key: `fit:ruter:${version}:${routes.length}`, fit: routes.flatMap((r) => r.latLngs) }
    }
    if (mode === 'grunneiere') {
      return { key: `fit:grunneiere:${version}:${parcels.length}`, fit: parcels.flatMap((p) => p.latLngRings.flat()) }
    }

    const area = areaId && areas.find((a) => a.id === areaId)
    const fit = area
      ? [area.ll, ...entries.filter((e) => e.area === area.id).map((e) => e.ll)]
      : [
        ...(layers.work ? areas.map((a) => a.ll) : []),
        ...(layers.owners ? parcels.flatMap((p) => p.latLngRings.flat()) : []),
      ]
    return { key: `fit:${areaId ?? 'all'}:${version}:${layers.work}:${layers.owners}`, fit }
  }, [mode, edit, drawGeom, entryId, entries, routeId, routes, networkId, networks, groupId, groups, areaId, areas, ownerId, owners, parcels, layers, version])

  const [map, setMap] = useState(null)
  const [baseLayer, setBaseLayer] = useState(readLayer)
  const layer = BASE_LAYERS.find((l) => l.id === baseLayer)
  // The public app shares its position with the "Nærmest meg" list; admin uses its own
  const ownGeo = useGeolocation()
  const { userLocation, geoError, requestLocation } = geo || ownGeo
  // On a phone the blue dot comes by itself: the browser asks for permission on the first visit and
  // remembers the answer. The map isn't moved to it; "Vis min posisjon" still does that.
  useEffect(() => {
    if (isMobile) requestLocation()
  }, [isMobile, requestLocation])
  const fullscreenRef = useRef(document.documentElement)
  const { isFullscreen, toggleFullscreen } = useFullscreen(fullscreenRef)

  const chooseLayer = (id) => {
    setBaseLayer(id)
    try { localStorage.setItem(LAYER_KEY, id) } catch { /* not persisted */ }
  }

  return (
    <div className="wl-map">
      <MapContainer ref={setMap} center={CENTER} zoom={13} zoomControl={false} attributionControl={false} className="wl-map-canvas">
        <TileLayer key={layer.id} url={layer.url} maxZoom={18} />
        {/* Leaflet leaves the old credit behind when a layer is swapped, so the control carries it instead */}
        <AttributionControl key={layer.id} position="bottomleft" prefix={layer.attribution} />
        <Markers
          mode={mode}
          routes={routes}
          routeId={routeId}
          variantId={variantId}
          networks={networks}
          networkId={networkId}
          groups={groups}
          groupId={groupId}
          drawGeom={drawGeom}
          onRouteClick={onRouteClick}
          onAlternativeClick={onAlternativeClick}
          onNetworkClick={onNetworkClick}
          onPartClick={onPartClick}
          onParcelClick={onParcelClick}
          onGroupPathClick={onGroupPathClick}
          onNetworkVertexMove={onNetworkVertexMove}
          onNetworkVertexInsert={onNetworkVertexInsert}
          onCloseShape={onCloseShape}
          areas={areas}
          entries={entries}
          parcels={parcels}
          owners={owners}
          layers={layers}
          areaId={areaId}
          entryId={entryId}
          ownerId={ownerId}
          filter={filter}
          edit={edit}
          placing={placing}
          onAreaClick={onAreaClick}
          onEntryClick={onEntryClick}
          onBackgroundClick={onBackgroundClick}
          onOwnerClick={onOwnerClick}
          onPlace={onPlace}
          onDraftMove={onDraftMove}
          onDraftVertexMove={onDraftVertexMove}
          onInsertVertex={onInsertVertex}
        />
        <Viewport view={view} isMobile={isMobile} />
        {userLocation && <UserLocationMarker position={userLocation} />}
      </MapContainer>
      <MapControls
        map={map}
        baseLayer={baseLayer}
        onBaseLayer={chooseLayer}
        userLocation={userLocation}
        geoError={geoError}
        onLocate={requestLocation}
        isFullscreen={isFullscreen}
        onFullscreen={toggleFullscreen}
      />
      {children}
    </div>
  )
}
