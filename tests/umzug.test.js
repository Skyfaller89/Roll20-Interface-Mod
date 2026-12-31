// Datenumzug: sichern, einspielen, wechseln, zurueck. ALT=Pfad nimmt eine echte 7.0 statt der aktuellen Mod als Ausgang.
const assert = require('assert'); const fs = require('fs'); const os = require('os'); const path = require('path');
const { world } = require('./welt.js');
const wurzel = path.join(__dirname, '..'); const TOOL = path.join(wurzel, 'werkzeuge/Datenumzug.js'); const NEU = path.join(wurzel, 'src/InterfaceUpdate.js');
const ALT = process.env.ALT || NEU; const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'umzug-'));
const kenn = (b) => (n) => `-${b}${String(n).padStart(18, '0')}`;
const json = (x) => JSON.stringify(x);
const letzte = (w) => w.chat.filter((m) => m.startsWith('/w gm')).at(-1);
const U = (w, s, p) => { const n = w.chat.length; w.say(`!umzug ${s}`, p); return w.chat.slice(n).join('\n'); };
const zettel = ({ mk }) => mk('handout', { name: 'UMZUG TESTKOPIE' });
const offline = ({ pl }) => pl.slice(1).forEach((p) => { p.a._online = false; });
const nutzer = ({ pl }) => pl.forEach((p, i) => { p.a._d20userid = `u${i}`; });

