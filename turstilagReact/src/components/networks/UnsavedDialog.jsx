import { useEffect, useRef } from 'react'
import { missingNetworkFields } from '../../models/networks'
import { SAVE_LABELS } from './saveLabels'

const UNSAVED = {
  'network-path': 'Den nye stien er ikke lagt til i nettverket ennå.',
  'network-part': 'Den nye fargen og linjetypen for stien er ikke lagret.',
  'network-style': 'Den nye fargen og linjetypen er ikke lagret.',
  'network-shape': 'Punktene du har flyttet, er ikke lagret.',
  'network-remove': 'Stien du har valgt, er ikke fjernet ennå.',
  network: 'Endringene i navn og info er ikke lagret.',
}

// Shown over the whole page when the admin leaves a stinettverk tool with something unsaved. Nothing else
// can be used until it is answered; Esc is the same as «Fortsett å redigere». Something half done, like a
// path with one point, can't be saved, so then it only offers to go on or discard. So does «Avbryt»
// (leaveTo.cancel), which is a choice not to save.
export default function UnsavedDialog({ edit, saving, saveError, onSave, onStay, onDiscard }) {
  const ref = useRef(null)
  const missing = missingNetworkFields(edit)
  const cancelling = Boolean(edit.leaveTo.cancel)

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
        {UNSAVED[edit.kind]}{' '}
        {cancelling ? 'Avbryter du nå, blir det borte.' : missing.length > 0 ? `Dette kan ikke lagres ennå. Mangler: ${missing.join(', ')}.` : 'Vil du lagre før du går videre?'}
      </p>
      {saveError && <span className="wl-error">{saveError}</span>}
      <div className="wl-dialog-actions">
        {!cancelling && missing.length === 0 && (
          <button type="button" className="wl-btn primary" onClick={onSave} disabled={saving}>
            {saving ? 'Lagrer…' : `${SAVE_LABELS[edit.kind] || 'Lagre endringer'} og gå videre`}
          </button>
        )}
        <button type="button" className="wl-btn" onClick={onStay} disabled={saving}>Fortsett å redigere</button>
        <button type="button" className="wl-btn danger" onClick={onDiscard} disabled={saving}>{cancelling ? 'Ja, avbryt uten å lagre' : 'Forkast endringene'}</button>
      </div>
    </dialog>
  )
}
