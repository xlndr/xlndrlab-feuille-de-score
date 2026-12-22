/* xlndr lab · socle · hors ligne v1.0.0 (identique dans chaque app). sw.js de l'app tient en deux lignes :
 *   self.XS_APP = { nom: 'feuille-de-score', version: '0.2.0', fichiers: ['icon-192.png'] };   // changer version à chaque mise en ligne
 *   importScripts('kit/sw-fichiers.js', 'kit/sw-socle.js');
 * Pages : réseau d'abord, copie si hors ligne. Le reste : copie d'abord. Seulement les fichiers de l'app, jamais le compte. */
(function () {
  'use strict';
  var A = self.XS_APP, S = self.XS_SOCLE, NOM = A.nom + '-' + A.version + '-s' + S.version;
  var FICHIERS = ['./', 'index.html', 'legal.html', 'manifest.webmanifest'].concat(A.fichiers || [], S.fichiers).filter(function (f, i, l) { return l.indexOf(f) === i; });
  // Un thème manquant ou un index illisible ne doit jamais faire échouer l'installation.
  var themes = function () { return fetch('kit/themes/themes.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : { themes: [] }; })
    .then(function (j) { return (j.themes || []).map(function (t) { return 'kit/themes/' + t.id + '/theme.css'; }); }).catch(function () { return []; }); };
  self.addEventListener('install', function (e) { e.waitUntil(caches.open(NOM).then(function (c) {
    return c.addAll(FICHIERS.map(function (f) { return new Request(f, { cache: 'reload' }); })).then(themes).then(function (l) { return Promise.all(l.map(function (u) { return c.add(u).catch(function () {}); })); });
  }).then(function () { return self.skipWaiting(); })); });
  self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (k) {
    return Promise.all(k.filter(function (n) { return n !== NOM; }).map(function (n) { return caches.delete(n); })); }).then(function () { return self.clients.claim(); })); });
  self.addEventListener('fetch', function (e) {
    var q = e.request; if (q.method !== 'GET' || new URL(q.url).origin !== location.origin) return;
    var copie = function () { return caches.match(q, { ignoreSearch: true }); };
    if (q.mode === 'navigate' || q.destination === 'document') {
      e.respondWith(fetch(q).then(function (r) { if (r.ok && r.type === 'basic') { var c = r.clone(); e.waitUntil(caches.open(NOM).then(function (k) { return k.put(q, c); })); } return r; })
        .catch(function () { return copie().then(function (r) { return r || caches.match('index.html'); }); }));
      return;
    }
    e.respondWith(copie().then(function (r) { return r || fetch(q); }));
  });
})();
