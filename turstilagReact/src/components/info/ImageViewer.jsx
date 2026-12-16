import { useEffect, useRef } from 'react'
import { imageUrl } from '../../lib/images'
import GalleryArrows from './GalleryArrows'

const SWIPE_PX = 50

// The whole picture, uncropped, over the page. Esc, the cross or a click beside the picture closes it. The
// arrow keys are handled by ImageGallery, which it sits inside and shares the current picture with.
export default function ImageViewer({ images, current, title, go, onClose }) {
  const ref = useRef(null)
  const touchX = useRef(null)
  const several = images.length > 1

  // Not closed on cleanup: that would fire onClose when StrictMode runs the effect twice
  useEffect(() => {
    if (!ref.current.open) ref.current.showModal()
  }, [])

  // Closing the dialog itself, not just removing it, gives the focus back to where it was
  const close = () => ref.current.close()

  // Two fingers is zooming, not a swipe
  const onTouchStart = (event) => {
    touchX.current = event.touches.length === 1 ? event.touches[0].clientX : null
  }
  const onTouchEnd = (event) => {
    if (touchX.current === null || !several) return
    const moved = event.changedTouches[0].clientX - touchX.current
    touchX.current = null
    if (Math.abs(moved) > SWIPE_PX) go(moved < 0 ? 1 : -1)
  }

  return (
    <dialog
      ref={ref}
      className="wl-viewer"
      aria-label={`Bilder: ${title}`}
      onClose={onClose}
      onClick={(event) => { if (!event.target.closest('img, button')) close() }}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className="wl-viewer-stage">
        <img key={images[current]} src={imageUrl(images[current])} alt={title} />
      </div>
      <p className="wl-viewer-title">{title}</p>
      {several && <span className="wl-gallery-counter">{current + 1} / {images.length}</span>}
      {several && <GalleryArrows go={go} />}
      <button type="button" className="wl-viewer-close" onClick={close} aria-label="Lukk">
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="m3 3 10 10M13 3 3 13" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
      </button>
    </dialog>
  )
}
