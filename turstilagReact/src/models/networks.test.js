import { describe, expect, it, vi } from 'vitest'

const rows = vi.hoisted(() => [])
vi.mock('../lib/supabase', () => ({ supabase: { from: () => ({ select: async () => ({ data: rows, error: null }) }) } }))

const {
  DEFAULT_SNAP_M, DEFAULT_STYLE, LINE_COLORS, insertNetworkVertex, loadNetworks, NETWORK_TOOLS, networkEditDirty, networkMakeup, networkPath, networkStyle, networkToolDraft, partStyle, readSnapM, startStyle, missingNetworkFields, moveNetworkVertex, nearestOnNetwork, networkLengthM, networkNodes, partLengthM, restyledPart, snapToNode, splitAlong,
} = await import('./networks')

// A loop with a spur: the loop is one closed part through J, the spur another part from J outwards,
// and a third part J -> K
const J = [58.77, 5.85]
const K = [58.772, 5.85]
const loop = [J, [58.771, 5.852], [58.771, 5.848], J]
const spur = [J, [58.769, 5.85]]
const branch = [J, K]

describe('network nodes', () => {
  it('counts a loop twice at its node, so the loop plus two branches make a junction', () => {
    const nodes = networkNodes([loop, spur, branch])
    expect(nodes.find((n) => n.ll === J).degree).toBe(4)
    expect(networkNodes([loop, spur, branch]).filter((n) => n.degree >= 3)).toHaveLength(1)
    expect(nodes.filter((n) => n.degree === 1)).toHaveLength(2)
  })

  it('has no junction for a loop on its own', () => {
    expect(networkNodes([loop]).filter((n) => n.degree >= 3)).toHaveLength(0)
  })
})

describe('nearest point on the network', () => {
  it('lands on the line between vertices, not just on a vertex', () => {
    // 3 m east of the middle of J -> K
    const near = nearestOnNetwork([58.771, 5.85005], [branch])
    expect(near.ll).toEqual([58.771, 5.85])
    expect(near.distM).toBeGreaterThan(2)
    expect(near.distM).toBeLessThan(4)
  })

  it('stops at the end of a segment', () => {
    const near = nearestOnNetwork([58.775, 5.85], [branch])
    expect(near.ll).toEqual(K)
  })

  it('finds nothing on an empty network', () => {
    expect(nearestOnNetwork(J, [])).toBeNull()
  })
})

it('measures a part', () => {
  expect(partLengthM(branch)).toBeGreaterThan(220)
  expect(partLengthM(branch)).toBeLessThan(225)
})

it('adds up the whole network', () => {
  expect(networkLengthM({ parts: [branch, spur] })).toBeCloseTo(partLengthM(branch) + partLengthM(spur))
  expect(networkLengthM({ parts: [] })).toBe(0)
})

describe('missing fields', () => {
  it('needs a name, and a first path for a new network', () => {
    expect(missingNetworkFields({ kind: 'network', id: null, draft: { name: '', points: [] } })).toEqual(['navn', 'sti (minst 2 punkter)'])
    expect(missingNetworkFields({ kind: 'network', id: '1', draft: { name: 'Lima' } })).toEqual([])
  })

  it('needs a path to add, and a part to remove', () => {
    expect(missingNetworkFields({ kind: 'network-path', id: '1', draft: { points: [J] } })).toHaveLength(1)
    expect(missingNetworkFields({ kind: 'network-remove', id: '1', draft: { whole: true, part: null } })).toEqual(['bit å fjerne'])
    expect(missingNetworkFields({ kind: 'network-remove', id: '1', draft: { whole: true, part: 0 } })).toEqual([])
  })
})

describe('dragging vertices', () => {
  it('moves a junction in every part that meets there', () => {
    const to = [58.7701, 5.8501]
    const parts = moveNetworkVertex([loop, spur, branch], J, to)
    expect(parts.every((part) => part.some((ll) => ll === to))).toBe(true)
    expect(parts[0][0]).toBe(to)
    expect(parts[0][3]).toBe(to)
  })

  it('snaps a dragged dead end onto another part of the network', () => {
    const end = spur[1]
    // Dragged to 3 m beside the middle of J -> K, which doesn't contain the spur's end
    const parts = moveNetworkVertex([spur, [[58.775, 5.84], [58.775, 5.86]]], end, [58.77503, 5.85])
    expect(parts[0][1]).toEqual([58.775, 5.85])
  })

  it('snaps nothing with festeavstand 0', () => {
    const end = spur[1]
    const to = [58.77503, 5.85]
    const parts = moveNetworkVertex([spur, [[58.775, 5.84], [58.775, 5.86]]], end, to, 0)
    expect(parts[0][1]).toBe(to)
  })

  it('falls back to the default festeavstand without storage', () => {
    expect(readSnapM()).toBe(DEFAULT_SNAP_M)
  })

  it('inserts a vertex into one part only', () => {
    const parts = insertNetworkVertex([spur, branch], 1, 1, [58.771, 5.851])
    expect(parts[0]).toBe(spur)
    expect(parts[1]).toEqual([J, [58.771, 5.851], K])
  })

  it('needs at least one line to save', () => {
    expect(missingNetworkFields({ kind: 'network-shape', id: '1', draft: { segments: [{ line: branch }] } })).toEqual([])
    expect(missingNetworkFields({ kind: 'network-shape', id: '1', draft: { segments: [] } })).toEqual(['sti (minst 2 punkter)'])
  })
})

