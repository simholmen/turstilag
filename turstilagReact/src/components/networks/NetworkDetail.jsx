import pencil from 'lucide-static/icons/pencil.svg?raw'
import { LINE_COLORS, LINE_KINDS, networkLengthM } from '../../models/networks'
import { fmtDist } from '../../models/worklog'
import { LineSwatch } from './StylePicker'

const PENCIL = pencil.slice(pencil.indexOf('<svg'))
const Icon = ({ html }) => <span className="wl-ico" dangerouslySetInnerHTML={{ __html: html }} />

// One stinettverk. It has no start or end, so the facts are where it is and how long its paths are together.
// `onEdit` (admin) opens the editor, where every change to the network is made.
export default function NetworkDetail({ network, areas, onBack, onEdit }) {
  const area = areas.find((a) => a.id === network.hubId)
  // The kinds of line the network is made of, e.g. "Rød tursti" and "Blå turvei"
  const styles = [...new Map(network.segments.map((s) => [`${s.color}:${s.kind}`, s])).values()]

  const facts = [
    area && { key: 'Turområde', value: area.name },
    { key: 'Total lengde', value: fmtDist(networkLengthM(network)) },
  ].filter(Boolean)

  return (
    <>
      <div className="wl-pad wl-back-row">
        <button type="button" className="wl-link-btn" onClick={onBack}>← Alle stinettverk</button>
      </div>
      <div className="wl-heading wl-heading-tight">
        <h1 className="wl-h1">{network.name}</h1>
        {onEdit && <button type="button" className="wl-btn small" onClick={onEdit}><Icon html={PENCIL} />Rediger stinettverk</button>}
      </div>

      {onEdit && network.parts.length > 0 && <p className="wl-pad wl-hint">Trykk på en sti i kartet for å endre eller fjerne den.</p>}

      <div className="wl-facts">
        {facts.map((f) => (
          <div key={f.key}>
            <span className="wl-label">{f.key}</span>
            <strong>{f.value}</strong>
          </div>
        ))}
      </div>

      {network.desc && <p className="wl-pad wl-network-desc">{network.desc}</p>}

      {styles.length > 0 && (
        <div className="wl-pad wl-network-styles">
          {styles.map((s) => (
            <div key={`${s.color}:${s.kind}`} className="wl-legend-row">
              <LineSwatch color={s.color} kind={s.kind} />
              {LINE_COLORS[s.color].label} {LINE_KINDS[s.kind].label.toLowerCase()}
            </div>
          ))}
        </div>
      )}
    </>
  )
}
