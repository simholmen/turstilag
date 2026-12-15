# Endringer

Oversikt over det viktigste som er gjort, nyeste først. Det som gjenstår, ligger i
[issues](https://github.com/simholmen/turstilag/issues).

## Klar for neste utgivelse

Ferdig og samlet på `develop`, men **ikke ute hos brukerne ennå**.

**For alle**

- Hva finnes: seksjonene (Krysningspunkter, Benker osv.) er lukket fra start. De du åpner, står åpne
  når du går tilbake fra et punkt.
- Stinettverk: viser hvor langt nettverket er til sammen, i stedet for antall kryss og blindender
  ([#23](https://github.com/simholmen/turstilag/issues/23))
- Stinettverk: linjetypene heter nå Bilvei / trafikkert vei, Turvei og Tursti
  ([#22](https://github.com/simholmen/turstilag/issues/22))

**For admin**

- Stinettverk: all redigering er samlet bak én knapp, «Rediger stinettverk», og du blir værende der når
  du lagrer ([#24](https://github.com/simholmen/turstilag/issues/24))
- Stinettverk: fjern bare et stykke av en sti, ikke bare hele biten fra kryss til kryss
- Stinettverk: tydelig spørsmål midt på skjermen hvis du går videre uten å ha lagret
- Tegning i kartet: «Fullfør» vises først når det er tegnet nok

**For utvikling**

- Nye funksjoner samles på `develop` og slippes samlet, se `CLAUDE.md`
- `npm run local:data` virker på Mac

Databaseendringer (`supabase db push`): ingen.

## Ute nå

Det som ligger på `main`, sist oppdatert 1. desember 2026.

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
