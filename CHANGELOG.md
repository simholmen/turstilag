# Endringer

Oversikt over det viktigste som er gjort, nyeste først. Det som gjenstår, ligger i
[issues](https://github.com/simholmen/turstilag/issues).

## Klar for neste utgivelse

Ferdig og samlet på `develop`, men **ikke ute hos brukerne ennå**.

Ingenting ennå.

## Sjekkliste for produksjon

Gjelder v1.1.0. Tøm den når utgivelsen er ferdig, utenom «Besøksstatistikk» hvis den ikke er slått på.

**Migreringer som må kjøres:**

| Migrering | Hva den gjør | Kan angres? |
| --- | --- | --- |
| `20261215120000_stinettverk_beitefarger.sql` | Tillater lilla og grå. Gjør alle røde stier blå og alle mørkeblå lilla. | Nei, det lagres ikke hvilke stier som var røde |
| `20261216120000_kvisting_undertype.sql` | Tillater undertypen «Kvisting» på stiforbedringer. Endrer ingen data. | Ja, men punkter som har fått «Kvisting», må først få en annen undertype |
| `20261217120000_vedlikeholdsansvar.sql` | Nye tabeller for vedlikeholdsgrupper og stiene deres. Navn, telefon og e-post kan bare leses av admin. Endrer ingen data som finnes fra før. | Ja, men da blir gruppene borte |

**Rekkefølge** (kommandoene kjøres i `turstilagReact`):

- [ ] Noen som er kjent i området, er klar til å gå over fargene. Alle stier som var røde eller blå, vises
      som «Ikke storfe» med en gang.
- [ ] Ta en kopi av dataene i produksjon: `npm run local:data`, og kopier `local-dev/data/prod-data.sql` til
      et trygt sted. Filen inneholder persondata og skal ikke i git. Kommandoen bytter også ut de lokale testdataene.
- [ ] Se hva som blir kjørt: `npx supabase db push --dry-run`. Det skal bare være migreringene i tabellen.
- [ ] Kjør migreringene: `npm run db:push`
- [ ] Slå sammen `develop` til `main` rett etterpå. Til den nye siden er ute, vises de lilla stiene som røde.
- [ ] Sjekk på nettsiden at Edlandsfjellet har blå og lilla stier, og at tegnforklaringen har fire farger.
- [ ] Bytt undertype på «Stirydding i Hålandsskogen» fra Grus til Kvisting i admin.
- [ ] Sjekk at fanen «Vedlikeholdsansvar» åpnes i admin, og legg inn gruppene der.

**Besøksstatistikk** (valgfritt, kan slås på når som helst etter utgivelsen). Uten nøkkelen lastes og sendes ingenting.

- [ ] Avklar om statistikken krever samtykke: ekomloven § 3-15 og veiledningen fra Nkom og Datatilsynet.
- [ ] Opprett et PostHog-prosjekt med lagring i **EU**.
- [ ] Slå på «Cookieless server hash mode» under Project settings > Web analytics. Uten den kastes alle tallene.
- [ ] Legg prosjektnøkkelen i Vercel som `VITE_POSTHOG_KEY`, bare for **Production**, og bygg siden på nytt.
- [ ] Sjekk at besøk dukker opp i PostHog, og at teksten «Vi teller besøk» står nederst i listene.

## Ute nå

Det som ligger på `main`, sist oppdatert 17. desember 2026.

### v1.1.0 – 17. desember 2026

**For alle**

- Hva finnes: seksjonene (Krysningspunkter, Benker osv.) er lukket fra start. De du åpner, står åpne
  når du går tilbake fra et punkt.
- Hva finnes: ryddigere kart. Punkter som ligger tett, er samlet i en sirkel med antall; trykk på den for å zoome
  inn. Når du åpner et punkt, blir de andre små prikker
  ([#45](https://github.com/simholmen/turstilag/issues/45))
- Kartet: trykk en gang til på det du har åpnet, eller ved siden av i kartet, for å lukke det og se alt igjen. Det
  gjelder punkter, turruter, eiendommer og stinettverk
- Hva finnes: eiendommene er skjult fra start. Slå dem på med «Eiendommer» i kartet
- Eiendommer: ryddigere liste, gruppert etter turområde og med søk, som for turruter og stinettverk
- Eiendommer på kartet: navn vises bare der det er plass. Zoom inn for å se flere
- Stinettverk: viser hvor langt nettverket er til sammen, i stedet for antall kryss og blindender
  ([#23](https://github.com/simholmen/turstilag/issues/23))
- Stinettverk: ryddigere liste med søk, og siden for hvert nettverk viser hvor mye av stiene som har storfe, og
  hvor mye som er vei, turvei og tursti ([#43](https://github.com/simholmen/turstilag/issues/43))
- Stinettverk: linjetypene heter nå Bilvei / trafikkert vei, Turvei og Tursti
  ([#22](https://github.com/simholmen/turstilag/issues/22))
- Stinettverk: fargene viser nå om det kan være storfe på stien, ikke hvem som har merket den
  ([#21](https://github.com/simholmen/turstilag/issues/21))
  - Rød: storfe kan gå her i beitesesongen
  - Blå: ikke storfe
  - Lilla: storfebeite, ikke anbefalt i beitesesongen (det som var mørkeblått)
  - Grå: ikke merket sti
- Kartet: «Skjul alle punkter» slår av alle punkttypene med ett trykk, og «Vis alle punkter» slår dem på igjen
  ([#26](https://github.com/simholmen/turstilag/issues/26))
- Turruter: ryddigere liste. Rutene er gruppert etter turområde, hver rute tar mindre plass, og du kan søke
- Turruter: eiendommene langs ruta står nå før «Underveis»
- Turruter: kartet viser hvor den valgte ruta starter og slutter, og lista viser hvilken parkering den går fra
  ([#34](https://github.com/simholmen/turstilag/issues/34))
- Turruter: lengden er nå hele turen du går. Før manglet veien tilbake på tur-retur, og på rundturer der du går
  samme vei tilbake til parkeringen
- Turruter: bla til forrige og neste punkt langs ruta, uten å gå tilbake til «Underveis»
  ([#35](https://github.com/simholmen/turstilag/issues/35))
- Turruter: når du trykker på et punkt eller en eiendom, åpnes det i Turruter i stedet for at du havner i en annen
  fane, og kartet viser bare det du valgte sammen med ruta
- Turruter: tid, stigning og samlet lengde for alle rutene er fjernet. Stigning var ikke fylt ut på noen ruter,
  og tiden ble regnet ut fra den
  ([#27](https://github.com/simholmen/turstilag/issues/27))
- Turruter: stiforbedringer og bruer vises i kartet først når du åpner en rute, og da bare de som ligger langs den
- Turruter: antall krysningspunkter og meter stiforbedring er fjernet fra «Langs ruta»
- Kartet: nye og tydeligere symboler for parkering, benk, krysningspunkt og stiforbedring. Undertypene har fått egne
  symboler, for eksempel kjetting, bru, trapp, klopp, turstiport og bordbenk
  ([#30](https://github.com/simholmen/turstilag/issues/30))
- Hva finnes: naturstein vises som store grå steiner og treflis som korte brune streker
  ([#31](https://github.com/simholmen/turstilag/issues/31))
- Hva finnes: ny type stiforbedring, «Kvisting», for strekninger der greiner og kratt er ryddet bort
  ([#32](https://github.com/simholmen/turstilag/issues/32))
- Hva finnes: piler i det store bildet, så du kan bla når et punkt har flere bilder. Lange
  titler er mindre, så de ikke dekker bildet
- Hva finnes: trykk på bildet for å se hele bildet stort. På mobil kan du sveipe til neste bilde
  ([#36](https://github.com/simholmen/turstilag/issues/36))
- Innholdet i panelet til venstre flytter seg ikke lenger sidelengs når rullefeltet kommer og går

**For admin**

- Stinettverk: all redigering er samlet bak én knapp, «Rediger stinettverk», og du blir værende der når
  du lagrer ([#24](https://github.com/simholmen/turstilag/issues/24))
- Stinettverk: trykk på en sti i kartet for å bytte farge og linjetype eller fjerne den
  ([#42](https://github.com/simholmen/turstilag/issues/42))
- Stinettverk: fjern bare et stykke av en sti, ikke bare hele biten fra kryss til kryss
- Stinettverk, turruter og eiendommer: tydelig spørsmål midt på skjermen hvis du går videre uten å ha lagret
- Turruter: all redigering er samlet bak «Rediger rute»: linja i kartet, avstikkere og omveier, varianter, og
  navn og info. Du blir værende der når du lagrer
  ([#25](https://github.com/simholmen/turstilag/issues/25))
- Turruter: en ny avstikker eller omvei blir med en gang et valg for turgåerne. Før måtte du lage en
  variant av den etterpå. Du kan når som helst slå av og på om turgåerne kan velge den
  ([#25](https://github.com/simholmen/turstilag/issues/25))
- Turruter: endre hvor en rute starter og hvilken vei den går, uten å tegne den på nytt. «Start og slutt» i «Rediger
  rute» viser resultatet med piler i kartet før du lagrer. Rekkefølge, km og parkering følger med
  ([#47](https://github.com/simholmen/turstilag/issues/47))
- Eiendommer: all redigering er samlet bak «Rediger eiendom»: teiger, kontaktpersoner, og navn og info. Du blir
  værende der når du lagrer, og du kan trykke på en teig i kartet for å endre den
- Ny fane, «Vedlikeholdsansvar», som bare vises i admin: lag grupper med personer (navn, telefon og e-post), gi hver gruppe en farge, og trykk på
  stiene den har ansvar for. Stier uten gruppe er grå, og du kan søke på navn for å se hvem som har ansvar for hva.
  Alle som er logget inn i admin, kan endre alle gruppene
  ([#28](https://github.com/simholmen/turstilag/issues/28))
- Tegning i kartet: «Fullfør» vises først når det er tegnet nok
- Lenken til Arbeidslogg øverst er fjernet, siden den ikke er i bruk

**For utvikling**

- Nye funksjoner samles på `develop` og slippes samlet, se `CLAUDE.md`
- `npm run local:data` virker på Mac
- Besøksstatistikk med PostHog, uten informasjonskapsler. Av til noen legger inn nøkkelen, se sjekklisten
  ([#46](https://github.com/simholmen/turstilag/issues/46))
- Lokalt vises tegnede testbilder i stedet for bildene som bare ligger i produksjon

### November 2026

- Turruter: navngitte varianter med omveier og avstikkere. Lengde, tid og eiendommer følger varianten.
- Turruter: varsel til admin når strekninger i en variant overlapper
- Turruter: andre ruter skjules når du velger en
- Stinettverk: nytt linjedesign og tydeligere tegnforklaring
- Stinettverk: lagring av store nettverk går mye raskere
- Stinettverk: lista er gruppert etter turområde
- Eiendommer: teiger kan ha navn, og kontaktpersoner har knapp for SMS
- Mobil: posisjonen din vises automatisk i kartet

### Oktober 2026

- Stinettverk: ny fane, som også er den som åpnes først
- Stinettverk: farge og linjetype per strekning, og linjer som kan dras i kartet
- Eiendommer: het før Grunneiere, og kan ha opptil tre kontaktpersoner
- Hva finnes: nye typer og undertyper, blant annet stikryss og flere slags benker
- Hva finnes: stiforbedringer tegnes som linjer og parkeringsplasser som flater
- Punkter og bilder importert fra Facebook

### September 2026

- Nytt design på hele nettsiden, tilpasset mobil
- Turruter, eiendommer og arbeidslogg
- Egen adminside for å legge inn og endre data
