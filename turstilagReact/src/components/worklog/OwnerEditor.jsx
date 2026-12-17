import contact from 'lucide-static/icons/contact.svg?raw'
import info from 'lucide-static/icons/info.svg?raw'
import { OWNER_ICON, OWNER_LISTS, OWNER_TOOLS, daaText, missingOwnerEditFields, ownerEditDirty, parcelLabel, plural } from '../../models/owners'
import EditorTools from './EditorTools'
import { ContactFields, OwnerInfoFields, ParcelFields } from './EditOwnerPanel'
import { SAVE_LABELS } from './ownerSaveLabels'

const svg = (raw) => raw.slice(raw.indexOf('<svg'))
const TOOL_ICONS = { 'owner-parcels': OWNER_ICON, 'owner-contacts': svg(contact), owner: svg(info) }

// Everything that can be changed about an existing eiendom, in one place: the tools at the top and the open
// one below (see OWNER_TOOLS). `onLeave({ tool, id })` switches tool or opens a teig; without a tool it
// closes the editor.
export function OwnerEditorForm({ edit, owner, owners, areas, placing, tried, busy, onLeave, onChange, onStartDraw, onUndoPoint, onFinishDraw }) {
  const { kind, draft } = edit
  const listKind = OWNER_LISTS[kind]
  const parcel = kind === 'parcel' && owner.parcels.find((p) => p.id === edit.id)

  return (
    <>
      <div className="wl-pad wl-back-row">
        <button type="button" className="wl-link-btn" onClick={() => onLeave({ tool: listKind })} disabled={busy}>← Tilbake</button>
      </div>
      <div className="wl-heading wl-heading-tight">
        <h1 className="wl-h1">Rediger eiendom</h1>
        <span className="wl-mono">{owner.name}</span>
      </div>

      <EditorTools tools={OWNER_TOOLS} icons={TOOL_ICONS} active={listKind || kind} disabled={busy} onPick={(tool) => { if (tool !== kind) onLeave({ tool }) }} />

      {kind === 'owner-parcels' && (
        <>
          <p className="wl-pad wl-hint">
            {owner.parcels.length ? 'Trykk på en teig her eller i kartet for å endre grensen, navnet eller nummeret.' : 'Eiendommen har ingen teiger ennå.'}
          </p>
          <div className="wl-pad"><button type="button" className="wl-dashed-btn" onClick={() => onLeave({ tool: 'parcel', id: null })}>+ Ny teig</button></div>
          <div className="wl-list">
            {owner.parcels.map((p) => (
              <button key={p.id} type="button" className="wl-list-row" onClick={() => onLeave({ tool: 'parcel', id: p.id })}>
                <span className="wl-diff-swatch" style={{ background: owner.color }} />
                <span className="wl-list-row-main">
                  <span className="wl-list-row-name">{parcelLabel(p)}</span>
                  {p.name && <span className="wl-list-row-sub">Teig {p.teig}</span>}
                </span>
                <span className="wl-list-row-length">{daaText(p.daa)} daa</span>
              </button>
            ))}
          </div>
        </>
      )}
      {kind === 'parcel' && (
        <>
          <div className="wl-heading wl-subheading">
            <h2 className="wl-h2">{parcel ? parcelLabel(parcel) : 'Ny teig'}</h2>
          </div>
          <div className="wl-form">
            <ParcelFields
              draft={draft}
              owners={owners}
              placing={placing}
              tried={tried}
              onChange={onChange}
              onStartDraw={onStartDraw}
              onUndoPoint={onUndoPoint}
              onFinishDraw={onFinishDraw}
            />
          </div>
        </>
      )}
      {kind === 'owner-contacts' && (
        <div className="wl-form">
          <p className="wl-hint">Vises for alle på siden til eiendommen, med knapper for SMS, e-post og telefon.</p>
          <ContactFields draft={draft} onChange={onChange} />
        </div>
      )}
      {kind === 'owner' && (
        <div className="wl-form">
          <OwnerInfoFields draft={draft} areas={areas} tried={tried} onChange={onChange} />
        </div>
      )}
    </>
  )
}

const DELETE_LABELS = { owner: 'Slett eiendommen', parcel: 'Slett teigen' }

// Sticky footer. Saving keeps the editor open and «Ferdig» closes it; with something unsaved that button is
// «Avbryt», which asks before throwing it away.
export function OwnerEditorFooter({ edit, owner, tried, saving, confirmDelete, saveError, onSave, onDelete, onLeave }) {
  const { kind } = edit
  const listKind = OWNER_LISTS[kind]
  const missing = missingOwnerEditFields(edit)
  const dirty = ownerEditDirty(edit, owner)
  const canDelete = kind === 'owner' || (kind === 'parcel' && edit.id)

  return (
    <div className="wl-footer">
      {tried && missing.length > 0 && <span className="wl-error">Mangler: {missing.join(', ')}</span>}
      {confirmDelete && kind === 'owner' && (
        <span className="wl-error">
          Bekreft: hele «{owner.name}» slettes{owner.parcels.length > 0 && `, med ${plural(owner.parcels.length, 'teig', 'teiger')}`}.
        </span>
      )}
      {saveError && <span className="wl-error">{saveError}</span>}
      <div className="wl-row">
        {canDelete && (
          <button type="button" className={`wl-btn danger ${confirmDelete ? 'confirm' : ''}`} onClick={onDelete} disabled={saving}>
            {confirmDelete ? 'Bekreft sletting' : DELETE_LABELS[kind]}
          </button>
        )}
        <span className="wl-spacer" />
        <button type="button" className="wl-btn" onClick={() => onLeave(dirty ? { tool: listKind, cancel: true } : {})} disabled={saving}>{dirty ? 'Avbryt' : 'Ferdig'}</button>
        {kind !== 'owner-parcels' && (
          <button type="button" className="wl-btn primary" onClick={onSave} disabled={saving || !dirty}>
            {saving ? 'Lagrer…' : SAVE_LABELS[kind] || 'Lagre endringer'}
          </button>
        )}
      </div>
    </div>
  )
}
