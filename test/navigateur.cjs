// Feuille de score dans la vraie page, gabarits iPhone et Android : partie, consentement, thèmes, hors ligne, droits donnés.
// Usage : node test/navigateur.cjs
const pw = require('playwright'), { devices } = pw, MOTEUR = process.env.MOTEUR || 'chromium'; // MOTEUR=webkit : le moteur de Safari
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert');
const web = path.join(__dirname, '..', 'www'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const site = http.createServer((q, r) => { const f = path.join(web, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(web) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
(async () => {
  await new Promise(r => site.listen(0, '127.0.0.1', r)); const SITE = 'http://127.0.0.1:' + site.address().port, nav = await pw[MOTEUR].launch();
  try {
    for (const nom of ['iPhone SE', 'Pixel 5']) {
      const ctx = await nav.newContext({ ...devices[nom] }), errs = [], dehors = [];
      await ctx.route(u => !String(u).startsWith(SITE), r => { dehors.push(r.request().method() + ' ' + r.request().url()); r.abort(); });
      const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
      const pret = () => p.waitForFunction(() => window.XlndrSocle && window.XlndrPixous && XK.themes().then(l => l.length > 2));
      const theme = () => p.evaluate(() => document.documentElement.getAttribute('data-xk-theme'));
      await p.goto(SITE + '/'); await pret();
      try { await p.click('#xc-r', {timeout: 8000}); } catch (e) { console.log('CLICKFAIL', await p.evaluate(() => { const r = document.getElementById('xc-r'); const b = r.getBoundingClientRect(); const x = document.elementsFromPoint(b.x + b.width/2, b.y + b.height/2).slice(0,4).map(e => e.tagName + '#' + e.id + '.' + e.className + ':' + (e.textContent||'').slice(0,40)); return JSON.stringify({b, x, vh: innerHeight, dh: document.getElementById('xc-dlg').getBoundingClientRect().height, dl: [...document.querySelectorAll('dialog,[role=dialog]')].map(d => d.id + d.className + JSON.stringify(d.getBoundingClientRect()))}); })); const sc = await p.screenshot({type: 'jpeg', quality: 35}); console.log('SHOT ' + sc.toString('base64')); console.log('VV ' + JSON.stringify(await p.evaluate(() => ({vv: [visualViewport.width, visualViewport.height, visualViewport.offsetLeft, visualViewport.offsetTop, visualViewport.scale], sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, iw: innerWidth, sy: scrollY, ua: navigator.userAgent})))); throw e; } assert.strictEqual(await p.locator('#xc-dlg').count(), 0, 'refuser ferme la fenêtre');
      for (const b of ['[data-xs=themes]', '[data-xs=compte]', '[data-xs=choix]', 'a[href="legal.html"]']) assert.ok(await p.isVisible(b), 'visible dès la première visite : ' + b);
      // une partie, deux manches, une annulée
      const n = p.locator('#plist input'); await n.nth(0).fill('Ana'); await n.nth(1).fill('<b>Bob</b>'); await p.click('#start');
      for (const [a, b] of [['12', '7'], ['3', '30']]) { await p.click('#newround'); await p.fill('#e0', a); await p.fill('#e1', b); await p.click('#entok'); }
      assert.match(await p.textContent('#board'), /<b>Bob<\/b>37.*Ana15/s); await p.click('#undo'); assert.match(await p.textContent('#board'), /Ana12/);
      // boutons du socle
      for (const b of ['themes', 'compte', 'choix']) assert.ok(await p.isVisible(`[data-xs=${b}]`), b); assert.ok(await p.isHidden('[data-xs=pixous]'));
      await p.click('[data-xs=choix]'); try { await p.click('#xc-r', {timeout: 8000}); } catch (e) { console.log('CLICKFAIL', await p.evaluate(() => { const r = document.getElementById('xc-r'); const b = r.getBoundingClientRect(); const x = document.elementsFromPoint(b.x + b.width/2, b.y + b.height/2).slice(0,4).map(e => e.tagName + '#' + e.id + '.' + e.className + ':' + (e.textContent||'').slice(0,40)); return JSON.stringify({b, x, vh: innerHeight, dh: document.getElementById('xc-dlg').getBoundingClientRect().height, dl: [...document.querySelectorAll('dialog,[role=dialog]')].map(d => d.id + d.className + JSON.stringify(d.getBoundingClientRect()))}); })); const sc = await p.screenshot({type: 'jpeg', quality: 35}); console.log('SHOT ' + sc.toString('base64')); console.log('VV ' + JSON.stringify(await p.evaluate(() => ({vv: [visualViewport.width, visualViewport.height, visualViewport.offsetLeft, visualViewport.offsetTop, visualViewport.scale], sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, iw: innerWidth, sy: scrollY, ua: navigator.userAgent})))); throw e; } 
      const vers = p.waitForRequest(r => r.url().startsWith('https://compte.xlndrlab.online/passe/')); await p.click('[data-xs=compte]'); assert.ok((await vers).url().includes(encodeURIComponent(SITE)), 'le compte passe par le Passe xlndr');
      await p.goto(SITE + '/'); await pret(); assert.match(await p.textContent('#board'), /Ana12/, 'partie gardée après le retour');
      // thème verrouillé : essai de la session seulement
      await p.evaluate(() => XK.choisir('pastel')); assert.strictEqual(await theme(), 'pastel'); await p.reload(); await pret(); assert.notStrictEqual(await theme(), 'pastel');
      // droit donné : le thème est à la personne, puis retiré il se referme
      await p.evaluate(j => { localStorage.setItem('xlndr_compte_v1', j); localStorage.setItem('xlndr_pixous_v1', JSON.stringify({ qui: 'lea@exemple.fr', offerts: [{ app: 'feuille-de-score', objet: 'theme:pastel' }] })); }, JSON.stringify({ token: 'x.' + Buffer.from('{"exp":9999999999}').toString('base64') + '.x', record: { id: 'u1', email: 'lea@exemple.fr' } }));
      await p.reload(); await pret(); assert.ok(await p.evaluate(() => XlndrSocle.possede('theme:pastel'))); await p.evaluate(() => XK.choisir('pastel')); await p.reload(); await pret(); assert.strictEqual(await theme(), 'pastel', 'gardé après relance');
      await p.evaluate(() => localStorage.setItem('xlndr_pixous_v1', JSON.stringify({ qui: 'lea@exemple.fr', offerts: [] }))); await p.reload(); await pret(); assert.notStrictEqual(await theme(), 'pastel', 'retiré');
      // hors ligne
      await p.evaluate(() => navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => true)); // l’app ne l’enregistre qu’en https
      await p.waitForFunction(async () => !!(await caches.match('kit/modules/xlndr-socle.js', { ignoreSearch: true })) && !!(await caches.match('kit/themes/pastel/theme.css')));
      await p.reload(); await pret();
      // le réseau tombe pour de vrai : le serveur s'arrête (la coupure simulée de Playwright fait planter WebKit)
      const port = site.address().port; await new Promise(r => { site.close(r); site.closeAllConnections(); });
      await assert.rejects(fetch(SITE), 'le serveur est bien coupé');
      await p.reload(); await pret(); assert.match(await p.textContent('#board'), /Ana12/, 'partie gardée hors ligne');
      await new Promise(r => site.listen(port, '127.0.0.1', r));
      assert.ok(!dehors.some(x => /donnees/.test(x)), 'aucune mesure envoyée'); assert.deepStrictEqual(errs, [], nom); await ctx.close(); console.log('✅', MOTEUR, nom);
    }
  } finally { await nav.close(); site.close(); }
})().catch(e => { console.error('ÉCHEC', e.stack); process.exitCode = 1; site.close(); });
