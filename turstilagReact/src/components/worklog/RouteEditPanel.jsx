import { DIFFICULTY, SHAPES, missingRouteFields } from '../../models/routes'
import AdminImageField from '../AdminImageField'
import GeometryDrawField from './GeometryDrawField'

// Name, difficulty, description, images and the rest — everything about a route but its line. Used by the
// form for a new route and by «Navn og info» in the route editor.
export function RouteInfoFields({ draft, areas, tried, onChange, onUploadingChange }) {
  const set = (key) => (event) => onChange({ [key]: event.target.value })
  const areaOptions = [...areas].sort((a, b) => a.name.localeCompare(b.name, 'nb'))

  return (
    <>
      <label className="wl-field">
        <span className="wl-label">Navn *</span>
        <input className={`wl-input ${tried && !draft.title.trim() ? 'invalid' : ''}`} value={draft.title} onChange={set('title')} placeholder="F.eks. Yggen rundt" />
      </label>

      <div className="wl-field">
        <span className="wl-label">Vanskelighetsgrad</span>
        <div className="wl-segmented wl-diff-picker">
          {Object.entries(DIFFICULTY).map(([key, d]) => (
            <button
              key={key}
              type="button"
              className={draft.difficulty === key ? 'on' : ''}
              aria-pressed={draft.difficulty === key}
              onClick={() => onChange({ difficulty: key })}
            >
              <span className="wl-diff-swatch" style={{ background: d.color }} />{d.label}
            </button>
          ))}
        </div>
      </div>

      <div className="wl-field">
        <span className="wl-label">Form</span>
        <div className="wl-segmented">
          {Object.entries(SHAPES).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={draft.shape === key ? 'on' : ''}
              aria-pressed={draft.shape === key}
              onClick={() => onChange({ shape: key })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <label className="wl-field">
        <span className="wl-label">Turområde</span>
        <select className="wl-input" value={draft.hub} onChange={set('hub')}>
          <option value="">Nærmeste turområde</option>
          {areaOptions.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <span className="wl-hint">Står den tom, brukes turområdet nærmest startpunktet.</span>
      </label>

      {draft.hasVariants && (
        <label className="wl-field">
          <span className="wl-label">Navn på standardvarianten</span>
          <input className="wl-input" value={draft.variantName || ''} onChange={set('variantName')} placeholder="Standard" />
          <span className="wl-hint">Ruta slik den er tegnet her, i lista over varianter.</span>
        </label>
      )}

      <label className="wl-field">
        <span className="wl-label">Stigning</span>
        <input className="wl-input" value={draft.climb} onChange={set('climb')} placeholder="140 m" />
      </label>

      <label className="wl-field">
        <span className="wl-label">Gårretning</span>
        <input className="wl-input" value={draft.direction} onChange={set('direction')} placeholder="med klokka fra parkeringen" />
      </label>

      <label className="wl-field">
        <span className="wl-label">Beskrivelse</span>
        <textarea className="wl-input" rows={4} value={draft.desc} onChange={set('desc')} placeholder="Kort om turen" />
      </label>

      <AdminImageField
        variant="hero"
        images={draft.images}
        folder="route"
        onChange={(images) => onChange({ images })}
        onUploadingChange={onUploadingChange}
      />
    </>
  )
}

// Scrollable form body for a new route. An existing one is edited in RouteEditor.
export function RouteEditForm({ edit, areas, placing, tried, onCancel, onChange, onStartDraw, onUndoPoint, onFinishDraw, onUploadingChange }) {
  const { draft } = edit

  return (
    <>
      <div className="wl-pad wl-back-row">
        <button type="button" className="wl-link-btn" onClick={onCancel}>← Avbryt</button>
      </div>
      <div className="wl-heading wl-heading-tight">
        <h1 className="wl-h1">Ny turrute</h1>
        <span className="wl-mono">Ikke lagret</span>
      </div>

      <div className="wl-form">
        <RouteInfoFields draft={draft} areas={areas} tried={tried} onChange={onChange} onUploadingChange={onUploadingChange} />

        <GeometryDrawField
          geomType="line"
          points={draft.points}
          placing={placing}
          label="Rute i kartet *"
          tried={tried}
          onStartDraw={onStartDraw}
          onUndoPoint={onUndoPoint}
          onFinishDraw={onFinishDraw}
        />
      </div>
    </>
  )
}

// Sticky footer for a new route
export function RouteEditFooter({ edit, tried, saving, uploading, saveError, onSave, onCancel }) {
  const missing = missingRouteFields(edit.draft)

  return (
    <div className="wl-footer">
      {tried && missing.length > 0 && <span className="wl-error">Mangler: {missing.join(', ')}</span>}
      {saveError && <span className="wl-error">{saveError}</span>}
      <div className="wl-row">
        <span className="wl-spacer" />
        <button type="button" className="wl-btn" onClick={onCancel} disabled={saving}>Avbryt</button>
        <button type="button" className="wl-btn primary" onClick={onSave} disabled={saving || uploading}>
          {saving ? 'Lagrer…' : uploading ? 'Laster opp…' : 'Opprett rute'}
        </button>
      </div>
    </div>
  )
}
