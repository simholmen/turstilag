import { useMemo } from 'react'
import users from 'lucide-static/icons/users.svg?raw'
import waypoints from 'lucide-static/icons/waypoints.svg?raw'
import { GROUP_COLORS, GROUP_TOOLS, PATH_SCOPES, emptyMember, groupEditDirty, groupLengthM, losingGroups, missingGroupFields } from '../../models/maintenance'
import { fmtDist } from '../../models/worklog'
import EditorTools from '../worklog/EditorTools'
import { SAVE_LABELS } from './saveLabels'

const svg = (raw) => raw.slice(raw.indexOf('<svg'))
const TOOL_ICONS = { 'group-paths': svg(waypoints), group: svg(users) }

const SCOPE_HINTS = {
  part: 'Trykk på stiene i kartet som gruppa har ansvar for. Trykk en gang til for å ta en sti bort.',
  network: 'Trykk på et stinettverk i kartet for å gi gruppa alle stiene i det. Trykk en gang til for å ta dem bort.',
}

function NameAndPeople({ draft, tried, onChange }) {
  const { members } = draft
  const setMember = (i, key) => (event) => onChange({ members: members.map((m, j) => (j === i ? { ...m, [key]: event.target.value } : m)) })

  return (
    <>
      <label className="wl-field">
        <span className="wl-label">Navn på gruppa *</span>
        <input className={`wl-input ${tried && !draft.name.trim() ? 'invalid' : ''}`} value={draft.name} onChange={(event) => onChange({ name: event.target.value })} placeholder="F.eks. Tirsdagsgjengen" />
      </label>

      {members.map((member, i) => (
        <fieldset key={i} className="wl-contact-card">
          <legend className="wl-label">Person {i + 1}</legend>
          <button type="button" className="wl-link-btn wl-contact-remove" aria-label={`Fjern ${member.name || `person ${i + 1}`}`} onClick={() => onChange({ members: members.filter((_, j) => j !== i) })}>Fjern</button>
          <label className="wl-field">
            <span className="wl-label">Navn</span>
            <input className={`wl-input ${tried && !member.name.trim() && (member.phone.trim() || member.email.trim()) ? 'invalid' : ''}`} value={member.name} onChange={setMember(i, 'name')} />
          </label>
          <label className="wl-field">
            <span className="wl-label">Telefon</span>
            <input className="wl-input" type="tel" value={member.phone} onChange={setMember(i, 'phone')} />
          </label>
          <label className="wl-field">
            <span className="wl-label">E-post</span>
            <input className="wl-input" type="email" value={member.email} onChange={setMember(i, 'email')} />
          </label>
        </fieldset>
      ))}
      <button type="button" className="wl-dashed-btn" onClick={() => onChange({ members: [...members, emptyMember()] })}>+ Legg til person</button>
      <span className="wl-hint">Navn, telefon og e-post vises bare her i admin, ikke på nettsiden.</span>

      <div className="wl-field" role="group" aria-label="Farge på kartet">
        <span className="wl-label">Farge på kartet</span>
        <div className="wl-row wl-wrap">
          {GROUP_COLORS.map((c, i) => (
            <button
              key={c}
              type="button"
              className={`wl-round-btn wl-color-swatch ${draft.color === c ? 'on' : ''}`}
              style={{ background: c }}
              aria-label={`Farge ${i + 1}`}
              aria-pressed={draft.color === c}
              onClick={() => onChange({ color: c })}
            />
          ))}
        </div>
      </div>
    </>
  )
}

