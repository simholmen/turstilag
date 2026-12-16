import { useEffect, useRef } from 'react'

// Shown over the whole page when the admin leaves a tool in the stinettverk, turrute or
// eiendom editor with something unsaved; `text` says what, `missing` what keeps it from being saved. Nothing else
// can be used until it is answered; Esc is the same as «Fortsett å redigere». Something half done, like a
// path with one point, can't be saved, so then it only offers to go on or discard. So does «Avbryt»
// (`cancelling`), which is a choice not to save.
export default function UnsavedDialog({ text, saveLabel = 'Lagre endringer', missing, cancelling, saving, saveError, onSave, onStay, onDiscard }) {
  const ref = useRef(null)

  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={ref}
      className="wl-dialog"
      aria-labelledby="unsaved-title"
      aria-describedby="unsaved-text"
      onCancel={(event) => { event.preventDefault(); if (!saving) onStay() }}
    >
      <h2 id="unsaved-title">{cancelling ? 'Er du sikker?' : 'Du har ikke lagret'}</h2>
      <p id="unsaved-text">
        {text}{' '}
        {cancelling ? 'Avbryter du nå, blir det borte.' : missing.length > 0 ? `Dette kan ikke lagres ennå. Mangler: ${missing.join(', ')}.` : 'Vil du lagre før du går videre?'}
      </p>
      {saveError && <span className="wl-error">{saveError}</span>}
      <div className="wl-dialog-actions">
        {!cancelling && missing.length === 0 && (
          <button type="button" className="wl-btn primary" onClick={onSave} disabled={saving}>
            {saving ? 'Lagrer…' : `${saveLabel} og gå videre`}
          </button>
        )}
        <button type="button" className="wl-btn" onClick={onStay} disabled={saving}>Fortsett å redigere</button>
        <button type="button" className="wl-btn danger" onClick={onDiscard} disabled={saving}>{cancelling ? 'Ja, avbryt uten å lagre' : 'Forkast endringene'}</button>
      </div>
    </dialog>
  )
}
