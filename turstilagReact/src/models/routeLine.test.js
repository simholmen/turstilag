import { describe, expect, it, vi } from 'vitest'

vi.mock('../lib/supabase', () => ({ supabase: {} }))

const { canPickStart, directionArrows, lineKm, restartRoute, stretchesInTheWay } = await import('./routeLine')

// A square of about 550 m a side, walked north first
const A = [58.77, 5.85]
const B = [58.775, 5.85]
const C = [58.775, 5.86]
const D = [58.77, 5.86]
const HOME = [58.765, 5.85]
const loop = { shape: 'rundtur', latLngs: [A, B, C, D, A], alternatives: [] }
// From HOME to A, round the square, and back to A: the way home isn't drawn
const stem = { ...loop, latLngs: [HOME, A, B, C, D, A] }
const keep = { start: null, reversed: false }
const lineOf = (route, draft) => restartRoute(route, { ...keep, ...draft }).latLngs

describe('moving the start of a route', () => {
  it('leaves the line alone until something is chosen', () => {
    expect(lineOf(loop, {})).toEqual(loop.latLngs)
  })

  it('turns an A–B, a tur-retur and a loop end to end', () => {
    expect(lineOf({ shape: 'ab', latLngs: [A, B, C] }, { reversed: true })).toEqual([C, B, A])
    expect(lineOf({ shape: 'turretur', latLngs: [A, B] }, { reversed: true })).toEqual([B, A])
    expect(lineOf(loop, { reversed: true })).toEqual([A, D, C, B, A])
  })

  it('turns only the round when it has a stem', () => {
    expect(lineOf(stem, { reversed: true })).toEqual([HOME, A, D, C, B, A])
  })

  it('starts a loop anywhere, all the way round and back', () => {
    const mid = [58.775, 5.855]
    expect(lineOf(loop, { start: mid })).toEqual([mid, C, D, A, B, mid])
    expect(lineOf(loop, { start: mid, reversed: true })).toEqual([mid, B, A, D, C, mid])
    expect(lineOf(loop, { start: C })).toEqual([C, D, A, B, C])
  })

  it('shortens the stem, or drops it when the start is on the round', () => {
    const half = [58.7675, 5.85]
    expect(restartRoute(stem, { start: half, reversed: false })).toEqual({ latLngs: [half, A, B, C, D, A], dropsStem: false })
    expect(restartRoute(stem, { start: C, reversed: false })).toEqual({ latLngs: [C, D, A, B, C], dropsStem: true })
  })

  it('only picks a start on a round that closes', () => {
    expect([loop, stem].map(canPickStart)).toEqual([true, true])
    expect(canPickStart({ shape: 'rundtur', latLngs: [A, B, C] })).toBe(false)
    expect(canPickStart({ shape: 'ab', latLngs: loop.latLngs })).toBe(false)
  })
})

describe('stretches in the way of a new start', () => {
  // Cuts the corner at B: from halfway up the first side to halfway along the second
  const omvei = { id: '1', kind: 'omvei', latLngs: [[58.7725, 5.85], [58.775, 5.855]] }
  const route = { ...loop, alternatives: [omvei] }
  const inTheWay = (r, draft) => stretchesInTheWay(r, lineOf(r, draft)).map((a) => a.id)

  it('stops a start between the ends of an omvei, which would then replace the rest of the route', () => {
    expect(inTheWay(route, { start: B })).toEqual(['1'])
    expect(inTheWay(route, { start: D })).toEqual([])
    expect(inTheWay(route, { reversed: true })).toEqual([])
    expect(inTheWay({ ...route, latLngs: stem.latLngs }, { reversed: true })).toEqual([])
  })

  it('stops an omvei from the start itself when the loop is turned', () => {
    const fromStart = { ...loop, alternatives: [{ ...omvei, latLngs: [A, C] }] }
    expect(inTheWay(fromStart, {})).toEqual([])
    expect(inTheWay(fromStart, { reversed: true })).toEqual(['1'])
  })

  it('stops losing the place an avstikker leaves from', () => {
    const r = { ...stem, alternatives: [{ id: '2', kind: 'avstikker', latLngs: [[58.767, 5.85], [58.767, 5.84]] }] }
    expect(inTheWay(r, { start: C })).toEqual(['2'])
    expect(inTheWay(r, { reversed: true })).toEqual([])
  })
})

it('points the arrows the way the line is walked', () => {
  expect(directionArrows([A, B], 2).map((a) => Math.round(a.deg))).toEqual([0, 0])
  expect(directionArrows([B, A], 1).map((a) => Math.abs(Math.round(a.deg)))).toEqual([180])
  expect(directionArrows([A, D], 1)[0].deg).toBeCloseTo(90, 0)
  expect(lineKm([A, B])).toBeCloseTo(0.556, 2)
})