describe('the way between two points', () => {
  it('follows one part between two points on it', () => {
    const path = networkPath([branch], [58.7705, 5.85001], [58.7715, 5.85001])
    expect(path[0]).toEqual([58.7705, 5.85])
    expect(path[path.length - 1]).toEqual([58.7715, 5.85])
    expect(partLengthM(path)).toBeGreaterThan(100)
    expect(partLengthM(path)).toBeLessThan(120)
  })

  it("crosses a junction, through the network's own vertices", () => {
    // From the middle of the spur (55 m south of J) to 166 m north of J on J -> K, above the loop
    const path = networkPath([loop, spur, branch], [58.7695, 5.85], [58.7715, 5.85])
    expect(path).toContainEqual(J)
    expect(partLengthM(path)).toBeGreaterThan(215)
    expect(partLengthM(path)).toBeLessThan(230)
  })

  it('takes the shorter way round a loop', () => {
    // Both points on the loop, near J on either side: the short way is through J, not round the loop
    const path = networkPath([loop], [58.7701, 5.8502], [58.7701, 5.8498])
    expect(path).toContainEqual(J)
  })

  it('finds nothing between two disconnected networks', () => {
    expect(networkPath([branch, [[58.80, 5.90], [58.81, 5.90]]], J, [58.805, 5.90])).toBeNull()
  })
})

describe('styles', () => {
  const seg = (color, kind) => ({ color, kind, line: branch })

  it("reads a network's style where it is the same throughout", () => {
    expect(networkStyle({ segments: [seg('bla', 'turvei'), seg('bla', 'turvei')] })).toEqual({ color: 'bla', kind: 'turvei' })
    expect(networkStyle({ segments: [seg('bla', 'turvei'), seg('rod', 'turvei')] })).toEqual({ color: null, kind: 'turvei' })
  })

  it("starts a new path in the network's style, or the default where it varies", () => {
    expect(startStyle({ segments: [seg('lilla', 'vei')] })).toEqual({ color: 'lilla', kind: 'vei' })
    expect(startStyle({ segments: [seg('bla', 'vei'), seg('rod', 'tursti')] })).toEqual({ color: DEFAULT_STYLE.color, kind: DEFAULT_STYLE.kind })
  })
})

describe('the editor tools', () => {
  const network = {
    id: '1', name: 'Lima', hubId: null, desc: '', parts: [branch, spur],
    segments: [{ color: 'rod', kind: 'tursti', line: branch }, { color: 'bla', kind: 'tursti', line: spur }],
  }
  const open = (kind, options) => ({ kind, id: '1', draft: networkToolDraft(kind, network, options) })
  const change = (edit, patch) => ({ ...edit, draft: { ...edit.draft, ...patch } })

  it('has nothing to save when a tool is opened', () => {
    NETWORK_TOOLS.forEach(({ kind }) => expect(networkEditDirty(open(kind), network)).toBe(false))
    expect(networkEditDirty(open('network-style', { whole: true }), network)).toBe(false)
  })

  it('has something to save once the tool is used', () => {
    expect(networkEditDirty(change(open('network-path'), { points: [J] }), network)).toBe(true)
    expect(networkEditDirty(change(open('network-style'), { from: J }), network)).toBe(true)
    expect(networkEditDirty(change(open('network-style', { whole: true }), { color: 'bla' }), network)).toBe(true)
    expect(networkEditDirty(change(open('network-shape'), { segments: [] }), network)).toBe(true)
    expect(networkEditDirty(change(open('network-remove', { whole: true }), { part: 0 }), network)).toBe(true)
    expect(networkEditDirty(change(open('network'), { name: 'Lima nord' }), network)).toBe(true)
  })

  it('does not count a colour picked before anything is drawn', () => {
    expect(networkEditDirty(change(open('network-path'), { color: 'bla' }), network)).toBe(false)
    expect(networkEditDirty(change(open('network-style'), { color: 'bla' }), network)).toBe(false)
  })

  it('starts a clicked path from its own colour and line type', () => {
    const edit = open('network-part', { part: 1 })
    expect(edit.draft).toEqual({ part: 1, color: 'bla', kind: 'tursti' })
    expect(networkEditDirty(edit, network)).toBe(false)
    expect(networkEditDirty(change(edit, { kind: 'turvei' }), network)).toBe(true)
    expect(missingNetworkFields(edit)).toEqual([])
    expect(missingNetworkFields(open('network-part'))).toHaveLength(1)
  })

  it('keeps the line types along a path when only its colour is changed, and the other way round', () => {
    const mid = [58.7711, 5.85]
    const mixed = { ...network, parts: [branch], segments: [{ color: 'rod', kind: 'tursti', line: [J, mid] }, { color: 'bla', kind: 'tursti', line: [mid, K] }] }
    expect(partStyle(mixed, branch)).toEqual({ color: null, kind: 'tursti' })
    expect(restyledPart(mixed, branch, { color: null, kind: 'turvei' })).toEqual([
      { color: 'rod', kind: 'turvei', line: [J, mid] }, { color: 'bla', kind: 'turvei', line: [mid, K] },
    ])
    expect(restyledPart(mixed, branch, { color: 'lilla', kind: null }).map((s) => s.color)).toEqual(['lilla', 'lilla'])
  })

  it('copies the lines, so dragging leaves the network alone', () => {
    expect(open('network-shape').draft.segments[0].line).not.toBe(branch)
  })

  it('needs no stretch when the style is for the whole network', () => {
    expect(missingNetworkFields(open('network-style', { whole: true }))).toEqual([])
    expect(missingNetworkFields(open('network-style'))).toHaveLength(1)
  })
})

