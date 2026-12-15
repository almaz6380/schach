// Hilfsprogramm für den Betrieb ohne Internet: legt alle Dateien der App im Speicher des Handys ab.
// Geöffnet wird immer die gespeicherte Fassung (schnell, auch im Flugmodus); im Hintergrund wird nachgeladen,
// was sich geändert hat – das zeigt sich beim nächsten Öffnen. Bei neuen Dateien die VERSION erhöhen.
const VERSION = 'schach-27';
const DATEIEN = ['./', 'index.html', 'aufgaben.js', 'eroeffnungen.js', 'lektionen.js', 'weisheiten.js', 'quiz.js', 'eroeffnungstraining.js', 'taktik.js', 'manifest.webmanifest', 'impressum.html', 'datenschutz.html', 'nutzung.html', 'get.html',
  'bilder/wellapps/wellapps.webp', 'bilder/wellapps/mahjong.webp', 'bilder/wellapps/fixthemix.webp', 'bilder/wellapps/anigosha.webp', 'bilder/wellapps/swaply.webp', 'bilder/wellapps/weltgeschichte.webp', 'bilder/wellapps/watten.webp', 'bilder/wellapps/fullrep.webp', 'bilder/wellapps/batak.webp', 'bilder/wellapps/wormattack.webp', 'bilder/wellapps/loonpop.webp', 'bilder/wellapps/calcumeter.webp', 'bilder/wellapps/tagebuch.webp',
  'lib/three.module.min.js', 'modelle/figuren.json', 'modelle/figuren.bin', 'icons/icon-192.png', 'icons/icon-512.png',
  ...['en', 'es', 'fr', 'it', 'pt', 'tr', 'pl', 'ru', 'uk', 'zh', 'ja', 'ar', 'hi'].map(n => 'sprachen/' + n + '.js'),
  'schrift/nunito-latin-800.woff2', 'schrift/nunito-latin-ext-800.woff2', 'schrift/nunito-cyrillic-800.woff2', 'schrift/nunito-latin-700.woff2', 'schrift/nunito-latin-ext-700.woff2', 'schrift/nunito-cyrillic-700.woff2',
  ...['brett', 'brett6', 'wb', 'ws', 'wl', 'wt', 'wd', 'wk', 'sb', 'ss', 'sl', 'st', 'sd', 'sk', 'kopf-start', 'kopf-akademie', 'kopf-online'].map(n => 'bilder/' + n + '.webp')];

self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(DATEIEN)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== VERSION).map(n => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async c => {
    const alt = await c.match(r, { ignoreSearch: true });
    const neu = fetch(r).then(a => { if (a && a.ok) c.put(r.url.split('?')[0].split('#')[0], a.clone()); return a; }).catch(() => null);
    if (alt) { e.waitUntil(neu); return alt; }
    return (await neu) || new Response('Ohne Internet nicht verfügbar', { status: 503 });
  }));
});

// Benachrichtigungen vom eigenen Server (z. B. „Anna fordert dich heraus“), auch wenn die App zu ist
self.addEventListener('push', e => { let d = {}; try { d = e.data.json(); } catch { d = { text: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.titel || '♞ Schach', { body: d.text || '', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: d.tag, renotify: !!d.tag, data: { url: d.url || './' } })); });
self.addEventListener('notificationclick', e => { e.notification.close(); const ziel = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { const f = l.find(c => c.url.startsWith(self.registration.scope));
    if (f) { f.postMessage({ art: 'push', url: ziel }); return f.focus(); } return self.clients.openWindow(ziel); })); });
