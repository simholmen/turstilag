# Overlevering: fase A og lokal test (7. november 2026)

Skrevet før omstart av PC-en, så arbeidet kan tas opp igjen i en ny samtale.
Si til Claude: «Les `.claude/plans/faseA-overlevering.md` og fortsett.»

## Hvor vi er

- Planen for tilbakemeldingene står i `.claude/plans/tilbakemelding-2.md` (fase A–F).
- **Fase A er kodet** på branchen `feature/faseA-justeringer` i `turstilagReact`.
  - **Ikke committet.** Endringene ligger i arbeidskopien og overlever omstarten.
  - **Ikke kjørt i produksjon.**
  - Lint, 62 tester og `vite build` går gjennom.
  - **Ikke testet i nettleseren ennå.**
- Ny migrering, **ikke kjørt noe sted**: `supabase/migrations/20261107130000_faseA_parcel_name.sql`
  (kolonnen `parcels.name` og `parcels_geojson` med `name`).

## Hva som ble endret i fase A

- **Stinettverk:**
  - Knappene «Endre navn» og «Slett hele stinettverket» står nederst i `NetworkDetail`. Sletting må bekreftes med et klikk til.
  - Lista er gruppert etter turområde, og «Uten turområde» står sist (`NetworkList`).
- **Farger og linjer** (`models/networks.js`):
  - Mørkeblå er `#1834a8`, med merknaden «ikke i beitesesong» via `colorLabel()`. Merknaden vises i fargevelgeren, i tegnforklaringen og i detaljvisningen.
  - Turvei har dash `18 6`, og tursti `4 4` med strektykkelse 3.
- **Stikryss:** prikkene vises nå i alle faner, mens blindender bare vises i Stinettverk (`WorklogMap`).
- **Grus** er grå og prikkete (`models/routes.js`).
- **Dra-håndtaket** på venstrefeltet er alltid synlig og har en tooltip (`App.css`, `App.jsx`, `AdminApp.jsx`).
- **Mobil:** den blå prikken kommer automatisk (`useEffect` i `WorklogMap`), men kartet flytter seg ikke dit.
- **Kontakter:** rekkefølgen er Send SMS → e-post → Ring (`OwnerDetail`).
- **Teiger:**
  - Feltet «Teignavn» er lagt til i teigskjemaet (`EditOwnerPanel`).
  - Navnet vises før eiendomsnavnet på kartet og i lista. Uten navn vises «Teig N».
  - Koden ligger i `parcelLabel()` i `models/owners.js`.
- **Krysningspunkt:** ordet var allerede likt overalt, så ingenting ble endret.

## Status 25. nov

- Branchen er oppdatert til `origin/main`, med turrute-varianter fra 17. nov. Fase A ligger fortsatt ukommittet oppå.
- `main` sitt nye linjedesign (339a2ed) er beholdt, og fase As versjon er forkastet. Det gjelder:
  - farger og dash
  - `colorLabel` og `note`
  - kryssprikker («Ingen prikker i kryss», bestemt 17. nov)
- Resten av fase A er beholdt.
- `DEPRICATEDmap_features` er slettet i produksjon. Det ble gjort med migrering `20261125120000` (markert som kjørt) og backup i `backups/`.
- Kommandoene er nå på engelsk: `npm run local`, `local:data`, `local:stop`, `local:logs`, `local:admin`.
  - Vite-modus `localdb` (`.env.localdb`).
  - Skriptet heter `local-dev/pull-prod-data.ps1`.

## Status 7. nov kveld

- Docker/WSL virker nå. Det lokale miljøet er satt opp, se `turstilagReact/local-dev/README.md`.
- `npm run lokal` starter Supabase og nettsiden. Nettsiden kjører med docker compose på http://localhost:5173, og admin-innloggingen er `admin@lokal.test` / `lokal123`.
- Migreringen for fase A er kjørt **lokalt**, men ikke i produksjon.
- Produksjonsdataene er **ikke** kopiert inn ennå. Claude fikk ikke lov til å kjøre dumpen, fordi den inneholder personopplysninger. Brukeren kjører `npm run lokal:data` selv.

## Neste steg (opprinnelig)

1. **WSL mangler, så Docker Desktop kan ikke starte.** Feilen er `WSL_E_WSL_OPTIONAL_COMPONENT_REQUIRED`.
   - Kjør `wsl --install --no-distribution` i PowerShell **som administrator**.
   - Start PC-en på nytt, og åpne Docker Desktop.
2. **Lokal Supabase** (i `turstilagReact`): kjør `npx supabase start`.
3. **Kopier produksjonsdataene inn lokalt:**
   - Kjør `supabase db dump --data-only` mot det koblede prosjektet.
   - Les dumpen inn i den lokale databasen på port 54322.
   - Bildene ligger i produksjonens storage og vil ikke finnes lokalt.
4. **Lag en lokal admin-bruker.** Sjekk `public.is_admin()` for hva som kreves.
5. **Start appen mot den lokale databasen:**
   - Lag `.env.lokal.local` med den lokale URL-en (`http://127.0.0.1:54321`) og nøkkelen fra `supabase status`.
   - Kjør `npx vite --mode lokal`.
   - **Merk:** `.env.local` peker på **produksjon**.
6. **Test fase A i nettleseren:**
   - Se på stiplingen for tursti og turvei, også på mobil.
   - Se at dra-håndtaket ser riktig ut.
   - Prøv teignavn, sletting og navneendring.
7. **Hvis alt er bra:**
   - Commit og merge til `main`.
   - Kjør `supabase db push --linked` for migreringen.
   - Push `main`.

## Annet fra samme dag

- **Tidsavbrudd ved lagring av stinettverk (57014) er fikset og ligger i produksjon.**
  - Migreringen er `20261107120000_fase4_network_tidy_speed.sql`.
  - Den er merget og pushet til `main`.
- **Lokale brancher som var merget, er slettet.** På GitHub finnes fortsatt
  `11-ny-side-til-innmelding-av-data`, `9-database` og `feature/turruter-taksonomi`. De er ikke rørt.
- **Uavklart i planen:**
  - Skogssti/kvisting: er det en underlagstype eller en arbeidstype?
  - Nytt design på steinene.
  - Innmelding: hvem får e-posten, og skal man kunne legge ved bilde?
  - «Store/større områder».