describe('removing a stretch', () => {
  const red = { color: 'rod', kind: 'tursti' }
  const blue = { color: 'bla', kind: 'turvei' }
  const at = (lat) => [lat, 5.85]
  const total = (segments) => segments.reduce((sum, s) => sum + partLengthM(s.line), 0)

  it('cuts the middle out of a line and leaves both ends with its style', () => {
    const path = networkPath([branch], at(58.7705), at(58.7715))
    const left = splitAlong([{ ...red, line: branch }], path).off
    expect(left).toEqual([{ ...red, line: [J, at(58.7705)] }, { ...red, line: [at(58.7715), K] }])
  })

  it('leaves the other paths at a junction whole', () => {
    const parts = [loop, spur, branch]
    const path = networkPath(parts, J, at(58.7715))
    const left = splitAlong(parts.map((line) => ({ ...red, line })), path).off
    expect(left.map((s) => s.line)).toEqual([loop, spur, [at(58.7715), K]])
  })

  it('follows the line across a change of style that the network has no vertex for', () => {
    const segments = [{ ...red, line: [J, at(58.7711)] }, { ...blue, line: [at(58.7711), K] }]
    const path = networkPath([branch], at(58.7705), at(58.7715))
    const left = splitAlong(segments, path).off
    expect(left).toEqual([{ ...red, line: [J, at(58.7705)] }, { ...blue, line: [at(58.7715), K] }])
  })

  it('removes a stretch over several vertices and a junction', () => {
    const parts = [loop, spur, branch]
    const path = networkPath(parts, [58.7695, 5.85], at(58.7715))
    const left = splitAlong(parts.map((line) => ({ ...red, line })), path).off
    expect(total(left)).toBeCloseTo(partLengthM(loop) + partLengthM(spur) + partLengthM(branch) - partLengthM(path), 0)
    expect(left[0].line).toEqual(loop)
  })

  it('leaves nothing when all of it goes', () => {
    expect(splitAlong([{ ...red, line: branch }], networkPath([branch], J, K)).off).toEqual([])
  })

  it('moves a click beside a dead end onto it, but not onto the other end of the stretch', () => {
    expect(snapToNode(at(58.77195), [branch])).toEqual(K)
    expect(snapToNode(at(58.7715), [branch])).toEqual(at(58.7715))
    expect(snapToNode(at(58.77195), [branch], K)).toEqual(at(58.77195))
  })
})

it('reads the old dark blue as purple, and an unknown colour as the default', async () => {
  const geometry = { type: 'LineString', coordinates: branch.map(([lat, lng]) => [lng, lat]) }
  const segments = ['morkebla', 'lilla', 'gra', 'ukjent'].map((color) => ({ color, kind: 'tursti', geometry }))
  rows.splice(0, rows.length, { id: 1, name: 'Lima', geometry, segments })
  const [network] = await loadNetworks()
  expect(network.segments.map((s) => s.color)).toEqual(['lilla', 'lilla', 'gra', DEFAULT_STYLE.color])
  expect(network.segments.every((s) => LINE_COLORS[s.color])).toBe(true)
})

describe('networkMakeup', () => {
  it('sums the length per colour and line type, in legend order', () => {
    const line = [[58.77, 5.85], [58.78, 5.85]]
    const network = { segments: [{ line, color: 'lilla', kind: 'tursti' }, { line, color: 'rod', kind: 'tursti' }, { line, color: 'lilla', kind: 'vei' }] }
    const one = partLengthM(line)
    expect(networkMakeup(network, 'color')).toEqual([{ key: 'rod', lengthM: one }, { key: 'lilla', lengthM: 2 * one }])
    expect(networkMakeup(network, 'kind')).toEqual([{ key: 'vei', lengthM: one }, { key: 'tursti', lengthM: 2 * one }])
    expect(networkMakeup({ segments: [] }, 'color')).toEqual([])
  })
})
