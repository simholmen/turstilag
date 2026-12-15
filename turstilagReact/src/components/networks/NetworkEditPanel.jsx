import eraser from 'lucide-static/icons/eraser.svg?raw'
import info from 'lucide-static/icons/info.svg?raw'
import pointer from 'lucide-static/icons/mouse-pointer-click.svg?raw'
import move from 'lucide-static/icons/move.svg?raw'
import palette from 'lucide-static/icons/palette.svg?raw'
import spline from 'lucide-static/icons/spline.svg?raw'
import { MAX_SNAP_M, NETWORK_TOOLS, missingNetworkFields, networkEditDirty, networkPath, partLengthM, picksStretch } from '../../models/networks'
import { fmtDist } from '../../models/worklog'
import GeometryDrawField from '../worklog/GeometryDrawField'
import StylePicker from './StylePicker'
import { SAVE_LABELS } from './saveLabels'

const svg = (raw) => raw.slice(raw.indexOf('<svg'))
const TOOL_ICONS = {
  'network-part': svg(pointer),
  'network-path': svg(spline),
  'network-style': svg(palette),
  'network-shape': svg(move),
  'network-remove': svg(eraser),
  network: svg(info),
}

// What the tools with a choice of scope work on: a stretch between two clicks, or `whole`
const SCOPES = {
  'network-style': [[false, 'En strekning'], [true, 'Hele nettverket']],
  'network-remove': [[false, 'En strekning'], [true, 'Fra kryss til kryss']],
}

