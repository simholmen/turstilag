import pencil from 'lucide-static/icons/pencil.svg?raw'
import { LINE_COLORS, LINE_KINDS, networkLengthM, networkMakeup } from '../../models/networks'
import { fmtDist } from '../../models/worklog'
import { LineSwatch } from './StylePicker'

const PENCIL = pencil.slice(pencil.indexOf('<svg'))
const Icon = ({ html }) => <span className="wl-ico" dangerouslySetInnerHTML={{ __html: html }} />

// One stinettverk: how long its paths are together, where it is, and how much of them is open to cattle and of
// each line type — the meaning of the colours, not their names. `onEdit` (admin) opens the editor, where
// every change to the network is made.
export default function NetworkDetail({ network, areas, onBack, onEdit }) {
  const area = areas.find((a) => a.id === network.hubId)
  const colours = networkMakeup(network, 'color')
  const kinds = networkMakeup(network, 'kind')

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

      <div className="wl-stats wl-stats-1">
        <div><span className="wl-label">Samlet lengde</span><strong>{fmtDist(networkLengthM(network))}</strong></div>
        {area && <div><span className="wl-label">Turområde</span><strong>{area.name}</strong></div>}
      </div>

      {network.desc && <p className="wl-area-desc">{network.desc}</p>}

      {colours.length > 0 && (
        <section className="wl-row-group wl-makeup">
          <h2 className="wl-label">Storfe og merking</h2>
          {colours.map(({ key, lengthM }) => (
            <div key={key} className="wl-makeup-row">
              <span className="wl-legend-line wl-legend-colour" style={{ background: LINE_COLORS[key].color }} />
              <span>{LINE_COLORS[key].meaning}</span>
              <span className="wl-list-row-length">{fmtDist(lengthM)}</span>
            </div>
          ))}
        </section>
      )}
      {kinds.length > 0 && (
        <section className="wl-row-group wl-makeup">
          <h2 className="wl-label">Type sti</h2>
          {kinds.map(({ key, lengthM }) => (
            <div key={key} className="wl-makeup-row">
              <LineSwatch kind={key} width={30} />
              <span>{LINE_KINDS[key].legend || LINE_KINDS[key].label}</span>
              <span className="wl-list-row-length">{fmtDist(lengthM)}</span>
            </div>
          ))}
        </section>
      )}
    </>
  )
}
