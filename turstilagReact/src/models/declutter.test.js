import { describe, expect, it } from 'vitest'
import { clusterPoints, placeLabels } from './declutter'

describe('clusterPoints', () => {
  it('gathers points close together and leaves the others alone', () => {
    const points = [{ x: 0, y: 0, item: 'a' }, { x: 200, y: 0, item: 'b' }, { x: 20, y: 0, item: 'c' }]
    expect(clusterPoints(points, 40)).toEqual([{ x: 10, y: 0, items: ['a', 'c'] }, { x: 200, y: 0, items: ['b'] }])
  })

  it('keeps every point', () => {
    const points = Array.from({ length: 50 }, (_, i) => ({ x: (i * 37) % 300, y: (i * 53) % 200, item: i }))
    const items = clusterPoints(points, 40).flatMap((c) => c.items)
    expect(items.sort((a, b) => a - b)).toEqual(points.map((p) => p.item))
  })
})

describe('placeLabels', () => {
  const label = (id, x, more) => ({ id, group: id, x, y: 0, width: 100, height: 20, room: 0, ...more })
  const ids = (...args) => placeLabels(...args).map((l) => l.id)

  it('leaves out a label that would cover one placed before it, or a point', () => {
    expect(ids([label('a', 0), label('b', 50), label('c', 150)])).toEqual(['a', 'c'])
    expect(ids([label('a', 0), label('c', 150)], [{ x: 0, y: 0, width: 28, height: 28 }])).toEqual(['c'])
  })

  it('names an eiendom once, and again only where a teig has room', () => {
    const teiger = [label('a1', 0), label('a2', 200, { room: 60 }), label('a3', 400, { room: 140 })].map((l) => ({ ...l, group: 'a' }))
    expect(ids(teiger)).toEqual(['a1', 'a3'])
  })

  it('always names the chosen eiendom', () => {
    expect(ids([label('a', 0, { always: true })], [{ x: 0, y: 0, width: 28, height: 28 }])).toEqual(['a'])
  })
})
