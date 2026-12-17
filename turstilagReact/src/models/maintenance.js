import { supabase } from '../lib/supabase'
import { distanceM } from './geometry'
import { lineLayers, nearestOnNetwork, networkLengthM, networkPath, partLengthM, splitAlong } from './networks'

// Vedlikeholdsansvar: groups of people, each looking after some of the stinettverk's paths. A path has at
// most one group. Names and contact details of private persons: only admins can read them, also in the database.

const MEMBER_FIELDS = ['name', 'phone', 'email']

export const emptyMember = () => ({ name: '', phone: '', email: '' })

const toMember = (m) => Object.fromEntries(MEMBER_FIELDS.map((f) => [f, (typeof m?.[f] === 'string' ? m[f] : '').trim()]))

// A person with nothing filled in isn't saved
const cleanMembers = (members) => members.map(toMember).filter((m) => MEMBER_FIELDS.some((f) => m[f]))

// Far apart from each other, and from the grey of a path no one looks after. The map's own roads are red and its
// water blue, so those come late.
export const GROUP_COLORS = ['#8e1fb5', '#e07b00', '#0f8a6b', '#d63b8f', '#6b4423', '#2f6fd0', '#7d8a00', '#d7262e', '#283593']
export const UNASSIGNED_COLOR = '#6f7672'

// Solid lines in one colour whatever type the path is: thin grey without a group, wide in the group's colour with
// one. `open` is the group that is open.
export const maintenanceLayers = (color, open, scale) => lineLayers('vei', color || UNASSIGNED_COLOR, color ? (open ? 1 : 0) : -2.5, scale)

const toLine = (geometry) => geometry.coordinates.map(([lng, lat]) => [lat, lng])

// `stretches` are lines of { networkId, line }
const rowToGroup = (row) => ({
  id: String(row.id),
  name: row.name,
  color: row.color,
  members: cleanMembers(row.members || []),
  stretches: (row.stretches || []).map((s) => ({ networkId: String(s.network_id), line: toLine(s.geometry) })),
})

export const loadGroups = async () => {
  const { data, error } = await supabase.from('maintenance_groups_geojson').select('*')
  if (error) throw error
  return (data || []).map(rowToGroup).sort((a, b) => a.name.localeCompare(b.name, 'nb'))
}

const lengthOf = (stretches) => stretches.reduce((sum, s) => sum + partLengthM(s.line), 0)

export const groupLengthM = (group) => lengthOf(group.stretches)

// How much of the paths no group looks after
export const unassignedLengthM = (networks, groups) => Math.max(0, networks.reduce((sum, n) => sum + networkLengthM(n), 0)
  - groups.reduce((sum, g) => sum + groupLengthM(g), 0))

// How far the group looks after on each stinettverk, longest first
export const groupNetworks = (group, networks) => networks
  .map((network) => ({ network, lengthM: lengthOf(group.stretches.filter((s) => s.networkId === network.id)) }))
  .filter((n) => n.lengthM > 0)
  .sort((a, b) => b.lengthM - a.lengthM)

// The tools of the group editor, in the order shown
export const GROUP_TOOLS = [
  { kind: 'group-paths', label: 'Stier' },
  { kind: 'group', label: 'Navn og personer' },
]

// What a tap in the map picks in «Stier»
export const PATH_SCOPES = [
  ['part', 'Sti for sti'],
  ['stretch', 'En strekning'],
  ['network', 'Hele nettverket'],
]

// The first colour no other group has
export const nextColor = (groups) => {
  const used = new Set(groups.map((g) => g.color.toLowerCase()))
  return GROUP_COLORS.find((c) => !used.has(c)) || GROUP_COLORS[groups.length % GROUP_COLORS.length]
}

export const newGroupDraft = (groups) => ({ name: '', color: nextColor(groups), members: [emptyMember()] })

// `history` holds the stretches before each change, for «Angre siste». `from` is the first click of «En
// strekning», { networkId, ll }.
export const groupToolDraft = (tool, group, { scope = 'part' } = {}) => (tool === 'group-paths'
  ? { scope, stretches: group.stretches, history: [], from: null }
  : { name: group.name, color: group.color, members: group.members.length ? group.members.map((m) => ({ ...m })) : [emptyMember()] })

export const groupEditDirty = ({ kind, draft }, group) => {
  if (kind === 'group-paths') return draft.history.length > 0
  return draft.name !== group.name || draft.color !== group.color
    || JSON.stringify(cleanMembers(draft.members)) !== JSON.stringify(group.members)
}

export const missingGroupFields = ({ kind, draft }) => (kind !== 'group' ? [] : [
  !draft.name.trim() && 'navn på gruppa',
  cleanMembers(draft.members).some((m) => !m.name) && 'navn på en person',
].filter(Boolean))

