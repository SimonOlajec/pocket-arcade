# Projekt: Pocket Arcade (Offline PWA Herný Portál)

## Cieľ projektu
Webová aplikácia (PWA) pre offline HTML5 minihry s možnosťou komunitného nahrávania hier do veľkosti max. 1,9 MB (1 súbor = kompletná hra).

## Použité technológie (100 % zadarmo, bez karty)
- **Frontend & Hosting:** HTML5, CSS3, Vanilla JS, PWA (Manifest + Service Worker) na GitHub Pages (`SimonOlajec/pocket-arcade`).
- **Lokálne ukladanie v mobile:** IndexedDB (ukladá stiahnuté hry pre 100 % offline hranie).
- **Backend & Databáza:** Cloudflare D1 (5 GB SQL databáza) + Cloudflare Workers (API s ochranou Turnstile).
- **Špeciálne funkcie hier:** Lokálny multiplayer bez internetu (Split-screen alebo WebRTC cez Wi-Fi Hotspot + QR kód).

## Štruktúra súborov
- `index.html` – hlavné rozhranie (záložky: Katalóg online, Moje offline hry, Nahrať hru, skrytá Admin cez `?admin=1` alebo 5× klik na logo) + fullscreen `<iframe sandbox="allow-scripts">`
- `css/style.css` – retro-arcade dizajn podľa `DIZAJN.md` (tmavý aj svetlý režim); mobil: spodná lišta, 1 stĺpec, bez Hero; od 768 px 2 stĺpce a Hero; od 1024 px 3 stĺpce
- `DIZAJN.md` – dizajnový manuál
- `icon-192.png`, `icon-512.png` – PNG ikony, generuje ich `make-icons.js` (`node make-icons.js`)
- `js/config.js` – konfigurácia (Cloudflare API URL, max. veľkosť hry 1.9 MB)
- `js/i18n.js` – slovník pre multijazyčnosť (`sk` predvolené, pripravené na ďalšie jazyky)
- `js/db.js` – práca s IndexedDB (uloženie, načítanie a mazanie offline hier)
- `js/api.js` – komunikácia s Cloudflare Workerom 
- `worker/worker.js` – API pre Cloudflare Worker (D1 binding `DB`, tabuľka `games`); nasadzuje sa ručne v Cloudflare
- `icon.svg` – pixelová ikona PWA
- `js/sdk.js` – bezpečnostný obal hier (CSP v iframe), SDK mostík `window.PocketArcade` (`PA_INIT` / `PA_SAVE`) a štartovacia šablóna
- `js/app.js` – hlavná aplikačná logika
- `manifest.json` & `sw.js` – inštalácia na plochu a offline chod rozhrania

## Stav projektu (Aktualizuj po každom kroku!)
- [x] Založený GitHub repozitár `pocket-arcade` a prepojený Claude Desktop (MCP Filesystem)
- [x] Krok 1: Základná PWA aplikácia s lokálnym ukladaním (IndexedDB) a 2 ukážkovými hrami (kód napísaný a skontrolovaný čítaním)
- [x] Test Kroku 1 v prehliadači (offline ukladanie funguje)
- Poznámka: po každej zmene súborov zvýšiť verziu `CACHE` v `sw.js`
- [x] Krok 2: Nasadenie na GitHub Pages a test na mobile
- [x] Krok 2.5: Nový dizajn, prepínač témy, mobilné rozloženie, tlačidlo „Inštalovať appku“ (`CACHE` v2, skontrolované čítaním)
- [ ] Test Kroku 2.5 na mobile aj počítači
- [x] Krok 2.6: Redizajn podľa `DIZAJN.md`, tlačidlo „↻ Aktualizovať“ pri uložených hrách, offline pruh, `CACHE` v3 (skontrolované čítaním)
- [ ] Uložiť `icon-192.png` a `icon-512.png` do koreňa projektu a nahrať na GitHub
- [ ] Test Kroku 2.6 a inštalácie v Chrome na mobile
- [x] Krok 3 (kód): `js/api.js`, `worker/worker.js`, online katalóg, nahrávanie hier, tmavá lišta pri hraní, `CACHE` v5, stĺpce tabuľky `games` zosúladené (skontrolované čítaním)
- [ ] Nasadiť `worker/worker.js` v Cloudflare a otestovať nahratie hry
- [x] Krok 3.5 (kód): Turnstile, kontrola kódu hry vo Workeri, tlačidlo ⚑ Nahlásiť (3 nahlásenia = skrytá), Admin panel, `CACHE` v6 (skontrolované čítaním, nespustené)
- [ ] V Cloudflare nastaviť secrety `TURNSTILE_SECRET` a `ADMIN_KEY`, povoliť vo widgete doménu `simonolajec.github.io` a nasadiť Worker
- [ ] Test Kroku 3.5
- [x] Krok 3.6 (kód): CSP v iframe hry, `frame-src` v `index.html` proti presmerovaniu, SDK mostík, ukladanie postupu (IndexedDB verzia 2, nový store `saves`), návod a šablóna, `CACHE` v7 (skontrolované čítaním, nespustené)
- [ ] Test Kroku 3.6
- [x] Krok C (kód): vyhľadávanie, filtre, zoradenie, štítok TOP, lajky a počet hraní, rozšírený Admin, kategórie Stratégia a Multiplayer, `CACHE` v8 (skontrolované čítaním, nespustené)
- [ ] Nasadiť nový `worker/worker.js` v Cloudflare a otestovať Krok C
- [ ] Zvážiť: limit lajkov a hraní na serveri (teraz sa dajú umelo navýšiť)
- [ ] Zvážiť: limit nahlásení na serveri; WebRTC (STUN) CSP neblokuje
- [ ] Dizajn podľa ukážky: hlavička, hero s pixel automatom, číslované záložky, veľké karty (zatiaľ len svetlá paleta)
- [x] Krok D1 (kód): hodnotenie 1–5 ★, celá obrazovka, hry do 10 MB cez `game_chunks`, `CACHE` v9 (skontrolované čítaním, nespustené)
- [x] Overené stĺpce `game_chunks` (premenovaný stĺpec na `data`)
- [ ] Nasadiť Worker a otestovať Krok D1
- [x] Krok D2a (kód): QR modul `PA_QR_SHOW` / `PA_QR_SCAN` / `PA_QR_RESULT` v `app.js`, `CACHE` v10
- [ ] Stiahnuť `js/vendor/qrcode.js` (qrcode-generator 1.4.4) a `js/vendor/jsQR.js` (jsqr 1.4.0), potom otestovať QR na mobile
- [ ] Krok D2b: správa offline pamäte a balíčkov, návod k QR a WebRTC
- [ ] Krok 4: Pridanie prvých hier (OpenFront klon, 2D Brawl Stars cez WebRTC)