function Paths({ draft, group, groups, onChange, onUndo }) {
  const losing = useMemo(() => losingGroups(draft, group, groups), [draft, group, groups])
  const hint = draft.scope === 'stretch'
    ? draft.from ? 'Trykk der strekningen slutter. Den følger stiene, også over kryss.' : 'Trykk i kartet der strekningen starter. Har gruppa strekningen fra før, blir den tatt bort.'
    : SCOPE_HINTS[draft.scope]

  return (
    <>
      <div className="wl-segmented">
        {PATH_SCOPES.map(([scope, label]) => (
          <button key={scope} type="button" className={draft.scope === scope ? 'on' : ''} aria-pressed={draft.scope === scope} onClick={() => onChange({ scope, from: null })}>{label}</button>
        ))}
      </div>
      <p className="wl-hint">{hint}</p>
      <div className="wl-stats wl-stats-1 wl-group-total">
        <div><span className="wl-label">Gruppa har ansvar for</span><strong>{draft.stretches.length ? fmtDist(groupLengthM(draft)) : 'Ingen stier ennå'}</strong></div>
      </div>
      {losing.length > 0 && <p className="wl-hint">Noen av stiene hører til {losing.map((g) => g.name).join(' og ')}. De flyttes hit når du lagrer.</p>}
      {(draft.from || draft.history.length > 0) && <button type="button" className="wl-link-btn" onClick={onUndo}>Angre siste</button>}
    </>
  )
}

// A new group is one form; its paths are picked next. An existing one is changed here: the tools at the top and
// the open one below (see GROUP_TOOLS).
export function GroupEditorForm({ edit, group, groups, tried, saving, onLeave, onCancel, onChange, onUndo }) {
  return (
    <>
      <div className="wl-pad wl-back-row">
        <button type="button" className="wl-link-btn" onClick={group ? () => onLeave({}) : onCancel} disabled={saving}>{group ? '← Tilbake' : '← Avbryt'}</button>
      </div>
      <div className="wl-heading wl-heading-tight">
        <h1 className="wl-h1">{group ? 'Rediger gruppe' : 'Ny gruppe'}</h1>
        <span className="wl-mono">{group ? group.name : 'Ikke lagret'}</span>
      </div>

      {group && <EditorTools tools={GROUP_TOOLS} icons={TOOL_ICONS} active={edit.kind} disabled={saving} onPick={(tool) => { if (tool !== edit.kind) onLeave({ tool }) }} />}

      <div className="wl-form">
        {edit.kind === 'group-paths'
          ? <Paths draft={edit.draft} group={group} groups={groups} onChange={onChange} onUndo={onUndo} />
          : <NameAndPeople draft={edit.draft} tried={tried} onChange={onChange} />}
      </div>
    </>
  )
}

// Sticky footer. Saving keeps the editor open and «Ferdig» closes it; with something unsaved that button is
// «Avbryt», which asks before throwing it away.
export function GroupEditorFooter({ edit, group, tried, saving, confirmDelete, saveError, onSave, onDelete, onCancel, onLeave }) {
  const missing = missingGroupFields(edit)
  const dirty = !group || groupEditDirty(edit, group)
  const canDelete = group && edit.kind === 'group'

  return (
    <div className="wl-footer">
      {tried && missing.length > 0 && <span className="wl-error">Mangler: {missing.join(', ')}</span>}
      {canDelete && confirmDelete && <span className="wl-error">Bekreft: «{group.name}» slettes. Stiene blir stående, men uten gruppe.</span>}
      {saveError && <span className="wl-error">{saveError}</span>}
      <div className="wl-row">
        {canDelete && (
          <button type="button" className={`wl-btn danger ${confirmDelete ? 'confirm' : ''}`} onClick={onDelete} disabled={saving}>
            {confirmDelete ? 'Bekreft sletting' : 'Slett gruppa'}
          </button>
        )}
        <span className="wl-spacer" />
        <button type="button" className="wl-btn" onClick={group ? () => onLeave({ cancel: dirty }) : onCancel} disabled={saving}>{dirty ? 'Avbryt' : 'Ferdig'}</button>
        <button type="button" className="wl-btn primary" onClick={onSave} disabled={saving || !dirty}>
          {saving ? 'Lagrer…' : !group ? 'Neste: velg stier →' : SAVE_LABELS[edit.kind] || 'Lagre endringer'}
        </button>
      </div>
    </div>
  )
}
