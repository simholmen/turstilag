import { MAX_CONTACTS, OWNER_COLORS, emptyContact, missingOwnerFields } from '../../models/owners'
import GeometryDrawField from './GeometryDrawField'

const byName = (a, b) => a.name.localeCompare(b.name, 'nb')

// Everything about an eiendom but its teiger and contact persons
export function OwnerInfoFields({ draft, areas, tried, onChange }) {
  const set = (key) => (event) => onChange({ [key]: event.target.value })
  const areaOptions = [...areas].sort(byName)

  return (
    <>
      <label className="wl-field">
        <span className="wl-label">Navn *</span>
        <input className={`wl-input ${tried && !draft.name.trim() ? 'invalid' : ''}`} value={draft.name} onChange={set('name')} placeholder="F.eks. Risfjellet eller Øvre Øygard" />
      </label>
      <div className="wl-field">
        <span className="wl-label">Turområder</span>
        <div className="wl-type-grid wl-area-picker">
          {areaOptions.map((a) => {
            const on = draft.hubIds.includes(a.id)
            return (
              <button
                key={a.id}
                type="button"
                className={`wl-type-option ${on ? 'on' : ''}`}
                aria-pressed={on}
                onClick={() => onChange({ hubIds: on ? draft.hubIds.filter((id) => id !== a.id) : [...draft.hubIds, a.id] })}
              >
                <span className="wl-area-picker-check" />{a.name}
              </button>
            )
          })}
        </div>
        {areaOptions.length === 0 && <span className="wl-hint">Ingen turområder opprettet ennå.</span>}
      </div>
      <label className="wl-field">
        <span className="wl-label">Farge på kartet</span>
        <div className="wl-row">
          <input type="color" value={draft.color} onChange={set('color')} className="wl-color-input" />
          <div className="wl-row wl-wrap">
            {OWNER_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                className="wl-round-btn wl-color-swatch"
                style={{ background: c }}
                onClick={() => onChange({ color: c })}
              />
            ))}
          </div>
        </div>
      </label>
      <label className="wl-field">
        <span className="wl-label">Dyr på beite</span>
        <input className="wl-input" value={draft.dyr} onChange={set('dyr')} placeholder="F.eks. Sau · mai–sep" />
      </label>
      <label className="wl-field">
        <span className="wl-label">Notat</span>
        <textarea className="wl-input" rows={3} value={draft.note} onChange={set('note')} placeholder="F.eks. dyr på beite, ting å være obs på" />
      </label>
    </>
  )
}

export function ContactFields({ draft, onChange }) {
  const { contacts } = draft
  const setContact = (i, key) => (event) => onChange({
    contacts: contacts.map((c, j) => (j === i ? { ...c, [key]: event.target.value } : c)),
  })

  return (
    <>
      {contacts.map((c, i) => (
        <fieldset key={i} className="wl-contact-card">
          <legend className="wl-label">Kontaktperson {i + 1}</legend>
          <button
            type="button"
            className="wl-link-btn wl-contact-remove"
            onClick={() => onChange({ contacts: contacts.filter((_, j) => j !== i) })}
          >
            Fjern
          </button>
          <label className="wl-field">
            <span className="wl-label">Navn</span>
            <input className="wl-input" value={c.name} onChange={setContact(i, 'name')} />
          </label>
          <label className="wl-field">
            <span className="wl-label">Rolle</span>
            <input className="wl-input" value={c.role} onChange={setContact(i, 'role')} placeholder="F.eks. Grunneier, Forpakter, Dyreeier" />
          </label>
          <label className="wl-field">
            <span className="wl-label">Telefon</span>
            <input className="wl-input" type="tel" value={c.phone} onChange={setContact(i, 'phone')} placeholder="+47 900 00 000" />
          </label>
          <label className="wl-field">
            <span className="wl-label">E-post</span>
            <input className="wl-input" type="email" value={c.email} onChange={setContact(i, 'email')} />
          </label>
        </fieldset>
      ))}
      {contacts.length < MAX_CONTACTS && (
        <button type="button" className="wl-dashed-btn" onClick={() => onChange({ contacts: [...contacts, emptyContact()] })}>
          + Legg til kontaktperson
        </button>
      )}
    </>
  )
}

// One teig. `owners` are the eiendommer it can belong to.
export function ParcelFields({ draft, owners, placing, tried, onChange, onStartDraw, onUndoPoint, onFinishDraw }) {
  const set = (key) => (event) => onChange({ [key]: event.target.value })
  const ownerOptions = [...owners].sort(byName)
  const moved = draft.ownerId !== draft.inOwnerId

  return (
    <>
      <GeometryDrawField
        geomType="poly"
        points={draft.points}
        placing={placing}
        label="Teiggrense *"
        tried={tried}
        onStartDraw={onStartDraw}
        onUndoPoint={onUndoPoint}
        onFinishDraw={onFinishDraw}
      />
      <label className="wl-field">
        <span className="wl-label">Teignavn</span>
        <input className="wl-input" value={draft.name || ''} onChange={set('name')} placeholder="F.eks. Heiane" />
        <span className="wl-hint">Vises på kartet og i lista før navnet på eiendommen. Står det tomt, brukes nummeret.</span>
      </label>
      <label className="wl-field">
        <span className="wl-label">Teignummer</span>
        <input className="wl-input" type="number" min="1" value={draft.teig} onChange={set('teig')} />
      </label>
      <label className="wl-field">
        <span className="wl-label">Eiendom *</span>
        <select className={`wl-input ${tried && !draft.ownerId ? 'invalid' : ''}`} value={draft.ownerId} onChange={set('ownerId')}>
          <option value="">Velg eiendom</option>
          {ownerOptions.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
        {moved && <span className="wl-hint">Teigen flyttes til denne eiendommen når du lagrer.</span>}
      </label>
    </>
  )
}

// A new eiendom, filled in as one form; its first teig is drawn next. An existing one is changed in OwnerEditor.
export function NewOwnerForm({ edit, areas, tried, onCancel, onChange }) {
  return (
    <>
      <div className="wl-pad wl-back-row">
        <button type="button" className="wl-link-btn" onClick={onCancel}>← Avbryt</button>
      </div>
      <div className="wl-heading wl-heading-tight">
        <h1 className="wl-h1">Ny eiendom</h1>
        <span className="wl-mono">Ikke lagret</span>
      </div>

      <div className="wl-form">
        <OwnerInfoFields draft={edit.draft} areas={areas} tried={tried} onChange={onChange} />
        <ContactFields draft={edit.draft} onChange={onChange} />
      </div>
    </>
  )
}

export function NewOwnerFooter({ edit, tried, saving, saveError, onSave, onCancel }) {
  const missing = missingOwnerFields(edit.draft)

  return (
    <div className="wl-footer">
      {tried && missing.length > 0 && <span className="wl-error">Mangler: {missing.join(', ')}</span>}
      {saveError && <span className="wl-error">{saveError}</span>}
      <div className="wl-row">
        <span className="wl-spacer" />
        <button type="button" className="wl-btn" onClick={onCancel} disabled={saving}>Avbryt</button>
        <button type="button" className="wl-btn primary" onClick={onSave} disabled={saving}>{saving ? 'Lagrer…' : 'Neste: tegn teig →'}</button>
      </div>
    </div>
  )
}
