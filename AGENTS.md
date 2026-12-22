# AGENTS.md

Timko: súkromná PWA na zapisovanie krmenia, spánku, plienok a rastu bábätka. Bez frameworku a build kroku, dáta len v zariadení (IndexedDB). Hosting: GitHub Pages.

## Vývojové dokumenty
`docs/development/` je junction do vaultu (`01-Projects/Timko/development/`), v gite nie je (`.gitignore`). Špecifikácie → `specs/`, plány → `plans/`. Nikdy `docs/superpowers/`. Vault číta a zapisuje cez MCP `obsidian` (cesty od rootu vaultu), nie cez disk. Mockupy: `01-Projects/Timko/mockups/`.

## Postup
1. Nový alebo materiálne zmenený povrch: spec → plán → TDD (logika), spike môže ostať v chate.
2. **Pred veľkou zmenou vzhľadu alebo toku najprv mockup** (vo vaulte), ukáž ho a čakaj na schválenie. Zmeny len v správaní mockup nepotrebujú.
3. Malý diff, nerefactoruj okolie. Nekomituj, netaguj a nepushuj bez požiadavky.
4. Koniec session: krátky blok do `03-Claude/Sessions/YYYY-MM-DD.md` (čo, rozhodnutia, ďalší krok) cez MCP. Pri zmene stavu ponúkni update `03-Claude/Context/active-projects.md`.

## UI
- Jediný zdroj štýlu je `style.css`: tokeny + komponenty. Žiadne `style="…"`, `<style>` bloky ani ďalšie CSS súbory. Dynamická hodnota = CSS premenná.
- Pravidlá a vzhľad: `DESIGN.md` v koreni; mení sa v tom istom PR ako UI.
- UI je po slovensky, len produktový obsah (žiadne vysvetlenia zo špecifikácie, „Poznámka:“ a pod.).
- Dotykové ciele min. 44×44 px, safe-area, svetlý aj tmavý režim.

## Verzie a commity
`VERSION` (SemVer) + záznam hore v `CHANGELOG.md` pri každom merge/push do `main`; tag `vX.Y.Z`. MAJOR = nekompatibilná zmena dát/IndexedDB schémy, MINOR = nová schopnosť/obrazovka, PATCH = oprava. Commity `typ(oblasť): popis`.
Pri zmene IndexedDB schémy vždy migrácia (údaje rodiny sa nesmú stratiť).

## Súkromie
Do repozitára nikdy dáta, exporty (`*.csv`, `*.json` zo zálohy) ani osobné údaje. Na GitHub ide len kód.

## Overenie
`node test.mjs` (logika). UI sa overuje v prehliadači (mobilná šírka, svetlý + tmavý režim) a na iPhone po nasadení.
