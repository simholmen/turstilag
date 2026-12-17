// Visitor statistics with PostHog. Nothing is loaded or sent without VITE_POSTHOG_KEY, which is set in Vercel
// for Production only; never in /admin (only App.jsx uses this) and never in the local environment. Nothing is
// stored in the browser, and only what ALLOWED lists leaves it.
const KEY = import.meta.env.VITE_LOCAL_DB ? '' : import.meta.env.VITE_POSTHOG_KEY
// Stored in the EU
const HOST = 'https://eu.i.posthog.com'

export const analyticsOn = Boolean(KEY)

// All that is sent. By itself PostHog adds the whole address, with tracking codes from links, screen size,
// language and more. A new version of it can't add anything here unnoticed.
const ALLOWED = [
  // Needed to receive the event and to make the anonymous id of the day (on PostHog's servers)
  'token', 'distinct_id', '$cookieless_mode', '$device_id', '$raw_user_agent', '$host', '$timezone', '$insert_id', '$time', '$lib', '$lib_version',
  '$process_person_profile', '$is_identified',
  // Phone or computer, and which site people come from
  '$device_type', '$os', '$browser', '$referring_domain', '$pathname',
  // Ours
  'fane', 'rute_id', 'rute',
]

export const cleanEvent = (event) => {
  if (!event) return null
  const { uuid, event: name, timestamp, properties } = event
  const kept = Object.fromEntries(ALLOWED.filter((key) => key in properties).map((key) => [key, properties[key]]))
  // The tab only, not which point or route is open or what a link had in it
  if (properties.$current_url) kept.$current_url = `${new URL(properties.$current_url).origin}/?modus=${properties.fane}`
  return { uuid, event: name, timestamp, properties: kept }
}

// «Ikke spor» in the browser. PostHog's own setting for it does nothing in cookieless mode.
const askedNotTo = () => navigator.doNotTrack === '1' || navigator.globalPrivacyControl === true

let client = null

const load = async () => {
  const { default: posthog } = await import('posthog-js/dist/module.slim.no-external')
  posthog.init(KEY, {
    api_host: HOST,
    cookieless_mode: 'always',
    person_profiles: 'never',
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    capture_performance: false,
    capture_exceptions: false,
    capture_dead_clicks: false,
    capture_heatmaps: false,
    disable_session_recording: true,
    disable_surveys: true,
    disable_product_tours: true,
    disable_conversations: true,
    disable_web_experiments: true,
    disable_external_dependency_loading: true,
    advanced_disable_flags: true,
    save_campaign_params: false,
    before_send: cleanEvent,
  })
  return posthog
}

// Blocked or down, the map works as before: the statistics are just missing
const send = (name, properties) => {
  if (!analyticsOn || askedNotTo()) return
  client ??= load()
  client.then((posthog) => posthog.capture(name, properties)).catch(() => {})
}

export const countTab = (mode) => send('$pageview', { fane: mode })
export const countRoute = (route) => send('turrute åpnet', { fane: 'ruter', rute_id: route.id, rute: route.title })
