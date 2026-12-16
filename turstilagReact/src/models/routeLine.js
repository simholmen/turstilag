// The line of a route: how it closes on itself, and moving its start without drawing it again (admin). Start
// and end aren't stored: they are the first and last point of the line, and kms, order and parking all
// follow from it.
import { distanceM } from './geometry'
import { locateOnNetwork } from './networks'

// A route that ends this close to where it started is drawn all the way round, or out and back
export const SAME_PLACE_M = 50

// A loop with a stem is drawn once round and ends where it meets itself, this close. The last stretch
// before the end is left out of the comparison, being close to it anyway.
const MEETS_ITSELF_M = 30
const LAST_STRETCH_M = 200

// The line from the start to where the route meets itself at its end: the way back that isn't drawn.
// Null when it ends somewhere else; next to nothing for a loop drawn all the way round.
export const stemOf = (line) => {
  let left = LAST_STRETCH_M
  let i = line.length - 1
  while (i > 0 && left > 0) {
    left -= distanceM(line[i], line[i - 1])
    i -= 1
  }
  const at = i > 0 ? locateOnNetwork(line[line.length - 1], [line.slice(0, i + 1)]) : null
  return at && at.distM <= MEETS_ITSELF_M ? [...line.slice(0, at.seg + 1), at.ll] : null
}

export const lineKm = (line) => line.reduce((sum, ll, i) => (i ? sum + distanceM(line[i - 1], ll) : 0), 0) / 1000

// A stem shorter than this is just a loop that isn't drawn quite shut
const MIN_STEM_M = 5
const SAME_POINT_M = 0.5
// As the database: an end further off the route than this isn't on it
const ON_ROUTE_M = 2

// How the line is drawn: 'loop' (all the way round), 'stem' (out along a stem, round, and ending where it
// meets itself) or 'line' (one end to the other: A–B, tur-retur, or a rundtur that doesn't close)
const formOf = (latLngs, shape) => {
  if (shape !== 'rundtur' || latLngs.length < 3) return { form: 'line' }
  const stem = stemOf(latLngs)
  if (stem && lineKm(stem) * 1000 > MIN_STEM_M) {
    // The stem is the line's own points before `after`, then the junction
    return { form: 'stem', junction: stem[stem.length - 1], after: stem.length - 1 }
  }
  return { form: distanceM(latLngs[0], latLngs[latLngs.length - 1]) <= SAME_PLACE_M ? 'loop' : 'line' }
}

// Only a round can start anywhere along it
export const canPickStart = (route) => formOf(route.latLngs, route.shape).form !== 'line'

// The nearest point on the line to `ll`, and how far off it is
export const nearestOnLine = (ll, latLngs) => {
  const at = latLngs.length > 1 ? locateOnNetwork(ll, [latLngs]) : null
  return at && { ll: at.ll, distM: at.distM }
}

const tidy = (points) => points.filter((ll, i) => !i || distanceM(points[i - 1], ll) > SAME_POINT_M)

const loopFrom = (loop, ll) => {
  const at = locateOnNetwork(ll, [loop])
  return tidy([at.ll, ...loop.slice(at.seg + 1), ...loop.slice(0, at.seg + 1), at.ll])
}

const startAt = (latLngs, shape, ll) => {
  const { form, junction, after } = formOf(latLngs, shape)
  if (form === 'line') return { latLngs, dropsStem: false }
  if (form === 'loop') return { latLngs: loopFrom(latLngs, ll), dropsStem: false }
  const at = locateOnNetwork(ll, [latLngs])
  const stem = [...latLngs.slice(0, after), junction]
  const onStem = locateOnNetwork(ll, [stem])
  // On the stem it gets shorter; on the round itself there is no stem to walk
  if (onStem.distM <= at.distM + SAME_POINT_M) {
    return { latLngs: tidy([onStem.ll, ...stem.slice(onStem.seg + 1), ...latLngs.slice(after)]), dropsStem: false }
  }
  return { latLngs: loopFrom([junction, ...latLngs.slice(after)], ll), dropsStem: true }
}

// The other way round. With a stem only the round itself turns, or the start would end up in the middle.
const turned = (latLngs, shape) => {
  const { form, junction, after } = formOf(latLngs, shape)
  if (form !== 'stem') return [...latLngs].reverse()
  return tidy([...latLngs.slice(0, after), junction, ...latLngs.slice(after).reverse(), junction])
}

// The line as the draft { start, reversed } wants it. `dropsStem`: the shared way in and out is left out.
export const restartRoute = (route, { start, reversed }) => {
  const moved = start ? startAt(route.latLngs, route.shape, start) : { latLngs: route.latLngs, dropsStem: false }
  return { ...moved, latLngs: reversed ? turned(moved.latLngs, route.shape) : moved.latLngs }
}

const metresAlong = (line) => line.reduce((sums, ll, i) => [...sums, i ? sums[i - 1] + distanceM(line[i - 1], ll) : 0], [])

const measure = (line) => {
  const sums = metresAlong(line)
  return {
    total: sums[sums.length - 1],
    locate: (ll) => {
      const at = locateOnNetwork(ll, [line])
      return { m: sums[at.seg] + at.t * (sums[at.seg + 1] - sums[at.seg]), distM: at.distM }
    },
    pointAt: (m) => {
      const i = Math.max(1, sums.findIndex((s) => s >= m))
      const t = (m - sums[i - 1]) / ((sums[i] - sums[i - 1]) || 1)
      return [0, 1].map((k) => line[i - 1][k] + t * (line[i][k] - line[i - 1][k]))
    },
  }
}

// The stretches that wouldn't work on the new line. An omvei replaces the part between its ends, always the
// one without the start: with the start moved in between them, it would replace the rest of the route.
export const stretchesInTheWay = (route, latLngs) => {
  if (latLngs.length < 2 || route.latLngs.length < 2) return []
  const before = measure(route.latLngs)
  const now = measure(latLngs)
  return route.alternatives.filter((alt) => {
    if (alt.detached || alt.latLngs.length < 2) return false
    const ends = [alt.latLngs[0], alt.latLngs[alt.latLngs.length - 1]]
    if (alt.kind === 'avstikker') return Math.min(...ends.map((ll) => now.locate(ll).distM)) > ON_ROUTE_M
    const to = ends.map(now.locate)
    if (to.some((p) => p.distM > ON_ROUTE_M)) return true
    const [a, b] = ends.map((ll) => before.locate(ll).m).sort((x, y) => x - y)
    const [from, until] = to.map((p) => p.m).sort((x, y) => x - y)
    // Points on the part it replaces today must be on the part it would replace
    const kept = [0.25, 0.5, 0.75].filter((t) => {
      const { m } = now.locate(before.pointAt(a + t * (b - a)))
      return m >= from && m <= until
    })
    return kept.length < 2
  })
}

// Arrows that show which way a line is walked, as [{ ll, deg }], clockwise from north
export const directionArrows = (latLngs, count = 10) => {
  if (latLngs.length < 2) return []
  const line = measure(latLngs)
  const reach = Math.min(20, line.total / (count * 4))
  return Array.from({ length: count }, (_, i) => {
    const m = ((i + 0.5) / count) * line.total
    const [lat1, lng1] = line.pointAt(m - reach)
    const [lat2, lng2] = line.pointAt(m + reach)
    const deg = Math.atan2((lng2 - lng1) * Math.cos(lat1 * (Math.PI / 180)), lat2 - lat1) * (180 / Math.PI)
    return { ll: line.pointAt(m), deg }
  })
}
