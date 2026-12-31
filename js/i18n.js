// Nový jazyk: pridaj objekt (napr. en) s rovnakými kľúčmi.
const I18N = {
  sk: {
    'app.title': 'Pocket Arcade',
    'app.update': 'Aktualizovať appku',
    'net.offline': 'Si offline. Uložené hry fungujú ďalej.',
    'hero.title': 'Malá herňa. Veľké prestávky.',
    'hero.text': 'Ulož si hru a hraj aj bez internetu.',
    'card.no': 'No.',
    'badge.available': 'Dostupné',
    'badge.saved': 'Uložené',
    'game.update': '↻ Aktualizovať',
    'msg.gameUpdated': 'Hra je aktualizovaná na najnovšiu verziu.',
    'clicker.desc': 'Ťukaj na tlačidlo a naháňaj čo najvyššie skóre.',
    'guess.desc': 'Uhádni tajné číslo od 1 do 100 na čo najmenej pokusov.',
    'app.theme': 'Prepnúť svetlý/tmavý režim',
    'install.button': 'Inštalovať appku',
    'install.hint': 'Maj hry rovno na ploche.',
    'lang.sk': 'SK',
    'tab.catalog': 'Katalóg',
    'tab.offline': 'Offline hry',
    'tab.upload': 'Nahrať',
    'cat.arcade': 'Arkáda',
    'cat.logic': 'Logická',
    'cat.other': 'Iná',
    'game.play': 'Hrať',
    'game.download': 'Uložiť offline',
    'game.downloaded': 'Uložené',
    'game.delete': 'Zmazať',
    'game.close': 'Zavrieť hru',
    'game.confirmDelete': 'Naozaj zmazať túto hru?',
    'offline.empty': 'Zatiaľ nemáš žiadne hry. Stiahni si ich v Katalógu.',
    'msg.saved': 'Hra je uložená na hranie offline.',
    'msg.deleted': 'Hra bola zmazaná.',
    'msg.dbError': 'Úložisko prehliadača zlyhalo. Skús to znova.',
    'msg.updated': 'Aktualizované, načítavam…',
    'msg.updateFail': 'Aktualizácia zlyhala. Skontroluj pripojenie.',
    'upload.desc': 'Popis',
    'upload.author': 'Autor',
    'upload.code': 'Alebo vlož HTML kód',
    'upload.missing': 'Vyplň názov, popis aj autora.',
    'upload.noCode': 'Vyber .html súbor alebo vlož HTML kód.',
    'upload.sending': 'Odosielam hru…',
    'upload.done': 'Hra je nahraná a nájdeš ju v katalógu.',
    'upload.fail': 'Hru sa nepodarilo nahrať. Skontroluj pripojenie a skús to znova.',
    'msg.apiError': 'Online hry sa nepodarilo načítať. Skontroluj pripojenie.',
    'upload.name': 'Názov hry',
    'upload.category': 'Kategória',
    'upload.file': 'HTML súbor (max. 1,9 MB)',
    'upload.submit': 'Nahrať hru',
    'upload.tooBig': 'Súbor je väčší ako 1,9 MB.',
    'upload.badType': 'Vyber súbor s príponou .html alebo .htm.',
    'clicker.title': 'Kliker',
    'clicker.hit': 'Klikni!',
    'clicker.score': 'Skóre',
    'clicker.reset': 'Od začiatku',
    'guess.title': 'Hádaj číslo',
    'guess.intro': 'Myslím si číslo od 1 do 100.',
    'guess.check': 'Skontrolovať',
    'guess.higher': 'Viac!',
    'guess.lower': 'Menej!',
    'guess.win': 'Trafil si! Počet pokusov:',
    'guess.invalid': 'Zadaj celé číslo od 1 do 100.',
    'guess.again': 'Nová hra',
    'tab.admin': 'Admin',
    'upload.captcha': 'Potvrď overenie proti robotom a skús to znova.',
    'upload.captchaOffline': 'Overenie proti robotom sa nenačítalo. Nahrávanie vyžaduje internet.',
    'upload.blocked': 'Hra bola odmietnutá, kód obsahuje zakázaný prvok:',
    'game.report': 'Nahlásiť',
    'game.confirmReport': 'Nahlásiť túto hru ako nevhodnú alebo škodlivú?',
    'msg.reported': 'Ďakujeme, hra bola nahlásená.',
    'msg.reportFail': 'Hru sa nepodarilo nahlásiť. Skús to znova.',
    'admin.key': 'Tajné heslo',
    'admin.login': 'Prihlásiť',
    'admin.badKey': 'Nesprávne heslo.',
    'admin.fail': 'Akcia správcu zlyhala. Skontroluj pripojenie.',
    'admin.done': 'Zmena je uložená.',
    'admin.empty': 'V databáze nie sú žiadne hry.',
    'admin.active': 'Aktívna',
    'admin.hidden': 'Skrytá',
    'admin.reports': 'Nahlásenia',
    'admin.restore': 'Obnoviť',
    'admin.hide': 'Skryť',
    'admin.delete': 'Natrvalo zmazať',
    'admin.confirmDelete': 'Natrvalo zmazať? Toto sa nedá vrátiť. Hra:',
    'guide.title': 'Návod pre tvorcov & SDK',
    'guide.file': 'Celá hra je 1 HTML súbor do 1,9 MB (štýly, skripty, obrázky aj zvuky priamo v ňom).',
    'guide.offline': 'Internet je zakázaný: žiadne externé skripty, písma, obrázky ani sieťové požiadavky.',
    'guide.limits': 'Obrázky a zvuky vkladaj ako data: alebo blob:. Nefunguje eval, Web Worker ani vlastné súbory písiem.',
    'guide.multi': 'Lokálny multiplayer: rozdelená obrazovka na jednom zariadení alebo WebRTC cez Wi-Fi/hotspot (kódy si hráči vymenia ručne, kamera v hre nie je dostupná).',
    'guide.sdk': 'PocketArcade.onReady(info => …) ti dá info.theme (dark/light), info.lang (sk) a info.data (uložený postup alebo null).',
    'guide.save': 'PocketArcade.save(dáta) uloží postup (JSON, max. 100 000 znakov). Ukladaj priebežne, nie až pri zatvorení.',
    'guide.copy': 'Skopírovať štartovaciu šablónu hry',
    'guide.copied': 'Šablóna je skopírovaná.',
    'guide.copyFail': 'Kopírovanie zlyhalo. Skopíruj šablónu z políčka ručne.',
    'msg.saveFail': 'Postup v hre sa nepodarilo uložiť.',
    'template.title': 'Moja hra',
    'template.score': 'Skóre',
    'template.add': '+1 bod'
  }
};

let currentLang = window.CONFIG.DEFAULT_LANG;

function t(key) {
  return (I18N[currentLang] && I18N[currentLang][key]) || I18N.sk[key] || key;
}

function applyI18n(root = document) {
  document.documentElement.lang = currentLang;
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  root.querySelectorAll('[data-i18n-aria]').forEach((el) => {
    const label = t(el.dataset.i18nAria);
    el.setAttribute('aria-label', label);
    el.title = label;
  });
}
