import flag from 'lucide-static/icons/flag.svg?raw'
import info from 'lucide-static/icons/info.svg?raw'
import list from 'lucide-static/icons/list.svg?raw'
import split from 'lucide-static/icons/split.svg?raw'
import spline from 'lucide-static/icons/spline.svg?raw'
import { ROUTE_LISTS, ROUTE_TOOLS, missingRouteEditFields, routeEditDirty, variantsOnlyUsing, variantsUsing } from '../../models/routes'
import EditorTools from '../worklog/EditorTools'
import GeometryDrawField from '../worklog/GeometryDrawField'
import { RouteInfoFields } from '../worklog/RouteEditPanel'
import { AlternativeEditForm, AlternativeList, VariantEditForm, VariantList } from './RouteVariantEditPanel'
import RouteEndsForm from './RouteEndsForm'
import { SAVE_LABELS } from './saveLabels'

const svg = (raw) => raw.slice(raw.indexOf('<svg'))
const TOOL_ICONS = {
  'route-line': svg(spline),
  'route-ends': svg(flag),
  'route-alternatives': svg(split),
  'route-variants': svg(list),
  route: svg(info),
}

const names = (variants) => variants.map((v) => `«${v.name}»`).join(', ')

// Everything that can be changed about an existing route, in one place: the tools at the top and the open
// one below (see ROUTE_TOOLS). `onLeave({ tool, id })` switches tool or opens a stretch or variant; without
// a tool it closes the editor.
export function RouteEditorForm({
  edit, route, areas, entries, placing, tried, busy, onLeave, onMoveVariant, onChange, onStartDraw, onUndoPoint, onFinishDraw, onUploadingChange,
}) {
  const { kind, draft } = edit
  const listKind = ROUTE_LISTS[kind]
  const drawing = { placing, tried, onStartDraw, onUndoPoint, onFinishDraw }

  return (
    <>
      <div className="wl-pad wl-back-row">
        <button type="button" className="wl-link-btn" onClick={() => onLeave({ tool: listKind })} disabled={busy}>← Tilbake</button>
      </div>
      <div className="wl-heading wl-heading-tight">
        <h1 className="wl-h1">Rediger turrute</h1>
        <span className="wl-mono">{route.title}</span>
      </div>

      <EditorTools tools={ROUTE_TOOLS} icons={TOOL_ICONS} active={listKind || kind} disabled={busy} onPick={(tool) => { if (tool !== kind) onLeave({ tool }) }} />

      {kind === 'route-line' && (
        <div className="wl-form">
          <GeometryDrawField
            geomType="line"
            points={draft.points}
            label="Rute i kartet *"
            hint="Dra et punkt for å flytte det, eller dra håndtaket midt på et stykke for å legge til et nytt. «Tegn på nytt» begynner helt forfra."
            {...drawing}
          />
          {route.alternatives.length > 0 && (
            <p className="wl-hint">Ruta har avstikkere eller omveier. Flytter du den bort fra der de starter, må de tegnes på nytt.</p>
          )}
        </div>
      )}
      {kind === 'route-ends' && <RouteEndsForm route={route} draft={draft} entries={entries} onChange={onChange} />}
      {kind === 'route-alternatives' && <AlternativeList route={route} onOpen={(id) => onLeave({ tool: 'route-alternative', id })} />}
      {kind === 'route-alternative' && <AlternativeEditForm edit={edit} route={route} onChange={onChange} {...drawing} />}
      {kind === 'route-variants' && <VariantList route={route} onOpen={(id) => onLeave({ tool: 'route-variant', id })} onMove={onMoveVariant} />}
      {kind === 'route-variant' && <VariantEditForm edit={edit} route={route} tried={tried} onChange={onChange} />}
      {kind === 'route' && (
        <div className="wl-form">
          <RouteInfoFields draft={draft} areas={areas} tried={tried} onChange={onChange} onUploadingChange={onUploadingChange} />
        </div>
      )}
    </>
  )
}

const DELETE_LABELS = { route: 'Slett ruta', 'route-alternative': 'Slett', 'route-variant': 'Slett' }

// Sticky footer. Saving keeps the editor open and «Ferdig» closes it; with something unsaved that button is
// «Avbryt», which asks before throwing it away. Deleting a stretch says what happens to its variants.
export function RouteEditorFooter({ edit, route, tried, saving, uploading, confirmDelete, saveError, onSave, onDelete, onLeave }) {
  const { kind, draft } = edit
  const listKind = ROUTE_LISTS[kind]
  const isList = Object.values(ROUTE_LISTS).includes(kind)
  const missing = missingRouteEditFields(edit, route)
  const dirty = routeEditDirty(edit, route)
  const busy = saving || uploading
  const canDelete = kind === 'route' || (listKind && edit.id)
  const gone = kind === 'route-alternative' && edit.id ? variantsOnlyUsing(route, edit.id) : []
  const changed = kind === 'route-alternative' && edit.id ? variantsUsing(route, edit.id).filter((v) => !gone.includes(v)) : []
  // Given on the first save of a drawing that overlaps; a second save of the same drawing goes through
  const warning = kind === 'route-alternative' && draft.overlapWarning?.pointsKey === JSON.stringify(draft.points) ? draft.overlapWarning : null

  return (
    <div className="wl-footer">
      {tried && missing.length > 0 && <span className="wl-error">Mangler: {missing.join(', ')}</span>}
      {confirmDelete && kind === 'route' && <span className="wl-hint">Bekreft: hele «{route.title}» slettes, med avstikkere og varianter.</span>}
      {confirmDelete && gone.length > 0 && <span className="wl-error">{gone.length > 1 ? 'Variantene' : 'Varianten'} {names(gone)} slettes også.</span>}
      {confirmDelete && changed.length > 0 && <span className="wl-error">{names(changed)} mister denne strekningen.</span>}
      {warning && (
        <span className="wl-error">
          Strekningen overlapper nå en annen strekning i {warning.names.join(', ')}. Der blir en av dem utelatt til du retter det.
        </span>
      )}
      {saveError && <span className="wl-error">{saveError}</span>}
      <div className="wl-row">
        {canDelete && (
          <button type="button" className={`wl-btn danger ${confirmDelete ? 'confirm' : ''}`} onClick={onDelete} disabled={busy}>
            {confirmDelete ? 'Bekreft sletting' : DELETE_LABELS[kind]}
          </button>
        )}
        <span className="wl-spacer" />
        <button type="button" className="wl-btn" onClick={() => onLeave(dirty ? { tool: listKind, cancel: true } : {})} disabled={busy}>{dirty ? 'Avbryt' : 'Ferdig'}</button>
        {!isList && (
          <button type="button" className="wl-btn primary" onClick={onSave} disabled={busy || !dirty}>
            {saving ? 'Lagrer…' : uploading ? 'Laster opp…' : warning ? 'Lagre likevel' : SAVE_LABELS[kind] || 'Lagre endringer'}
          </button>
        )}
      </div>
    </div>
  )
}
