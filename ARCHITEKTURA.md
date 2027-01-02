# Projekt: Pocket Arcade (Offline PWA Herný Portál)

## Cieľ projektu
Webová aplikácia (PWA) pre offline HTML5 minihry s možnosťou komunitného nahrávania hier do veľkosti max. 10 MB (1 súbor = kompletná hra).

## Použité technológie (100 % zadarmo, bez karty)
- **Frontend & Hosting:** HTML5, CSS3, Vanilla JS, PWA (Manifest + Service Worker) na GitHub Pages (`SimonOlajec/pocket-arcade`).
- **Lokálne ukladanie v mobile:** IndexedDB (ukladá stiahnuté hry pre 100 % offline hranie).
- **Backend & Databáza:** Cloudflare D1 (5 GB SQL databáza) + Cloudflare Workers (API s ochranou Turnstile).
- **Špeciálne funkcie hier:** Lokálny multiplayer bez internetu (Split-screen alebo WebRTC cez Wi-Fi Hotspot + QR kód).

## Štruktúra súborov
- `index.html` – hlavné rozhranie (záložky: Katalóg online, Moje offline hry, Nahrať hru, skrytá Admin cez `?admin=1` alebo 5× klik na logo) + fullscreen `<iframe sandbox="allow-scripts">`
- `css/style.css` – retro-arcade dizajn podľa `DIZAJN.md` (tmavý aj svetlý režim); mobil: spodná lišta, 1 stĺpec, bez Hero; od 768 px 2 stĺpce a Hero; od 1024 px 3 stĺpce
- `DIZAJN.md` – dizajnový manuál
- `icon.svg`, `icon-192.png`, `icon-512.png` – ikony PWA (PNG generuje `node make-icons.js`)
- `js/config.js` – konfigurácia (Cloudflare API URL, max. veľkosť hry 10 MB)
- `js/i18n.js` – slovník pre multijazyčnosť (`sk` predvolené, pripravené na ďalšie jazyky)
- `js/db.js` – práca s IndexedDB (hry a uložený postup)
- `js/api.js` – komunikácia s Cloudflare Workerom
- `js/sdk.js` – bezpečnostný obal hier (CSP v iframe), SDK mostík `window.PocketArcade` (`PA_INIT` / `PA_SAVE`) a štartovacia šablóna
- `js/net.js` – Multiplayer Lobby (WebRTC spojenie medzi hráčmi, trvá aj medzi hrami)
- `js/app.js` – hlavná aplikačná logika
- `js/vendor/` – `qrcode.js` (qrcode-generator) a `jsQR.js`
- `worker/worker.js` – API pre Cloudflare Worker (D1 binding `DB`, tabuľky `games`, `game_chunks` a `actions_log`); nasadzuje sa ručne v Cloudflare
- `manifest.json` & `sw.js` – inštalácia na plochu a offline chod rozhrania

## Stav projektu (Aktualizuj po každom kroku!)
Po každej zmene súborov zvýš verziu `CACHE` v `sw.js` aj `CONFIG.VERSION` v `js/config.js` (zobrazuje sa v pätičke). Teraz `v14`.

### Hotové a otestované
- [x] GitHub repozitár, Claude Desktop (MCP Filesystem), nasadenie na GitHub Pages
- [x] Krok 1: PWA, offline ukladanie (IndexedDB), 2 ukážkové hry
- [x] Krok 2: dizajn podľa `DIZAJN.md`, svetlá/tmavá téma, mobilné rozloženie, inštalácia, ikony
- [x] Krok 3: Cloudflare D1 + Worker, online katalóg, nahrávanie hier
- [x] Krok 3.5: Turnstile, kontrola kódu hry, nahlasovanie, Admin panel
- [x] Krok 3.6: CSP v iframe, SDK mostík, ukladanie postupu, návod a šablóna
- [x] Krok C: vyhľadávanie, filtre, zoradenie, ★ TOP, lajky, počet hraní, rozšírený Admin
- [x] Krok D1: celá obrazovka, hry do 10 MB cez `game_chunks`
- [x] Krok D2a: QR modul `PA_QR_SHOW` / `PA_QR_SCAN` / `PA_QR_RESULT`

### Napísané, čaká na test (skontrolované čítaním)
- [ ] Limit spätnej väzby: 1 000 znakov a 5 správ/IP/deň (kľúč `fb:` + ip_hash v `admin_attempts`); nasadiť `worker/worker.js`
- [ ] Multiplayer Lobby (`js/net.js`): WebRTC hviezda cez STUN `stun.l.google.com`, párovanie dvoma QR kódmi, správy `PA_NET_SEND` / `PA_NET_MSG`, `netRole` v `PA_INIT` (bez TURN sa cez internet niektoré siete nespoja)
- [ ] Nasadiť nový `worker/worker.js` v Cloudflare a v D1 spustiť `CREATE UNIQUE INDEX IF NOT EXISTS actions_log_once ON actions_log (ip_hash, game_id, action_type);`
- [ ] Hodnotenie 1–5 ★ (v kóde sa chyba nenašla, overiť po nasadení)
- [ ] Kompaktná herná lišta (38 px)
- [ ] Krok E1: pixelové ikony 8×8 (`pixel:#rrggbb:64×0/1`, nahradili obrázky a snímky z `<canvas>`)
- [ ] Krok E1: vymazanie všetkých offline hier (postup ostáva) a reset postupu jednej hry
- [ ] Krok E1: 1 lajk, hodnotenie, hranie a nahlásenie na hru a IP (`actions_log`, solený SHA-256, pri IPv6 blok /64)
- [ ] Krok E1: vycentrovaný Turnstile, verzia v pätičke
- [ ] Krok D2b: veľkosť pamäte, kontrola aktualizácií, export/import balíčka, návod k QR a WebRTC
- [ ] Krok E2a: farebná ikona 16×8 (`mpix:`), 2 stĺpce pri nahrávaní na PC, štítok „Ohodnotené“, spätná väzba (`feedback`, strop 200/deň), 5 pokusov o heslo/IP/deň (`admin_attempts`), kontrola `Origin`. Po nasadení Workera overiť schému tabuliek (komentár vo `worker.js`).

### Ďalej
- [ ] Krok 4: prvé hry (OpenFront klon, 2D Brawl Stars cez WebRTC)

### Zvážiť
- Audit Workera: nahrávanie nemá limit na IP (chráni iba Turnstile, rozpočet DB 500 MB)
- Audit Workera: textová kontrola kódu sa dá obísť, skutočnou ochranou je sandbox a CSP v appke
- WebRTC (STUN) CSP neblokuje
- Staré obrázkové náhľady ostali v D1 a posielajú sa v zozname, hoci sa nezobrazujú (`UPDATE games SET thumbnail = NULL WHERE thumbnail LIKE 'data:%';`)
- Dizajn podľa ukážky: hero s pixel automatom, číslované záložky, veľké karty
