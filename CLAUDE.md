# Pravidlá spolupráce pre AI (CLAUDE.md)

Pri každej práci na tomto projekte bezpodmienečne dodržuj tieto pravidlá:

1. **Prečítaj si kontext:** Na začiatku každého nového chatu si najprv cez filesystem prečítaj `ARCHITEKTURA.md` a zisti aktuálny stav projektu.
2. **Žiadne skratky ani vynechávanie kódu:** Nikdy nepoužívaj zástupné komentáre ako `// ... zvyšok kódu` alebo `/* sem doplň štýly */`. Vždy zapisuj kompletný, plne funkčný súbor od prvého po posledný riadok.
3. **Malé, bezpečné kroky:** Neupravuj naraz 5 súborov, ak to nie je nutné. Urob jednu konkrétnu úlohu, otestuj logiku a až potom prejdime na ďalšiu.
4. **Ochrana funkčného kódu:** Ak upravuješ existujúci súbor, zachovaj všetky doteraz fungujúce funkcie. Nemeň názvy premenných, ID prvkov v HTML ani štruktúru databázy bez upozornenia.
5. **Povinná samokontrola (Audit):** Po každom zápise alebo úprave súboru si upravený súbor znova prečítaj a over:
   - či sedia všetky cesty k súborom (`./css/`, `./js/`, `./sw.js`),
   - či nie sú v kóde syntaktické chyby alebo zabudnuté zátvorky,
   - či zmena nerozbila offline režim (Service Worker cache).
6. **Aktualizácia pamäte:** Po každom úspešne dokončenom kroku aktualizuj zoznam úloh v súbore `ARCHITEKTURA.md`.
7. **Komunikácia:** Odpovedaj stručne po slovensky. Na konci každej odpovede napíš 1 vetu o tom, čo konkrétne mám teraz otestovať v prehliadači.
8. **Multijazyčnosť (i18n):** Nikdy nepíš texty používateľského rozhrania natvrdo do `app.js` bez prekladového kľúča. Všetky texty musia ísť cez prekladový systém v `js/i18n.js` (atribút `data-i18n` v HTML a funkcia `t('kluc')` v JS), aby bolo možné kedykoľvek pridať ďalší jazyk.
9. **Cesty pre GitHub Pages:** Vždy používaj relatívne cesty s bodkou (napr. `./css/style.css`, `./js/app.js`, `./manifest.json`), nikdy absolútne cesty začínajúce lomítkom `/`, pretože projekt beží v podpriečinku `/pocket-arcade/`.
10. **Mobilná ergonómia hier:** Pri otvorení hry v modálnom okne zablokuj scrollovanie hlavnej stránky (`overflow: hidden` na `body`), aby potiahnutie prstom v hre nespustilo obnovenie stránky (pull-to-refresh). Pridaj aj tlačidlo na vynútenú aktualizáciu Service Workera.
11. **Dizajn** Pri každej úprave vzhľadu sa riaď súborom DIZAJN.md