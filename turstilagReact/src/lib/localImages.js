// Only loaded in the local test environment (see main.jsx). The picture files stay in production, so a
// picture that can't be loaded is swapped for a drawn one. The colour and code come from the address: the
// same picture always looks the same, and two pictures look different.
const hash = (text) => [...text].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7)

const testImage = (src) => {
  const h = hash(src)
  const hue = h % 360
  const code = h.toString(36).slice(-3).toUpperCase()
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="600" viewBox="0 0 1000 600">
    <rect width="1000" height="600" fill="hsl(${hue},55%,78%)"/>
    <circle cx="${300 + (h % 400)}" cy="130" r="60" fill="#fff" opacity=".7"/>
    <path d="M0 420 260 ${200 + (h % 120)} 480 400 720 ${180 + (h % 150)} 1000 430V600H0z" fill="hsl(${hue},40%,55%)"/>
    <path d="M0 500q250-90 500 0t500 0v100H0z" fill="hsl(${hue},40%,38%)"/>
    <g font-family="sans-serif" font-weight="700" text-anchor="middle" fill="#1b2620">
      <text x="500" y="270" font-size="110">${code}</text><text x="500" y="325" font-size="38">Testbilde</text>
    </g>
  </svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

// An image's error event doesn't bubble, hence the capture
document.addEventListener('error', ({ target }) => {
  if (!(target instanceof HTMLImageElement) || target.src.startsWith('data:')) return
  if (target.closest('.leaflet-container')) return
  target.src = testImage(target.src)
}, true)
