import mail from 'lucide-static/icons/mail.svg?raw'
import message from 'lucide-static/icons/message-square.svg?raw'
import pencil from 'lucide-static/icons/pencil.svg?raw'
import phoneIcon from 'lucide-static/icons/phone.svg?raw'
import { groupLengthM, groupNetworks } from '../../models/maintenance'
import { fmtDist } from '../../models/worklog'

const Icon = ({ raw }) => <span className="wl-ico" dangerouslySetInnerHTML={{ __html: raw.slice(raw.indexOf('<svg')) }} />

function Member({ member: { name, phone, email } }) {
  const number = phone.replace(/\s/g, '')
  return (
    <div className="wl-group-member">
      <strong>{name}</strong>
      {(phone || email) && (
        <div className="wl-group-member-links">
          {phone && <a className="wl-btn small" href={`tel:${number}`}><Icon raw={phoneIcon} />{phone}</a>}
          {phone && <a className="wl-btn small" href={`sms:${number}`} aria-label={`Send SMS til ${name}`}><Icon raw={message} />SMS</a>}
          {email && <a className="wl-btn small" href={`mailto:${email}`}><Icon raw={mail} /><span>{email}</span></a>}
        </div>
      )}
    </div>
  )
}

// One maintenance group: its people and how to reach them, and which paths it looks after
export default function GroupDetail({ group, networks, onBack, onEdit }) {
  const places = groupNetworks(group, networks)

  return (
    <>
      <div className="wl-pad wl-back-row">
        <button type="button" className="wl-link-btn" onClick={onBack}>← Alle grupper</button>
      </div>
      <div className="wl-heading wl-heading-tight">
        <h1 className="wl-h1 wl-group-title"><span className="wl-diff-swatch" style={{ background: group.color }} />{group.name}</h1>
        <button type="button" className="wl-btn small" onClick={onEdit}><Icon raw={pencil} />Rediger gruppe</button>
      </div>

      <section className="wl-row-group">
        <h2 className="wl-label">Personer</h2>
        {group.members.map((member, i) => <Member key={i} member={member} />)}
        {group.members.length === 0 && <p className="wl-empty">Ingen personer lagt til.</p>}
      </section>

      <section className="wl-row-group">
        <h2 className="wl-label">Stier</h2>
        {places.map(({ network, lengthM }) => (
          <div key={network.id} className="wl-group-place">
            <span>{network.name}</span>
            <span className="wl-list-row-length">{fmtDist(lengthM)}</span>
          </div>
        ))}
        {places.length > 1 && (
          <div className="wl-group-place">
            <strong>Til sammen</strong>
            <span className="wl-list-row-length">{fmtDist(groupLengthM(group))}</span>
          </div>
        )}
        {places.length === 0 && <p className="wl-empty">Ingen stier valgt ennå. Trykk «Rediger gruppe» for å velge dem.</p>}
      </section>
    </>
  )
}
