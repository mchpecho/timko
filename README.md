# Baby tracker

Súkromná webová aplikácia (PWA) na zapisovanie krmenia, spánku, plienok, rastu, liekov a chorôb bábätka. Funguje na telefóne ako appka z plochy, aj bez internetu. Bez účtu, bez servera, bez sledovania.

Pracovný názov repozitára je Timko.

## Čo vie

- **Dnes:** čas od posledného krmenia, bdelé okno, rýchly zápis krmenia (fľaša, prsník, príkrm s výberom potravín a alergénov), spánku, plienky a merania, denné mlieko a spánok voči norme podľa veku.
- **História:** mesačný kalendár, záznamy dňa, úprava a mazanie so Späť.
- **Grafy:** mlieko a spánok za deň (7, 30, 90 dní), bdelé okno (len deň alebo deň a noc), váha, dĺžka a obvod hlavy s pásom podľa štandardu WHO (0 až 24 mesiacov). Pri mlieku a spánku je pásmo normy podľa veku.
- **Zdravie:** lieky a vitamíny (názov je voľný text, appka si pamätá posledných 5), choroby a teplota.
- **Viac:** meno, dátum narodenia, pohlavie, svetlý a tmavý režim, farebné palety, záloha a import, export CSV, verzia appky.
- **Normy** sú orientačná pomôcka, nie lekárska rada: mlieko (len z fľaše) podľa [INSPQ](https://www.inspq.qc.ca/en/tiny-tot/child/feeding/bottle/how-much-milk), spánok podľa [AASM](https://aasm.org/advocacy/position-statements/child-sleep-duration-health-advisory/). Zobrazujú sa po zadaní dátumu narodenia.

## Ako sa ukladajú dáta

Všetko ostáva v zariadení, nič sa neposiela na server.

- Záznamy a nastavenia sú v **IndexedDB** prehliadača (databáza `timko`, úložiská `events` a `settings`). Každé zariadenie má vlastnú, nezávislú databázu.
- Súbory appky (HTML, JS, CSS) sa po prvom otvorení uložia do cache service workera, takže appka funguje offline.
- Hosting (GitHub Pages) rozdáva len tieto súbory. Žiadne dáta cez neho netečú a nikto okrem majiteľa zariadenia k nim nemá prístup.
- Appka nemá prihlásenie. Kto otvorí adresu, dostane vlastnú prázdnu databázu.
- Záznam je `{id, type, ts, upd, data}`. Typy: `feed`, `sleep`, `diaper`, `measure`, `med`, `illness`, `temp`, `tooth`.

### Prenos medzi zariadeniami a záloha

Dáta sa medzi zariadeniami **nesynchronizujú automaticky**.

- **Exportovať zálohu** vytvorí súbor JSON (cez zdieľanie iPhonu alebo stiahnutie).
- **Importovať zálohu** súbor zlúči s existujúcimi údajmi podľa `id`, pri zhode vyhráva novší záznam. Import vlastnej zálohy nič nezdvojí. Poškodený alebo cudzí súbor nič nezmení a nezodpovedajúce záznamy sa preskočia.
- **Zmazanie záznamu sa importom neprenáša.** Zmazaný záznam sa môže vrátiť, ak ho druhé zariadenie ešte má.
- **Exportovať CSV** je na prezeranie v tabuľke.

### Čo môže o dáta pripraviť

- Odstránenie appky z plochy alebo vymazanie údajov webov v Safari.
- Safari môže údaje webu zmazať, ak appku dlho nepoužívaš a nie je pridaná na plochu. Preto appka po 14 dňoch bez zálohy pripomenie zálohovanie.
- Zmena adresy (domény). Dáta sú viazané na pôvodnú adresu a presunú sa len zálohou.

Aktualizácia appky dáta nemení.

## Inštalácia na iPhone

1. Otvor adresu appky v Safari.
2. Zdieľať, potom Pridať na plochu.
3. Spúšťaj appku z ikony na ploche.

## Inštalácia na Android

1. Otvor adresu appky v Chrome.
2. Menu (tri bodky), potom Inštalovať aplikáciu (alebo Pridať na plochu).
3. Spúšťaj appku z ikony.

Na Androide Chrome pri inštalovanej appke údaje webu bežne nemaže. Záloha cez Viac je aj tak potrebná, napríklad pri výmene telefónu.

## Vývoj

Bez frameworku a bez build kroku (HTML, CSS, JavaScript moduly).

```
node test.mjs                       testy logiky
python -m http.server 8765          lokálny server, potom http://localhost:8765
```

- `logic.js`: čistá logika (validácia, súčty, import a export), `db.js`: IndexedDB, `store.js`: pamäťová kópia, `views/`: obrazovky, `style.css`: tokeny a komponenty, `sw.js`: offline cache.
- Pri každom vydaní zvýš `VERSION` aj `VERSION` v `sw.js`, inak ostanú v zariadeniach staré súbory. Test to kontroluje.
- Zmena schémy IndexedDB vyžaduje migráciu, aby sa údaje nestratili.

## Súkromie

Do repozitára patrí len kód. Nikdy sem nedávaj zálohy, exporty ani osobné údaje.

Hodnoty rastu pochádzajú zo štandardov WHO (zdroj je v komentári v `who.js`). Appka nie je zdravotnícka pomôcka a nenahrádza pediatra.