// Scrollable form body for a stinettverk. A new one is a single form: name, style and first path. An
// existing one is the editor: every tool in one place, with the open tool's fields below (see
// NETWORK_TOOLS). `onLeave({ tool, whole })` switches tool; without a tool it closes the editor. `snapM`
// is the festeavstand, changed with the slider shown whenever lines are drawn or dragged.
export function NetworkEditForm({
  edit, network, areas, placing, tried, saving, snapM, onSnapM, onRestartStretch, onLeave, onCancel, onChange, onStartDraw, onUndoPoint, onFinishDraw,
}) {
  const { kind, draft } = edit
  const set = (key) => (event) => onChange({ [key]: event.target.value })
  const areaOptions = [...areas].sort((a, b) => a.name.localeCompare(b.name, 'nb'))
  const isNew = !edit.id
  const clicked = kind === 'network-part' && draft.part != null ? network?.parts[draft.part] : null
  const part = kind === 'network-remove' && draft.whole && draft.part != null ? network?.parts[draft.part] : null
  const stretch = picksStretch(edit) && draft.from && draft.to && network ? networkPath(network.parts, draft.from, draft.to) : null

  return (
    <>
      <div className="wl-pad wl-back-row">
        <button type="button" className="wl-link-btn" onClick={isNew ? onCancel : () => onLeave({})} disabled={saving}>{isNew ? '← Avbryt' : '← Tilbake'}</button>
      </div>
      <div className="wl-heading wl-heading-tight">
        <h1 className="wl-h1">{isNew ? 'Nytt stinettverk' : 'Rediger stinettverk'}</h1>
        <span className="wl-mono">{network ? network.name : 'Ikke lagret'}</span>
      </div>

      {!isNew && (
        <div className="wl-pad wl-network-tools" role="group" aria-label="Verktøy">
          {NETWORK_TOOLS.map((tool) => (
            <button
              key={tool.kind}
              type="button"
              className={kind === tool.kind ? 'on' : ''}
              aria-pressed={kind === tool.kind}
              disabled={saving}
              onClick={() => { if (kind !== tool.kind) onLeave({ tool: tool.kind }) }}
            >
              <span className="wl-ico" dangerouslySetInnerHTML={{ __html: TOOL_ICONS[tool.kind] }} />{tool.label}
            </button>
          ))}
        </div>
      )}

      <div className="wl-form">
        {kind === 'network' && (
          <>
            <label className="wl-field">
              <span className="wl-label">Navn *</span>
              <input className={`wl-input ${tried && !draft.name.trim() ? 'invalid' : ''}`} value={draft.name} onChange={set('name')} placeholder="F.eks. Hålandsskogen" />
            </label>

            <label className="wl-field">
              <span className="wl-label">Turområde</span>
              <select className="wl-input" value={draft.hub} onChange={set('hub')}>
                <option value="">{isNew ? 'Nærmeste turområde' : 'Ikke valgt'}</option>
                {areaOptions.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
              {isNew && <span className="wl-hint">Står den tom, brukes turområdet nærmest den første stien.</span>}
            </label>

            <label className="wl-field">
              <span className="wl-label">Beskrivelse</span>
              <textarea className="wl-input" rows={3} value={draft.desc} onChange={set('desc')} />
            </label>
          </>
        )}

        {isNew && <StylePicker label="Farge og linjetype" color={draft.color} kind={draft.kind} onChange={onChange} />}

        {kind === 'network-path' && (
          <StylePicker label="Farge og linjetype for den nye stien" color={draft.color} kind={draft.kind} onChange={onChange} />
        )}

        {(kind === 'network-path' || isNew) && (
          <>
            <GeometryDrawField
              geomType="line"
              points={draft.points}
              placing={placing}
              label={kind === 'network' ? 'Første sti *' : 'Ny sti *'}
              tried={tried}
              onStartDraw={onStartDraw}
              onUndoPoint={onUndoPoint}
              onFinishDraw={onFinishDraw}
            />
            <span className="wl-hint">
              {kind === 'network'
                ? 'Tegn en sti; en rundtur kan ende der den startet. Flere stier legger du til etterpå med «Rediger stinettverk».'
                : `Trykk først på en sti i nettverket, og tegn videre derfra. Bare startpunktet festes til nettverket. Slutter stien innen festeavstanden fra nettverket, kobles den til, og der den går tett langs nettverket, blir de til én linje.`}
            </span>
          </>
        )}

        {kind === 'network-shape' && (
          <p className="wl-hint">
            Dra punktene i kartet for å flytte linjene. Et kryss flyttes for alle stiene som møtes der. Dra de små
            punktene midt på en strekning for å lage et nytt knekkpunkt. Slipper du et punkt innen festeavstanden fra en
            annen sti i nettverket, festes det dit og blir et kryss.
          </p>
        )}

        {(kind === 'network-path' || kind === 'network-shape' || isNew) && (
          <label className="wl-field">
            <span className="wl-label">Festeavstand: {snapM} m</span>
            <input
              type="range"
              className="wl-range"
              min={0}
              max={MAX_SNAP_M}
              step={1}
              value={snapM}
              onChange={(event) => onSnapM(Number(event.target.value))}
            />
            <span className="wl-hint">
              {snapM === 0
                ? 'Ingenting festes eller slås sammen; linjene får bare kryss der de faktisk krysser.'
                : `Punkter og ender innen ${snapM} m fra en annen sti festes til den, og linjer som går tett langs hverandre blir til én. Sett den lavt der stiene ligger tett.`}
            </span>
          </label>
        )}

        {kind === 'network-part' && (
          <p className="wl-hint">
            {clicked
              ? `Valgt sti: ca. ${fmtDist(partLengthM(clicked))}, fra kryss til kryss. Skal du bare endre et stykke, bruk «Farge og type» eller «Fjern sti».`
              : 'Trykk på en sti i kartet for å bytte farge, linjetype eller fjerne den.'}
          </p>
        )}

        {clicked && (
          <StylePicker
            label="Farge og linjetype for stien"
            color={draft.color}
            kind={draft.kind}
            onChange={onChange}
            hint={draft.color && draft.kind ? undefined
              : `Stien har ulike ${!draft.color && !draft.kind ? 'farger og linjetyper' : draft.color ? 'linjetyper' : 'farger'}. De beholdes hvis du ikke velger noe her.`}
          />
        )}

        {SCOPES[kind] && (
          <div className="wl-segmented">
            {SCOPES[kind].map(([whole, label]) => (
              <button
                key={label}
                type="button"
                className={draft.whole === whole ? 'on' : ''}
                aria-pressed={draft.whole === whole}
                disabled={saving}
                onClick={() => { if (draft.whole !== whole) onLeave({ tool: kind, whole }) }}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {picksStretch(edit) && (
          <>
            <p className="wl-hint">
              {!draft.from
                ? 'Trykk i kartet der strekningen starter.'
                : !draft.to
                  ? 'Trykk der strekningen slutter. Den følger stiene, også over kryss.'
                  : !stretch
                    ? 'Fant ingen vei langs nettverket mellom de to punktene. Velg på nytt.'
                    : kind === 'network-remove'
                      ? `Valgt strekning: ca. ${fmtDist(partLengthM(stretch))}, markert med rødt. Bare den fjernes; resten av stien blir stående.`
                      : `Valgt strekning: ca. ${fmtDist(partLengthM(stretch))}, markert i kartet.`}
            </p>
            {draft.from && (
              <button type="button" className="wl-link-btn" onClick={onRestartStretch}>Velg strekningen på nytt</button>
            )}
          </>
        )}

        {kind === 'network-style' && (
          <StylePicker
            label={draft.whole ? 'Farge og linjetype for hele nettverket' : 'Farge og linjetype for strekningen'}
            color={draft.color}
            kind={draft.kind}
            onChange={onChange}
            hint={draft.whole && !(draft.color && draft.kind)
              ? 'Nettverket har ulike farger eller linjetyper. Det du velger her, gjelder hele nettverket.'
              : undefined}
          />
        )}

        {kind === 'network-remove' && draft.whole && (
          <p className="wl-hint">
            {part
              ? `Valgt bit: ca. ${fmtDist(partLengthM(part))}, markert med rødt. Den fjernes fra nettverket når du lagrer.`
              : 'Trykk på biten i kartet du vil fjerne. En bit går fra kryss til kryss, eller ut til en blindende.'}
          </p>
        )}
      </div>
    </>
  )
}

// Sticky footer. In the editor, saving keeps it open and «Ferdig» closes it;
// with something unsaved that button is «Avbryt», which asks before throwing it away. The
// network is deleted from «Navn og info», and a clicked path from «Velg sti».
export function NetworkEditFooter({ edit, network, tried, saving, confirmDelete, saveError, onSave, onDelete, onCancel, onLeave }) {
  const missing = missingNetworkFields(edit)
  const isNew = !edit.id
  const onPart = edit.kind === 'network-part' && edit.draft.part != null
  const canDelete = onPart || (edit.kind === 'network' && !isNew)
  const dirty = isNew || Boolean(network && networkEditDirty(edit, network))

  return (
    <div className="wl-footer">
      {tried && missing.length > 0 && <span className="wl-error">Mangler: {missing.join(', ')}</span>}
      {saveError && <span className="wl-error">{saveError}</span>}
      {canDelete && confirmDelete && (
        <span className="wl-hint">{onPart ? 'Bekreft: den valgte stien fjernes, fra kryss til kryss.' : `Bekreft: hele «${network?.name}» slettes, med alle stiene.`}</span>
      )}
      <div className="wl-row">
        {canDelete && (
          <button type="button" className={`wl-btn danger ${confirmDelete ? 'confirm' : ''}`} onClick={onDelete} disabled={saving}>
            {onPart ? (confirmDelete ? 'Bekreft' : 'Fjern stien') : (confirmDelete ? 'Bekreft sletting' : 'Slett nettverket')}
          </button>
        )}
        <span className="wl-spacer" />
        <button type="button" className="wl-btn" onClick={isNew ? onCancel : () => onLeave({ cancel: dirty })} disabled={saving}>{dirty ? 'Avbryt' : 'Ferdig'}</button>
        <button type="button" className={`wl-btn ${edit.kind === 'network-remove' ? 'danger confirm' : 'primary'}`} onClick={onSave} disabled={saving || !dirty}>
          {saving ? 'Lagrer…' : isNew ? 'Opprett stinettverk' : SAVE_LABELS[edit.kind] || 'Lagre endringer'}
        </button>
      </div>
    </div>
  )
}
