// Keeps the map readable when many things are drawn at once. Everything here is in screen pixels at the
// current zoom, so the answer changes when the map is zoomed but not when it is moved.

// Gathers points lying within `radius` of each other: [{ x, y, items }], x and y being the middle of the items
export const clusterPoints = (points, radius) => {
  const clusters = []
  points.forEach(({ x, y, item }) => {
    let best = null
    let bestDist = radius
    clusters.forEach((c) => {
      const dist = Math.hypot(c.x - x, c.y - y)
      if (dist <= bestDist) { best = c; bestDist = dist }
    })
    if (!best) {
      clusters.push({ x, y, items: [item] })
      return
    }
    const n = best.items.length
    best.x = (best.x * n + x) / (n + 1)
    best.y = (best.y * n + y) / (n + 1)
    best.items.push(item)
  })
  return clusters
}

const overlaps = (a, b) => Math.abs(a.x - b.x) * 2 < a.width + b.width && Math.abs(a.y - b.y) * 2 < a.height + b.height

// Which labels there is room for, the first in the list going first. Labels and obstacles are boxes
// around their middle: { x, y, width, height }. A `group` (an eiendom with several teiger) is named once,
// and again only on teiger as wide as the label (`room`). `always` labels are placed whatever they cover.
export const placeLabels = (labels, obstacles = []) => {
  const taken = [...obstacles]
  const named = new Set()
  return labels.filter((label) => {
    const again = named.has(label.group)
    if (again && label.room < label.width) return false
    const forced = label.always && !again
    if (!forced && taken.some((box) => overlaps(box, label))) return false
    named.add(label.group)
    taken.push(label)
    return true
  })
}
