import { useState } from 'react'
import { imageUrl } from '../../lib/images'
import GalleryArrows from './GalleryArrows'
import ImageViewer from './ImageViewer'
import KindSquare from './KindSquare'

// Hero image with arrows and a thumb strip (index 0 is the main image), or a hatched placeholder with the kind
// symbol when there are none. `children` is laid over the hero (scrim, badge, title).
// A click on the hero opens the picture large.
export default function ImageGallery({ images, title, type, subtypes, children }) {
  const [index, setIndex] = useState(0)
  const [viewing, setViewing] = useState(false)
  const current = Math.min(index, Math.max(images.length - 1, 0))

  // Past the last image comes the first again
  const go = (step) => setIndex((current + step + images.length) % images.length)

  const onKeyDown = (event) => {
    if (images.length < 2) return
    if (event.key === 'ArrowRight') go(1)
    if (event.key === 'ArrowLeft') go(-1)
  }

  return (
    <div className="wl-gallery" tabIndex={images.length > 1 ? 0 : undefined} onKeyDown={onKeyDown}>
      <div className={`wl-hero ${images.length ? '' : 'wl-gallery-empty'}`}>
        {images.length ? (
          <button type="button" className="wl-gallery-open" onClick={() => setViewing(true)} aria-label="Vis bildet stort">
            <img src={imageUrl(images[current])} alt="" />
          </button>
        ) : (
          <div className="wl-gallery-placeholder">
            <KindSquare type={type} subtypes={subtypes} size={40} />
            <span className="wl-mono">Bilde mangler</span>
          </div>
        )}
        {images.length > 1 && <span className="wl-gallery-counter">{current + 1} / {images.length}</span>}
        {children}
        {images.length > 1 && <GalleryArrows go={go} />}
      </div>
      {images.length > 1 && (
        <div className="wl-gallery-thumbs">
          {images.map((img, i) => (
            <button key={img} type="button" className={`wl-gallery-thumb ${i === current ? 'on' : ''}`} onClick={() => setIndex(i)} aria-label={`Bilde ${i + 1}`}>
              <img src={imageUrl(img)} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
      {viewing && <ImageViewer images={images} current={current} title={title} go={go} onClose={() => setViewing(false)} />}
    </div>
  )
}
