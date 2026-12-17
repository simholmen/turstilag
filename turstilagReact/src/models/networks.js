import { supabase } from '../lib/supabase'
import { distanceM, pointsToLineGeometry } from './geometry'

// A stinettverk is one object: a name, a turområde and a single line geometry with no start or
// end. The database keeps it dissolved — paths added along the network merge into it, and each
// part runs from junction to junction (or to a dead end). Junctions aren't stored; they are where
// three or more parts end.
export const TRAIL_COLOR = '#3b3128'

// Every stretch of a network has a colour and a line type (trail_network_segments), so a tursti can
// turn into a turvei and back. The dashes are for the map and the legend alike. `meaning` is what a
// colour stands for, in the legend.
export const LINE_COLORS = {
  rod: { label: 'Rød', meaning: 'Storfe kan gå her i beitesesongen', color: '#d7262e' },
  bla: { label: 'Blå', meaning: 'Ikke storfe', color: '#2f8fdc' },
  lilla: { label: 'Lilla', meaning: 'Storfebeite, ikke anbefalt i beitesesongen', color: '#8e1fb5' },
  gra: { label: 'Grå', meaning: 'Ikke merket sti', color: '#7d8380' },
}
// Colours replaced by another, for rows the migration hasn't reached
const REPLACED_COLORS = { morkebla: 'lilla' }

// Like a modern trail map: the fuller the line, the wider it is overall. A vei is solid and widest,
// a turvei in long dashes and a tursti in round dots, narrowest. Dashes have round caps, which reach
// half the weight past each end, so the pattern lengths are shorter than the dashes look; a dash of
// almost nothing is a dot as wide as the line. `halo` and `track` are how much wider the white edge
// and the dark track are than the line — the dots get a thinner edge so they don't read as rings.
// `legend` is the fuller name the map legend has room for.
export const LINE_KINDS = {
  vei: { label: 'Bilvei', legend: 'Bilvei / trafikkert vei', dash: null, weight: 6, halo: 2.5, track: 4.5 },
  turvei: { label: 'Turvei', dash: '16 9', weight: 4.5, halo: 2.5, track: 4.5 },
  tursti: { label: 'Tursti', dash: '0.1 9', weight: 5, halo: 1.4, track: 3 },
}
export const DEFAULT_STYLE = { color: 'rod', kind: 'tursti' }