for (const release of ['jumpgate', 'legacy']) {
  const welt = (b, skripte, st, vorher = () => {}) => world({ chars: 8, attrs: 3, toks: 8, release, kennung: kenn(b), skripte, vorher: (x) => { nutzer(x); if (st) x.state.IniLeiste = JSON.parse(json(st)); vorher(x); } });
  // Original
  const a = welt('A', [ALT, TOOL]); const [G, P] = a.pl; let no = 0;
  const put = (w, o, p) => { const d = encodeURIComponent(json(o)).match(/.{1,1500}/g); no += 1; d.forEach((x, i) => w.say(`!leiste j teil z${no} ${i + 1} ${d.length} ${x}`, p.id)); };
  [G, P].forEach((p) => a.say('!leiste verbinden neu nonce12345', p.id));
  put(a, { k: 'gr', h: 'Wirt', x: 'Öffentlich „ä“ 🐉 `${x}` </script>' }, P); put(a, { k: 'sl', x: `GEHEIM ${'lang '.repeat(900)}` }, G); put(a, { loot: { op: 'geld', c: { gm: 17, km: 3 } } }, G); put(a, { loot: { op: 'neu', n: 'Ring', c: 2, x: 'alt', v: 1 } }, G);
  a.say(`!leiste zustandfuer ${a.T[0].id} 2 Blind`); a.say(`!leiste zustandfuer ${a.T[5].id} 3 Vergiftet`); a.say('!leiste kal datum 3 2 1490'); a.say('!leiste rolle npc', G.id, [{ _type: 'graphic', _id: a.T[1].id }]);
  a.S().journal.list[0].pin = { id: a.mk('pin', { pageid: a.page.id, x: 70, y: 140 }).id, page: a.page.id, x: 70, y: 140 };
  const vorher = json(a.S());
  assert.equal(U(a, 'sichern', P.id), '', 'Spieler bekommen nichts'); assert.equal(a.logs.filter((x) => x.startsWith('UMZUG1')).length, 0);
  const s = U(a, 'sichern'); assert(/17 gm/.test(s) && !/GEHEIM|Wirt|Ring/.test(s), s); assert.equal(json(a.S()), vorher, 'nur gelesen');
  const teile = a.logs.filter((x) => x.startsWith('UMZUG1')); assert(teile.length > 2); const key = Object.values(a.S().keys)[0]; assert(key);
  U(a, 'sichern 2-3'); assert.deepEqual(a.logs.filter((x) => x.startsWith('UMZUG1')).slice(-2), teile.slice(1, 3), 'Nachholen liefert dasselbe');
  fs.writeFileSync(path.join(wurzel, 'tests/out/umzug-konsole.txt'), teile.map((x, i) => `"${x}"\nandere Zeile ${i}`).join('\n'));
  assert(!a.chat.some((m) => m.includes('UMZUG1')), 'nichts davon im Chat');
  const id = teile[0].split(':')[1]; const daten = `${id}.${teile.map((x) => x.split(':')[5]).join('')}`;
  const mit = path.join(tmp, `${release}.js`); fs.writeFileSync(mit, fs.readFileSync(TOOL, 'utf8').replace("const DATEN = '';", () => `const DATEN = '${daten}';`));

  // Ohne Freigabe in der Kopie bleibt alles unberuehrt
  const zu = (skripte, v) => { const w = welt('B', skripte, null, v); const h = json(w.c.state); const r = U(w, `einspielen ${id}`); assert(/Nichts geändert/.test(r), r); assert.equal(json(w.c.state), h); return r; };
  assert(/UMZUG TESTKOPIE/.test(zu([mit], offline))); assert(/Spieler online/.test(zu([mit], zettel)));
  { const w = welt('B', [NEU, mit], null, (x) => { zettel(x); offline(x); }); const h = json(w.S().journal); assert(/noch eingeschaltet/.test(U(w, `einspielen ${id}`))); assert.equal(json(w.S().journal), h); }
  { const w = welt('B', [mit], null, (x) => { zettel(x); offline(x); }); assert(/Nichts geändert/.test(U(w, 'einspielen'))); assert(/Nichts geändert/.test(U(w, 'einspielen falsch'))); assert.equal(U(w, `einspielen ${id}`, w.pl[1].id), ''); assert.equal(w.S(), undefined); }
  { const kaputt = path.join(tmp, 'kaputt.js'); fs.writeFileSync(kaputt, fs.readFileSync(mit, 'utf8').replace(daten.slice(60, 70), 'AAAAAAAAAA')); const w = welt('B', [kaputt], null, (x) => { zettel(x); offline(x); }); assert(/unvollständig oder verändert/.test(U(w, `einspielen ${id}`))); assert.equal(w.S(), undefined); }
  { const w = welt('B', [TOOL], null, zettel); assert(/keine Sicherung/.test(U(w, 'vorschau'))); assert(/keine Daten/.test(U(w, 'sichern'))); }

  // Kopie mit anderen Kennungen
  const pin = (x) => { zettel(x); offline(x); x.mk('pin', { pageid: x.page.id, x: 70, y: 140 }); };
  const k = welt('B', [mit], null, pin); const v = U(k, 'vorschau'); assert(/Zum Einspielen/.test(v) && !/trotzdem/.test(v), v); assert(!/GEHEIM/.test(v));
  assert(/Eingespielt/.test(U(k, `einspielen ${id}`))); const st = json(k.S()); assert(!st.includes('-A0'), 'keine Kennung des Originals uebrig'); assert(!st.includes(key), 'keine Schluessel'); assert.equal(k.S().clients, undefined);
  assert.equal(k.S().effects[k.T[0].id][0].n, 'Blind'); assert.equal(k.S().roles[k.ch[1].id], 'npc'); assert.equal(k.S().journal.list.find((e) => e.h === 'Wirt').p, k.pl[1].id);
  const alles = (w) => { const r = U(w, 'vergleich'); assert(/Alles Gesicherte ist unverändert da/.test(r), r); };
  alles(k);
  const b7 = welt('B', [ALT, mit], k.S(), pin); alles(b7); const b8 = welt('B', [NEU, mit], b7.S(), pin); alles(b8);
  [b7, b8].forEach((w) => assert.equal(w.logs.filter((x) => /Error/.test(x)).length, 0));
  // Spieler sehen nach dem Umzug nichts Geheimes
  b8.pl[1].a._online = true; b8.say('!leiste verbinden neu nonce12345', b8.pl[1].id); b8.say('!leiste j lade', b8.pl[1].id); assert(b8.chat.some((m) => m.startsWith('/w "Pia"') && m.includes('INIJRN1'))); assert(!b8.chat.some((m) => m.startsWith('/w "Pia"') && /GEHEIM|Ring/.test(m)));
  // Veraenderung faellt auf, Rueckweg stellt den Stand wieder her
  put(b8, { loot: { op: 'geld', c: { gm: 5 } } }, b8.pl[0]); b8.S().journal.list.pop(); let r = U(b8, 'vergleich'); assert(/Journal: 2 gesichert, <b>1 fehlen/.test(r) && /Münzen: \d gesichert, <b>1 verändert/.test(r), r);
  const z = welt('B', [mit], b8.S(), pin); assert(/Das wird ersetzt/.test(U(z, 'vorschau'))); U(z, `einspielen ${id}`); const z7 = welt('B', [ALT, mit], z.S(), pin); alles(z7); assert.equal(z7.S().loot.coins.gm, 17);
  // Gleiche Kennungen, wenn Roll20 sie beim Kopieren behaelt
  const g = welt('A', [mit], null, (x) => { zettel(x); offline(x); }); r = U(g, 'vorschau'); assert(/Tokens: 2 gleich, 0 neu/.test(r), r);
  // Nicht eindeutig: Figur doppelt, eine geloescht. Nie raten.
  const m = welt('C', [mit], null, (x) => { pin(x); const t = x.T[0]; x.mk('graphic', { ...t.a }); x.T[5].remove(); }); r = U(m, 'vorschau'); assert(/T0 \(mehrere passen\)/.test(r) && /T5 \(nicht gefunden\)/.test(r) && /trotzdem/.test(r), r);
  assert(/Nichts geändert/.test(U(m, `einspielen ${id}`))); assert.equal(m.S(), undefined); assert(/Eingespielt/.test(U(m, `einspielen ${id} trotzdem`)));
  const m8 = welt('C', [NEU, mit], m.S(), (x) => { pin(x); x.T[5].remove(); }); r = U(m8, 'vergleich'); assert(/ausgeklammert/.test(r) && /unverändert da/.test(r), r); assert.equal(Object.keys(m8.S().effects).length, 0);
  assert.equal(letzte(m8).includes('GEHEIM'), false);
  console.log(`umzug ${release} ok`);
}
fs.rmSync(tmp, { recursive: true }); process.exit(0);
