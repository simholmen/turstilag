import { analyticsOn } from '../lib/analytics'

// What the visitor statistics are, for those who wonder. Must say the same as lib/analytics.js does.
export default function StatisticsNote() {
  if (!analyticsOn) return null
  return (
    <details className="wl-pad wl-statistics">
      <summary>Vi teller besøk, uten informasjonskapsler</summary>
      <p>
        Vi bruker PostHog for å se hvor mange som bruker kartet, hvilke faner som brukes, hvilke turruter som åpnes, og hvilken
        nettside folk kommer fra. Ingenting lagres i nettleseren din, og posisjonen din og det du søker etter blir ikke sendt.
      </p>
      <p>
        PostHog får IP-adressen og nettlesertypen din, og lager en anonym ID av dem som byttes ut hver dag. Tallene lagres i EU.
        Har du slått på «Ikke spor» i nettleseren, blir du ikke talt med.
      </p>
    </details>
  )
}
