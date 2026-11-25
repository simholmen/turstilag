# Plan: tilbakemeldinger runde 2 (november 2026)

Sortert fra tilbakemeldingslista, med svarene på spørsmålene innarbeidet. Rekkefølgen er et forslag:
små og tydelige ting først, større nye funksjoner til slutt.

## Allerede gjort (fra forrige runde)

- Egen Stinettverk-visning med filter, vist først (fase 4–5).
- Tre farger per strekning (rød, blå, mørkeblå) og linjetyper vei / turvei / tursti.
- Stikryss som punkttype, benk med undertyper, gråtone-bakgrunnskart.
- Slette og endre navn på stinettverk finnes allerede, men er gjemt inne i «Rediger stinettverk» (se fase A).
- Det hvite venstrefeltet kan allerede dras bredere (`.wl-resize-handle`), men det synes for dårlig (se fase A).

## Droppet

- Bildestørrelse i turruter: å endre vindusstørrelsen holder.
- Checkbox for å bortmarkere på kartet: uklart hva det skulle være, fjernet.
- «Kart» som symbol: uklart hva det skulle bety. Tas opp igjen hvis noen husker det.
- Fri fargevelger: det skal kun være de tre fargene.

---

## Fase A – Små justeringer

Status: bygd på branchen `feature/faseA-justeringer` (ikke committet). Ny migrering
`20261107130000_faseA_parcel_name.sql` (teignavn), ikke kjørt i produksjon. Venter på lokal test i Docker.

- **Stinettverk: «Slett» og «Endre navn» tydelige.** 
- **Sorter stinettverkslista etter turområde** (`NetworkList`), med turområdet som overskrift.
- **Mørkeblå mer blå** (`LINE_COLORS.morkebla` i `models/networks.js`, i dag `#1b2a5c`).
- **Mørkeblå betyr «ikke i beitesesong»:** si det i tegnforklaringen og fargevelgeren («Mørkeblå – ikke i beitesesong»).
- **Tydeligere forskjell på tursti og turvei.** Dashene ser ut som runde prikker. Prøv lengre streker for turvei og korte, kantete for tursti, og test på mobil.
- **Prikk i stikryss** på kartet (kryss der tre eller flere biter møtes).
- **Grus grå** i stedet for lys beige.
- **Tydelig dra-håndtak** på det hvite venstrefeltet: synlig grep eller strek og tooltip, ikke bare på hover.
- **Blå prikk (min posisjon) automatisk på mobil,** med spørsmål om posisjonstillatelse ved første besøk.
- **Kontaktknapper i rekkefølgen SMS → e-post → ring** på eiendommer.
- **Teiger med navn:** vis teignavnet før personnavnet, og navn i stedet for nummer der teigen har navn.
- **Krysningspunkt** er det samme som «passeringspunkt». Bare sjekk at ordet brukes likt overalt.

## Fase B – Symboler og underlagsgrafikk

- **Nye eller bedre symboler:** parkering, benk, krysningspunkt og spesialdetaljer som kjetting.
- **Underlaget skal se ut som det er:** naturstein som store grå prikker, treflis som treflis (brune korte streker), grus grå. Bygger videre på stiltabellen for underlagstyper fra forrige plan (fase 2).
- **Ny type: skogssti / kvisting.** Avklares: er det en underlagstype (stiforbedring) eller en arbeidstype (kvisting gjort)?
- **Nytt design på steiner.** Avklares: gjelder det steinsymbolene i Hva finnes?

## Fase C – Bakgrunnskart

- **Turkart med høydekurver og terrengskygge,** som på steinene. Undersøk Kartverkets turkart- eller terrengskyggelag (WMTS) og legg det til i `baseLayers.js`, kanskje som standard.

## Fase D – Turruter med start og slutt

- Turruter får **start- og sluttpunkt,** vist på kartet.
- **Turforslag i stil med DNT:** liste over turruter med lengde og start, adskilt fra stinettverket. Stinettverket er det som finnes; en turrute er et forslag til en tur.
- **Bla fram og tilbake i «Undervegs»:** knapper for forrige og neste info langs ruta.
- **Piler i det store bildet** for å bla gjennom bildene (sjekk hva `ImageGallery` gjør i dag).

## Fase E – Historikk og årstider

- **Arkiv per punkt:** en oppdatering legges oppå de gamle i stedet for å skrive over («Legg inn ny oppdatering»). Den nyeste vises, og de tidligere kan åpnes. Krever en ny tabell for oppdateringer med dato, tekst og bilder.
- **Sommer- og vinterbilder:** to sett bilder per punkt eller strekning, så man ser hvordan stien ser ut om vinteren. Kan bygges sammen med arkivet (hver oppdatering merkes sommer eller vinter).

## Fase F – Innmelding fra publikum

- **Melde inn døde sauer** (og annet) fra nettsiden.
- **Posisjonen legges automatisk i e-posten,** med lenke til Google Maps.
- Avklares: hvem får e-posten, og trengs det bilde?
- Se på den gamle branchen `origin/11-ny-side-til-innmelding-av-data` på GitHub. Den er 4 commits og mest admin og database, så den er trolig lite gjenbrukbar.

## Fortsatt åpent

- **«Store/større områder»:** om turområdene bør vises eller håndteres annerledes. Trenger et eksempel.
