import { fmtKm } from '../../models/worklog'
import { canPickStart, lineKm, restartRoute, stretchesInTheWay } from '../../models/routeLine'
import { alternativeName, startParking, walkKm } from '../../models/routes'

// Where the route starts and which way it is walked. The map shows the result before it is saved; nothing
// else needs changing, since everything along the route is measured from the start of its line.
export default function RouteEndsForm({ route, draft, entries, onChange }) {
  const { latLngs, dropsStem } = restartRoute(route, draft)
  const round = route.shape === 'rundtur'
  const pickable = canPickStart(route)
  const changed = Boolean(draft.start) || draft.reversed
  const parking = startParking({ latLngs }, entries)
  const inTheWay = stretchesInTheWay(route, latLngs)
  // The database measures a little differently: scaled to it, so a line that is only turned stays as long
  const km = walkKm({ km: lineKm(latLngs) * (route.km / lineKm(route.latLngs)), latLngs }, route.shape)

  return (
    <div className="wl-form">
      <div className="wl-facts wl-route-ends-facts">
        <div><span className="wl-label">Parkering ved start</span><strong>{parking?.title || 'Ingen i nærheten'}</strong></div>
        <div><span className="wl-label">Lengde</span><strong>{fmtKm(km)} km</strong></div>
      </div>

      {dropsStem && <p className="wl-error">Starten ligger på selve runden, så den felles veien inn og ut blir ikke lenger med i ruta.</p>}
      {inTheWay.map((alt) => (
        <p key={alt.id} className="wl-error">
          Med denne starten passer ikke «{alternativeName(route, alt)}» lenger. Velg en annen start, eller slett strekningen først og tegn den på nytt etterpå.
        </p>
      ))}
      {changed && route.direction && <p className="wl-hint">Under «Navn og info» står gårretningen som «{route.direction}». Sjekk at den fortsatt stemmer.</p>}

      {pickable && (
        <div className="wl-field">
          <span className="wl-label">Startpunkt</span>
          <div className="wl-place-row">
            <span className="wl-place-text">{draft.start ? 'Ny start valgt' : 'Som før'}</span>
            {draft.start && <button type="button" className="wl-btn small" onClick={() => onChange({ start: null })}>Behold den gamle</button>}
          </div>
          <span className="wl-hint">Trykk på ruta i kartet der den skal starte.</span>
        </div>
      )}

      <div className="wl-field">
        <span className="wl-label">{pickable ? 'Retning' : 'Start og slutt'}</span>
        <div className="wl-place-row">
          <span className="wl-place-text">{draft.reversed ? (pickable ? 'Motsatt vei av før' : 'Byttet om') : 'Som før'}</span>
          <button type="button" className="wl-btn small" aria-pressed={draft.reversed} onClick={() => onChange({ reversed: !draft.reversed })}>
            {draft.reversed ? 'Bytt tilbake' : pickable ? 'Gå motsatt vei' : 'Bytt start og slutt'}
          </button>
        </div>
        <span className="wl-hint">
          {pickable ? 'Pilene i kartet viser hvilken vei ruta går.'
            : round ? 'Runden er ikke tegnet helt sammen, så du kan ikke velge et annet startpunkt før den er det.'
              : route.shape === 'turretur' ? 'Vendepunktet blir ny start, og starten blir vendepunkt.'
                : 'Pilene i kartet viser hvilken vei ruta går.'}
        </span>
      </div>
    </div>
  )
}
