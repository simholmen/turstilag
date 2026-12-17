import { describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({ rows: [], calls: [] }))
vi.mock('../lib/supabase', () => ({
  supabase: {
    from: () => ({ select: async () => ({ data: db.rows, error: null }) }),
    rpc: async (name, args) => { db.calls.push([name, args]); return { error: null } },
  },
}))

const {
  GROUP_COLORS, groupEditDirty, groupLengthM, groupNetworks, groupToolDraft, loadGroups, losingGroups, missingGroupFields, nextColor, saveGroupPaths, tapPath,
  tapStretch, togglePaths, unassignedLengthM, undoPaths,
} = await import('./maintenance')
const { partLengthM } = await import('./networks')

// Two paths meeting at J, and another stinettverk with a single path
const J = [58.77, 5.85]
const west = [[58.77, 5.84], J]
const east = [J, [58.77, 5.86]]
const network = { id: '1', name: 'Fjellet', parts: [west, east] }
const other = { id: '2', name: 'Skogen', parts: [[[58.78, 5.84], [58.78, 5.85]]] }
const group = (id, stretches, rest) => ({ id, name: `Gruppe ${id}`, color: GROUP_COLORS[0], members: [], stretches, ...rest })
const draftOf = (g, scope) => groupToolDraft('group-paths', g, { scope })

describe('picking paths', () => {
  it('gives a path to the group, and takes it away when tapped again', () => {
    const start = draftOf(group('1', []))
    const added = { ...start, ...tapPath(start, network, 0) }
    expect(groupLengthM(added)).toBeCloseTo(partLengthM(west), 1)
    const removed = { ...added, ...tapPath(added, network, 0) }
    expect(removed.stretches).toHaveLength(0)
  })

  it('gives the whole path when the group has only some of it, without counting any of it twice', () => {
    const half = [{ networkId: '1', line: [[58.77, 5.84], [58.77, 5.845]] }]
    expect(groupLengthM({ stretches: togglePaths(half, '1', [west]) })).toBeCloseTo(partLengthM(west), 1)
  })

  it('takes one path out of a stretch running over several, and leaves the rest', () => {
    const both = [{ networkId: '1', line: [west[0], J, east[1]] }]
    expect(groupLengthM({ stretches: togglePaths(both, '1', [west]) })).toBeCloseTo(partLengthM(east), 1)
  })

  it('gives and takes away a whole stinettverk without touching the others', () => {
    const start = draftOf(group('1', [{ networkId: '2', line: other.parts[0] }]), 'network')
    const added = { ...start, ...tapPath(start, network, 0) }
    expect(groupNetworks(added, [network, other]).map((n) => n.network.id)).toEqual(['1', '2'])
    const removed = { ...added, ...tapPath(added, network, 1) }
    expect(groupNetworks(removed, [network, other]).map((n) => n.network.id)).toEqual(['2'])
  })

  it('marks a stretch between two taps across a junction, on one stinettverk', () => {
    const start = draftOf(group('1', []), 'stretch')
    const started = { ...start, ...tapStretch(start, [network, other], [58.77, 5.845]) }
    expect(started.from.networkId).toBe('1')
    expect(groupEditDirty({ kind: 'group-paths', draft: started }, group('1', []))).toBe(false)
    expect(tapStretch(started, [network, other], [58.78, 5.845]).error).toBeTruthy()
    const done = { ...started, ...tapStretch(started, [network, other], [58.77, 5.855]) }
    expect(groupLengthM(done)).toBeCloseTo(partLengthM([[58.77, 5.845], [58.77, 5.855]]), 0)
    expect(done.from).toBeNull()
  })

  it('ignores a tap far from any path', () => {
    expect(tapStretch(draftOf(group('1', []), 'stretch'), [network], [58.9, 5.9]).error).toBeTruthy()
  })

  it('undoes one change at a time', () => {
    const start = draftOf(group('1', []))
    const one = { ...start, ...tapPath(start, network, 0) }
    const two = { ...one, ...tapPath(one, network, 1) }
    const back = { ...two, ...undoPaths(two) }
    expect(back.stretches).toBe(one.stretches)
    expect(groupEditDirty({ kind: 'group-paths', draft: { ...back, ...undoPaths(back) } }, group('1', []))).toBe(false)
  })
})

describe('groups', () => {
  it('names the groups that lose paths, and only those', () => {
    const mine = group('1', [])
    const loser = group('2', [{ networkId: '1', line: west }])
    const neighbour = group('3', [{ networkId: '1', line: east }])
    const draft = draftOf(mine)
    const changed = { ...draft, ...tapPath(draft, network, 0) }
    expect(losingGroups(changed, mine, [mine, loser, neighbour]).map((g) => g.id)).toEqual(['2'])
    expect(losingGroups(draft, mine, [mine, loser, neighbour])).toEqual([])
  })

  it('saves only the stinettverk that changed, in the database\'s coordinate order', async () => {
    const mine = group('7', [{ networkId: '2', line: other.parts[0] }])
    const draft = draftOf(mine)
    await saveGroupPaths(mine, tapPath(draft, network, 0).stretches)
    expect(db.calls.pop()).toEqual(['set_maintenance_stretches', {
      for_group: 7, networks: [{ network_id: 1, lines: [west.map(([lat, lng]) => [lng, lat])] }],
    }])
  })

  it('sends an emptied stinettverk, so its stretches are removed', async () => {
    const mine = group('7', [{ networkId: '1', line: west }])
    await saveGroupPaths(mine, tapPath(draftOf(mine), network, 0).stretches)
    expect(db.calls.pop()[1].networks).toEqual([{ network_id: 1, lines: [] }])
  })

  it('counts the paths without a group', () => {
    expect(unassignedLengthM([network], [group('1', [{ networkId: '1', line: west }])])).toBeCloseTo(partLengthM(east), 1)
  })

  it('loads groups by name, and starts a new one in an unused colour', async () => {
    db.rows = [
      { id: 2, name: 'Ås', color: GROUP_COLORS[0], members: null, stretches: null },
      { id: 1, name: 'Berg', color: GROUP_COLORS[1], members: [{ name: 'Kari', phone: '900 00 000' }], stretches: [{ network_id: 1, geometry: { coordinates: [[5.84, 58.77], [5.85, 58.77]] } }] },
    ]
    const groups = await loadGroups()
    expect(groups.map((g) => g.name)).toEqual(['Berg', 'Ås'])
    expect(groups[0].stretches).toEqual([{ networkId: '1', line: west }])
    expect(groups[0].members).toEqual([{ name: 'Kari', phone: '900 00 000', email: '' }])
    expect(nextColor(groups)).toBe(GROUP_COLORS[2])
  })

  it('needs a name, and does not count an empty person field as a change', () => {
    const mine = group('1', [])
    const draft = groupToolDraft('group', mine)
    expect(groupEditDirty({ kind: 'group', draft }, mine)).toBe(false)
    expect(groupEditDirty({ kind: 'group', draft: { ...draft, members: [{ name: 'Ola', phone: '', email: '' }] } }, mine)).toBe(true)
    expect(missingGroupFields({ kind: 'group', draft: { ...draft, name: ' ' } })).toHaveLength(1)
    expect(missingGroupFields({ kind: 'group', draft: { ...draft, members: [{ name: '', phone: '900', email: '' }] } })).toHaveLength(1)
  })
})
