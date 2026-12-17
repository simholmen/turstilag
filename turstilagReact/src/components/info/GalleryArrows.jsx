const ARROWS = [
  { side: 'prev', step: -1, label: 'Forrige bilde', path: 'M10 3 5 8l5 5' },
  { side: 'next', step: 1, label: 'Neste bilde', path: 'm6 3 5 5-5 5' },
]

// One arrow on each side of a picture; `go` takes -1 or 1
export default function GalleryArrows({ go }) {
  return ARROWS.map((a) => (
    <button key={a.side} type="button" className={`wl-gallery-arrow ${a.side}`} onClick={() => go(a.step)} aria-label={a.label}>
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d={a.path} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </button>
  ))
}
