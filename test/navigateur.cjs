// Feuille de score dans la vraie page, gabarits iPhone et Android : partie, consentement, thèmes, hors ligne, droits donnés.
// Usage : node test/navigateur.cjs
// La fonction v1() vérifie les jeux tout prêts, la fin de partie, la correction, l'historique et la reprise d'une partie 0.2.
const pw = require('playwright'), { devices } = pw, MOTEUR = process.env.MOTEUR || 'chromium'; // MOTEUR=webkit : le moteur de Safari
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert');
const web = path.join(__dirname, '..', 'www'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const site = http.createServer((q, r) => { const f = path.join(web, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(web) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
async function v1(nav, SITE, nom) {
  const ctx = await nav.newContext({ ...devices[nom] }), errs = [];
  await ctx.route(u => !String(u).startsWith(SITE), r => r.abort());
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  const texte = s => p.textContent(s);
  const manche = async (...v) => { await p.click('#newround'); for (const [i, x] of v.entries()) { if (x < 0) await p.click(`[data-sg="${i}"]`); await p.fill('#e' + i, String(Math.abs(x))); } await p.click('#entok'); };
  const noms = async (...n) => { for (const [i, x] of n.entries()) await p.locator('#plist input').nth(i).fill(x); };
  const histo = () => p.evaluate(() => JSON.parse(localStorage.getItem('xlndr-feuille-score-histo-v1') || '[]'));
  // une partie commencée avec la 0.2.1 est reprise telle quelle
  await p.goto(SITE + '/');
  await p.evaluate(() => localStorage.setItem('xlndr-feuille-score-v1', JSON.stringify({ players: ['Ana', 'Bob'], rounds: [[4, 9], [1, -2]], mode: 'low', target: null, started: true })));
  await p.reload(); await p.click('#xc-r');
  const tient = async ou => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne déborde : ' + ou);
  await tient('partie reprise');
  assert.match(await texte('#board'), /Ana5.*Bob7/s); assert.match(await texte('#rule'), /Libre · le moins/); assert.deepStrictEqual(await histo(), []);
  // Mölkky : dépassement → 25, puis le premier à 50 pile arrête la partie
  await p.click('#newgame'); await tient('réglages'); await p.selectOption('#preset', 'molkky'); assert.ok(await p.isHidden('#custom')); await noms('Ana', 'Bob'); await p.click('#start');
  await manche(48, 40); await manche(12, 0); assert.match(await texte('#board'), /Bob40.*Ana25/s, 'retour à 25');
  await manche(25, 9); assert.match(await texte('#winner'), /Ana gagne/); assert.match(await texte('#board'), /Ana50.*Bob40/s, 'Bob ne joue plus après le 50');
  assert.ok(await p.isDisabled('#newround')); assert.strictEqual((await histo()).length, 1);
  await p.click('#undo'); assert.strictEqual(await texte('#winner'), ''); assert.strictEqual((await histo()).length, 0, 'annuler retire de l’historique');
  await manche(25, 9);
  // correction d'une manche : la partie se rouvre et l'historique suit
  await p.click('[data-ed="1"]'); assert.strictEqual(await p.inputValue('#e0'), '12'); await p.fill('#e0', '1'); await p.click('#entok');
  assert.match(await texte('#board'), /Ana25/); assert.strictEqual((await histo()).length, 0, '49 puis +25 : retour à 25');
  await p.click('[data-ed="2"]'); await p.fill('#e0', '1'); await p.click('#entok'); assert.match(await texte('#winner'), /Ana gagne/);
  assert.strictEqual((await histo()).length, 1);
  // revanche : mêmes joueur·euses à zéro, la victoire reste
  await p.click('[data-act=revanche]'); assert.match(await texte('#board'), /Ana0/); assert.match(await texte('#wins'), /Ana : 1 victoire/);
  // partie libre : score négatif, arrêt à la main avec ex æquo, reprise
  await p.click('#newgame'); await p.selectOption('#preset', 'libre'); await p.selectOption('#mode', 'high'); await p.click('#start');
  await manche(-3, 5); assert.match(await texte('#board'), /Bob5.*Ana-3/s, 'négatif');
  await p.click('[data-ed="0"]'); assert.strictEqual(await texte('[data-sg="0"]'), '−'); assert.strictEqual(await p.inputValue('#e0'), '3'); await p.fill('#e0', '0'); await p.click('#entok');
  await manche(5, 0); await p.click('#finish'); assert.match(await texte('#winner'), /Ana et Bob gagnent/);
  await p.click('[data-act=reprendre]'); assert.strictEqual(await texte('#winner'), ''); assert.strictEqual((await histo()).length, 1);
  // belote : égalité au-dessus de 1000, on continue
  await p.click('#newgame'); await p.selectOption('#preset', 'belote'); await p.click('#start');
  await manche(1010, 1010); assert.strictEqual(await texte('#winner'), ''); await manche(20, 0); assert.match(await texte('#winner'), /Ana gagne/);
  await p.reload(); assert.match(await texte('#winner'), /Ana gagne/); assert.strictEqual((await histo()).length, 2, 'pas de doublon au retour');
  // pétanque : fin à 13, pas avant ; effacer l'historique en cours de partie n'empêche pas de l'enregistrer
  await p.click('#newgame'); await p.selectOption('#preset', 'petanque'); await p.click('#start');
  await manche(12, 0); assert.strictEqual(await texte('#winner'), '');
  await p.click('#histbox summary'); await p.click('#wipe'); await manche(1, 0); assert.match(await texte('#winner'), /Ana gagne/); assert.strictEqual((await histo()).length, 1);
  // « le moins de points » : la cible arrête la partie, le plus petit gagne ; un prénom reste un texte
  await p.click('#newgame'); await p.selectOption('#preset', 'libre'); await noms('constructor', '<img src=x>'); await p.selectOption('#mode', 'low'); await p.fill('#target', '10'); await p.click('#start');
  await manche(2, 10); assert.match(await texte('#winner'), /constructor gagne/);
  assert.match(await texte('#wins'), /constructor : 1 victoire/); assert.match(await texte('#games'), /<img src=x>/); assert.strictEqual(await p.locator('#histbox img').count(), 0);
  // Mölkky : « Annuler » retire la manche gagnante, même suivie de manches devenues sans effet
  await p.click('#newgame'); await p.selectOption('#preset', 'molkky'); await noms('Ana', 'Bob'); await p.click('#start');
  await manche(40, 0); await manche(5, 5); await manche(5, 5); await p.click('[data-ed="0"]'); await p.fill('#e0', '50'); await p.click('#entok');
  await p.click('#undo'); assert.strictEqual(await p.locator('[data-ed]').count(), 0);
  // 0.2 avec une cible déjà dépassée : la partie reste jouable, sans victoire ajoutée
  const avant = (await histo()).length;
  await p.evaluate(() => localStorage.setItem('xlndr-feuille-score-v1', JSON.stringify({ players: ['Ana', 'Bob'], rounds: [[120, 40]], mode: 'high', target: 100, started: true })));
  await p.reload(); assert.strictEqual(await texte('#winner'), ''); assert.ok(await p.isEnabled('#newround')); assert.strictEqual((await histo()).length, avant);
  await p.click('#newround'); await p.fill('#e0', '1'); await p.click('#entok'); await p.click('#finish'); assert.match(await texte('#winner'), /Ana gagne/);
  // effacer l'historique : la partie finie affichée n'y revient pas
  await p.click('#histbox summary'); await p.click('#wipe'); await p.reload(); assert.deepStrictEqual(await histo(), []); assert.ok(await p.isHidden('#histbox'));
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne déborde');
  assert.deepStrictEqual(errs.filter(m => !/due to access control checks/.test(m)), [], nom + ' v1'); await ctx.close();
}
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
      await p.click('#xc-r'); assert.strictEqual(await p.locator('#xc-dlg').count(), 0, 'refuser ferme la fenêtre');
      for (const b of ['[data-xs=themes]', '[data-xs=compte]', '[data-xs=choix]', 'a[href="legal.html"]']) assert.ok(await p.isVisible(b), 'visible dès la première visite : ' + b);
      // une partie, deux manches, une annulée
      const n = p.locator('#plist input'); await n.nth(0).fill('Ana'); await n.nth(1).fill('<b>Bob</b>'); await p.click('#start');
      for (const [a, b] of [['12', '7'], ['3', '30']]) { await p.click('#newround'); await p.fill('#e0', a); await p.fill('#e1', b); await p.click('#entok'); }
      assert.match(await p.textContent('#board'), /<b>Bob<\/b>37.*Ana15/s); await p.click('#undo'); assert.match(await p.textContent('#board'), /Ana12/);
      // boutons du socle
      for (const b of ['themes', 'compte', 'choix']) assert.ok(await p.isVisible(`[data-xs=${b}]`), b); assert.ok(await p.isHidden('[data-xs=pixous]'));
      await p.click('[data-xs=choix]'); await p.click('#xc-r'); 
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
      assert.ok(!dehors.some(x => /donnees/.test(x)), 'aucune mesure envoyée'); assert.deepStrictEqual(errs.filter(m => !(MOTEUR === 'webkit' && /due to access control checks/.test(m))), [], nom); /* WebKit signale comme erreur la requête bloquée par ce test (serveur coupé, comptes xlndr lab bloqués) lancée quand la page se met en veille (socle 1.15) : sans conséquence, l'app rattrape l'erreur */ await ctx.close(); console.log('✅', MOTEUR, nom);
      await v1(nav, SITE, nom); console.log('✅', MOTEUR, nom, 'v1');
    }
  } finally { await nav.close(); site.close(); }
})().catch(e => { console.error('ÉCHEC', e.stack); process.exitCode = 1; site.close(); });