// How a stretch is drawn, bottom first: a solid track in a dark shade of its colour, so the line
// stands out on the busy topographic map and a dashed trail still reads as one path; a white edge in
// the line's own pattern, so each dash stands clear of the track; and the line itself. The map and
// LineSwatch both draw from this. `extra` thickens a selected network; `scale` sizes the whole line,
// widths and dashes alike, to the zoom (see lineScale).
export const LINE_LAYER_ORDER = ['track', 'halo', 'line']
// The colour `hex` darkened towards black, `f` of the way back from it (0 black, 1 unchanged)
const shade = (hex, f) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * f).toString(16).padStart(2, '0')).join('')}`

export const lineLayers = (kind, color, extra = 0, scale = 1) => {
  const { dash, weight, halo, track } = LINE_KINDS[kind] || LINE_KINDS[DEFAULT_STYLE.kind]
  const w = (weight + extra) * scale
  const dashArray = dash && dash.split(' ').map((n) => Math.max(0.1, +(n * scale).toFixed(1))).join(' ')
  const common = { lineCap: 'round', lineJoin: 'round' }
  return {
    track: { ...common, weight: w + track * scale, dashArray: null, color: shade(color, 0.45), opacity: 0.75 },
    halo: { ...common, weight: w + halo * scale, dashArray, color: '#fff', opacity: 1 },
    line: { ...common, weight: w, dashArray, color, opacity: 1 },
  }
}

// How big the lines are drawn at a zoom level: full size (as in the legend) at 15, thinner and with
// tighter dashes when zoomed out so they don't swamp the map, a little heavier zoomed far in. Straight
// lines between these stops.
const SCALE_STOPS = [[9, 0.4], [12, 0.6], [15, 1], [17, 1.3], [19, 1.5]]
export const lineScale = (zoom) => {
  if (zoom <= SCALE_STOPS[0][0]) return SCALE_STOPS[0][1]
  for (let i = 1; i < SCALE_STOPS.length; i += 1) {
    const [z1, s1] = SCALE_STOPS[i]
    if (zoom <= z1) {
      const [z0, s0] = SCALE_STOPS[i - 1]
      return s0 + ((zoom - z0) / (z1 - z0)) * (s1 - s0)
    }
  }
  return SCALE_STOPS[SCALE_STOPS.length - 1][1]
}

// "Legg til sti" starts on the network: the first click must be this close to it, and is moved onto it,
// whatever the festeavstand
export const START_SNAP_M = 25

// The festeavstand (snap distance), set by the admin with a slider and remembered per browser. A vertex
// dragged this close to another part of the network is moved onto it, and the database joins path ends,
// merges overlap and tidies small bits by it (network_with_line, network_tidy). 0 snaps nothing.
export const DEFAULT_SNAP_M = 8
export const MAX_SNAP_M = 20
const SNAP_KEY = 'stinettverk-festeavstand'

const clampSnap = (m) => Math.min(MAX_SNAP_M, Math.max(0, Math.round(m)))

// Storage can be unavailable (private windows, iframes); the default is used then
export const readSnapM = () => {
  try {
    const saved = localStorage.getItem(SNAP_KEY)
    return saved === null || Number.isNaN(Number(saved)) ? DEFAULT_SNAP_M : clampSnap(Number(saved))
  } catch {
    return DEFAULT_SNAP_M
  }
}

export const storeSnapM = (m) => {
  try { localStorage.setItem(SNAP_KEY, String(clampSnap(m))) } catch { /* not remembered */ }
}

const toParts = (geometry) => {
  if (geometry?.type === 'MultiLineString') return geometry.coordinates.map((line) => line.map(([lng, lat]) => [lat, lng]))
  if (geometry?.type === 'LineString') return [geometry.coordinates.map(([lng, lat]) => [lat, lng])]
  return []
}

const rowToColor = (color) => {
  const key = REPLACED_COLORS[color] || color
  return LINE_COLORS[key] ? key : DEFAULT_STYLE.color
}

const rowToSegment = (row) => ({
  color: rowToColor(row.color),
  kind: LINE_KINDS[row.kind] ? row.kind : DEFAULT_STYLE.kind,
  line: toParts(row.geometry)[0] || [],
})

// `parts` is the network's line, junction to junction — what kryss and "Fjern en bit" go by. `segments`
// cover the same line in stretches of one style each, for drawing; one can run through a junction.
const rowToNetwork = (row) => ({
  id: String(row.id),
  hubId: row.hub_id ? String(row.hub_id) : null,
  name: row.name,
  desc: row.description || '',
  parts: toParts(row.geometry).filter((p) => p.length >= 2),
  segments: (row.segments || []).map(rowToSegment).filter((s) => s.line.length >= 2),
  updatedAt: row.updated_at,
})

// The network's colour and type where it has one throughout; null for the one that varies
export const networkStyle = (network) => {
  const colors = new Set(network.segments.map((s) => s.color))
  const kinds = new Set(network.segments.map((s) => s.kind))
  return {
    color: colors.size === 1 ? [...colors][0] : null,
    kind: kinds.size === 1 ? [...kinds][0] : null,
  }
}

// The style a new path in the network starts with: its own where uniform, else the default
export const startStyle = (network) => {
  const style = network ? networkStyle(network) : {}
  return { color: style.color || DEFAULT_STYLE.color, kind: style.kind || DEFAULT_STYLE.kind }
}

export const loadNetworks = async () => {
  const { data, error } = await supabase.from('trail_networks_geojson').select('*')
  if (error) throw error
  return (data || []).map(rowToNetwork)
}

export const nodeKey = ([lat, lng]) => `${lat.toFixed(6)},${lng.toFixed(6)}`

// Every part end, with how many parts end there: 1 is a dead end, 3 or more a junction (kryss). A part
// that closes on itself counts twice at its one node, as a loop should.
export const networkNodes = (parts) => {
  const nodes = new Map()
  parts.forEach((part) => {
    ;[part[0], part[part.length - 1]].forEach((ll) => {
      const key = nodeKey(ll)
      const node = nodes.get(key) || { key, ll, degree: 0 }
      node.degree += 1
      nodes.set(key, node)
    })
  })
  return [...nodes.values()]
}

// The point on segment a–b nearest to p, on a flat projection around p (fine over a few hundred metres),
// and how far along a–b it is (0–1)
const nearestOnSegment = (p, a, b) => {
  const k = Math.cos((p[0] * Math.PI) / 180)
  const ax = (a[1] - p[1]) * k
  const ay = a[0] - p[0]
  const dx = (b[1] - a[1]) * k
  const dy = b[0] - a[0]
  const len2 = dx * dx + dy * dy
  const t = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0
  return { q: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], t }
}

// Where on the network `ll` is nearest: the part, the segment of it (from vertex `seg` to `seg + 1`)
// and how far along that segment
export const locateOnNetwork = (ll, parts) => {
  let best = null
  parts.forEach((part, i) => {
    for (let j = 1; j < part.length; j += 1) {
      const { q, t } = nearestOnSegment(ll, part[j - 1], part[j])
      const d = distanceM(ll, q)
      if (!best || d < best.distM) best = { part: i, seg: j - 1, t, ll: [Number(q[0].toFixed(6)), Number(q[1].toFixed(6))], distM: d }
    }
  })
  return best
}

// The nearest point on the network to `ll`, anywhere along its lines, and how far away it is
export const nearestOnNetwork = (ll, parts) => {
  const at = locateOnNetwork(ll, parts)
  return at && { ll: at.ll, distM: at.distM }
}

// The way along the network from `from` to `to` (both moved onto it), shortest first — across junctions
// too, so a stretch to restyle can run over several parts. Each part is cut where the two points lie on
// it, the pieces become the edges of a graph of the network's nodes, and Dijkstra finds the way.
export const networkPath = (parts, from, to) => {
  const a = locateOnNetwork(from, parts)
  const b = locateOnNetwork(to, parts)
  if (!a || !b) return null
  const edges = []
  parts.forEach((part, i) => {
    const cuts = [[a, 'A'], [b, 'B']]
      .filter(([p]) => p.part === i)
      .map(([p, key]) => ({ ...p, key, pos: p.seg + p.t }))
      .sort((x, y) => x.pos - y.pos)
    let fromKey = nodeKey(part[0])
    let coords = [part[0]]
    let next = 1
    cuts.forEach((c) => {
      for (; next <= c.seg; next += 1) coords.push(part[next])
      coords.push(c.ll)
      edges.push({ from: fromKey, to: c.key, coords })
      fromKey = c.key
      coords = [c.ll]
      next = c.seg + 1
    })
    for (; next < part.length; next += 1) coords.push(part[next])
    edges.push({ from: fromKey, to: nodeKey(part[part.length - 1]), coords })
  })

  const adjacent = new Map()
  const link = (key, edge) => { if (!adjacent.has(key)) adjacent.set(key, []); adjacent.get(key).push(edge) }
  edges.forEach((e) => {
    const len = partLengthM(e.coords)
    link(e.from, { to: e.to, len, coords: e.coords })
    link(e.to, { to: e.from, len, coords: [...e.coords].reverse() })
  })

  const dist = new Map([['A', 0]])
  const prev = new Map()
  const done = new Set()
  while (!done.has('B')) {
    let key = null
    dist.forEach((d, k) => { if (!done.has(k) && (key === null || d < dist.get(key))) key = k })
    if (key === null) return null
    done.add(key)
    ;(adjacent.get(key) || []).forEach((e) => {
      const d = dist.get(key) + e.len
      if (!dist.has(e.to) || d < dist.get(e.to)) { dist.set(e.to, d); prev.set(e.to, { from: key, coords: e.coords }) }
    })
  }

  const steps = []
  for (let key = 'B'; key !== 'A'; key = prev.get(key).from) steps.unshift(prev.get(key).coords)
  const path = steps.reduce((all, coords) => [...all, ...coords.slice(all.length ? 1 : 0)], [])
  return path.length >= 2 && partLengthM(path) > 0 ? path : null
}

// How close to a line's end a click counts as the end itself when choosing what to remove
const END_SNAP_M = 8

// A click on the network moved onto the junction or dead end beside it, so removing up to one doesn't
// leave a stub of a few metres. Stays put if that is where the stretch's other end already is.
export const snapToNode = (ll, parts, other = null) => {
  const near = networkNodes(parts)
    .map((n) => ({ ll: n.ll, distM: distanceM(ll, n.ll) }))
    .filter((n) => n.distM <= END_SNAP_M && !(other && nodeKey(n.ll) === nodeKey(other)))
    .sort((a, b) => a.distM - b.distM)[0]
  return near ? near.ll : ll
}

// `segments` split into what lies along `path` (a networkPath or a part) and what doesn't, each piece
// keeping its style; one cut in the middle becomes two. Segments and parts don't share every vertex (a style can change between two), so
// this goes by distance: an edge is cut where the path's ends lie on it.
const ON_PATH_M = 0.2
export const splitAlong = (segments, path) => {
  const onPath = (ll) => nearestOnNetwork(ll, [path]).distM <= ON_PATH_M
  const ends = [path[0], path[path.length - 1]]
  const on = []
  const off = []
  segments.forEach((segment) => {
    let current = null
    let currentSide = null
    segment.line.slice(1).forEach((b, i) => {
      const a = segment.line[i]
      const cuts = ends
        .map((end) => nearestOnSegment(end, a, b))
        .filter(({ q, t }, j) => t > 0 && t < 1 && distanceM(q, ends[j]) <= ON_PATH_M)
        .sort((x, y) => x.t - y.t)
        .map(({ q }) => q)
      const points = [a, ...cuts, b]
      points.slice(1).forEach((to, j) => {
        const from = points[j]
        const side = onPath(from) && onPath(to) && onPath([(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]) ? on : off
        if (side === currentSide) {
          current.line.push(to)
        } else {
          current = { ...segment, line: [from, to] }
          currentSide = side
          side.push(current)
        }
      })
    })
  })
  const longEnough = (s) => partLengthM(s.line) > ON_PATH_M
  return { on: on.filter(longEnough), off: off.filter(longEnough) }
}

// Length of one part or stretch
export const partLengthM = (part) => part.slice(1).reduce((sum, ll, i) => sum + distanceM(part[i], ll), 0)

// All the paths of the network together. Overlap is already merged into one line, so each is counted once.
export const networkLengthM = (network) => network.parts.reduce((sum, part) => sum + partLengthM(part), 0)

// How much of the network is of each colour or line type (`by` is 'color' or 'kind'), as [{ key, lengthM }]
// in the order of the legend, leaving out those it has none of
export const networkMakeup = (network, by) => Object.keys(by === 'color' ? LINE_COLORS : LINE_KINDS)
  .map((key) => ({ key, lengthM: network.segments.filter((s) => s[by] === key).reduce((sum, s) => sum + partLengthM(s.line), 0) }))
  .filter((m) => m.lengthM > 0)

// Returns the id of the saved network. Only name, turområde and description; paths go through addPath.
export const saveNetwork = async (original, draft) => {
  const payload = {
    name: draft.name.trim(),
    hub_id: draft.hub ? Number(draft.hub) : null,
    description: draft.desc.trim() || null,
  }

  if (!original) {
    const { data, error } = await supabase.from('trail_networks').insert(payload).select('id').single()
    if (error) throw error
    return String(data.id)
  }

  const { error } = await supabase.from('trail_networks').update(payload).eq('id', original.id)
  if (error) throw error
  return original.id
}

// The database trims what overlaps the network and ties the loose ends onto it (add_trail_to_network)
export const addPath = async (networkId, points, snapM = DEFAULT_SNAP_M, style = DEFAULT_STYLE) => {
  const { error } = await supabase.rpc('add_trail_to_network', {
    network_id: Number(networkId),
    line_geojson: pointsToLineGeometry(points),
    snap_m: snapM,
    color: style.color,
    kind: style.kind,
  })
  if (error) throw error
}

// Saves dragged stretches with their styles. The database re-joins them, so a vertex dragged onto
// another line becomes a junction.
export const setNetworkGeometry = async (networkId, segments, snapM = DEFAULT_SNAP_M) => {
  const { error } = await supabase.rpc('set_network_geometry', {
    network_id: Number(networkId),
    snap_m: snapM,
    segments: segments.map((s) => ({ color: s.color, kind: s.kind, coordinates: s.line.map(([lat, lng]) => [lng, lat]) })),
  })
  if (error) throw error
}

// Gives the stretch along `points` (a networkPath) its colour and type
export const setNetworkStyle = async (networkId, points, style) => {
  const { error } = await supabase.rpc('set_network_style', {
    network_id: Number(networkId),
    line_geojson: pointsToLineGeometry(points),
    color: style.color,
    kind: style.kind,
  })
  if (error) throw error
}

// The same for one part, where a null colour or type is kept as it varies along it
export const setPartStyle = async (network, part, style) => {
  if (style.color && style.kind) {
    await setNetworkStyle(network.id, part, style)
    return
  }
  for (const { line, color, kind } of restyledPart(network, part, style)) {
    await setNetworkStyle(network.id, line, { color, kind })
  }
}

// Colour and/or type for the whole network; a null leaves that one as it is per stretch
export const setNetworkStyleAll = async (networkId, style) => {
  const { error } = await supabase.rpc('set_network_style_all', {
    network_id: Number(networkId),
    new_color: style.color,
    new_kind: style.kind,
  })
  if (error) throw error
}

const sameLL = (a, b) => a[0] === b[0] && a[1] === b[1]

// Moves every occurrence of `from` — a junction or a change of style is the same coordinate in each
// line that meets there — to `to`, or onto another line if `to` lands within snapM of one. `parts` is
// any list of lines; the editor passes the stretches' lines.
export const moveNetworkVertex = (parts, from, to, snapM = DEFAULT_SNAP_M) => {
  const others = parts.filter((part) => !part.some((ll) => sameLL(ll, from)))
  const near = nearestOnNetwork(to, others)
  const target = near && near.distM <= snapM ? near.ll : to
  return parts.map((part) => part.map((ll) => (sameLL(ll, from) ? target : ll)))
}

export const insertNetworkVertex = (parts, partIndex, index, ll) => parts.map((part, i) => (
  i === partIndex ? [...part.slice(0, index), ll, ...part.slice(index)] : part
))

const WHOLE_NETWORK = 'Dette er hele stinettverket. Slett det under «Navn og info» i stedet.'

// `index` is the part's position in network.parts
export const removePart = async (network, index, snapM = DEFAULT_SNAP_M) => {
  if (network.parts.length < 2) throw new Error(WHOLE_NETWORK)
  const { error } = await supabase.rpc('remove_network_part', { network_id: Number(network.id), part: index + 1, snap_m: snapM })
  if (error) throw error
}

// Removes the stretch along `path`. Saved without snapping, or the new loose ends could be tied back
// together across a short gap.
export const removeStretch = async (network, path) => {
  const segments = splitAlong(network.segments, path).off
  if (!segments.length) throw new Error(WHOLE_NETWORK)
  await setNetworkGeometry(network.id, segments, 0)
}

export const deleteNetwork = async (network) => {
  const { error } = await supabase.from('trail_networks').delete().eq('id', network.id)
  if (error) throw error
}

// The tools of the stinettverk editor, in the order shown. Each is an edit kind of its own, because the
// database applies one change at a time and may re-join the lines after it.
export const NETWORK_TOOLS = [
  { kind: 'network-part', label: 'Velg sti' },
  { kind: 'network-path', label: 'Legg til sti' },
  { kind: 'network-style', label: 'Farge og type' },
  { kind: 'network-shape', label: 'Flytt punkter' },
  { kind: 'network-remove', label: 'Fjern sti' },
  { kind: 'network', label: 'Navn og info' },
]

// The tools that work on a stretch between two clicks, unless set to `whole`
export const picksStretch = ({ kind, draft }) => (kind === 'network-style' || kind === 'network-remove') && !draft.whole

// The colour and line type of one part, null where it varies along it
export const partStyle = (network, part) => networkStyle({
  segments: splitAlong(network.segments, part).on.filter((s) => partLengthM(s.line) > 1),
})

// The pieces of one part with `style` on them; a null colour or line type is left as it is per piece
export const restyledPart = (network, part, { color, kind }) => splitAlong(network.segments, part).on
  .map((s) => ({ ...s, color: color || s.color, kind: kind || s.kind }))

// What a tool starts from. `part` is the one clicked in the map, for 'network-part'. `whole` makes 'network-style' apply to the whole network instead of a stretch,
// and 'network-remove' to one part, from junction to junction;
// `style` carries the last used colour and line type over to the next path or stretch.
export const networkToolDraft = (tool, network, { whole = false, style, part = null } = {}) => {
  if (tool === 'network-part') return { part, ...(network.parts[part] ? partStyle(network, network.parts[part]) : { color: null, kind: null }) }
  if (tool === 'network-path') return { points: [], ...(style || startStyle(network)) }
  if (tool === 'network-style') {
    return whole ? { whole, ...networkStyle(network) } : { whole, from: null, to: null, ...(style || startStyle(network)) }
  }
  if (tool === 'network-shape') return { segments: network.segments.map((s) => ({ ...s, line: s.line.map((ll) => [...ll]) })) }
  if (tool === 'network-remove') return whole ? { whole, part: null } : { whole, from: null, to: null }
  return { name: network.name, hub: network.hubId || '', desc: network.desc }
}

// Whether leaving the tool would lose something. A colour picked for a path or stretch that isn't drawn
// yet doesn't count.
export const networkEditDirty = (edit, network) => {
  const { kind, draft } = edit
  if (kind === 'network-path') return draft.points.length > 0
  if (picksStretch(edit)) return Boolean(draft.from)
  if (kind === 'network-remove') return draft.part != null
  return JSON.stringify(draft) !== JSON.stringify(networkToolDraft(kind, network, { whole: draft.whole, part: draft.part }))
}

const PATH_FIELD = 'sti (minst 2 punkter)'

export const missingNetworkFields = (edit) => {
  const { kind, id, draft } = edit
  const missing = []
  if (kind === 'network' && !draft.name.trim()) missing.push('navn')
  if ((kind === 'network-path' || (kind === 'network' && !id)) && (draft.points || []).length < 2) missing.push(PATH_FIELD)
  if (kind === 'network-remove' && draft.whole && draft.part == null) missing.push('bit å fjerne')
  if (kind === 'network-shape' && !draft.segments.some((s) => s.line.length >= 2)) missing.push(PATH_FIELD)
  if (kind === 'network-part' && draft.part == null) missing.push('sti (trykk på en i kartet)')
  if (picksStretch(edit) && (!draft.from || !draft.to)) missing.push('strekning (trykk to steder på nettverket)')
  if (kind === 'network-style' && !draft.whole && (!draft.color || !draft.kind)) missing.push('farge og linjetype')
  return missing
}
