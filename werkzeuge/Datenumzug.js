/* Datenumzug 1.0 - einmaliges Hilfsskript, kein Teil von Interface Update. Nach dem Umzug wieder loeschen.
 * Sichert state.IniLeiste (nur lesen) und spielt es in eine TESTKOPIE des Spiels ein. Anleitung: DATENUMZUG.md
 * Chat, nur SL: !umzug
 */
/* global on, state, getObj, findObjs, sendChat, playerIsGM, log, InterfaceUpdate, IniLeiste */
var Datenumzug = Datenumzug || (() => {
  'use strict';

  const DATEN = ''; // fuellt der Umzug-Helfer

  const KEY = 'IniLeiste';
  const ZETTEL = 'UMZUG TESTKOPIE';  // dieses Handout legt die SL nur in der Kopie an. Ohne es wird nie geschrieben
  const TEIL = 2000;
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

  // ---------- Verpacken, laeuft auch im Umzug-Helfer ----------
  const pruef = (s) => { // cyrb53: erkennt fehlende und veraenderte Zeichen, ist kein Schutz gegen Absicht
    let a = 0xdeadbeef;
    let b = 0x41c6ce57;
    for (let i = 0; i < s.length; i += 1) {
      const c = s.charCodeAt(i);
      a = Math.imul(a ^ c, 2654435761);
      b = Math.imul(b ^ c, 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  };
  const zuText = (s) => {
    const bytes = [];
    const u = encodeURIComponent(s);
    for (let i = 0; i < u.length; i += 1) {
      if (u[i] === '%') { bytes.push(parseInt(u.substr(i + 1, 2), 16)); i += 2; } else bytes.push(u.charCodeAt(i));
    }
    const out = [];
    for (let i = 0; i < bytes.length; i += 3) {
      const n = (bytes[i] << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0);
      out.push(ABC[n >> 18] + ABC[(n >> 12) & 63] + (i + 1 < bytes.length ? ABC[(n >> 6) & 63] : '') + (i + 2 < bytes.length ? ABC[n & 63] : ''));
    }
    return out.join('');
  };
  const vonText = (t) => {
    const out = [];
    for (let i = 0; i < t.length; i += 4) {
      const v = [0, 1, 2, 3].map((k) => (i + k < t.length ? ABC.indexOf(t[i + k]) : 0));
      const n = (v[0] << 18) | (v[1] << 12) | (v[2] << 6) | v[3];
      [16, 8, 0].slice(0, Math.min(4, t.length - i) - 1).forEach((k) => out.push(`%${((n >> k) & 255).toString(16).padStart(2, '0')}`));
    }
    return decodeURIComponent(out.join(''));
  };
  // Eine Sicherung ist "<Kennung>.<Daten>", die Kennung ist zugleich die Pruefsumme ueber alles
  const packen = (o) => { const d = zuText(JSON.stringify(o)); return `${pruef(d)}.${d}`; };
  const auspacken = (t) => {
    const i = t.indexOf('.');
    if (i < 1 || pruef(t.slice(i + 1)) !== t.slice(0, i)) throw new Error('Die Sicherung ist unvollständig oder verändert.');
    const o = JSON.parse(vonText(t.slice(i + 1)));
    if (o.v !== 1 || !o.state || typeof o.state !== 'object' || !o.refs) throw new Error('Das ist keine Sicherung von Interface Update.');
    return o;
  };
  const zeilen = (t) => {
    const [id, d] = t.split('.');
    const n = Math.max(1, Math.ceil(d.length / TEIL));
    return Array.from({ length: n }, (_, i) => { const x = d.slice(i * TEIL, (i + 1) * TEIL); return `UMZUG1:${id}:${i + 1}:${n}:${pruef(x)}:${x}:ENDE`; });
  };

  // ---------- Verweise auf Figuren, Seiten, Spieler ----------
  const TYPEN = ['player', 'page', 'character', 'handout', 'graphic', 'pin'];
  const NAMEN = { player: 'Spieler', page: 'Seiten', character: 'Bögen', handout: 'Handouts', graphic: 'Tokens', pin: 'Markierungen' };
  const ID = /-[A-Za-z0-9_-]{19}(?![A-Za-z0-9_-])/g;
  const hol = (t, id) => { try { return getObj(t, id); } catch (e) { return undefined; } };
  const alle = (t) => { try { return findObjs({ _type: t }); } catch (e) { return []; } };
  const bild = (o) => String(o.get('imgsrc') || '').replace(/\/[^/]*$/, '');
  const merkmale = (t, o) => {
    if (t === 'player') return { u: pruef(String(o.get('_d20userid') || o.get('d20userid') || '')) };
    if (t === 'page') return { n: o.get('name'), w: o.get('width'), h: o.get('height') };
    if (t === 'graphic') return { n: o.get('name'), p: o.get('_pageid'), c: o.get('represents') || '', b: bild(o), x: o.get('left'), y: o.get('top') };
    if (t === 'pin') return { p: o.get('_pageid'), x: o.get('x'), y: o.get('y') };
    return { n: o.get('name') };
  };
  const verweise = (text) => {
    const refs = {};
    const add = (id) => {
      if (!id || refs[id]) return;
      const t = TYPEN.find((x) => hol(x, id));
      if (!t) return;                    // gehoerte schon im Original zu nichts mehr
      refs[id] = { t, ...merkmale(t, hol(t, id)) };
      add(refs[id].p);
      add(refs[id].c);
    };
    (text.match(ID) || []).forEach(add);
    return refs;
  };
  const LEER = pruef('');
  // Gleiche Kennung = gleiches Objekt. Sonst nur, wenn genau eines in allen Merkmalen passt. Nie raten.
  const zuordnen = (refs) => {
    const map = {};
    const offen = [];
    const weg = new Set();
    const ids = Object.keys(refs);
    ids.filter((id) => hol(refs[id].t, id)).forEach((id) => { map[id] = id; weg.add(id); });
    TYPEN.forEach((t) => {
      const da = ids.filter((id) => refs[id].t === t && !map[id]);
      if (!da.length) return;
      const kann = alle(t).map((o) => ({ id: o.id, m: merkmale(t, o) }));
      const ziel = (r) => ({ ...r, ...(r.p ? { p: map[r.p] } : {}), ...(r.c ? { c: map[r.c] } : {}) });
      const passt = da.map((id) => {
        const r = ziel(refs[id]);
        if (t === 'player' && r.u === LEER) return [];
        const eng = kann.filter((k) => !weg.has(k.id) && Object.keys(k.m).every((f) => k.m[f] === r[f]));
        return eng.map((k) => k.id);
      });
      da.forEach((id, i) => {
        const [z] = passt[i];
        if (passt[i].length === 1 && passt.filter((p) => p.includes(z)).length === 1) { map[id] = z; weg.add(z); } else offen.push({ id, t, n: refs[id].n || '', viele: passt[i].length > 0 });
      });
    });
    return { map, offen };
  };

  // ---------- Vergleichen ----------
  const satz = (e, ks) => JSON.stringify(ks.map((k) => (e[k] === undefined || e[k] === false || e[k] === null ? '' : e[k])));
  const liste = (l, ks) => Object.fromEntries((Array.isArray(l) ? l : []).filter((e) => e && typeof e === 'object').map((e) => [e.i, satz(e, ks)]));
  const felder = (o, ks) => Object.fromEntries((ks || Object.keys(o || {})).filter((k) => (o || {})[k] !== undefined).map((k) => [k, JSON.stringify(o[k])]));
  const GRUPPEN = [
    ['Journal', (s) => liste((s.journal || {}).list, ['k', 'd', 't', 'a', 'p', 'h', 'x', 'q', 's', 'gm', 'm'])],
    ['Markierungen im Journal', (s) => Object.fromEntries(((s.journal || {}).list || []).filter((e) => e && e.pin).map((e) => [e.i, satz(e.pin, ['page', 'x', 'y'])]))],
    ['Münzen', (s) => felder((s.loot || {}).coins)],
    ['Gegenstände', (s) => liste((s.loot || {}).items, ['n', 'c', 'x', 'to', 'v'])],
    ['Kalender', (s) => felder(s.cal, ['on', 'day', 'region', 'trip'])],
    ['Zustände', (s) => felder(s.effects)],
    ['Todesrettung und Verstärkung', (s) => ({ ...felder(s.ds), ...Object.fromEntries(Object.entries(s.reinf || {}).map(([k, v]) => [`r${k}`, v])) })],
    ['Marker', (s) => ({ ...felder(s, ['marker', 'markers', 'gallery', 'factors', 'markerSize', 'layer', 'spin', 'effect']), ...felder(s.roles) })],
    ['Bilder und Initiativeboni', (s) => ({ ...felder(s.portraits), ...Object.fromEntries(Object.entries(s.inits || {}).map(([k, v]) => [`i${k}`, v])) })],
    ['Einstellungen', (s) => felder(s, ['on', 'hurt', 'skip', 'group', 'soon', 'hpBar', 'turnTime', 'foeSecret', 'shareInit', 'useActs', 'camera', 'source', 'playerPins'])],
  ];
  const vergleiche = (soll, ist) => GRUPPEN.map(([name, fn]) => {
    const a = fn(soll);
    const b = fn(ist);
    const ks = Object.keys(a);
    return { name, zahl: ks.length, fehlt: ks.filter((k) => b[k] === undefined).length, anders: ks.filter((k) => b[k] !== undefined && b[k] !== a[k]).length, neu: Object.keys(b).filter((k) => a[k] === undefined).length };
  });
  const zahlen = (s) => {
    const l = ((s.journal || {}).list || []).filter(Boolean);
    const c = (s.loot || {}).coins || {};
    return { eintraege: l.length, geheim: l.filter((e) => e.k === 'sl').length, gegenstaende: ((s.loot || {}).items || []).length, muenzen: ['pm', 'gm', 'em', 'sm', 'km'].map((k) => `${c[k] || 0} ${k}`).join(', '), zustaende: Object.keys(s.effects || {}).length };
  };

  const api = { packen, auspacken, zeilen, pruef, zahlen, vergleiche, zuordnen, verweise };
  if (typeof on !== 'function') return api; // im Umzug-Helfer

  // ---------- In Roll20 ----------
  const esc = (s) => String(s).replace(/[&<>"'[\]{}@%|]/g, (c) => `&#${c.charCodeAt(0)};`);
  const sag = (h) => sendChat('Datenumzug', `/w gm ${h}`, null, { noarchive: true });
  const jetzt = () => (state[KEY] && typeof state[KEY] === 'object' ? state[KEY] : null);
  const laeuft = () => typeof InterfaceUpdate !== 'undefined' || typeof IniLeiste !== 'undefined';
  const text = (z) => `${z.eintraege} Journal-Einträge (${z.geheim} nur SL), ${z.gegenstaende} Gegenstände, ${z.muenzen}, ${z.zustaende} Figuren mit Zuständen`;
  // Schluessel und angemeldete Browser gehoeren nicht in eine Sicherung
  const kopie = (s) => { const o = JSON.parse(JSON.stringify(s)); ['clients', 'keys'].forEach((k) => delete o[k]); return o; };

  let fertig = null;  // eine Sicherung bleibt gleich, bis sie neu begonnen wird, damit fehlende Teile dazu passen
  const sichern = (a) => {
    const m = /^(\d+)(?:-(\d+))?$/.exec(a || '');
    if (a && a !== 'neu' && !m) { hilfe(); return; }
    if (m && !fertig) { sag('<b>Achtung:</b> Die Mods wurden inzwischen neu gestartet. Beginne mit <b>!umzug sichern</b> von vorn.'); return; }
    if (!m) {
      const s = jetzt();
      if (!s) { sag('Hier gibt es keine Daten von Interface Update.'); return; }
      const st = kopie(s);
      const o = { v: 1, at: new Date().toISOString(), state: st, refs: verweise(JSON.stringify({ ...st, objs: [] })) };
      const t = packen(o);
      if (JSON.stringify(auspacken(t).state) !== JSON.stringify(st)) throw new Error('Die Sicherung stimmt nicht mit den Daten überein.');
      fertig = { id: t.split('.')[0], z: zeilen(t), text: text(zahlen(st)) };
    }
    const von = m ? Math.max(1, Number(m[1])) : 1;
    const bis = Math.min(fertig.z.length, m ? Number(m[2] || m[1]) : fertig.z.length);
    fertig.z.slice(von - 1, bis).forEach((x) => log(x));
    sag(`<b>Sicherung ${fertig.id}</b>: ${fertig.text}.<br>Teile ${von} bis ${bis} von ${fertig.z.length} stehen in der Mod-Konsole. Kopiere sie in den Umzug-Helfer. Fehlt etwas, nennt er dir den Befehl zum Nachholen.`);
  };

  const lade = () => {
    if (!DATEN) throw new Error('Dieses Skript enthält keine Sicherung. Nimm die Datei, die der Umzug-Helfer erstellt hat.');
    const o = auspacken(DATEN);
    const z = zuordnen(o.refs);
    let s = JSON.stringify(kopie(o.state));
    s = s.replace(ID, (id) => z.map[id] || id);
    const st = JSON.parse(s);
    delete st.objs;                      // selbst erzeugte Kartenobjekte des Originals gehen die Kopie nichts an
    return { id: DATEN.split('.')[0], o, st, ...z };
  };
  const zuordnung = (d) => {
    const n = (t, f) => Object.keys(d.o.refs).filter((id) => d.o.refs[id].t === t && f(id)).length;
    const zeile = (t) => { const g = n(t, () => true); return g ? `${NAMEN[t]}: ${n(t, (id) => d.map[id] === id)} gleich, ${n(t, (id) => d.map[id] && d.map[id] !== id)} neu zugeordnet, ${n(t, (id) => !d.map[id])} offen` : ''; };
    const rest = d.offen.slice(0, 15).map((x) => `${NAMEN[x.t]}: ${esc(x.n || 'ohne Namen')} (${x.viele ? 'mehrere passen' : 'nicht gefunden'})`);
    return `${TYPEN.map(zeile).filter(Boolean).join('<br>') || 'Keine Verweise.'}${rest.length ? `<br><b>Offen:</b><br>${rest.join('<br>')}${d.offen.length > 15 ? `<br>und ${d.offen.length - 15} weitere` : ''}` : ''}`;
  };
  const sperren = () => [
    !alle('handout').some((h) => h.get('name') === ZETTEL) && `Es fehlt das Handout „${ZETTEL}“. Lege es <b>nur in der Testkopie</b> an, nie im Original.`,
    laeuft() && 'Interface Update ist noch eingeschaltet. Schalte es unter Mod-Skripte aus.',
    alle('player').some((p) => p.get('_online') && !playerIsGM(p.id)) && 'Es sind noch Spieler online.',
  ].filter(Boolean);
  const vorschau = () => {
    const d = lade();
    const s = sperren();
    const cur = jetzt();
    sag(`<b>Sicherung ${d.id}</b> vom ${esc(d.o.at.slice(0, 16).replace('T', ' '))} (UTC)<br>${text(zahlen(d.o.state))}<br><br>${zuordnung(d)}<br><br>`
      + `<b>Jetzt in diesem Spiel:</b> ${cur ? `${text(zahlen(cur))}. Das wird ersetzt.` : 'keine Daten'}<br><br>`
      + `${s.length ? `<b>Noch nicht möglich:</b><br>${s.join('<br>')}` : `Zum Einspielen: <b>!umzug einspielen ${d.id}${d.offen.length ? ' trotzdem' : ''}</b>${d.offen.length ? '<br>Offene Verweise gehen dabei verloren, zum Beispiel Zustände dieser Tokens.' : ''}`}`);
  };
  const einspielen = (id, trotz) => {
    const d = lade();
    const s = sperren();
    if (s.length) { sag(`<b>Nichts geändert.</b><br>${s.join('<br>')}`); return; }
    if (id !== d.id) { sag('<b>Nichts geändert.</b> Sieh dir zuerst <b>!umzug vorschau</b> an, dort steht der genaue Befehl.'); return; }
    if (d.offen.length && trotz !== 'trotzdem') { sag(`<b>Nichts geändert.</b> ${d.offen.length} Verweise sind offen, siehe <b>!umzug vorschau</b>.`); return; }
    const cur = jetzt();
    if (cur && Array.isArray(cur.objs)) d.st.objs = cur.objs; // damit die Mod die Marker dieses Spiels weiter aufraeumt
    state[KEY] = d.st;
    const ok = JSON.stringify(state[KEY]) === JSON.stringify(d.st);
    log(`Datenumzug: eingespielt ${d.id}`);
    sag(ok ? '<b>Eingespielt.</b> Warte eine halbe Minute. Schalte dann Interface Update <b>7.0</b> ein und prüfe mit <b>!umzug vergleich</b>.' : '<b>Fehler:</b> Der Speicher stimmt danach nicht mit der Sicherung überein.');
  };
  const vergleich = () => {
    const d = lade();
    const cur = jetzt();
    if (!cur) { sag('Hier gibt es keine Daten von Interface Update.'); return; }
    // Was zu nicht zugeordneten Tokens gehoert, raeumt die Mod beim Start weg. Das ist kein neuer Verlust.
    const offen = new Set(d.offen.map((x) => x.id));
    ['effects', 'ds', 'reinf'].forEach((k) => Object.keys(d.st[k] || {}).forEach((id) => { if (offen.has(id) || (id.startsWith('-') && !d.o.refs[id])) delete d.st[k][id]; }));
    const r = vergleiche(d.st, cur);
    const schlecht = r.filter((x) => x.fehlt || x.anders);
    sag(`<b>Vergleich mit Sicherung ${d.id}</b><br>${r.map((x) => `${x.fehlt || x.anders ? '✗' : '✓'} ${x.name}: ${x.zahl} gesichert${x.fehlt ? `, <b>${x.fehlt} fehlen</b>` : ''}${x.anders ? `, <b>${x.anders} verändert</b>` : ''}${x.neu ? `, ${x.neu} neu` : ''}`).join('<br>')}`
      + `<br><br>${schlecht.length ? 'Nicht alles ist gleich. Hast du seit dem Einspielen selbst etwas geändert? Sonst bitte melden.' : '<b>Alles Gesicherte ist unverändert da.</b>'}${d.offen.length ? `<br>${d.offen.length} offene Verweise sind ausgeklammert.` : ''}`);
  };
  const pruefen = () => {
    const s = jetzt();
    sag(`${s ? `<b>Daten vorhanden:</b> ${text(zahlen(s))}<br>Größe: ${Math.ceil(JSON.stringify(kopie(s)).length / 1000)} kB` : '<b>Keine Daten</b> von Interface Update in diesem Spiel.'}<br>Interface Update ist ${laeuft() ? 'eingeschaltet' : 'ausgeschaltet'}.`);
  };
  const hilfe = () => sag(`<b>Datenumzug</b><br><b>!umzug pruefen</b> zeigt, was da ist<br><b>!umzug sichern</b> schreibt die Sicherung in die Mod-Konsole${DATEN ? '<br><b>!umzug vorschau</b> zeigt, was eingespielt würde<br><b>!umzug vergleich</b> vergleicht dieses Spiel mit der Sicherung' : ''}<br>Nur „einspielen“ ändert etwas, und nur in einer Testkopie.`);

  on('ready', () => {
    on('chat:message', (msg) => {
      if (msg.type !== 'api') return;
      const [c, a, b, x] = msg.content.trim().split(/\s+/);
      if (c !== '!umzug' || !playerIsGM(msg.playerid)) return;
      try {
        if (a === 'pruefen' || a === 'prüfen') pruefen();
        else if (a === 'sichern') sichern(b);
        else if (a === 'vorschau') vorschau();
        else if (a === 'einspielen') einspielen(b, x);
        else if (a === 'vergleich') vergleich();
        else hilfe();
      } catch (e) { sag(`<b>Nicht ausgeführt:</b> ${esc(e.message || e)}`); }
    });
    log('Datenumzug 1.0 bereit. Chat: !umzug');
    hilfe();
  });
  return api;
})();