// `stretches` of network `networkId` split by whether they lie along any of `paths`
const splitByPaths = (stretches, networkId, paths) => {
  let off = stretches.filter((s) => s.networkId === networkId)
  const on = []
  paths.forEach((path) => {
    const split = splitAlong(off, path)
    off = split.off
    on.push(...split.on)
  })
  return { on, off }
}

// A metre left over where two lines meet is not a difference one can see or tap
const SAME_M = 1

// Gives the group `paths`, lines of one network, or takes them away if it has all of them already
export const togglePaths = (stretches, networkId, paths) => {
  const { on, off } = splitByPaths(stretches, networkId, paths)
  const hadAll = lengthOf(on) >= paths.reduce((sum, path) => sum + partLengthM(path), 0) - SAME_M
  return [
    ...stretches.filter((s) => s.networkId !== networkId),
    ...off,
    ...(hadAll ? [] : paths.map((line) => ({ networkId, line }))),
  ]
}

const withStretches = (draft, stretches) => ({ stretches, history: [...draft.history, draft.stretches], from: null })

// What a tap on part `index` of `network` changes in the draft
export const tapPath = (draft, network, index) => withStretches(draft, togglePaths(
  draft.stretches, network.id, draft.scope === 'network' ? network.parts : [network.parts[index]],
))

// How far from a path a tap for the start or end of a stretch may be: a finger's width on the screen, and never
// less than this. The nearest path is taken.
const TAP_M = 25
const TAP_PX = 24

// What a tap at `ll`, on a map with `mPerPx` metres to a pixel, changes in «En strekning»: its start, then the stretch from there along the same
// stinettverk. { error } for a tap that can't be used.
export const tapStretch = (draft, networks, ll, mPerPx = 1) => {
  const { from } = draft
  const near = networks.filter((n) => n.parts.length && (!from || n.id === from.networkId))
    .map((n) => ({ network: n, ...nearestOnNetwork(ll, n.parts) }))
    .sort((a, b) => a.distM - b.distM)[0]
  if (!near || near.distM > Math.max(TAP_M, TAP_PX * mPerPx)) return { error: from ? 'Trykk på en sti i samme stinettverk' : 'Trykk på en sti' }
  if (!from) return { from: { networkId: near.network.id, ll: near.ll } }
  if (distanceM(from.ll, near.ll) < SAME_M) return { error: 'Trykk et annet sted på stien' }
  const path = networkPath(near.network.parts, from.ll, near.ll)
  if (!path) return { error: 'Fant ingen sti mellom de to stedene' }
  return withStretches(draft, togglePaths(draft.stretches, near.network.id, [path]))
}

export const undoPaths = (draft) => (draft.from
  ? { from: null }
  : { stretches: draft.history[draft.history.length - 1], history: draft.history.slice(0, -1) })

// The networks where the draft differs from what is saved. A changed network gets new stretches, so comparing
// the objects is enough.
const changedNetworkIds = (before, after) => {
  const ids = new Set([...before, ...after].map((s) => s.networkId))
  return [...ids].filter((id) => {
    const a = before.filter((s) => s.networkId === id)
    const b = after.filter((s) => s.networkId === id)
    return a.length !== b.length || a.some((s, i) => s !== b[i])
  })
}

// The other groups that lose paths when the draft is saved
export const losingGroups = (draft, group, groups) => {
  const ids = changedNetworkIds(group.stretches, draft.stretches)
  return groups.filter((g) => g.id !== group.id && ids.some((id) => {
    const paths = draft.stretches.filter((s) => s.networkId === id).map((s) => s.line)
    return lengthOf(splitByPaths(g.stretches, id, paths).on) > SAME_M
  }))
}

// Returns the id of the saved group
export const saveGroup = async (original, draft) => {
  const payload = { name: draft.name.trim(), color: draft.color, members: cleanMembers(draft.members) }
  if (!original) {
    const { data, error } = await supabase.from('maintenance_groups').insert(payload).select('id').single()
    if (error) throw error
    return String(data.id)
  }
  const { error } = await supabase.from('maintenance_groups').update(payload).eq('id', original.id)
  if (error) throw error
  return original.id
}

export const saveGroupPaths = async (group, stretches) => {
  const networks = changedNetworkIds(group.stretches, stretches).map((id) => ({
    network_id: Number(id),
    lines: stretches.filter((s) => s.networkId === id).map((s) => s.line.map(([lat, lng]) => [lng, lat])),
  }))
  const { error } = await supabase.rpc('set_maintenance_stretches', { for_group: Number(group.id), networks })
  if (error) throw error
}

export const deleteGroup = async (group) => {
  const { error } = await supabase.from('maintenance_groups').delete().eq('id', group.id)
  if (error) throw error
}
