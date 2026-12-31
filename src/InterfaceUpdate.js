/* Interface Update 8.5 (frueher IniLeiste) - Mod-Teil. Laeuft nur zusammen mit dem Browser-Skript in Tampermonkey
 * Chat: !leiste  (oeffnet das Menue, nur fuer den SL)
 */
/* global IniLeiste, on, state, Campaign, getObj, findObjs, createObj, sendChat, sendPing, playerIsGM, log, randomInteger, getSheetItem, getAttrByName */
var InterfaceUpdate = InterfaceUpdate || (() => {
  'use strict';

  // ---------- Einstellungen, die du gefahrlos aendern kannst ----------
  const CFG = {
    ringMs: 120,          // so oft folgt der Marker dem Token (Millisekunden)
    ringStep: 2,          // Grad pro Schritt, wenn Standbilder sich drehen sollen (Menue)
    ringColors: { spieler: '#a8dcff', npc: '#ff2a2a' }, // einfacher Ring, solange kein Marker-Bild gewaehlt ist
    pollMs: 1000,         // so oft wird auf Aenderungen geprueft
  };
  // --------------------------------------------------------------------

  const NAME = 'Interface Update';
  const KEY = 'IniLeiste';       // Speicherplatz im Spiel, bleibt gleich, damit nichts verloren geht
  const LAYERS = ['foreground', 'objects'];
  const isJump = () => Campaign().get('_release') === 'jumpgate';

  const rings = {};      // Marker: je Spielerseite einer, 'gm' liegt auf der SL-Ebene
  let lastHp = {};       // TP der Konzentrierten beim letzten Blick
  const lastTurn = {};    // je Seite, wer zuletzt angesteuert wurde
  let lastKeys = null;   // Reihenfolge beim letzten Blick, fuer den Rundenzaehler
  let goingBack = false;

  const S = () => state[KEY];
  const esc = (t) => String(t).replace(/[&<>"'@{}[\]%|()]/g, (c) => `&#${c.charCodeAt(0)};`);
  const whisper = (html) => sendChat(NAME, `/w gm ${html}`, null, { noarchive: true });

  const freshState = () => ({ on: true, clients: {}, keys: {}, effect: true, marker: '', markers: { spieler: '', npc: '' }, roles: {}, factors: {}, spin: false, gallery: [], camera: false, round: 1, roundPub: 1, pages: {},
      hurt: true, skip: true, group: true, soon: true, hpBar: 3, turnTime: 0, turnAt: 0, turnAtPub: 0, pubTurn: '', foeSecret: true, fxSee: {}, shareInit: true, call: false, inits: {}, journal: { n: 0, rev: 0, on: 0, pub: 0, list: [], books: {} }, playerPins: true, ds: {}, acts: {}, useActs: true, loot: { n: 0, r: 0, on: 0, coins: {}, items: [], log: [] }, cal: { on: false }, effects: {}, tokenFx: true, marks: {}, undo: [], done: {}, doneTo: {}, reinf: {}, markerSize: 1.5, layer: isJump() ? 'foreground' : 'objects', source: 'token', portraits: {}, objs: [] });
  const undoFx = (list, h) => {
    const names = Array.isArray(h.names) ? h.names : [];
    const out = list.map((f) => (names.includes(f.n) && f.l ? { n: f.n, l: f.l + 1 } : f));
    (Array.isArray(h.gone) ? h.gone : []).forEach((n) => { if (!out.some((f) => f.n === n)) out.push({ n, l: 1 }); });
    return out;
  };
  // Ein einziger kaputter Eintrag darf weder den Start noch das Speichern verhindern. Gueltiges bleibt, der Rest faellt weg.
  let damaged = 0;
  const keep = (list, good) => {
    const out = list.filter(good);
    damaged += list.length - out.length;
    return out;
  };
  const cleanFx = (list) => keep(list, (f) => f && typeof f === 'object' && typeof f.n === 'string' && f.n.trim()).map((f) => {
    const l = Number(f.l || 0);
    if (Number.isInteger(l) && l >= 0 && l <= 999) return { n: f.n, l };
    damaged += 1;
    return { n: f.n, l: 0 };                 // Dauer unlesbar: lieber bis zum Entfernen behalten als still verlieren
  });
  const cleanStep = (h) => {
    if (Array.isArray(h.was)) h.was = cleanFx(h.was);
    if (Array.isArray(h.list)) h.list = cleanFx(h.list);
    ['names', 'gone'].forEach((k) => { if (Array.isArray(h[k])) h[k] = keep(h[k], (n) => typeof n === 'string' && n); });
    if (h.u !== undefined && typeof h.u !== 'string') delete h.u;
  };
  // Bis 8.2 stand im Verlauf nur, was abgelaufen ist (names, gone). Einmal beim Start in ganze Listen umrechnen, vom Neuesten
  // zum Aeltesten. Sonst kaeme ein geloeschter Zustand beim Zurueckgehen wieder, weil changeEffects ihn dort nicht findet.
  const renewFx = (now, kind) => {
    const list = {};
    const of = (key) => list[key] || (Array.isArray(now.effects[key]) ? now.effects[key] : []);
    now.undo = keep(now.undo, (h) => kind(h) === 'object' && typeof h.key === 'string');
    now.undo.forEach(cleanStep);
    Object.values(now.pages).forEach((p) => {
      if (p.h !== undefined && kind(p.h) !== 'object') { delete p.h; damaged += 1; }
      if (p.h) cleanStep(p.h);
      if (p.h && !Array.isArray(p.h.list)) p.h = { list: undoFx(of(p.k), p.h), ...(p.h.u === undefined ? {} : { u: p.h.u }) };
    });
    now.undo.slice().reverse().forEach((h) => {
      if (!Array.isArray(h.was)) h.was = undoFx(of(h.key), h);
      list[h.key] = h.was;
    });
  };
  const initState = () => {
    const defaults = freshState();
    const old = state[KEY] || {};
    if (old.ver !== 13) {            // Werte aus aelteren Versionen anheben
      delete old.layer;
      if (old.scale === 1) delete old.scale;
    }
    // Beschaedigte Werte durch den Standard ersetzen, statt spaeter daran haengen zu bleiben
    const kind = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);
    const fill = (def, have) => {
      const out = Object.assign({}, def, have);
      Object.keys(def).forEach((k) => { if (kind(out[k]) !== kind(def[k])) out[k] = def[k]; });
      return out;
    };
    const now = fill(defaults, kind(old) === 'object' ? old : {});
    if (old.roundPub === undefined) now.roundPub = now.round;
    ['journal', 'loot', 'cal', 'markers'].forEach((k) => { now[k] = fill(defaults[k], now[k]); });
    now.journal.list = now.journal.list.filter((e) => kind(e) === 'object');
    now.loot.items = now.loot.items.filter((e) => kind(e) === 'object');
    Object.keys(now.effects).forEach((k) => {
      if (Array.isArray(now.effects[k])) now.effects[k] = cleanFx(now.effects[k]);
      else { delete now.effects[k]; damaged += 1; }
    });
    // Spieler bekommen eigene Nummern ohne Luecken, sonst verrieten fehlende Nummern geheime Eintraege. Die alten bleiben.
    const number = (box, list) => list.forEach((x) => { if (!x.o) { box.on += 1; x.o = box.on; } });
    number(now.journal, now.journal.list.filter((e) => e.k === 'gr'));
    number(now.loot, now.loot.items.filter((e) => !e.v));
    if (!now.journal.pub) now.journal.pub = now.journal.list.reduce((a, e) => (e.k === 'gr' ? Math.max(a, e.r || 0) : a), now.loot.r || 0);
    Object.keys(now.pages).forEach((k) => { if (kind(now.pages[k]) !== 'object') delete now.pages[k]; });
    renewFx(now, kind);
    // Belege: [Kennung, Pruefsumme, Zeit]. Bis 8.4 ohne Zeit und nur die letzten 20. Fehlt etwas, ist fuer aeltere Vorgaenge nichts mehr sicher.
    Object.keys(now.doneTo).forEach((k) => { if (!Number.isFinite(now.doneTo[k])) now.doneTo[k] = Date.now(); });
    Object.keys(now.done).forEach((k) => {
      const have = Array.isArray(now.done[k]) ? now.done[k] : [null];
      const good = keep(have, (x) => Array.isArray(x) && /^\w{1,12}$/.test(x[0]) && typeof x[1] === 'string' && /^\w{1,12}$/.test(x[1]));
      if (good.length < have.length || (have.length >= 20 && have.some((x) => x.length < 3))) now.doneTo[k] = Date.now();
      now.done[k] = good.map((x) => [x[0], x[1], Number.isFinite(x[2]) ? x[2] : Date.now()]);
    });
    state[KEY] = Object.assign(now, { ver: 13 });
  };
  // Beim Start vergessen, was zu geloeschten Tokens gehoert
  const tidy = () => ['effects', 'marks', 'ds', 'acts', 'reinf', 'fxSee'].forEach((k) => Object.keys(S()[k]).forEach((id) => {
    if (!id.startsWith('c:') && !getObj('graphic', id)) delete S()[k][id];
  }));

  // Laesst hoechstens max Aufgaben gleichzeitig laufen, eilige zuerst
  const limiter = (max) => {
    let busy = 0;
    const wait = [[], []];
    return async (job, urgent) => {
      if (busy >= max) await new Promise((go) => { wait[urgent ? 0 : 1].push(go); });      // der Platz wird direkt uebergeben
      else busy += 1;
      try { return await job(); } finally {
        const go = wait[0].shift() || wait[1].shift();
        if (go) go();
        else busy -= 1;
      }
    };
  };

  // ---------- Daten lesen ----------
  const readOrder = () => {
    try {
      const o = JSON.parse(Campaign().get('turnorder') || '[]');
      return Array.isArray(o) ? o : [];
    } catch (e) { return []; }
  };

  // Mods duerfen nur Bilder aus der eigenen Bibliothek verwenden
  const usable = (src) => {
    const m = /^(https:\/\/(?:s3\.amazonaws\.com\/)?files\.d20\.io\/images\/.+\/)[^/?]+(\.[a-z0-9]+)(\?.*)?$/i.exec(src || '');
    return m ? `${m[1]}thumb${m[2]}${m[3] || ''}` : '';
  };

  const portraitKey = (tok) => tok.get('represents') || tok.id;

  const nameKey = (tok) => `name:${tok.get('name') || tok.id}`;

  const portrait = (tok) => {
    const chr = tok.get('represents') ? getObj('character', tok.get('represents')) : null;
    const a = usable(tok.get('imgsrc'));
    const b = chr ? usable(chr.get('avatar')) : '';
    const own = S().portraits[tok.id] || S().portraits[portraitKey(tok)] || S().portraits[nameKey(tok)] || '';
    // Das Bild des Tokens, mit dem gewuerfelt wurde, hat Vorrang. Zugewiesene Bilder sind nur Ersatz.
    return S().source === 'avatar' ? (b || a || own) : (a || own || b);
  };

  const initials = (name) => (name || '').split(/\s+/).filter(Boolean).slice(0, 2)
    .map((w) => w[0].toUpperCase()).join('') || '?';

  const controllers = (tok) => {
    const chr = tok.get('represents') ? getObj('character', tok.get('represents')) : null;
    return String((chr || tok).get('controlledby') || '').split(',').filter(Boolean);
  };

  const num = (v) => {
    const f = parseFloat(String(v).replace(',', '.'));
    return isNaN(f) ? null : f;
  };
  // Rundenzaehler und Eintraege ohne Zahl stehen immer am Ende
  const atEnd = (e) => num(e.pr) === null || (e.id === '-1' && Boolean(e.formula));

  // Roll20 schiebt die Liste bei jedem Zug weiter. Fuer die Anzeige wird das zurueckgedreht: hoechster Wert links.
  const fixedOrder = (list) => {
    const n = list.length;
    const vals = list.map((m) => (m.end ? null : num(m.value)));
    const max = Math.max(...vals.filter((v) => v !== null));
    const i = Math.max(0, vals.findIndex((v, k) => v !== null && v === max && vals[(k + n - 1) % n] !== max));
    return list.slice(i).concat(list.slice(0, i));
  };

  const tokenOf = (e) => (e && e.id && e.id !== '-1' ? getObj('graphic', e.id) : null) || null;

  // Anteil der Trefferpunkte, null wenn der Balken nicht gepflegt ist
  const hpPart = (tok) => {
    const v = num(tok.get(`bar${S().hpBar}_value`));
    const max = num(tok.get(`bar${S().hpBar}_max`));
    return v === null || !(max > 0) ? null : v / max;
  };
  const hpText = (tok) => {
    const v = num(tok.get(`bar${S().hpBar}_value`));
    const max = num(tok.get(`bar${S().hpBar}_max`));
    return v === null ? '' : `${v}${max > 0 ? `/${max}` : ''}`;
  };
  const hurtLevel = (tok) => {
    const q = hpPart(tok);
    if (q === null || q > 0.5) return 0;
    if (q > 0.25) return 1;
    return q > 0 ? 2 : 3;
  };
  // Besiegt ist nur, wen kein Spieler steuert. Spielerfiguren behalten ihren Zug fuer Todesrettungswuerfe.
  const isDown = (tok) => {
    if (!tok || controllers(tok).length) return false;
    const q = hpPart(tok);
    return q !== null && q <= 0;
  };

  const effectsOf = (key) => (Array.isArray(S().effects[key]) ? S().effects[key] : []);
  // Verbrauchtes in dieser Runde: a = Aktion, b = Bonusaktion, r = Reaktion, w = Bewegung
  const usedOf = (id) => S().acts[id] || '';

  // Gleiche Gegner mit gleichem Wert, die nebeneinander stehen, teilen sich ein Portraet
  const groupList = (list) => {
    if (!S().group) return list;
    const out = [];
    list.forEach((m) => {
      const g = out[out.length - 1];
      if (g && m.side === 'foe' && g.members[0].kind === m.kind) g.members.push(m);
      else out.push({ members: [m] });
    });
    return out.map(({ members }) => {
      const first = members[0];
      if (members.length < 2) return first;
      const up = members.filter((m) => !m.down);
      const live = up.length ? up : members;
      const act = members.find((m) => m.active);
      const fx = [];
      (act ? [act] : live).forEach((m) => m.fx.forEach((f) => {
        const old = fx.find((x) => x.n === f.n);
        if (!old) fx.push(Object.assign({}, f));
        else old.l = old.l && f.l ? Math.max(old.l, f.l) : 0;
      }));
      return Object.assign({}, first, {
        active: Boolean(act), id: members.map((m) => m.id).join(','), down: !up.length, fx,
        hurt: act ? act.hurt : Math.max(...live.map((m) => m.hurt)),
        count: live.length, nth: act ? live.indexOf(act) + 1 : 0,
        reinf: first.reinf,
        who: first.who && members.map((m, i) => Object.assign({}, m.who[0], { n: `${m.who[0].n} ${i + 1}` }))
      });
    });
  };

  const pageOf = (tok) => tok.get('_pageid') || tok.get('pageid');

  // Bei getrennten Gruppen hat jeder Spieler seine eigene Seite, sonst gilt das Lesezeichen der Spieler
  const splitPages = () => {
    let pages = Campaign().get('playerspecificpages');
    if (typeof pages === 'string') {
      try { pages = JSON.parse(pages); } catch (e) { pages = null; }
    }
    return pages && typeof pages === 'object' ? pages : {};
  };
  const playerPage = (pid) => splitPages()[pid] || Campaign().get('playerpageid');
  const openPages = () => [Campaign().get('playerpageid')].concat(Object.values(splitPages()));
  const pagesNow = () => [...new Set(openPages())].filter(Boolean);
  // Stand je Spielerseite: k = zuletzt sichtbare Figur am Zug, r = Runde, at = Beginn ihres Zugs,
  // h = eingefrorene Ansicht dieser Figur, solange fuer die Spieler unbemerkt jemand anders dran ist:
  // list ihre Zustaende, u ihre abgehakten Aktionen. So verraet nichts den Zug einer anderen Gruppe oder eines Verdeckten.
  // Eine Seite ohne eigenen Stand uebernimmt den einer Seite, die dieselbe Figur am Zug zeigt.
  const pageState = (page) => S().pages[page] || Object.values(S().pages).find((p) => p.k === S().pubTurn) || { k: S().pubTurn, r: S().roundPub, at: S().turnAtPub || S().turnAt };

  // Verdeckt: Token auf der SL-Ebene oder auf einer Seite, die der Spieler nicht sieht. Ohne Seite: die kein Spieler sieht.
  const SEEN_LAYERS = ['objects', 'foreground', 'map'];
  const isHidden = (tok, page) => !SEEN_LAYERS.includes(tok.get('layer')) || (page ? pageOf(tok) !== page : !openPages().includes(pageOf(tok)));
  const pageAllowed = (pid, page) => Boolean(page && getObj('page', page) && (playerIsGM(pid) || playerPage(pid) === page));
  const visibleTo = (pid, tok) => playerIsGM(pid) || !isHidden(tok, playerPage(pid));
  // Bedienen darf eine Figur auch, wer sie ueber "alle Spieler" steuert. Persoenliche Hinweise bekommt nur, wer selbst eingetragen ist.
  const mayControl = (pid, tok) => Boolean(tok) && (playerIsGM(pid) || (visibleTo(pid, tok) && controllers(tok).some((x) => x === pid || x === 'all')));
  const ownsOpen = (pid, tok) => Boolean(tok) && controllers(tok).includes(pid) && visibleTo(pid, tok);

  const isOpen = (e, page) => {
    if (!e.id || e.id === '-1') return true;
    const tok = getObj('graphic', e.id);
    return Boolean(tok) && !isHidden(tok, page);
  };

  // Zustaende von NSC sieht nur die SL, bis sie das Token freigibt. Das gilt auch, wenn ein Spieler den NSC steuert,
  // und fuer jede Figur, bei der nicht feststeht, ob sie eine Spielerfigur ist. Eine allgemeine Freigabe gibt es nicht.
  const isFoe = (tok) => {
    if (!controllers(tok).length) return true;
    const fixed = S().roles[roleKey(tok)];
    return fixed ? fixed === 'npc' : !tok.get('represents') || sheetInfo(tok.get('represents')).kind !== 'pc';
  };
  const fxOpen = (tok) => !isFoe(tok) || S().fxSee[tok.id] === true;

  // Wen sehen die Spieler am Zug? Ist ein Verdeckter oder eine andere Gruppe dran, bleibt die letzte sichtbare Figur markiert.
  // Mit page gilt die Sicht auf dieser Seite, ohne die aller Spieler zusammen.
  const publicEntry = (o, page = '') => {
    if (!o.length) return null;
    if (isOpen(o[0], page)) return o[0];
    const fits = (e) => isOpen(e, page) && !isDown(tokenOf(e));
    const last = page ? pageState(page).k : S().pubTurn;
    const kept = o.find((e) => keyOf(e) === last);
    return kept && fits(kept) ? kept : o.find((e) => fits(e) && !atEnd(e)) || null;
  };
  // Solange die Figur fuer die Spieler noch am Zug ist, duerfen ihre Zustaende nicht schon abgelaufen sein
  const shownEffects = (key, page) => {
    const p = pageState(page);
    if (!p.h || p.k !== key) return effectsOf(key);
    return Array.isArray(p.h.list) ? p.h.list : undoFx(effectsOf(key), p.h);      // zweiter Fall: Spielstand aus 8.1 oder 8.2
  };
  const shownUsed = (key, page) => {
    const p = pageState(page);
    return p.h && p.k === key && p.h.u !== undefined ? p.h.u : usedOf(key);
  };

  // full = true liefert auch Verdecktes und darf nur an den SL gehen
  const readModel = (full, pid) => {
    const order = readOrder();
    const seen = {};
    const list = [];
    const page = !full && pid ? playerPage(pid) : '';
    const top = full ? order[0] : publicEntry(order, page);
    order.forEach((e) => {
      const isTok = e.id && e.id !== '-1';
      const tok = isTok ? getObj('graphic', e.id) : null;
      if (isTok && !tok) return;
      const hidden = Boolean(tok) && isHidden(tok, page);
      if (hidden && !full) return;   // Verstecktes nie verraten
      const base = tok ? tok.id : `c:${e.custom}`;
      seen[base] = (seen[base] || 0) + 1;
      const src = tok ? portrait(tok) : '';
      const secret = !full && S().foeSecret && Boolean(tok) && !controllers(tok).length;
      list.push({
        key: `${base}#${seen[base]}`,
        active: e === top,
        end: atEnd(e),
        hidden,
        gmLabel: tok ? initials(tok.get('name')) : '',
        id: keyOf(e),
        kind: tok ? JSON.stringify([tok.get('represents'), tok.get('name'), tok.get('imgsrc'), e.pr, hidden, S().reinf[tok.id] || 0]) : '',
        down: (S().hurt || S().skip) && isDown(tok),
        hurt: tok && S().hurt && !secret ? hurtLevel(tok) : 0,
        fx: !full && tok && !fxOpen(tok) ? [] : (full ? effectsOf(keyOf(e)) : shownEffects(keyOf(e), page)).map((f) => ({ n: f.n, l: f.l })),
        ds: tok && S().ds[tok.id] ? { s: S().ds[tok.id].s, f: S().ds[tok.id].f, x: S().ds[tok.id].x || undefined } : undefined,
        re: Boolean(tok) && !secret && (full ? usedOf(tok.id) : shownUsed(tok.id, page)).includes('r'),
        who: full && tok ? [{ i: tok.id, n: tok.get('name') || 'Token', h: hpText(tok), u: usedOf(tok.id), a: e === top ? 1 : undefined, v: isFoe(tok) ? Number(fxOpen(tok)) : undefined, c: markerRole(tok) === 'npc' ? tok.get('represents') || '-' : undefined }] : undefined,
        count: 1,
        nth: 0,
        reinf: tok && hidden ? S().reinf[tok.id] || 0 : 0,
        side: !tok ? 'other' : (controllers(tok).length ? 'ally' : 'foe'),
        value: e.pr === undefined || e.pr === null || e.pr === '' ? '–' : String(e.pr),
        src,
        raw: tok ? tok.get('imgsrc') || '' : '',
        label: tok ? (tok.get('showplayers_name') ? initials(tok.get('name')) : '?')
          : String(e.custom || '?').slice(0, 9)
      });
    });
    return { round: S().round, list: groupList(fixedOrder(list)) };
  };

  // ---------- Zeichnen ----------
  const remember = (o) => { if (o) S().objs.push([o.get('_type') || o.get('type'), o.id]); return o; };
  const forget = (o) => {
    if (!o) return;
    S().objs = S().objs.filter((x) => x[1] !== o.id);
    try { o.remove(); } catch (e) { /* schon weg */ }
  };

  // Objekte auf der Vordergrundebene sollen nicht ausblenden, wenn ein Token darunter steht
  const noFade = () => (S().layer === 'foreground' ? { fadeOnOverlap: false } : {});

  // Beliebige geschlossene Form, Mittelpunkt bei cx/cy
  const poly = (pageid, layer, cx, cy, w, h, pts, fill, stroke, sw) => {
    const base = Object.assign({ pageid, layer, fill, stroke, stroke_width: sw }, noFade());
    const v2 = () => createObj('pathv2', Object.assign({ shape: 'pol', x: cx, y: cy, points: JSON.stringify(pts) }, base));
    const v1 = () => createObj('path', Object.assign({
      left: cx, top: cy, width: w, height: h,
      path: JSON.stringify(pts.map((q, i) => [i ? 'L' : 'M', q[0], q[1]]))
    }, base));
    for (const t of (isJump() ? [v2, v1] : [v1, v2])) {
      try { const o = t(); if (o) return remember(o); } catch (e) { /* naechste Variante */ }
    }
    return null;
  };

  const moveTo = (o, x, y) => { if (o) o.set(o.get('_type') === 'pathv2' ? { x, y } : { left: x, top: y }); };

  // ---------- Marker um das Token am Zug ----------
  const isFilm = (src) => /\.(webm|mp4)(\?|$)/i.test(src);

  // ---- Spieler oder NPC? Entscheidet, welcher Marker erscheint.
  // 1. von Hand festgelegt  2. Charakterbogen ist als NPC markiert  3. von einem Spieler gesteuert
  // kind: 'npc', 'pc' oder '' = nicht sicher. Belegt sind appState (Bogen 2024: npc oder sheet) und npc (Bogen 2014: 1 oder 0).
  // Fehlt npc, zaehlt der Vorgabewert des Bogens, danach class, race und level, die nur Spielerboegen fuellen.
  const KIND_NAMES = ['appState', 'npc', 'store', 'class', 'race', 'level'];
  const kindValue = (x) => (x.get('name') === 'store' ? Boolean(x.get('current')) : String(x.get('current')));      // store ist riesig, es zaehlt nur, ob es ihn gibt
  const sheets = {};
  const sheetInfo = (id) => {
    // Die Suche durch alle Werte ist teuer. Die gefundenen Attribute selbst werden aber jedes Mal nachgesehen:
    // Ein umbenanntes, geaendertes oder geloeschtes darf nicht weiter etwas offenlegen, auch wenn Roll20 kein Ereignis dazu schickt.
    if (!sheets[id] || Date.now() - sheets[id].at > 30000 || sheets[id].from.some((x) => (x.there && !getObj('attribute', x.o.id)) || x.o.get('name') !== x.n || kindValue(x.o) !== x.c)) {
      const v = {};
      const from = [];
      findObjs({ _type: 'attribute', _characterid: id }).forEach((x) => { const n = x.get('name'); if (KIND_NAMES.includes(n)) { v[n] = x.get('current'); from.push({ o: x, n, c: kindValue(x), there: Boolean(getObj('attribute', x.id)) }); } });
      const text = (x) => String(x === undefined || x === null ? '' : x).trim().toLowerCase();
      const flag = (x) => (/^(1|on|true)$/.test(text(x)) ? 'npc' : /^(0|off|false)$/.test(text(x)) ? 'pc' : '');
      const app = text(v.appState);
      const new1 = Boolean(app || v.store);
      let kind = flag(v.npc);
      if (app === 'npc') kind = 'npc';
      else if (app === 'sheet') kind = kind === 'npc' ? '' : 'pc';
      else if (new1) kind = kind === 'npc' ? 'npc' : '';
      else if (!kind) {
        let def = '';
        try { if (typeof getAttrByName === 'function') def = getAttrByName(id, 'npc'); } catch (e) { /* kein Vorgabewert */ }
        kind = flag(def) || (text(v.class) || text(v.race) || text(v.level) ? 'pc' : '');
      }
      sheets[id] = { at: Date.now(), kind, new1, from };
    }
    return sheets[id];
  };
  const npcSheet = (id) => sheetInfo(id).kind === 'npc';
  const roleKey = (tok) => tok.get('represents') || tok.id;
  const markerRole = (tok) => {
    const fixed = S().roles[roleKey(tok)];
    if (fixed) return fixed;
    if (tok.get('represents') && npcSheet(tok.get('represents'))) return 'npc';
    return controllers(tok).length ? 'spieler' : 'npc';
  };
  const markerFor = (role) => S().markers[role] || S().marker;

  // Lichtmarker mit langen Strahlen brauchen mehr Platz als die Ringe
  const markerWidth = (tok) => Math.max(tok.get('width') || 70, tok.get('height') || 70)
    * S().markerSize * (S().factors[markerFor(markerRole(tok))] || 1);

  const makeMarker = (pageid, layer, x, y, d, role) => {
    if (markerFor(role)) {
      const img = remember(createObj('graphic', Object.assign(noFade(), {
        subtype: 'token', pageid, layer, imgsrc: markerFor(role), name: '',
        left: x, top: y, width: d, height: d
      })));
      if (img) return img;
    }
    const e = d * 0.76;
    const pts = [];
    for (let i = 0; i <= 48; i += 1) {
      const a = (i % 48) * Math.PI / 24;
      pts.push([e / 2 + (e / 2) * Math.cos(a), e / 2 + (e / 2) * Math.sin(a)].map((v) => Math.round(v * 10) / 10));
    }
    return poly(pageid, layer, x, y, e, e, pts, 'transparent', CFG.ringColors[role], 6);
  };

  const dropRing = (slot) => {
    const g = rings[slot];
    if (!g) return;
    clearInterval(g.timer);
    g.objs.forEach(forget);
    delete rings[slot];
  };
  const dropRings = () => Object.keys(rings).forEach(dropRing);

  // hiddenToo nur fuer Dinge verwenden, die auf der SL-Ebene landen
  const activeToken = (hiddenToo, page) => {
    const o = readOrder();
    return tokenOf(hiddenToo ? o[0] : publicEntry(o, page));
  };

  const ringTick = (slot) => {
    const g = rings[slot];
    const tok = g && getObj('graphic', g.id);
    if (!tok || tok.get('layer') !== g.tokLayer) { dropRing(slot); return; }
    const x = tok.get('left');
    const y = tok.get('top');
    const o = g.objs[0];
    if (!o) return;
    if (x !== g.x || y !== g.y) moveTo(o, x, y);
    g.x = x;
    g.y = y;
    if (S().spin && g.src && !isFilm(g.src)) {
      g.angle = (g.angle + CFG.ringStep) % 360;
      o.set({ rotation: g.angle });
    }
  };

  const setRing = (slot, tok) => {
    if (!tok) { dropRing(slot); return; }
    const layer = slot === 'gm' ? 'gmlayer' : S().layer;
    const role = markerRole(tok);
    const src = markerFor(role);
    const d = markerWidth(tok);
    const pageid = pageOf(tok);
    const sig = JSON.stringify([tok.id, layer, d, pageid, role, src]);
    if (rings[slot] && rings[slot].sig === sig) return;
    dropRing(slot);
    const x = tok.get('left');
    const y = tok.get('top');
    rings[slot] = {
      sig, id: tok.id, tokLayer: tok.get('layer'), src, x, y, angle: 0,
      objs: [makeMarker(pageid, layer, x, y, d, role)].filter(Boolean),
      timer: setInterval(() => {
        try { ringTick(slot); } catch (e) { log(`${NAME}: ${e.stack || e}`); dropRing(slot); }
      }, CFG.ringMs)
    };
  };

  const updateRing = () => {
    const show = S().on && S().effect;
    const real = show ? activeToken(true) : null;
    const pages = show ? pagesNow() : [];
    Object.keys(rings).filter((x) => x !== 'gm' && !pages.includes(x)).forEach(dropRing);
    pages.forEach((page) => setRing(page, activeToken(false, page)));
    setRing('gm', real && isHidden(real) ? real : null);
  };

  const clear = () => {
    dropRings();
    S().objs.forEach(([type, id]) => {
      const o = getObj(type, id);
      if (o) { try { o.remove(); } catch (e) { /* egal */ } }
    });
    S().objs = [];
  };

  // Bei Zugwechsel die Ansicht der Spieler auf das Token am Zug schwenken, jede Seite fuer sich
  const moveCamera = () => {
    const o = readOrder();
    pagesNow().forEach((page) => {
      const e = publicEntry(o, page);
      const id = e ? keyOf(e) : '';
      if (id === lastTurn[page]) return;
      const first = lastTurn[page] === undefined;
      lastTurn[page] = id;
      const tok = tokenOf(e);
      if (first || !S().on || !S().camera || !tok) return;
      sendPing(tok.get('left'), tok.get('top'), pageOf(tok), null, true);
    });
  };

  const timeLeft = (at = S().turnAtPub) => (S().turnTime ? Math.max(0, S().turnTime * 1000 - (Date.now() - at)) : 0);
  // ---------- Verbindung zum Browser-Skript (fest am Bildschirmrand) ----------
  // Die Daten gehen als Fluesternachricht nur an Spieler, deren Browser-Skript sich angemeldet hat.
  let sentSig = {};
  const toHex = (t) => encodeURIComponent(t).split('').map((c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('');

  const quoted = (pl) => `"${String(pl.get('_displayname')).replace(/"/g, '')}"`;
  const onlinePlayer = (pid) => {
    const pl = pid && pid !== 'all' ? getObj('player', pid) : null;
    return pl && pl.get('_online') ? pl : null;
  };
  // Roll20 fluestert nach Namen. Heisst noch jemand oder eine Figur wie die Spielleitung, geht es ueber /w gm,
  // sonst koennte ein Spieler durch Umbenennen Geheimes mitlesen.
  const plainName = (t) => String(t).replace(/"/g, '').trim().toLowerCase();
  // Die Namen der Figuren werden kurz gemerkt. Jede Umbenennung verwirft den Merker sofort (siehe Ereignisse unten).
  let chars = { at: 0, list: [] };
  const namedLike = (name) => {
    if (Date.now() - chars.at > 10000) chars = { at: Date.now(), list: findObjs({ _type: 'character' }).map((x) => ({ n: plainName(x.get('name')), c: x })) };
    return chars.list.filter((x) => x.n === name).map((x) => x.c);
  };
  // Koennte die Nachricht bei jemand anderem landen? Zaehlt nur, wer gerade da ist: Gefluestertes wird nicht gespeichert.
  const paused = {};             // Spieler -> Name, fuer den gewarnt wurde
  const waiting = {};            // Spieler -> Kennungen seiner Browser-Tabs, die noch auf den Schluessel warten
  // Spieler, denen etwas nicht zugestellt wurde. Sie bekommen danach Schluessel, Leiste und Journal neu, nicht die alten Nachrichten.
  const held = {};
  const hold = (pid) => { held[pid] = true; delete sentSig[pid]; };
  const ambiguous = (pl, name) => {
    if (!name || name === 'gm') return true;
    const others = findObjs({ _type: 'player' }).filter((x) => x.id !== pl.id && x.get('_online') && !playerIsGM(x.id));
    if (others.some((x) => plainName(x.get('_displayname')) === name)) return true;
    return namedLike(name).some((x) => {
      const by = String(x.get('controlledby') || '').split(',');
      return others.some((q) => by.includes(q.id) || by.includes('all'));
    });
  };
  // Leer heisst: nicht eindeutig zustellbar. Dann geht an diesen Spieler nichts, bis der Name geaendert ist.
  const address = (pl) => {
    const name = plainName(pl.get('_displayname'));
    if (playerIsGM(pl.id)) {
      const twins = findObjs({ _type: 'player' }).some((x) => x.id !== pl.id && plainName(x.get('_displayname')) === name);
      return !name || name === 'gm' || twins || namedLike(name).length ? 'gm' : quoted(pl);
    }
    if (!ambiguous(pl, name)) { delete paused[pl.id]; return quoted(pl); }
    if (paused[pl.id] !== name) {
      paused[pl.id] = name;
      whisper(`Den Namen <b>${esc(pl.get('_displayname'))}</b> trägt noch jemand oder eine Figur, die auch andere steuern. Damit nichts beim Falschen landet, bekommt dieser Spieler nichts mehr, bis ein Name geändert ist. Danach geht es von selbst weiter.`);
      sendChat(NAME, `<b>${esc(pl.get('_displayname'))}</b>: Dein Name in Roll20 ist nicht eindeutig. Deine Leiste pausiert, bis er geändert ist.`, null, { noarchive: true });
    }
    return '';
  };
  const tell = (pid, html) => {
    const pl = onlinePlayer(pid);
    const to = pl && address(pl);
    if (!to) return false;
    sendChat(NAME, `/w ${to} ${html}`, null, { noarchive: true });
    return true;
  };
  // Nachrichten an das Browser-Skript tragen einen Schluessel, den nur dieser Spieler kennt. So kann sie niemand faelschen.
  const sealOf = (pid) => {
    if (!S().keys[pid]) S().keys[pid] = Array.from({ length: 16 }, () => (randomInteger(36) - 1).toString(36)).join('');
    return S().keys[pid];
  };
  const ini = (pid, text) => {
    const sent = tell(pid, `${text}K${sealOf(pid)}:`);
    if (!sent) hold(pid);
    return sent;
  };
  const giveKey = (pid, nonce) => {
    if (tell(pid, `INIKEY1:${nonce}:${sealOf(pid)}:`)) return;
    waiting[pid] = (waiting[pid] || []).filter((x) => x !== nonce).concat(nonce).slice(-12);       // wer verdraengt wird, meldet sich nach einer Minute wieder
    hold(pid);
  };

  // Spieler bekommen Verdecktes und TP-Zahlen gar nicht erst geschickt
  // Token-Kennungen gehen nur an die Spielleitung. Spieler bekommen je Seite eine laufende Nummer ohne Luecken.
  const publicKeys = {};
  const publicKey = (page, key) => {
    if (!publicKeys[page] || publicKeys[page].size > 500) publicKeys[page] = new Map();
    const m = publicKeys[page];
    if (!m.has(key)) m.set(key, `p${m.size + 1}`);
    return m.get(key);
  };
  const overlayList = (gm, pid) => (S().on ? readModel(gm, pid).list.map((m) => ({
    key: gm ? m.key : publicKey(playerPage(pid), m.key), id: gm ? m.id : '', active: m.active, side: m.side, value: m.value, label: gm ? m.gmLabel || m.label : m.label,
    hidden: m.hidden || undefined, hurt: m.hurt, down: m.down, ds: m.ds, re: m.re || undefined, fx: m.fx, count: m.count, nth: m.nth, reinf: m.reinf || undefined, who: m.who,
    src: S().source === 'avatar' ? m.src || m.raw : m.raw || m.src, alt: m.src
  })) : []);

  // Farbe, die sich der Spieler in Roll20 gegeben hat, fuer seinen Pointer
  const colorOf = (pid) => {
    const pl = getObj('player', pid);
    const c = pl ? String(pl.get('color')) : '';
    return /^#[0-9a-f]{6}$/i.test(c) ? c : undefined;
  };

  // Nur freigegebene Daten je Empfaenger vergleichen. Die laufende Uhr und der
  // Transportzeitstempel duerfen allein keine neue Nachricht ausloesen.
  const overlayData = (pid, lists = {}) => {
    const gm = playerIsGM(pid);
    const who = gm ? 'sl' : playerPage(pid);          // alle auf derselben Seite sehen dieselbe Liste
    if (!lists[who]) lists[who] = overlayList(gm, pid);
    const seen = pageState(playerPage(pid));
    return { next: mayAdvance(pid, true), gm, color: colorOf(pid), jrev: journalRev(gm), jpin: gm || S().playerPins || undefined, off: !S().on || undefined, round: gm ? S().round : seen.r, wounds: S().hurt,
      time: S().turnTime ? { total: S().turnTime * 1000, at: gm ? S().turnAt : seen.at } : undefined,
      acts: actsFor(pid), ask: asksFor(pid), cal: calFor(gm), you: gm ? '' : roleOf(pid), roll: (!gm && S().call && missing(pid).length > 0) || undefined, list: lists[who] };
  };
  const sendTo = (pid, model, sig) => {
    const pl = onlinePlayer(pid);
    if (!pl) return;
    if (!address(pl)) { hold(pid); return; }           // Pause: danach kommt alles neu
    const late = held[pid];
    const keys = waiting[pid] || [];
    delete held[pid];
    delete waiting[pid];
    keys.forEach((x) => giveKey(pid, x));
    const data = model || overlayData(pid);
    const payload = { ...data, t: Date.now(), time: data.time ? { total: data.time.total, left: timeLeft(data.time.at) } : undefined };
    if (ini(pid, `INILEISTE1:${toHex(JSON.stringify(payload))}:`)) sentSig[pid] = sig || JSON.stringify(data);
    if (late && readers[pid]) sendBook(pid);
  };
  const syncOverlay = (known) => {
    const ids = Object.keys(S().clients);
    Object.keys(sentSig).filter((id) => !S().clients[id]).forEach((id) => delete sentSig[id]);
    const lists = {};
    // Wer noch etwas zu bekommen hat, wird bei jedem Durchlauf geprueft, auch wenn sich an der Leiste nichts geaendert hat
    ids.filter((id) => id !== known && onlinePlayer(id) && (!held[id] || address(onlinePlayer(id)))).forEach((pid) => {
      if (held[pid]) delete sentSig[pid];
      const model = overlayData(pid, lists);
      const sig = JSON.stringify(model);
      if (sig !== sentSig[pid]) sendTo(pid, model, sig);
    });
  };

  // ---------- Zugwechsel: Runden, Zustaende, Besiegte, Ansagen ----------
  const rotate = (o, fwd) => {
    if (fwd) {
      o.push(o.shift());
      const step = parseFloat(o[0].formula);
      if (o[0].id === '-1' && !isNaN(step)) o[0].pr = (parseFloat(o[0].pr) || 0) + step;
      return;
    }
    const step = parseFloat(o[0].formula);           // Rundenzaehler wieder herunterzaehlen
    if (o[0].id === '-1' && !isNaN(step)) o[0].pr = (parseFloat(o[0].pr) || 0) - step;
    o.unshift(o.pop());
  };

  const putEffects = (key, list) => {
    if (list.length) S().effects[key] = list;
    else delete S().effects[key];
  };

  // Jede Aenderung von Hand gilt auch fuer die eingefrorene Ansicht der Spieler und fuer das Zurueckgehen.
  // fn(Liste, Ort) liefert die neue Liste. Ort ist null fuer die echten Zustaende, sonst der Verlaufseintrag oder die Ansicht.
  // Die Reihenfolge der uebrigen Zustaende muss dabei bleiben.
  const changeEffects = (key, fn) => {
    putEffects(key, fn(effectsOf(key), null));
    S().undo.filter((h) => h.key === key && Array.isArray(h.was)).forEach((h) => { h.was = fn(h.was, h); });
    Object.values(S().pages).filter((p) => p.k === key && p.h && Array.isArray(p.h.list)).forEach((p) => { p.h.list = fn(p.h.list, p.h); });
  };
  const withFx = (n, l) => (list) => (list.some((f) => f.n === n) ? list.map((f) => (f.n === n ? { n, l } : f)) : list.concat({ n, l }));
  const withoutFx = (n) => (list) => list.filter((f) => f.n !== n);
  const copyFx = (key) => effectsOf(key).map((f) => ({ n: f.n, l: f.l }));

  // Am Ende des eigenen Zugs laeuft jeder Zustand um eine Runde ab
  const tickEffects = (key) => {
    const done = { key, names: [], gone: [], was: copyFx(key) };
    const left = [];
    effectsOf(key).forEach((f) => {
      if (!f.l) { left.push(f); return; }
      if (f.l > 1) {
        left.push({ n: f.n, l: f.l - 1 });
        done.names.push(f.n);
      } else done.gone.push(f.n);
    });
    putEffects(key, left);
    if (done.gone.length) {
      const tok = getObj('graphic', key);
      whisper(`<b>${esc((tok && tok.get('name')) || 'Token')}</b>: ${done.gone.map(esc).join(', ')} ist vorbei.`);
    }
    S().undo.push(done);
    S().undo = S().undo.slice(-60);
  };

  // Beim Zurueckgehen genau das zuruecknehmen, was der Zug geaendert hat
  const untickEffects = (key) => {
    const h = S().undo[S().undo.length - 1];
    if (!h || h.key !== key) return;
    S().undo.pop();
    if (h.to) { if (h.u) S().acts[h.to] = h.u; else delete S().acts[h.to]; }
    putEffects(key, Array.isArray(h.was) ? h.was : undoFx(effectsOf(key), h));
  };

  // Naechste sichtbare Figur aus Sicht der Spieler. Besiegte und Rundenzaehler zaehlen nicht.
  const nextUp = (o, pid) => {
    const page = playerPage(pid);
    const pub = publicEntry(o, page);
    if (!pub) return null;
    const i = o.indexOf(pub);
    return o.slice(i + 1).concat(o.slice(0, i)).find((e) => !atEnd(e) && isOpen(e, page) && !(S().skip && isDown(tokenOf(e)))) || null;
  };

  const announce = (o) => {
    if (!S().on || !S().soon || !o.length) return;
    findObjs({ _type: 'player' }).filter((pl) => pl.get('_online') && !playerIsGM(pl.id)).forEach((pl) => {
      // Bei verdeckten Gegnern oder einer anderen Gruppe keine Ansage, sonst waere der Zug zu bemerken
      if (!isOpen(o[0], playerPage(pl.id))) return;
      const tok = tokenOf(nextUp(o, pl.id));
      if (ownsOpen(pl.id, tok)) tell(pl.id, `<b>${esc(tok.get('name') || 'Deine Figur')}</b> ist als Nächstes dran.`);
    });
  };

  // Fuer das Browser-Skript: ist dieser Spieler jetzt oder als Naechstes dran?
  const roleOf = (pid) => {
    const o = readOrder();
    const mine = (e) => {
      return ownsOpen(pid, tokenOf(e));
    };
    if (!S().soon) return '';
    if (mine(publicEntry(o, playerPage(pid)))) return 'now';
    return mine(nextUp(o, pid)) ? 'next' : '';
  };

  // Beginn eines Zugs. Die Seiten zieht showRound nach. fresh: die SL startet die Uhr ausdruecklich neu.
  const newTurn = (o, fresh) => {
    S().turnAt = Date.now();
    if (!o.length || isOpen(o[0])) {
      S().turnAtPub = S().turnAt;
      S().pubTurn = o.length ? keyOf(o[0]) : '';
    } else if (!S().turnAtPub) S().turnAtPub = S().turnAt;
    if (fresh && o.length) Object.keys(S().pages).filter((p) => isOpen(o[0], p)).forEach((p) => { S().pages[p].at = S().turnAt; });
  };

  // Vor dem ersten Schritt, den die Spieler vielleicht nicht sehen, ihre Ansicht festhalten.
  // Ist der naechste Zug sichtbar, wirft showRound sie gleich wieder weg.
  const freeze = (key, used) => Object.values(S().pages).filter((p) => p.k === key && !p.h).forEach((p) => {
    p.h = used ? { list: copyFx(key), u: usedOf(key) } : { list: copyFx(key) };
  });
  const setUsed = (id, u) => { if (u) S().acts[id] = u; else delete S().acts[id]; };
  const oneStep = (from, to, start, fwd) => {
    freeze(from, !fwd);                // beim Zurueckgehen kommen auch alte Haken zurueck
    if (fwd) {
      tickEffects(from);
      Object.assign(S().undo[S().undo.length - 1], { to, u: usedOf(to) });
      delete S().acts[to];             // zu Beginn des eigenen Zugs ist alles wieder frei
      if (to === start) S().round += 1;
    } else {
      if (from === start) S().round = Math.max(1, S().round - 1);
      untickEffects(to);
    }
  };

  // Steht ein Besiegter vorn, weiter zum naechsten, der noch steht
  const skipDown = (o, start, fwd) => {
    if (!S().skip || !isDown(tokenOf(o[0])) || o.every((e) => isDown(tokenOf(e)) || atEnd(e))) return;
    while (isDown(tokenOf(o[0]))) {
      const from = keyOf(o[0]);
      rotate(o, fwd);
      oneStep(from, keyOf(o[0]), start, fwd);
    }
    saveOrder(o);
  };

  const startKey = (o) => keyOf(fixedOrder(o.map((e) => ({ e, end: atEnd(e), value: e.pr })))[0].e);

  // Erkennt Zugwechsel an der Reihenfolge selbst, klappt also auch mit den Roll20-Pfeilen und anderen Mods.
  const trackRound = () => {
    const o = readOrder();
    const cur = o.map(keyOf);
    const prev = lastKeys;
    const back1 = goingBack;
    lastKeys = cur;
    goingBack = false;
    if (!cur.length) { S().round = 1; S().pubTurn = ''; S().pages = {}; S().acts = {}; return; }
    if ((prev ? prev[0] !== cur[0] : !S().turnAt) || (S().pubTurn !== cur[0] && isOpen(o[0]))) newTurn(o);
    if (!prev || prev.length !== cur.length || cur.length < 2 || prev.join() === cur.join()) return;
    const fwd = prev.slice(1).concat(prev[0]).join() === cur.join();
    const bwd = [prev[prev.length - 1]].concat(prev.slice(0, -1)).join() === cur.join();
    if (!fwd && !bwd) return;
    const dir = !(bwd && (back1 || !fwd));
    const start = startKey(o);
    oneStep(prev[0], cur[0], start, dir);
    skipDown(o, start, dir);
    if (keyOf(o[0]) !== cur[0]) newTurn(o);
    if (dir) announce(o);
  };

  // Verdeckte Verstaerkung taucht auf, sobald ihre Runde erreicht ist
  const bringReinforcements = () => {
    Object.keys(S().reinf).forEach((id) => {
      const tok = getObj('graphic', id);
      if (!tok || tok.get('layer') !== 'gmlayer') { delete S().reinf[id]; return; }
      const order = readOrder();
      if (!S().on || !order.length || S().round < S().reinf[id]) return;
      delete S().reinf[id];
      tok.set({ layer: 'objects' });
      const known = order.some((e) => e.id === id);
      whisper(`Verstärkung ist da: <b>${esc(tok.get('name') || 'Token')}</b>${known ? '' : ' (noch ohne Initiative)'}`);
    });
  };

  // ---------- Zustaende als Statussymbol am Token ----------
  // Zustand -> Standardsymbol von Roll20 und englischer Name. Hat das Spiel ein eigenes Symbol, das so heisst, gewinnt das.
  const FX_ICONS = {
    Vergiftet: ['chemical-bolt', 'poisoned'], Betäubt: ['pummeled', 'stunned'], Blind: ['bleeding-eye', 'blinded'], Taub: ['half-haze', 'deafened'],
    Bezaubert: ['chained-heart', 'charmed'], Verängstigt: ['screaming', 'frightened'], Festgesetzt: ['fishing-net', 'restrained'], Gelähmt: ['padlock', 'paralyzed'],
    Versteinert: ['frozen-orb', 'petrified'], Liegend: ['back-pain', 'prone'], Unsichtbar: ['ninja-mask', 'invisible'], Gepackt: ['grab', 'grappled'],
    Bewusstlos: ['sleepy', 'unconscious'], Kampfunfähig: ['interdiction', 'incapacitated'], Erschöpft: ['snail', 'exhaustion'], Konzentration: ['stopwatch', 'concentration'],
    Brennend: ['rolling-bomb', 'burning'], Verflucht: ['death-zone', 'cursed'], Gesegnet: ['angel-outfit', 'blessed']
  };
  const FX_DOTS = ['purple', 'pink', 'yellow', 'brown', 'green', 'blue'];      // fuer selbst benannte Zustaende, Farbpunkte gibt es immer
  let library = { at: 0, list: [] };
  const tokenIcons = () => {
    if (Date.now() - library.at > 30000) {
      let list = [];
      try { list = JSON.parse(Campaign().get('token_markers') || '[]'); } catch (e) { /* dann nur die Standardsymbole */ }
      library = { at: Date.now(), list: (Array.isArray(list) ? list : []).filter((x) => x && x.name && x.tag).map((x) => ({ n: String(x.name).trim().toLowerCase(), t: String(x.tag) })) };
    }
    return library.list;
  };
  const baseOf = (mark) => mark.replace(/@\d+$/, '');
  // NSC bekommen nur Symbole, wenn die Spieler deren Zustaende auch in der Leiste sehen duerfen
  const marksFor = (tok) => {
    if (!S().on || !S().tokenFx || !fxOpen(tok)) return [];
    const icons = tokenIcons();
    const out = [];
    const used = (t) => out.some((m) => baseOf(m) === t);
    shownEffects(tok.id, pageOf(tok)).forEach((f) => {
      const [std, en] = FX_ICONS[f.n] || [];
      const own = icons.find((x) => x.n === f.n.toLowerCase()) || (en && icons.find((x) => x.n === en));
      let tag = own ? own.t : std;
      if (!tag || (!own && icons.length && !icons.some((x) => x.t === tag)) || used(tag)) tag = FX_DOTS.find((x) => !used(x));
      if (tag) out.push(f.l >= 1 && f.l <= 9 ? `${tag}@${f.l}` : tag);
    });
    return out;
  };
  // S().marks merkt sich je Token, welche Symbole von hier stammen. Alle anderen bleiben unangetastet.
  const syncMarks = () => {
    [...new Set(Object.keys(S().marks).concat(Object.keys(S().effects)))].forEach((id) => {
      const tok = getObj('graphic', id);
      if (!tok) { delete S().marks[id]; return; }
      const mine = S().marks[id] || { want: '', set: [] };
      const want = marksFor(tok).join();
      if (want === mine.want) return;                 // nur bei Aenderungen schreiben, ein von Hand entferntes Symbol bleibt weg
      // Nur genau das wieder wegnehmen, was von hier stammt. Hat jemand die Zahl von Hand geaendert, gehoert das Symbol ihm.
      const owned = mine.want.split(',').filter((m) => m && mine.set.includes(baseOf(m)));
      const others = String(tok.get('statusmarkers') || '').split(',').filter((m) => {
        const at = owned.indexOf(m);
        if (at >= 0) owned.splice(at, 1);
        return m && at < 0;
      });
      const add = want.split(',').filter((m) => m && !others.some((o) => baseOf(o) === baseOf(m)));
      tok.set({ statusmarkers: others.concat(add).join(',') });
      if (want) S().marks[id] = { want, set: add.map(baseOf) };
      else delete S().marks[id];
    });
  };

  // ---------- Trefferpunkte und Konzentration ----------
  const label = (tok) => esc(tok.get('name') || 'Token');
  const owners = (tok) => controllers(tok).filter((pid) => pid !== 'all' && !playerIsGM(pid));
  const isSecret = (tok) => !controllers(tok).length || isHidden(tok);
  // Oeffentlicher Chat ist kampagnenweit sichtbar, auch bei getrennten Gruppen.
  // Mehrere Zeilen, etwa eine ganze Horde, bleiben eine Nachricht.
  const reportVisible = (rows) => {
    const players = findObjs({ _type: 'player' }).filter((p) => p.get('_online') && !playerIsGM(p.id));
    // offen: die SL hat das Zeigen ausdruecklich gewaehlt, etwa bei einem Gegnerwurf. Verdecktes bleibt trotzdem verdeckt.
    const secret = (x) => (x.offen ? isHidden(x.tok) : isSecret(x.tok));
    const all = rows.filter((x) => !secret(x) && players.every((p) => visibleTo(p.id, x.tok)));
    const rest = rows.filter((x) => !all.includes(x));
    const text = (list) => list.map((x) => x.html).join('<br>');
    if (all.length) sendChat(NAME, text(all), null, { noarchive: true });
    if (!rest.length) return;
    whisper(text(rest));
    players.forEach((p) => {
      const mine = rest.filter((x) => !secret(x) && visibleTo(p.id, x.tok));
      if (mine.length) tell(p.id, text(mine));
    });
  };

  // plus > 0 heilt, plus < 0 ist Schaden. Liefert den neuen Stand oder null ohne TP-Balken.
  const changeHp = (tok, plus) => {
    const bar = `bar${S().hpBar}`;
    const v = num(tok.get(`${bar}_value`));
    const max = num(tok.get(`${bar}_max`));
    if (v === null) return null;
    if (plus < 0 && v <= 0 && max > 0 && owners(tok).length) { hitAtZero(tok, -plus, max); return 0; }
    const to = plus > 0 ? Math.max(v, max > 0 ? Math.min(max, v + plus) : v + plus) : Math.max(0, v + plus);
    tok.set({ [`${bar}_value`]: to });
    return to;
  };

  let conc = [];           // offene Rettungswuerfe: { i: Nummer, id: Token, dc, b: Nummer des Flaechenschadens }
  let concNo = 0;
  let fromBlast = 0;
  let blasts = [];         // die letzten Flaechenschaeden, zum Aendern und Zuruecknehmen
  // Kostet ein Flaechenschaden die Konzentration, wird das gemerkt, damit "Alles zuruecknehmen" sie zurueckbringt
  const loseConc = (id, blast) => {
    const b = blast && blasts.find((x) => x.no === blast);
    const row = b && b.rows.find((x) => x.id === id);
    const f = effectsOf(id).find((x) => x.n === 'Konzentration');
    // In jeder Liste merken, wie lange sie noch lief und was davor und danach stand
    if (row && f) {
      row.lost = new Map();
      changeEffects(id, (list, at) => {
        const i = list.findIndex((x) => x.n === 'Konzentration');
        row.lost.set(at, i < 0 ? null : { l: list[i].l, before: list.slice(0, i).map((x) => x.n).reverse(), after: list.slice(i + 1).map((x) => x.n) });
        return list;
      });
    }
    changeEffects(id, withoutFx('Konzentration'));
    conc = conc.filter((c) => c.id !== id);
  };
  // backInPlace setzt sie an ihre alte Stelle: hinter den naechsten, der davor stand und noch da ist, sonst vor den naechsten danach
  // Wer die Konzentration von Hand entfernt oder neu setzt, hat entschieden: Kein frueherer Schaden bringt sie dann zurueck. Ohne Kennung fuer alle.
  const forgetLost = (id) => blasts.forEach((b) => b.rows.forEach((row) => { if (id === undefined || row.id === id) delete row.lost; }));
  const backInPlace = (lost) => (list, at) => {
    const was = lost.has(at) ? lost.get(at) : lost.get(null);      // Ansichten, die erst spaeter entstanden sind, wie die echte
    if (!was || list.some((x) => x.n === 'Konzentration')) return list;
    const find = (names) => names.map((n) => list.findIndex((x) => x.n === n)).find((i) => i >= 0);
    const before = find(was.before);
    const after = find(was.after);
    const i = before !== undefined ? before + 1 : after !== undefined ? after : 0;
    return [...list.slice(0, i), { n: 'Konzentration', l: was.l }, ...list.slice(i)];
  };
  const concDc = (dmg) => Math.min(30, Math.max(10, Math.floor(dmg / 2)));
  const concButtons = (i) => `<br>[Würfeln](!leiste konz ${i} normal) [Vorteil](!leiste konz ${i} vorteil) [Nachteil](!leiste konz ${i} nachteil)<br>[Selbst geschafft](!leiste konz ${i} geschafft) [Verloren](!leiste konz ${i} verloren)`;
  const checkConcentration = () => {
    const now = {};
    conc = conc.filter((c) => getObj('graphic', c.id) && effectsOf(c.id).some((f) => f.n === 'Konzentration'));
    Object.keys(S().effects).filter((k) => effectsOf(k).some((f) => f.n === 'Konzentration')).forEach((k) => {
      const tok = getObj('graphic', k);
      const v = tok ? num(tok.get(`bar${S().hpBar}_value`)) : null;
      if (v === null) return;
      now[k] = v;
      const old = lastHp[k];
      if (old === undefined || v >= old) return;
      let text = `<b>${label(tok)}</b> hat ${old - v} Schaden bekommen: Rettungswurf auf Konstitution, <b>SG ${concDc(old - v)}</b>, um die Konzentration zu halten.`;
      if (v <= 0) {
        loseConc(k, fromBlast);
        delete now[k];
        text = `<b>${label(tok)}</b> ist bei 0 TP: Die Konzentration endet.`;
      } else {
        concNo += 1;
        conc.push({ i: concNo, id: k, dc: concDc(old - v), b: fromBlast });
        text += concButtons(concNo);
      }
      whisper(text);
      if (fxOpen(tok)) owners(tok).filter((pid) => visibleTo(pid, tok)).forEach((pid) => tell(pid, text));
    });
    lastHp = now;
  };

  // Eine Konzentration, die nicht freigegeben ist, darf niemand ausser der SL bemerken, auch nicht an einer anderen Antwort
  const mayConc = (pid, tok) => mayControl(pid, tok) && (playerIsGM(pid) || fxOpen(tok));
  const hasConc = (id) => effectsOf(id).some((f) => f.n === 'Konzentration');
  const rollConc = async (pid, i, how) => {
    const c = conc.find((x) => x.i === i);
    const first = c && getObj('graphic', c.id);
    if (!first || !mayConc(pid, first)) { tell(pid, 'Dieser Rettungswurf ist schon erledigt.'); return; }
    conc = conc.filter((x) => x !== c);           // sofort, damit ein Doppelklick nicht zweimal wuerfelt
    let ok = how === 'geschafft';
    let text = '';
    if (!ok && how !== 'verloren') {
      const res = await rollSave(first, 'con', how);
      // Waehrend des Lesens kann sich alles geaendert haben. Der Wurf bleibt dann fuer die SL offen.
      const now = getObj('graphic', c.id);
      if (!now || !hasConc(c.id)) return;
      if (!mayConc(pid, now)) { conc.push(c); safeDraw(); return; }
      ok = res.sum >= c.dc;
      text = ` (${res.text} = <b>${res.sum}</b> gegen SG ${c.dc})`;
    }
    const tok = getObj('graphic', c.id);
    if (!ok) loseConc(tok.id, c.b);
    const html = `<b>${label(tok)}</b> ${ok ? 'hält die Konzentration' : 'verliert die Konzentration'}${text}.`;
    if (fxOpen(tok)) report(tok, html);
    else whisper(html);
    safeDraw();
  };

  // Ergebnisse sehen alle, bei Gegnern und Verdeckten nur die Spielleitung
  const report = (tok, html) => reportVisible([{ tok, html }]);

  // ---------- Rettungswuerfe aus beiden Boegen ----------
  const SAVES = { str: ['strength', 'STÄ'], dex: ['dexterity', 'GES'], con: ['constitution', 'KON'], int: ['intelligence', 'INT'], wis: ['wisdom', 'WEI'], cha: ['charisma', 'CHA'] };
  const saveBonus = async (tok, ab) => {
    const id = tok.get('represents');
    if (!id) return null;
    const read = async (name) => {
      const t = String(await readSheet(id, name)).trim();
      return /^[+-]?\d+(\.\d+)?$/.test(t) ? Math.floor(Number(t)) : null;
    };
    const long = SAVES[ab][0];
    // NSC-Bogen 2014: eigener Wert nur, wenn einer eingetragen ist, sonst zaehlt der Modifikator
    const names = npcSheet(id) && !sheetInfo(id).new1 ? [`npc_${ab}_save`, `${long}_mod`, `${long}_save_bonus`] : [`${long}_save_bonus`, `${long}_mod`];
    for (const n of names) {
      const v = await read(n);
      if (v !== null) return v;
    }
    return null;
  };
  const rollSave = async (tok, ab, how) => {
    const b = await saveBonus(tok, ab);
    const two = how === 'vorteil' || how === 'nachteil';
    const dice = Array.from({ length: two ? 2 : 1 }, () => randomInteger(20));
    const d = how === 'nachteil' ? Math.min(...dice) : Math.max(...dice);
    return { sum: d + (b || 0), text: `${two ? `W20 ${dice.join(' und ')}: ` : ''}${d} ${b < 0 ? '-' : '+'} ${Math.abs(b || 0)}${b === null ? ', Bonus nicht im Bogen gefunden' : ''}` };
  };

  // ---------- Todesrettungswuerfe ----------
  // S().ds[Token] = { s: Erfolge, f: Fehlschlaege, x: '' | 'stabil' | 'tot', r: Zug, in dem zuletzt gewuerfelt wurde }
  const settle = (d) => {
    d.s = Math.min(3, Math.max(0, d.s));
    d.f = Math.min(3, Math.max(0, d.f));
    d.x = d.f >= 3 ? 'tot' : d.s >= 3 ? 'stabil' : '';
    return d.x;
  };
  const DEATH = { tot: ' ist <b>tot</b>.', stabil: ' ist stabil, aber bewusstlos.', '': '' };
  const hitAtZero = (tok, dmg, max) => {
    const d = S().ds[tok.id] || { s: 0, f: 0, x: '', r: 0 };
    if (d.x === 'tot') return;
    if (d.x === 'stabil') d.s = 0;
    d.f = dmg >= max ? 3 : d.f + 1;
    S().ds[tok.id] = d;
    settle(d);
    report(tok, `<b>${label(tok)}</b> bekommt bei 0 TP Schaden: ein Fehlschlag (${d.f} von 3).${d.x === 'tot' ? ` <b>${label(tok)}</b>${DEATH.tot}` : ' War es ein kritischer Treffer, zählt er doppelt.'}`);
  };
  const inFight = (id) => readOrder().some((e) => e.id === id);
  const turnOf = (tok) => pageState(pageOf(tok)).at;      // Beginn des Zugs aus Sicht der Seite dieser Figur
  const deathDue = (tok) => {
    const d = S().ds[tok.id];
    if (!d || d.x) return false;
    if (!inFight(tok.id)) return true;
    const act = activeToken(false, pageOf(tok));
    return Boolean(act) && act.id === tok.id && d.r !== turnOf(tok);
  };
  const askedDeath = {};
  const checkDeaths = () => {
    const ids = [...new Set(readOrder().map((e) => e.id).filter((id) => id && id !== '-1').concat(Object.keys(S().ds)))];
    ids.forEach((id) => {
      const tok = getObj('graphic', id);
      if (!tok) { delete S().ds[id]; return; }
      const v = num(tok.get(`bar${S().hpBar}_value`));
      const max = num(tok.get(`bar${S().hpBar}_max`));
      if (v === null || v > 0 || !(max > 0) || !owners(tok).length) { delete S().ds[id]; return; }
      if (!S().ds[id]) {
        const act = activeToken(false, pageOf(tok));
        S().ds[id] = { s: 0, f: 0, x: '', r: act && act.id === id ? turnOf(tok) : 0 };   // im laufenden Zug noch kein Wurf
        report(tok, `<b>${label(tok)}</b> ist bei 0 TP. ${inFight(id) ? 'Ab dem nächsten eigenen Zug stehen' : 'Jetzt stehen'} Todesrettungswürfe an.`);
      }
      // Wer kein Browser-Skript hat, bekommt den Knopf im Chat
      const key = `${id}|${inFight(id) ? turnOf(tok) : S().ds[id].s + S().ds[id].f}`;
      if (!deathDue(tok) || askedDeath[id] === key || isSecret(tok)) return;
      askedDeath[id] = key;
      owners(tok).filter((pid) => !S().clients[pid]).forEach((pid) => tell(pid, `<b>${label(tok)}</b>: [Todesrettungswurf würfeln](!leiste tod ${id} wurf)`));
    });
  };
  const onDeath = (pid, id, what) => {
    const tok = getObj('graphic', id);
    const d = tok && S().ds[id];
    const gm = playerIsGM(pid);
    if (tok && !mayControl(pid, tok)) return;
    if (!d) { tell(pid, 'Für diese Figur steht kein Todesrettungswurf an.'); return; }
    if (what === 'wurf') {
      if (d.x || (!gm && !deathDue(tok))) { tell(pid, 'Gerade steht kein Todesrettungswurf an.'); return; }
      const w = randomInteger(20);
      d.r = turnOf(tok);
      if (w === 20) {
        changeHp(tok, 1);
        delete S().ds[id];
        report(tok, `<b>${label(tok)}</b> würfelt eine <b>20</b> und ist mit 1 TP wieder da!`);
      } else {
        if (w >= 10) d.s += 1;
        else d.f += w === 1 ? 2 : 1;
        settle(d);
        report(tok, `Todesrettungswurf für <b>${label(tok)}</b>: <b>${w}</b>, ${w === 1 ? 'zwei Fehlschläge' : w >= 10 ? 'Erfolg' : 'Fehlschlag'} (${d.s} Erfolge, ${d.f} Fehlschläge).${d.x ? ` <b>${label(tok)}</b>${DEATH[d.x]}` : ''}`);
      }
    } else {
      const m = /^([sf])([0-3])$/.exec(what);           // die Spielleitung setzt die Punkte direkt
      if (!gm || !m) return;
      d[m[1]] = Number(m[2]);
      settle(d);
    }
    safeDraw();
  };

  // ---------- Aktionen abhaken ----------
  const toggleAct = (pid, id, a) => {
    const tok = getObj('graphic', id);
    if (!tok || !/^[abrw]$/.test(a) || !S().useActs || !inFight(id)) return;
    if (!mayControl(pid, tok)) return;
    // Es zaehlt, was der Klickende sieht. Eine eingefrorene Ansicht wird mitgeaendert.
    const on = !(playerIsGM(pid) ? usedOf(id) : shownUsed(id, playerPage(pid))).includes(a);
    const set = (u) => u.replace(a, '') + (on ? a : '');
    setUsed(id, set(usedOf(id)));
    Object.values(S().pages).filter((p) => p.k === id && p.h && p.h.u !== undefined).forEach((p) => { p.h.u = set(p.h.u); });
    safeDraw();
  };
  // Die Spielleitung sieht die Figur am Zug, ein Spieler immer die eigene
  const actsFor = (pid) => {
    const o = readOrder();
    if (!S().useActs || !o.length) return undefined;
    const pack1 = (tok, on) => ({ i: tok.id, n: tok.get('name') || 'Deine Figur', u: playerIsGM(pid) ? usedOf(tok.id) : shownUsed(tok.id, playerPage(pid)), on });
    if (playerIsGM(pid)) {
      const tok = tokenOf(o[0]);
      return tok ? pack1(tok, true) : undefined;
    }
    const mine = o.map(tokenOf).filter((t) => ownsOpen(pid, t));
    const act = tokenOf(publicEntry(o, playerPage(pid)));
    const tok = mine.find((t) => act && t.id === act.id) || mine[0];
    return tok ? pack1(tok, Boolean(act) && act.id === tok.id) : undefined;
  };

  // Offene Wuerfe fuer das Browser-Skript: der Spieler bekommt seine, die Spielleitung alle, um die sich sonst niemand kuemmert
  const asksFor = (pid) => {
    const gm = playerIsGM(pid);
    const mine = (tok) => {
      if (!gm) return ownsOpen(pid, tok);
      return !owners(tok).some((x) => onlinePlayer(x) && !paused[x]) || isSecret(tok);
    };
    const out = [];
    conc.forEach((c) => {
      const tok = getObj('graphic', c.id);
      if (tok && (gm ? mine(tok) || !fxOpen(tok) : mine(tok) && fxOpen(tok))) out.push({ k: 'konz', i: c.i, n: tok.get('name') || 'Token', dc: c.dc });
    });
    Object.keys(S().ds).forEach((id) => {
      const tok = getObj('graphic', id);
      if (tok && mine(tok) && deathDue(tok)) out.push({ k: 'tod', i: id, n: tok.get('name') || 'Token', s: S().ds[id].s, f: S().ds[id].f });
    });
    return out.length ? out.slice(0, 4) : undefined;
  };

  // ---------- Flaechenschaden ----------
  const AREA_ASK = '?{Schaden, z. B. 8W6 oder 28|8W6} ?{Rettungswurf|Geschicklichkeit,dex|Konstitution,con|Weisheit,wis|Stärke,str|Intelligenz,int|Charisma,cha|Kein Rettungswurf,kein} ?{SG|15} ?{Bei Erfolg|Halber Schaden,halb|Kein Schaden,nichts}';
  const rollDamage = (text) => {
    const list = String(text).replace(/\s+/g, '').match(/[+-]?[^+-]+/g) || [];
    if (!list.length || list.length > 6) return null;
    const show = [];
    let sum = 0;
    for (const x of list) {
      const m = /^([+-]?)(?:(\d{0,2})[wd](\d{1,3})|(\d{1,4}))$/i.exec(x);
      if (!m || (m[3] !== undefined && (!Number(m[3]) || m[2] === '0'))) return null;
      const dice = m[3] ? Array.from({ length: Number(m[2] || 1) }, () => randomInteger(Number(m[3]))) : [Number(m[4])];
      sum += dice.reduce((a, b) => a + b, 0) * (m[1] === '-' ? -1 : 1);
      show.push(`${m[1] === '-' ? '- ' : show.length ? '+ ' : ''}${dice.join(' + ')}`);
    }
    return { sum: Math.max(0, sum), text: show.join(' ') };
  };
  let blastNo = 0;
  const area = (msg) => {
    const [, , dmg = '', ab = '', dcText = '', good = 'halb', how = 'normal'] = msg.content.trim().split(/\s+/);
    const toks = (msg.selected || []).map((x) => getObj('graphic', x._id)).filter((t) => t && num(t.get(`bar${S().hpBar}_value`)) !== null && !isDown(t));
    const dc = Number(dcText);
    if (!toks.length) { whisper('Bitte zuerst alle Getroffenen auf der Karte auswählen. Sie brauchen einen TP-Balken.'); return; }
    if (ab !== 'kein' && (!SAVES[ab] || !(dc >= 1 && dc <= 40))) { whisper('Bitte einen Rettungswurf und einen SG zwischen 1 und 40 angeben.'); return; }
    const hit = rollDamage(dmg);
    if (!hit) { whisper('Den Schaden konnte ich nicht lesen. Beispiele: <b>8W6</b>, <b>2W8+4</b> oder <b>28</b>.'); return; }
    blastNo += 1;
    const no = blastNo;
    Promise.all(toks.map(async (tok) => {
      const res = ab === 'kein' ? null : await rollSave(tok, ab, how);
      return { id: tok.id, res, ok: Boolean(res) && res.sum >= dc };
    })).then((rows) => {
      const b = { no, full: hit.sum, rows: [] };
      fromBlast = no;
      rows.forEach(({ id, res, ok }) => {
        const tok = getObj('graphic', id);
        if (!tok) return;
        const f = !ok ? 1 : good === 'nichts' ? 0 : 0.5;
        const row = { id, res, ok, f };
        noteFails(row, () => { row.done = hurt(tok, Math.floor(hit.sum * f)); });
        b.rows.push(row);
        if (res) owners(tok).filter((pid) => visibleTo(pid, tok)).forEach((pid) => tell(pid, `<b>${label(tok)}</b>: Rettungswurf ${SAVES[ab][1]} ${res.text} = <b>${res.sum}</b>, ${ok ? 'geschafft' : 'misslungen'}. <b>${Math.floor(hit.sum * f)} Schaden</b>.`));
      });
      blasts = blasts.concat(b).slice(-5);
      safeDraw();
      fromBlast = 0;
      showArea(b, `<b>Flächenschaden: ${hit.sum}</b> (${esc(hit.text)})${ab === 'kein' ? '' : `<br>Rettungswurf ${SAVES[ab][1]}, SG ${dc}`}`);
    }).catch((e) => { fromBlast = 0; log(`${NAME}: ${e.stack || e}`); whisper(`Fehler beim Flächenschaden: ${esc(e.message || e)}`); });
  };
  // Liefert, wie viele TP tatsaechlich verloren gingen
  const hurt = (tok, n) => {
    if (!n) return 0;
    const v = num(tok.get(`bar${S().hpBar}_value`));
    const to = changeHp(tok, -n);
    return Math.max(0, v - to);
  };
  // Fehlschlaege beim Todesrettungswurf merken, die dieser Schaden ausgeloest hat
  const noteFails = (row, fn) => {
    const old = JSON.stringify(S().ds[row.id] || null);
    fn();
    const now = JSON.stringify(S().ds[row.id] || null);
    if (old !== now) row.fails = { old, now };
  };
  const undoFails = (row, tok) => {
    if (!row.fails) return true;
    if (JSON.stringify(S().ds[row.id] || null) !== row.fails.now) {
      whisper(`<b>${label(tok)}</b>: Bei den Todesrettungswürfen ist inzwischen mehr passiert. Bitte passe die Fehlschläge selbst an.`);
      return false;
    }
    const old = JSON.parse(row.fails.old);
    if (old) S().ds[row.id] = old;
    else delete S().ds[row.id];
    delete row.fails;
    return true;
  };
  const FACTORS = [[0, '0'], [0.25, '¼'], [0.5, '½'], [1, 'voll'], [2, '×2']];
  const showArea = (b, head) => {
    if (head) b.head = head;
    box(`${b.head}<br>${b.rows.map((x, i) => {
      const tok = getObj('graphic', x.id);
      if (!tok) return '';
      return `<b>${label(tok)}</b>${x.res ? ` ${x.res.text} = ${x.res.sum} ${x.ok ? '&#10003;' : '&#10007;'}` : ''}: <b>${Math.floor(b.full * x.f)}</b>, TP ${hpText(tok)}<br>${FACTORS.map(([f, t]) => (f === x.f ? `<b>${t}</b>` : `[${t}](!leiste flaechefix ${b.no} ${i} ${f})`)).join(' ')}`;
    }).filter(Boolean).join('<br>')}<br>[Alles zurücknehmen](!leiste flaechefix ${b.no} alle 0)`);
  };
  // Resistenz, Verwundbarkeit, Entrinnen: den Schaden einer Figur nachtraeglich aendern
  const fixArea = (noText, which, fText) => {
    const b = blasts.find((x) => x.no === Number(noText));
    const f = Number(fText);
    if (!b || !FACTORS.some((x) => x[0] === f)) { whisper('Dieser Flächenschaden lässt sich nicht mehr ändern.'); return; }
    b.rows.forEach((row, i) => {
      if ((which !== 'alle' && Number(which) !== i) || row.f === f) return;
      const tok = getObj('graphic', row.id);
      const bar = `bar${S().hpBar}`;
      const v = tok ? num(tok.get(`${bar}_value`)) : null;
      if (v === null) return;
      const max = num(tok.get(`${bar}_max`));
      const was = v + row.done;
      const dmg = Math.floor(b.full * f);
      const to = Math.max(0, max > 0 ? Math.min(Math.max(max, v), was) - dmg : was - dmg);
      const cleared = undoFails(row, tok);
      tok.set({ [`${bar}_value`]: to });
      row.done = was - to;
      row.f = f;
      if (cleared && was <= 0 && dmg && max > 0 && owners(tok).length) noteFails(row, () => hitAtZero(tok, dmg, max));
      // Durch diesen Schaden verlorene Konzentration kommt zurueck, ausser es laeuft schon eine neue
      if (row.lost && to > 0) {
        if (!effectsOf(row.id).some((x) => x.n === 'Konzentration')) {
          changeEffects(row.id, backInPlace(row.lost));
          lastHp[row.id] = to;
          whisper(`<b>${label(tok)}</b> konzentriert sich wieder.`);
        }
        delete row.lost;
      }
      // Der Konzentrationswurf richtet sich nach dem neuen Schaden
      conc = conc.filter((c) => c.b !== b.no || c.id !== tok.id);
      if (lastHp[tok.id] !== undefined) {
        lastHp[tok.id] = dmg && to > 0 ? to + dmg : to;
        fromBlast = b.no;
        checkConcentration();
        fromBlast = 0;
      }
    });
    showArea(b);
  };

  // ---------- Gegnerboegen fuer die Spielleitung ----------
  // Liest den Wertekasten eines NSC aus dem Bogen 2014 (einzelne Attribute) oder 2024 (alles in "store").
  const AB = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
  const SKILLS = { acrobatics: 'Akrobatik', animal_handling: 'Mit Tieren umgehen', arcana: 'Arkane Kunde', athletics: 'Athletik', deception: 'Täuschen', history: 'Geschichte', insight: 'Motiv erkennen',
    intimidation: 'Einschüchtern', investigation: 'Nachforschungen', medicine: 'Heilkunde', nature: 'Naturkunde', perception: 'Wahrnehmung', performance: 'Auftreten', persuasion: 'Überzeugen',
    religion: 'Religion', sleight_of_hand: 'Fingerfertigkeit', stealth: 'Heimlichkeit', survival: 'Überlebenskunst' };
  const plain = (t, n) => String(t === undefined || t === null ? '' : t).replace(/<br\s*\/?>|<\/(?:p|div|li)>/gi, '\n').replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
  // null heisst ueberall: steht nicht lesbar im Bogen. Lieber keinen Wert zeigen als einen erfundenen.
  const modOf = (score) => (score === null ? null : Math.floor((score - 10) / 2));
  const plusOf = (...x) => (x.includes(null) ? null : x.reduce((a, b) => a + b, 0));
  const whole = (v) => (/^\s*[+-]?\d+\s*$/.test(String(v)) ? Number(v) : null);
  // Uebungsbonus nach Herausforderungsgrad: bis 4 +2, danach alle vier Stufen eins mehr
  const profOf = (cr) => {
    const m = /^(\d+)(?:\/(\d+))?/.exec(String(cr).trim());
    if (!m || m[2] === '0') return null;
    const n = Number(m[1]) / Number(m[2] || 1);
    return 2 + Math.max(0, Math.floor((Math.ceil(n) - 1) / 4));
  };

  const sheet2014 = (vals) => {
    const get = (n) => vals.get(n);
    const text = (n, max = 300) => plain(get(n), max);
    const ab = AB.map((a) => {
      const score = whole(get(SAVES[a][0]));
      const mod = modOf(score);
      const save = whole(get(`npc_${a}_save`));
      return [score, mod, save === null ? mod : save];
    });
    const rows = (section) => {
      const found = new Map();
      vals.forEach((v, k) => {
        const m = new RegExp(`^repeating_${section}_(.+?)_(name|description|attack_.+)$`).exec(k);
        if (m) found.set(m[1], Object.assign(found.get(m[1]) || {}, { [m[2]]: v }));
      });
      const order = String(get(`_reporder_repeating_${section}`) || '').split(',').filter(Boolean).map((x) => x.toLowerCase());
      const at = (id) => { const i = order.indexOf(id.toLowerCase()); return i < 0 ? 999 : i; };
      return [...found].sort((a, b) => at(a[0]) - at(b[0])).map(([, r]) => {
        const attack = /^(on|1)$/i.test(String(r.attack_flag || ''));
        const hit = attack ? whole(r.attack_tohit) : null;
        const dmg = hit === null && !r.attack_damage ? [] : [[r.attack_damage, r.attack_damagetype], [r.attack_damage2, r.attack_damagetype2]]
          .filter((x) => x[0] && x[0] !== '0').map((x) => ({ d: plain(x[0], 40), t: plain(x[1], 40) }));
        return { n: plain(r.name, 100), x: plain(r.description, 3000), hit: hit === null ? undefined : hit, hq: (attack && hit === null) || undefined, dmg: dmg.length ? dmg : undefined, r: hit === null ? undefined : plain(r.attack_range, 60) || undefined };
      }).filter((r) => r.n || r.x);
    };
    // Zauber stehen nach Grad sortiert oder bei NSC in einer eigenen Liste ohne Grad
    const spells = new Map();
    vals.forEach((v, k) => {
      const m = /^repeating_spell-(cantrip|[1-9]|npc)_.+_spellname$/.exec(k);
      const name = plain(v, 60);
      if (m && name) spells.set(m[1], (spells.get(m[1]) || []).concat(name));
    });
    const graded = [...spells].filter(([g]) => g !== 'npc').flatMap(([, l]) => l);
    const more = [...new Set(spells.get('npc') || [])].filter((n) => !graded.includes(n));
    spells.delete('npc');
    if (more.length) spells.set('npc', more);
    const grade = (g) => (g === 'cantrip' ? 0 : g === 'npc' ? 10 : Number(g));
    const magic = [...spells].sort((a, b) => grade(a[0]) - grade(b[0])).map(([g, l]) => ({ n: g === 'cantrip' ? 'Zaubertricks' : g === 'npc' ? 'Weitere Zauber' : `Grad ${g}`, x: l.sort().join(', ') }));
    return { v: '2014', ty: text('npc_type'), ac: text('npc_ac', 20), acx: text('npc_actype', 60), hp: text('hp_max', 20), hpf: text('npc_hpformula', 40), sp: text('npc_speed'), ab,
      sk: Object.keys(SKILLS).map((k) => [SKILLS[k], whole(get(`npc_${k}`))]).filter((x) => x[1] !== null),
      vu: text('npc_vulnerabilities'), re: text('npc_resistances'), im: text('npc_immunities'), ci: text('npc_condition_immunities'), se: text('npc_senses'), la: text('npc_languages'), cr: text('npc_challenge', 20),
      sec: [['Merkmale', rows('npctrait')], ['Zauber', magic], ['Aktionen', rows('npcaction')], ['Bonusaktionen', rows('npcbonusaction')], ['Reaktionen', rows('npcreaction')],
        ['Legendäre Aktionen', rows('npcaction-l')], ['Mythische Aktionen', rows('npcaction-m')]] };
  };

  const sheet2024 = async (id, store) => {
    const all = ((store.integrants || {}).integrants) || {};
    const list = Object.keys(all).map((k) => Object.assign({ _id: k }, all[k])).filter((e) => e._enabled !== false).sort((a, b) => (Number(a.arrayPosition) || 0) - (Number(b.arrayPosition) || 0));
    const of = (type) => list.filter((e) => e.type === type);
    // strict: nur echte Zahlen. extra: ein fehlender Zuschlag ist keiner, ein Ausdruck wie @{hp_max} aber nicht lesbar.
    const strict = (v) => (/^\s*[+-]?\d+(\.\d+)?\s*$/.test(String(v)) ? Number(v) : null);
    const extra = (v) => (v === undefined || v === null || v === '' ? 0 : strict(v));
    const flat = (e) => strict((e.valueFormula || {}).flatValue);
    // Hoechster Grundwert, dazu alle Zuschlaege
    const total = (rows) => {
      const base = rows.filter((e) => /^Set/.test(e.calculation || ''));
      const all1 = base.map(flat);
      return base.length && !all1.includes(null) ? plusOf(Math.max(...all1), ...rows.filter((e) => e.calculation === 'Modify').map(flat)) : null;
    };
    const npc = store.npc || {};
    const about = (store.about || {}).characteristics || {};
    const pb = profOf(npc.challengeRating);
    const skilled = (f) => (f === null ? null : !f ? 0 : pb === null ? null : Math.floor(pb * f));
    // Unbekannte Stufen sind nicht lesbar, nicht "ungeuebt"
    const LEVELS = { '': 0, none: 0, untrained: 0, 0: 0, half: 0.5, 0.5: 0.5, proficient: 1, 1: 1, expertise: 2, double: 2, 2: 2 };
    const factor = (l) => { const v = LEVELS[String(l === undefined || l === null ? '' : l).trim().toLowerCase()]; return v === undefined ? null : v; };
    const full = (a) => SAVES[a][0].replace(/^./, (c) => c.toUpperCase());
    const scores = AB.map((a) => total(of('Ability Score').filter((e) => e.ability === full(a))));
    const modBy = (name) => { const i = AB.findIndex((a) => full(a) === name); return i < 0 ? null : modOf(scores[i]); };
    const prof = (cat, name) => { const l = of('Proficiency').filter((e) => e.category === cat && String(e.proficiency).toLowerCase() === name.toLowerCase()).map((e) => factor(e.proficiencyLevel)); return l.includes(null) ? null : Math.max(0, ...l); };
    const SKILL_AB = { acrobatics: 'dex', animal_handling: 'wis', arcana: 'int', athletics: 'str', deception: 'cha', history: 'int', insight: 'wis', intimidation: 'cha', investigation: 'int', medicine: 'wis', nature: 'int',
      perception: 'wis', performance: 'cha', persuasion: 'cha', religion: 'int', sleight_of_hand: 'dex', stealth: 'dex', survival: 'wis' };
    const defense = (kind, field) => [...new Set(of('Defense').filter((e) => e.defense === kind && e[field]).map((e) => plain(e[field], 60)))].join(', ');
    const lengths = (type) => {
      const names = [...new Set(of(type).map((e) => e.speed || e.sense || e.name).filter(Boolean))];
      return names.map((n) => { const v = total(of(type).filter((e) => (e.speed || e.sense || e.name) === n)); return `${n === 'Walk' ? '' : `${plain(n, 40)} `}${v === null ? '–' : `${v} ft.`}`; }).join(', ');
    };
    const attacks = await Promise.all(of('Attack').map(async (e) => {
      const a = e.attack || {};
      // Welches Attribut ein Zauberangriff nutzt, steht nicht dabei. Dann bleibt der Bonus offen, statt 0 anzunehmen.
      const usual = AB.some((x) => full(x) === a.abilityBonus) ? modBy(a.abilityBonus) : a.type === 'Ranged' ? modBy('Dexterity') : a.type === 'Melee' ? modBy('Strength') : null;
      // Der Bogen kennt den fertigen Wert. Nur wenn er ihn nicht nennt, wird gerechnet.
      const known = e.shortID ? whole(await readSheet(id, `repeating_attack_${e.shortID}_atkbonus`, true)) : null;
      const save = e.save && (e.save.saveAbility || Number(e.save.saveFlat));
      const noRoll = /Save/.test(a.type || '') || e.autoHit;
      const hit = noRoll ? null : known !== null ? known : plusOf(usual, skilled(factor(a.proficiencyLevel)), extra(a.bonus));
      const dmg = of('Damage').filter((d) => d.parentID === e._id).map((d) => {
        const plus = plusOf(extra(d._bonus), d.ability === 'auto' ? usual : AB.some((x) => full(x) === d.ability) ? modBy(d.ability) : !d.ability || d.ability === 'none' ? 0 : null);
        const count = extra(d._diceCount);
        const dice = count && d.diceSize ? `${count}${plain(d.diceSize, 5)}` : '';
        if (count === null || plus === null) return { d: count === null ? '?' : `${dice}+?`, t: plain(d.damageType, 40) };
        return { d: dice ? `${dice}${plus ? (plus > 0 ? `+${plus}` : plus) : ''}` : String(plus), t: plain(d.damageType, 40) };
      }).filter((d) => d.d !== '0');
      const dc = save && Number(e.save.saveFlat) ? ` ${plain(e.save.saveAbility, 20)}, SG ${Number(e.save.saveFlat)}.` : '';
      return { k: e.actionType || 'Action', p: Number(e.arrayPosition) || 0, n: plain(e.name, 100), hit: hit === null ? undefined : hit, hq: (!noRoll && hit === null) || undefined, dmg: dmg.length ? dmg : undefined, r: plain(e.range || e._reachText, 60) || undefined,
        x: [dc && `Rettungswurf:${dc}`, plain(e.description, 3000), save && plain(e.save.onFail, 1000), save && plain(e.save.onSucceed, 1000)].filter(Boolean).join('\n') };
    }));
    const acts = attacks.concat(of('Action').map((e) => ({ k: e.actionType || 'Action', p: Number(e.arrayPosition) || 0, n: plain(e.name, 100), x: plain(e.description, 3000) })));
    const kind = (...k) => acts.filter((e) => k.includes(e.k)).sort((a, b) => a.p - b.p).map(({ n, x, hit, hq, dmg, r }) => ({ n, x, hit, hq, dmg, r }));
    const shownAc = whole(await readSheet(id, 'ac', true));
    const ac = shownAc !== null ? shownAc : total(of('Armor Class'));
    const hp = total(of('Hit Points').filter((e) => e.hitpointType === 'Maximum'));
    return { v: '2024', ty: [about.size, (store.character || {}).creatureType, about.alignment].filter(Boolean).map((x) => plain(x, 80)).join(', '), ac: ac === null ? '' : String(ac), acx: plain(npc.acNotes, 60),
      hp: hp === null ? '' : String(hp), hpf: plain(npc.rollHP, 40), sp: lengths('Speed'), ab: AB.map((a, i) => [scores[i], modOf(scores[i]), plusOf(modOf(scores[i]), skilled(prof('Saving Throw', full(a))))]),
      sk: Object.keys(SKILLS).map((k) => [SKILLS[k], prof('Skill', k.replace(/_/g, ' ')), modOf(scores[AB.indexOf(SKILL_AB[k])])]).filter((x) => x[1] !== 0).map((x) => [x[0], plusOf(x[2], skilled(x[1]))]),
      vu: defense('Vulnerability', 'damage'), re: defense('Resistance', 'damage'), im: defense('Immunity', 'damage'), ci: defense('Immunity', 'condition'), se: lengths('Sense'), la: of('Language').map((e) => plain(e.name, 40)).join(', '), cr: plain(npc.challengeRating, 20),
      sec: [['Merkmale', of('Features').map((e) => ({ n: plain(e.name, 100), x: plain(e.description, 3000) })).filter((e) => e.n)], ['Aktionen', kind('Action', 'Free Action')], ['Bonusaktionen', kind('Bonus Action')],
        ['Reaktionen', kind('Reaction')], ['Legendäre Aktionen', kind('Legendary')], ['Mythische Aktionen', kind('Mythic')]] };
  };

  const FOE_MS = 15000;
  const foeSheets = {};          // Bogen -> { at, g, data }, damit Wuerfe nicht jedes Mal neu lesen
  const foeJobs = {};            // laufende Abfragen, damit niemand denselben Bogen doppelt liest
  // Zaehlt je Bogen jede Aenderung. Gelesenes gilt nur, wenn die Zahl davor und danach gleich ist.
  const foeGen = {};
  const genOf = (id) => foeGen[id] || 0;
  const foeTurn = limiter(4);    // hoechstens vier Boegen gleichzeitig, die einzelnen Werte begrenzt readSheet
  const checksum = (t) => { let h = 5381; for (let i = 0; i < t.length; i += 1) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); };
  const readFoe = async (id) => {
    const chr = getObj('character', id);
    if (!chr) return null;
    const vals = new Map();
    findObjs({ _type: 'attribute', _characterid: id }).forEach((a) => {
      vals.set(a.get('name'), a.get('current'));
      if (a.get('name') === 'hp') vals.set('hp_max', a.get('max'));
    });
    let store = vals.get('store');
    if (typeof store === 'string') { try { store = JSON.parse(store); } catch (e) { store = null; } }
    // Gibt es "store", ist es ein Bogen von 2024. Ist er nicht lesbar, waere jeder Wert aus dem alten Bogen geraten.
    if (vals.get('store') && !(store && store.integrants)) return null;
    const data = store ? await sheet2024(id, store) : sheet2014(vals);
    data.sec = data.sec.map(([t, l]) => ({ t, a: l.slice(0, 40) })).filter((x) => x.a.length);
    if (!data.sec.length && !data.sk.length && !data.ac && !data.hp && data.ab.every((x) => x.every((v) => v === null))) return null;
    data.rev = checksum(JSON.stringify(data));
    return Object.assign(data, { i: id, n: plain(chr.get('name'), 80) });
  };
  // Liefert den Bogen, null = nicht lesbar, undefined = er aendert sich gerade laufend
  const loadFoe = (id) => {
    if (!foeJobs[id]) {
      foeJobs[id] = foeTurn(async () => {
        for (let i = 0; i < 3; i += 1) {
          const at = Date.now();
          const g = genOf(id);
          const data = await readFoe(id);
          if (g === genOf(id)) {
            if (data) foeSheets[id] = { at, g, data };
            else delete foeSheets[id];
            return data;
          }
        }
        return undefined;
      }).finally(() => delete foeJobs[id]);
    }
    return foeJobs[id];
  };
  const isCurrent = (id, data) => Boolean(foeSheets[id]) && foeSheets[id].data === data && foeSheets[id].g === genOf(id);
  const foeNow = (id) => (foeSheets[id] && isCurrent(id, foeSheets[id].data) && Date.now() - foeSheets[id].at < FOE_MS ? Promise.resolve(foeSheets[id].data) : loadFoe(id));
  const staleFoe = (id) => { if (id) foeGen[id] = genOf(id) + 1; };
  // Vor jedem Senden noch einmal pruefen: Waehrend des Lesens kann sich die Rolle geaendert haben
  const giveFoe = (pid, foe) => { if (playerIsGM(pid)) sendJournal(pid, { foe }); };
  const sendFoes = (pid, ids, fresh) => {
    [...new Set(ids)].slice(0, 20).forEach((id) => {
      (fresh ? loadFoe(id) : foeNow(id)).then((data) => giveFoe(pid, data || { i: id, none: 1 })).catch((e) => { fail('Gegnerbogen', e); giveFoe(pid, { i: id, none: 1 }); });
    });
  };
  // Wurf aus dem Wertekasten. what: a0-a5 Probe, s0-s5 Rettungswurf, f<Nr> Fertigkeit, x<Abschnitt>.<Nr> Angriff
  // rev ist die Fassung des Bogens, auf der geklickt wurde. Hat er sich geaendert, koennte die Nummer einen anderen Angriff meinen.
  const rollFoe = async (pid, tokId, what, rev, open) => {
    const id = (getObj('graphic', tokId) || { get: () => '' }).get('represents');
    if (!id) return;
    const data = await foeNow(id);
    const tok = getObj('graphic', tokId);
    if (!playerIsGM(pid) || !tok || tok.get('represents') !== id) return;
    // Zwischen dem Lesen und hier kann noch eine Aenderung gekommen sein. Ab hier wird nicht mehr gewartet.
    if (data === undefined || (data && !isCurrent(id, data))) {
      tell(pid, `Der Bogen von <b>${label(tok)}</b> wird gerade geändert. Bitte gleich noch einmal würfeln.`);
      return;
    }
    if (!data || data.rev !== rev) {
      giveFoe(pid, data || { i: id, none: 1 });
      tell(pid, !rev || rev === 'offen' ? 'Für Gegnerwürfe bitte auch das Browser-Skript aktualisieren.' : `Der Bogen von <b>${label(tok)}</b> hat sich geändert und wurde neu geladen. Bitte noch einmal würfeln.`);
      return;
    }
    const m = /^([asfx])(\d{1,2})(?:\.(\d{1,2}))?$/.exec(what);
    if (!m) return;
    const [, k, nr, sub] = m;
    const n = Number(nr);
    const row = k === 'x' ? ((data.sec[n] || {}).a || [])[Number(sub)] : null;
    const bonus = k === 'a' ? (data.ab[n] || [])[1] : k === 's' ? (data.ab[n] || [])[2] : k === 'f' ? (data.sk[n] || [])[1] : row && row.hit;
    if (k !== 'x' && (bonus === undefined || bonus === null)) return;
    if (k === 'x' && (!row || row.hq)) return;
    const name = k === 'x' ? row.n : k === 'f' ? data.sk[n][0] : `${k === 'a' ? 'Probe' : 'Rettungswurf'} ${SAVES[AB[n]][1]}`;
    const out = [];
    let crit = false;
    if (bonus !== undefined) {
      const two = [randomInteger(20), randomInteger(20)];
      crit = k === 'x' && two[0] === 20;
      const sum = (d) => `${d} ${bonus < 0 ? '-' : '+'} ${Math.abs(bonus)} = <b>${d + bonus}</b>`;
      out.push(`${k === 'x' ? 'Angriff: ' : ''}${sum(two[0])}${crit ? ' <b>Kritisch!</b>' : ''} <em>(zweiter W20: ${two[1] + bonus})</em>`);
    }
    ((row && row.dmg) || []).forEach((d) => {
      // Bei einem kritischen Treffer werden die Wuerfel verdoppelt, feste Zuschlaege nicht
      const hit = rollDamage(crit ? d.d.replace(/(\d*)([dw])(\d+)/gi, (x, c, w, s) => `${Number(c || 1) * 2}${w}${s}`) : d.d);
      out.push(hit ? `Schaden: <b>${hit.sum}</b> ${esc(d.t)} <em>(${hit.text})</em>` : `Schaden: ${esc(d.d)} ${esc(d.t)}`);
    });
    if (!out.length) return;
    // Offen bekommen es nur Spieler, die das Token sehen, und ohne Namen, den sie nicht kennen
    const show = open && !isHidden(tok);
    const who = show && !tok.get('showplayers_name') ? 'Gegner' : label(tok);
    const html = `<b>${who}: ${esc(name)}</b><br>${out.join('<br>')}`;
    if (show) reportVisible([{ tok, html, offen: true }]);
    else whisper(html);
  };

  // ---------- Heiltraenke ----------
  const POTIONS = {
    klein: { n: 'Heiltrank', d: 2, b: 2 },
    gross: { n: 'Großer Heiltrank', d: 4, b: 4 },
    ueberlegen: { n: 'Überlegener Heiltrank', d: 8, b: 8 },
    vorzueglich: { n: 'Vorzüglicher Heiltrank', d: 10, b: 20 }
  };
  const POTION_ASK = `?{Welcher Heiltrank?|${Object.keys(POTIONS).map((k) => `${POTIONS[k].n} ${POTIONS[k].d}W4+${POTIONS[k].b},${k}`).join('|')}}`;

  const drink = (tok, kind) => {
    const p = POTIONS[kind];
    const v = num(tok.get(`bar${S().hpBar}_value`));
    const max = num(tok.get(`bar${S().hpBar}_max`));
    if (v !== null && max > 0 && v >= max) return `<b>${label(tok)}</b> hat schon volle TP. Der Trank bleibt zu.`;
    const dice = Array.from({ length: p.d }, () => randomInteger(4));
    const sum = dice.reduce((a, b) => a + b, p.b);
    const to = changeHp(tok, sum);
    const html = `<div style="border:1px solid #7d8c92;padding:6px;background:#f7f1e3;color:#222">&#129514; <b>${label(tok)}</b> trinkt: ${p.n}<br>`
      + `${dice.join(' + ')} + ${p.b} = <b>${sum} TP</b></div>`;
    report(tok, html);
    return to === null ? `<b>${label(tok)}</b> hat keinen TP-Balken. Bitte die ${sum} TP selbst eintragen.` : '';
  };

  // ---------- Eigene Figuren eines Spielers ----------
  const ownTokens = (pid) => findObjs({ _type: 'graphic', _pageid: playerPage(pid) })
    .filter((t) => t.get('layer') === 'objects' && t.get('represents') && ownsOpen(pid, t));
  const missing = (pid) => {
    const known = readOrder().map((e) => e.id);
    return ownTokens(pid).filter((t) => !known.includes(t.id));
  };

  // Welche Tokens sind gemeint? Angegeben, ausgewaehlt oder die einzige eigene Figur
  const targets = (msg, id, again) => {
    const pid = msg.playerid;
    const gm = playerIsGM(pid);
    const mine = (t) => mayControl(pid, t) && (gm || t.get('layer') === 'objects');
    const pick = (id ? [getObj('graphic', id)] : (msg.selected || []).map((x) => getObj('graphic', x._id))).filter(mine);
    if (pick.length || id) return pick;
    if (gm) { whisper('Bitte zuerst Tokens auf der Karte auswählen.'); return []; }
    const own = ownTokens(pid);
    if (own.length === 1) return own;
    tell(pid, own.length ? `Für welche Figur? ${own.map((t) => `[${label(t)}](!leiste ${again} ${t.id})`).join(' ')}`
      : 'Ich finde hier keine Figur von dir. Wähle dein Token aus und versuch es noch einmal.');
    return [];
  };

  // ---------- Initiative wuerfeln ----------
  // getSheetItem laesst sich nicht abbrechen. Antwortet ein Bogen nach vier Sekunden nicht, geht es ohne ihn weiter, die Abfrage
  // selbst bleibt aber offen. Gezaehlt werden deshalb die offenen, nicht nur die, auf die noch jemand wartet:
  // hoechstens vier fuer Gegnerboegen und vier weitere, die fuer Wuerfe frei bleiben. Was nach einer Minute noch offen ist,
  // gilt als verloren und zaehlt nicht mehr mit, sonst waere nach vier toten Abfragen fuer immer Schluss.
  const ASK = { wait: 4000, active: 4, later: 4, urgent: 8, lost: 60000 };
  const asks = { active: 0, open: new Set(), wait: [[], []] };
  const mute = {};               // Bogen -> seit wann er schweigt und wie oft schon
  const isMute = (id, later) => Boolean(mute[id]) && Date.now() - mute[id].at < (later ? Math.min(600000, 10000 * 2 ** (mute[id].n - 1)) : 10000);
  let silence = 0;               // zaehlt jede Zeitueberschreitung, vier zugleich als eine
  const startAsk = (q) => {
    const call = { at: Date.now() };
    let over = false;
    let late = null;
    const end = (v) => {
      if (over) return;
      over = true;
      clearTimeout(late);
      asks.active -= 1;
      q.go(v);
      nextAsk();
    };
    asks.active += 1;
    asks.open.add(call);
    late = setTimeout(() => {
      const m = mute[q.id];
      if (!m || Date.now() - m.at > 1000) { silence += 1; mute[q.id] = { at: Date.now(), n: (m ? m.n : 0) + 1, no: silence }; }
      call.no = mute[q.id].no;
      end();
    }, ASK.wait);
    // Eine verspaetete Antwort gibt den Platz frei. Dass der Bogen wieder antwortet, zeigt sie nur,
    // wenn er seither nicht noch einmal geschwiegen hat.
    const closed = (v, ok) => {
      asks.open.delete(call);
      if (ok && mute[q.id] && (call.no === undefined || call.no === mute[q.id].no)) delete mute[q.id];
      end(v);
      nextAsk();
    };
    (async () => getSheetItem(q.id, q.name))().then((v) => closed(v, true), () => closed(undefined, false));
  };
  const nextAsk = () => {
    const old = Date.now() - ASK.lost;
    asks.open.forEach((x) => { if (x.at < old) asks.open.delete(x); });
    asks.wait.forEach((list, later) => {
      while (list.length) {
        if (isMute(list[0].id, later)) list.shift().go();
        else if (asks.active < ASK.active && asks.open.size < (later ? ASK.later : ASK.urgent)) startAsk(list.shift());
        else if (!asks.active) list.shift().go();                 // nur verlorene Abfragen im Weg: ohne den Bogen weiter
        else break;
      }
    });
  };
  // later: Wuerfe der Spieler gehen vor
  const readSheet = async (id, name, later) => {
    if (typeof getSheetItem === 'function') {
      const value = await new Promise((go) => { asks.wait[later ? 1 : 0].push({ id, name, go }); nextAsk(); });
      if (value !== undefined && value !== null && value !== '') return value;
    }
    try {
      const at = findObjs({ _type: 'attribute', _characterid: id }).find((x) => x.get('name') === name);
      return at ? at.get('current') : undefined;
    } catch (e) { return undefined; }
  };
  // Bonus aus dem Charakterbogen (2014 und 2024). null = nicht gefunden, dann wird nachgefragt.
  const initBonus = async (tok) => {
    const key = roleKey(tok);
    if (S().inits[key] !== undefined) return { b: S().inits[key], style: '' };
    const id = tok.get('represents');
    if (!id) return null;
    const read = (name) => readSheet(id, name);
    let names = [];
    try { names = JSON.stringify(Campaign().computedSummary || '').match(/\w*initiative_?(?:bonus|mod|modifier)?\b/gi) || []; } catch (e) { /* alter Sandkasten */ }
    for (const name of [...new Set(['initiative_bonus', ...names])]) {
      const raw = String(await read(name)).trim();
      if (/^[+-]?\d+(\.\d+)?$/.test(raw)) return { b: Math.floor(Number(raw)), style: String(await read('initiative_style')) };
    }
    return null;
  };

  const rollInitiative = async (toks, mode, pid) => {
    const gm = playerIsGM(pid);
    const done = [];
    const shared = {};
    for (const tok of toks) {
      const kin = S().shareInit && !controllers(tok).length ? JSON.stringify([tok.get('represents'), tok.get('name')]) : tok.id;
      if (shared[kin] === undefined) {
        const info = await initBonus(tok);
        if (!info) {
          shared[kin] = null;
          const text = `Der Initiativebonus von <b>${label(tok)}</b> steht nicht lesbar im Bogen. [Bonus eingeben](!leiste initbonus ${tok.id} ?{Initiativebonus|0} ${mode})`;
          if (gm) whisper(text);
          else tell(pid, text);
        } else {
          let how = mode;
          if (how === 'normal' && /kh1/i.test(info.style)) how = 'vorteil';
          if (how === 'normal' && /kl1/i.test(info.style)) how = 'nachteil';
          const dice = Array.from({ length: how === 'normal' ? 1 : 2 }, () => randomInteger(20));
          const d = how === 'nachteil' ? Math.min(...dice) : Math.max(...dice);
          shared[kin] = { pr: d + info.b, text: `${dice.length > 1 ? `[${dice.join(', ')}] ` : ''}${d} ${info.b < 0 ? '-' : '+'} ${Math.abs(info.b)}`.replace(/[[\]]/g, '') };
        }
      }
      if (shared[kin]) done.push({ tok, res: shared[kin] });
    }
    const o = readOrder();
    const accepted = done.filter(({ tok }) => mayControl(pid, getObj('graphic', tok.id)) && (gm || !o.some((e) => e.id === tok.id)));
    if (!accepted.length) return;
    const had = o.length > 0;
    accepted.forEach(({ tok, res }) => {
      setValue(o, tok.id, String(Math.abs(res.pr)));
      o.find((e) => e.id === tok.id).pr = res.pr;
    });
    saveOrder(sorted(o, had));
    const line = ({ tok, res }) => `<b>${label(tok)}</b>: Initiative <b>${res.pr}</b> (${res.text})`;
    reportVisible(accepted.map((x) => ({ tok: x.tok, html: line(x) })));
    safeDraw();
  };
  const pendingInit = new Set();
  const roll = (toks, mode, pid) => {
    const fresh = toks.filter((t) => {
      if (pendingInit.has(t.id)) return false;
      pendingInit.add(t.id);
      return true;
    });
    if (fresh.length) rollInitiative(fresh, mode, pid)
      .catch((e) => { log(`${NAME}: ${e.stack || e}`); whisper(`Fehler beim Würfeln: ${esc(e.message || e)}`); })
      .finally(() => fresh.forEach((t) => pendingInit.delete(t.id)));
  };
  const MODES = ['normal', 'vorteil', 'nachteil'];

  // SL startet: gewaehlte Gegner wuerfeln, Spieler bekommen einen Knopf
  const callAll = (msg) => {
    S().call = true;
    const known = readOrder().map((e) => e.id);
    const foes = (msg.selected || []).map((x) => getObj('graphic', x._id)).filter((t) => t && !owners(t).length && !known.includes(t.id));
    roll(foes, 'normal', msg.playerid);
    const asked = findObjs({ _type: 'player' }).filter((p) => p.get('_online') && !playerIsGM(p.id) && missing(p.id).length);
    asked.forEach((p) => tell(p.id, `<b>Würfelt Initiative!</b><br>[Normal](!leiste initiative normal) [Vorteil](!leiste initiative vorteil) [Nachteil](!leiste initiative nachteil)`));
    whisper(`${foes.length ? `${foes.length} Gegner würfeln.` : 'Keine Gegner ausgewählt.'} ${asked.length ? `Aufgefordert: ${asked.map((p) => esc(p.get('_displayname'))).join(', ')}.` : 'Kein Spieler muss noch würfeln.'} Sind alle da: [Kampf starten](!leiste start)`);
  };

  // Wer ohne Browser-Skript da ist, sieht keine Leiste. Einmal Bescheid geben, der Spielleitung und der Person selbst.
  const plainSince = {};
  const remindScript = () => {
    const now = Date.now();
    const here = findObjs({ _type: 'player' }).filter((p) => p.get('_online'));
    Object.keys(plainSince).forEach((id) => { if (S().clients[id] || !here.some((p) => p.id === id)) delete plainSince[id]; });
    here.filter((p) => !S().clients[p.id]).forEach((p) => {
      if (!plainSince[p.id]) plainSince[p.id] = { at: now, told: false };
      if (plainSince[p.id].told || now - plainSince[p.id].at < 45000) return;
      plainSince[p.id].told = true;
      const help = 'Bitte in Edge oder Chrome unter Erweiterungen, Tampermonkey, Details „Nutzerskripts zulassen“ einschalten und Roll20 mit F5 neu laden.';
      tell(p.id, `Bei dir läuft das Browser-Skript von Interface Update nicht, darum siehst du keine Leiste. ${help}`);
      if (!playerIsGM(p.id)) whisper(`<b>${esc(p.get('_displayname'))}</b> hat das Browser-Skript nicht aktiv und sieht keine Leiste. ${help}`);
    });
  };

  const failed = {};
  const fail = (name, e) => {
    const text = String((e && e.stack) || e);
    const old = failed[name];
    if (old && old.text === text && Date.now() - old.at < 60000) return;       // denselben Fehler nicht jede Sekunde melden
    failed[name] = { text, at: Date.now() };
    log(`${NAME} (${name}): ${text}`);
  };
  // Runde, Uhr und Markierung einer Seite aendern sich erst, wenn dort eine sichtbare Figur dran ist.
  // Hier landet auch, wer waehrend seines Zugs aufgedeckt wird, und jede neu geoeffnete Seite.
  const showRound = () => {
    const o = readOrder();
    if (!o.length || isOpen(o[0])) S().roundPub = S().round;
    const old = S().pages;
    const next1 = {};
    pagesNow().forEach((page) => { next1[page] = old[page] || JSON.parse(JSON.stringify(pageState(page))); });
    S().pages = next1;
    Object.keys(next1).forEach((page) => {
      const p = next1[page];
      if (!o.length) { next1[page] = { k: '', r: S().round, at: p.at }; return; }
      if (!isOpen(o[0], page)) return;
      const k = keyOf(o[0]);
      // Hin und zurueck ueber einen Verdeckten ist fuer die Spieler derselbe Zug: Uhr und Haken laufen weiter
      if (p.k !== k || p.r !== S().round) Object.assign(p, { k, r: S().round, at: S().turnAt });
      else if (p.h && p.h.u !== undefined) setUsed(k, p.h.u);
      delete p.h;
    });
  };
  const STEPS = [['Runde', trackRound], ['Runde der Spieler', showRound], ['Konzentration', checkConcentration], ['Todesrettung', checkDeaths], ['Verstärkung', bringReinforcements], ['Zustände am Token', syncMarks], ['Kamera', moveCamera],
    ['Marker', () => updateRing()], ['Browser', () => syncOverlay()], ['Fehlendes Skript', () => remindScript()]];
  const safeDraw = () => {
    // Jeder Schritt fuer sich: Ein Fehler in einem Teil haelt die anderen nicht auf
    STEPS.forEach(([name, fn]) => { try { fn(); } catch (e) { fail(name, e); } });
  };

  // ---------- Befehle ----------
  const next = () => {
    const o = readOrder();
    if (o.length < 2) return;
    rotate(o, true);
    Campaign().set('turnorder', JSON.stringify(o));
  };

  // Umsortieren und Werte aendern sind kein Zugwechsel und zaehlen keine Runde
  const saveOrder = (o) => {
    Campaign().set('turnorder', JSON.stringify(o));
    lastKeys = o.map(keyOf);
  };

  const back = () => {
    const o = readOrder();
    if (o.length < 2) return;
    rotate(o, false);
    goingBack = true;
    Campaign().set('turnorder', JSON.stringify(o));
  };

  // Hoch nach niedrig. keepTurn: wer gerade am Zug ist, bleibt am Zug.
  const sorted = (o, keepTurn) => {
    const first = o[0];
    const all = o.filter((e) => !atEnd(e)).sort((a, b) => num(b.pr) - num(a.pr)).concat(o.filter(atEnd));
    const i = keepTurn ? Math.max(0, all.indexOf(first)) : 0;
    return all.slice(i).concat(all.slice(0, i));
  };

  // Schluessel eines Eintrags fuer die Knoepfe im Chat
  const keyOf = (e) => (e.id && e.id !== '-1' ? e.id
    : `c:${encodeURIComponent(e.custom || '').replace(/[!'()*~]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`);

  // text: "17" setzt den Wert, "+2" oder "-2" veraendert einen vorhandenen
  const setValue = (o, key, text) => {
    const m = /^([+-]?)(\d+(?:[.,]\d+)?)$/.exec(text || '');
    if (!m) return false;
    const v = num(m[2]) * (m[1] === '-' ? -1 : 1);
    const e = o.find((x) => keyOf(x) === key);
    if (e) {
      e.pr = m[1] ? (num(e.pr) || 0) + v : v;
      return true;
    }
    const tok = getObj('graphic', key);
    if (!tok) return false;
    o.push({ id: tok.id, pr: v, custom: '', _pageid: tok.get('_pageid') || tok.get('pageid') });
    return true;
  };

  const nameOf = (e) => {
    const tok = e.id && e.id !== '-1' ? getObj('graphic', e.id) : null;
    return (tok ? tok.get('name') : e.custom) || 'Ohne Namen';
  };

  const showList = () => {
    const o = readOrder();
    if (!o.length) { whisper('Die Zugreihenfolge ist leer.'); return; }
    const rows = o.map((e, i) => {
      const k = keyOf(e);
      const plain = nameOf(e).replace(/[^\p{L}\p{N} ._-]/gu, ' ').trim() || 'Eintrag';
      const old = num(e.pr) === null ? 10 : num(e.pr);
      const tok = tokenOf(e);
      return `${i ? '' : '&#9654; '}<b>${esc(nameOf(e))}</b> [${old}](!leiste wert ${k} ?{Neuer Wert für ${plain} - auch +2 oder -2|${old}}) [&#10005;](!leiste weg ${k})${tok ? `<br>&nbsp;&nbsp;TP ${hpText(tok) || '?'} [Schaden](!leiste schaden ${k} ?{Schaden für ${plain}|5}) [Heilen](!leiste heilen ${k} ?{Heilung für ${plain}|5}) ${esc(effectsOf(k).map((f) => `${f.n}${f.l ? ` ${f.l}` : ''}`).join(', '))}` : ''}`;
    });
    whisper(`<div style="border:1px solid #7d8c92;padding:6px;background:#f7f1e3;color:#222"><b>Werte ändern</b> (auf die Zahl klicken)<br>${rows.join('<br>')}</div>`);
  };

  const box = (html) => whisper(`<div style="border:1px solid #7d8c92;padding:6px;background:#f7f1e3;color:#222">${html}</div>`);
  const CONDITIONS = ['Vergiftet', 'Betäubt', 'Blind', 'Taub', 'Bezaubert', 'Verängstigt', 'Festgesetzt', 'Gelähmt', 'Versteinert', 'Liegend',
    'Unsichtbar', 'Gepackt', 'Bewusstlos', 'Kampfunfähig', 'Erschöpft', 'Konzentration', 'Brennend', 'Verflucht', 'Gesegnet'];

  // Ist unklar, ob eine Figur Spielerfigur oder NSC ist, bleiben ihre Zustaende verborgen. Das muss die SL wissen.
  const askedKind = {};
  const askKind = (toks) => toks.filter((t) => t && controllers(t).length && !S().roles[roleKey(t)] && !askedKind[roleKey(t)]
    && S().fxSee[t.id] === undefined && !(t.get('represents') && sheetInfo(t.get('represents')).kind)).forEach((t) => {
    askedKind[roleKey(t)] = true;
    whisper(`Bei <b>${label(t)}</b> ist nicht erkennbar, ob es eine Spielerfigur oder ein NSC ist. Zustände sieht darum nur die Spielleitung. [Spielerfigur](!leiste rolle spieler ${t.id}) [NSC](!leiste rolle npc ${t.id})`);
  });
  const showEffects = () => {
    const rows = Object.keys(S().effects).map((key) => {
      const tok = getObj('graphic', key);
      if (!tok) { delete S().effects[key]; return ''; }
      return `<b>${esc(tok.get('name') || 'Token')}</b>: ${effectsOf(key).map((f) => `${esc(f.n)}${f.l ? ` ${f.l}` : ''} [&#10005;](!leiste zustandweg ${key} ${f.n})`).join(', ')}`;
    }).filter(Boolean);
    box(rows.length ? `<b>Zustände</b><br>${rows.join('<br>')}<br>[Alle löschen](!leiste zustandweg alle)` : 'Gerade hat niemand einen Zustand.');
  };

  const yes = (v) => (v ? 'ja' : 'nein');
  const showExtras = () => box([
    '<b>Extras</b><br>',
    `[Verletzungen zeigen: ${yes(S().hurt)}](!leiste verletzt)<br>`,
    `[Besiegte überspringen: ${yes(S().skip)}](!leiste besiegte)<br>`,
    `[Verletzungen der Gegner sehen: ${S().foeSecret ? 'nur SL' : 'alle'}](!leiste gegnerinfo)<br>`,
    'Zustände der gewählten NSC sehen: [nur SL](!leiste sicht sl) [SL und Spieler](!leiste sicht alle)<br>',
    `[Gleiche Gegner würfeln gemeinsam: ${yes(S().shareInit)}](!leiste gemeinsam)<br>`,
    `[Spieler dürfen Markierungen setzen: ${yes(S().playerPins)}](!leiste spielerpins)<br>`,
    `[Aktionen abhaken: ${yes(S().useActs)}](!leiste aktionen)<br>`,
    '[Initiativebonus für gewählte Tokens festlegen](!leiste initbonus auswahl ?{Initiativebonus|0})<br>',
    `[TP-Balken: ${S().hpBar}](!leiste tpbalken ?{Welcher Token-Balken zeigt die TP|3|1|2})<br>`,
    `[Gleiche Gegner zusammenfassen: ${yes(S().group)}](!leiste gruppen)<br>`,
    `[Ansage als Nächstes dran: ${yes(S().soon)}](!leiste ansage)<br>`,
    `[Zug-Timer: ${S().turnTime ? `${S().turnTime} s` : 'aus'}](!leiste timer ?{Sekunden pro Zug, 0 = aus|90})`
  ].join(''));

  const showMarkers = () => {
    const g = S().gallery;
    if (!g.length) { whisper('Noch keine Marker gespeichert. Zieh Marker-Bilder auf die Karte, wähle sie aus und klicke auf „Gewählte Bilder speichern“.'); return; }
    const line = (x, i) => {
      const pic = isFilm(x.src) ? '' : `<img src="${x.src}" width="50" height="50"> `;
      const tick = (on) => (on ? '&#10003; ' : '');
      return `${pic}<b>${i + 1}${x.name ? ` ${esc(x.name)}` : ''}</b> `
        + `[${tick(S().markers.spieler === x.src)}Spieler](!leiste marker ${i + 1} spieler) `
        + `[${tick(S().markers.npc === x.src)}NPC](!leiste marker ${i + 1} npc) `
        + `[${tick(S().marker === x.src && !S().markers.spieler && !S().markers.npc)}Alle](!leiste marker ${i + 1} alle)`;
    };
    whisper(`<b>Marker wählen</b><br>${g.map(line).join('<br>')}`);
  };

  // Marker fuer eine Rolle oder fuer alle setzen
  const ROLES = { spieler: 'spieler', npc: 'npc' };
  const useMarker = (src, role) => {
    if (role) S().markers[role] = src;
    else {
      S().marker = src;
      S().markers = { spieler: '', npc: '' };
    }
    S().effect = true;
  };

  let askedNext = 0;
  const mayAdvance = (pid, publicOnly = false) => {
    if (playerIsGM(pid)) return true;
    const o = readOrder();
    return mayControl(pid, tokenOf(publicOnly ? publicEntry(o, playerPage(pid)) : o[0]));
  };

  // Hauptmenue: nur, was man im Kampf braucht. Alles andere liegt in den Untermenues.
  const menu = () => box([
    `<b>Kampf</b>${S().on ? '' : ' (Leiste ist ausgeschaltet)'}<br>`,
    '[Initiative für alle](!leiste aufruf) [Kampf starten](!leiste start)<br>',
    '[&#9664; Zurück](!leiste zurueck) [Weiter &#9654;](!leiste weiter)<br>',
    `[&#129514; Heiltrank](!leiste trank ${POTION_ASK}) `,
    `[Zustand geben](!leiste zustand ?{Zustand|${CONDITIONS.join('|')}} ?{Runden, 0 = bis auf Weiteres|3})<br>`,
    `[Flächenschaden](!leiste flaeche ${AREA_ASK})<br>`,
    '[Werte, Schaden, Heilung](!leiste liste) [&#128214; Notiz](!leiste notiz ?{Notiz für das SL-Journal})<br>',
    '<b>Mehr</b><br>[Kalender und Reise](!leiste kal) ',
    '[Kampf verwalten](!leiste verwalten) [Marker](!leiste markermenue) [Extras](!leiste extras)<br>',
    '[Alle Einstellungen mit Erklärung](!leiste einstellungen)'
  ].join(''));

  const menuFight = () => box([
    '<b>Kampf verwalten</b><br>',
    '[Hoch &rarr; niedrig sortieren](!leiste sortieren)<br>',
    `Runde <b>${S().round}</b> [-1](!leiste runde -1) [+1](!leiste runde +1) [Ändern](!leiste runde ?{Runde|${S().round}})<br>`,
    '[Gewählte Tokens: Wert setzen](!leiste ini ?{Initiative - auch +2 oder -2|10}) ',
    '[Eigener Eintrag](!leiste eintrag ?{Initiative|20} ?{Name|Hortaktion})<br>',
    '[Zustände ansehen](!leiste zustaende) ',
    '[Gewählte als Verstärkung](!leiste verstaerkung ?{Taucht auf in Runde, 0 = nicht mehr geplant|3}) ',
    '<br>[Leiste leeren](!leiste leeren ?{Reihenfolge wirklich leeren?|Nein,nein|Ja,ja})'
  ].join(''));

  const menuMarker = () => box([
    '<b>Marker am Token</b><br>',
    '[Gewähltes Bild = Spieler](!leiste marker spieler ?{Art des Markers|Ring,1|Licht mit langen Strahlen,1.34}) [Gewähltes Bild = NPC](!leiste marker npc ?{Art des Markers|Ring,1|Licht mit langen Strahlen,1.34})<br>',
    '[Marker wählen](!leiste markerliste) [Gewählte Bilder speichern](!leiste marker speichern ?{Art des Markers|Ring,1|Licht mit langen Strahlen,1.34}) ',
    '[Gewählte Tokens gelten als](!leiste rolle ?{Marker für diese Tokens|Automatisch,auto|Spieler,spieler|NPC,npc}) ',
    `[Standbilder drehen: ${S().spin ? 'ja' : 'nein'}](!leiste drehen) `,
    '[Größe](!leiste markergroesse ?{Größe im Verhältnis zum Token|1.5}) ',
    `[Marker ${S().effect ? 'aus' : 'an'}](!leiste effekt)<br>`
  ].join(''));

  // ---------- Kampagnen-Journal ----------
  // Zwei Buecher: 'gr' (Gruppe, alle lesen und schreiben) und 'sl' (nur Spielleitung).
  // Gespeichert wird im Spiel, zusaetzlich als Handout, damit es auch ohne Browser-Skript lesbar ist.
  // Einfache Formatierung: # Ueberschrift, - Liste, **fett**, *kursiv*, {rot|Text}, [Text](https://...)
  const INK = { rot: '#b3261e', blau: '#1f5fae', gruen: '#1f7a3d', gold: '#9a6b00', lila: '#7a3fa0' };
  const inline = (text) => {
    const m = /\*\*(.+?)\*\*|\*([^*]+?)\*|\{(rot|blau|gruen|gold|lila)\|([^{}]+)\}|\[([^\]]+)\]\((https?:\/\/[^\s()<>"']+)\)/.exec(text);
    if (!m) return text ? [text] : [];
    const node = m[1] ? { t: 'b', c: inline(m[1]) } : m[2] ? { t: 'i', c: inline(m[2]) }
      : m[3] ? { t: 'color', v: INK[m[3]], c: inline(m[4]) } : { t: 'a', v: m[6], c: [m[5]] };
    return (m.index ? [text.slice(0, m.index)] : []).concat(node, inline(text.slice(m.index + m[0].length)));
  };
  const blocks = (text) => {
    const out = [];
    String(text).split('\n').forEach((line) => {
      const li = /^\s*[-•]\s+(.*)$/.exec(line);
      const h = /^#+\s+(.*)$/.exec(line);
      if (li) {
        const last = out[out.length - 1];
        const ul = last && last.t === 'ul' ? last : null;
        if (ul) ul.c.push({ t: 'li', c: inline(li[1]) });
        else out.push({ t: 'ul', c: [{ t: 'li', c: inline(li[1]) }] });
      } else if (h) out.push({ t: 'h4', c: inline(h[1]) });
      else if (line.trim()) out.push({ t: 'p', c: inline(line) });
    });
    return out;
  };

  const toHtml = (nodes) => nodes.map((n) => {
    if (typeof n === 'string') return esc(n);
    const c = toHtml(n.c);
    if (n.t === 'a') return `<a href="${esc(n.v)}">${c}</a>`;
    if (n.t === 'color') return `<span style="color:${n.v}">${c}</span>`;
    return `<${n.t}>${c}</${n.t}>`;
  }).join('');

  const J = () => S().journal;
  const BOOKS = { gr: 'Kampagnen-Journal', sl: 'SL-Journal' };
  const mayRead = (pid, k) => k === 'gr' || (k === 'sl' && playerIsGM(pid));
  // Was die Spielleitung teilt, koennen Spieler lesen und als Quest abhaken, aber nicht umschreiben
  const mayWrite = (pid, e) => mayRead(pid, e.k) && (!e.gm || playerIsGM(pid));
  const journalRev = (gm) => (gm ? J().list.reduce((a, e) => Math.max(a, e.r || 0), S().loot.g || S().loot.r) : J().pub || 0);
  // Nummer eines Eintrags oder Beutestuecks, wie sie diese Person kennt
  const numberFor = (pid, x) => (playerIsGM(pid) ? x.i : x.o);
  const entryOf = (pid, n) => J().list.find((x) => mayRead(pid, x.k) && numberFor(pid, x) === n);
  const titleOf = (e) => e.h || String(e.x).replace(/[#*{}[\]|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40) || 'Notiz';
  const readers = {};       // wer das Journal gerade geladen hat
  const locks = {};         // Eintrag -> wer ihn gerade bearbeitet
  const loadedAt = {};      // wann jemand zuletzt das ganze Journal geladen hat
  const parts = {};         // unvollstaendig empfangene Texte, je Spieler und Kennung
  const dropParts = (pid) => Object.keys(parts).filter((x) => parts[x].pid === pid).forEach((x) => delete parts[x]);
  const LOCK_MS = 300000;
  const MAX_ENTRIES = 1500;      // Schutz fuer den Spielspeicher von Roll20
  const MAX_TEXT = 2000000;
  let bookTimer = null;

  const pack = (o) => encodeURIComponent(JSON.stringify(o)).replace(/[!'()*~]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  const packNo = {};           // je Empfaenger, sonst verrieten Luecken den Verkehr der Spielleitung
  const sendJournal = (pid, o) => {
    const data = pack(o).match(/.{1,6000}/g);
    packNo[pid] = (packNo[pid] || 0) + 1;
    data.forEach((x, i) => ini(pid, `INIJRN1:${packNo[pid]}:${i + 1}:${data.length}:${x}:`));
  };
  const lockInfo = (e) => {
    const l = locks[e.i];
    return l && Date.now() - l.t < LOCK_MS ? { pid: l.pid, n: l.n } : null;
  };
  const forClient = (e, pid) => {
    const l = lockInfo(e);
    return { i: numberFor(pid, e), k: e.k, d: e.d, t: e.t, u: e.u, a: e.a, b: e.b, m: e.m, h: e.h, x: e.x, q: e.q, gm: e.gm, s: playerIsGM(pid) ? e.s : undefined, pin: Boolean(e.pin), own: e.p === pid || playerIsGM(pid), lock: l && l.pid !== pid ? l.n : undefined };
  };
  const sendBook = (pid) => sendJournal(pid, { all: 1, set: J().list.filter((e) => mayRead(pid, e.k)).map((e) => forClient(e, pid)), loot: lootFor(pid) });
  const shareEntry = (e, gone) => Object.keys(readers).forEach((pid) => {
    if (!onlinePlayer(pid) || !S().clients[pid]) { hold(pid); return; }      // kommt er wieder, bekommt er das ganze Journal
    if (mayRead(pid, e.k)) sendJournal(pid, gone ? { del: numberFor(pid, e) } : { set: [forClient(e, pid)] });
  });

  const dayText = (d) => d.split('-').reverse().join('.');
  const QUEST = { offen: 'offen', erledigt: 'erledigt', gescheitert: 'gescheitert' };
  const entryHtml = (e) => `<h3>${esc(titleOf(e))}</h3><p><em>${e.q ? `Quest, ${e.q}. ` : ''}${e.gm && e.k === 'gr' ? 'Von der Spielleitung' : esc(e.a)}${e.m ? `, ${esc(e.m)}` : ''}</em></p>${toHtml(blocks(e.x))}`;
  const bookOf = (k) => {
    let h = J().books[k] ? getObj('handout', J().books[k]) : null;
    if (!h) h = createObj('handout', { name: BOOKS[k], inplayerjournals: k === 'gr' ? 'all' : '', archived: false });
    if (h) J().books[k] = h.id;
    return h;
  };
  const writeBooks = () => {
    clearTimeout(bookTimer);
    bookTimer = setTimeout(() => {
      try {
        Object.keys(BOOKS).forEach((k) => {
          const list = J().list.filter((e) => e.k === k);
          if (!list.length && !J().books[k]) return;
          const h = bookOf(k);
          if (!h) return;
          const days = [...new Set(list.map((e) => e.d))].sort().reverse();
          const quests = list.filter((e) => e.q).sort((x, y) => (x.q === 'offen' ? 0 : 1) - (y.q === 'offen' ? 0 : 1));
          const html = (quests.length ? `<h2>Quests</h2>${quests.map(entryHtml).join('')}` : '')
            + (days.map((d) => [d, list.filter((e) => e.d === d && !e.q)]).filter((x) => x[1].length)
              .map(([d, es]) => `<h2>Sitzung vom ${dayText(d)}</h2>${es.map(entryHtml).join('')}`).join('') || (quests.length ? '' : '<p>Noch keine Einträge.</p>'));
          h.set(k === 'sl' ? 'gmnotes' : 'notes', html);
        });
      } catch (e) { log(`${NAME}: ${e.stack || e}`); }
    }, 1500);
  };

  const pinLook = (e) => ({ title: titleOf(e), notes: toHtml(blocks(e.x)), subLink: titleOf(e) });
  // Markierungen aus dem SL-Journal: Titel und Text darf auch Roll20 selbst niemandem sonst zeigen
  const pinRights = (k) => ['visibleTo', 'tooltipVisibleTo', 'tooltipTitleVisibleTo', 'notesVisibleTo', 'nameplateVisibleTo'].reduce((o, x) => Object.assign(o, { [x]: k === 'gr' ? 'all' : '' }), {});
  const closePins = () => J().list.filter((e) => e.k === 'sl' && e.pin).forEach((e) => {
    const pin = getObj('pin', e.pin.id);
    if (pin) pin.set(pinRights('sl'));
  });
  const setPin = (e, at, msg) => {
    if (!playerIsGM(msg.playerid) && !S().playerPins) return 'Markierungen setzt in diesem Spiel nur die Spielleitung.';
    let to = null;
    if (at === 'token') {
      const tok = (msg.selected || []).map((x) => getObj('graphic', x._id)).filter(Boolean)[0];
      if (mayControl(msg.playerid, tok)) to = { page: pageOf(tok), x: tok.get('left'), y: tok.get('top') };
      if (!to) return 'Der Eintrag ist gespeichert, aber ohne Markierung: Bitte ein Token auswählen und beim Eintrag auf „Markierung setzen“ klicken.';
    } else {
      const pg = at && getObj('page', String(at.page));
      if (!pg || !pageAllowed(msg.playerid, pg.id) || !Number.isFinite(at.x) || !Number.isFinite(at.y)) return 'Die Stelle für die Markierung war nicht lesbar.';
      to = { page: pg.id, x: Math.round(Math.min(Math.max(at.x, 0), pg.get('width') * 70)), y: Math.round(Math.min(Math.max(at.y, 0), pg.get('height') * 70)) };
    }
    dropPin(e);
    const book = bookOf(e.k);
    let pin = null;
    try {
      pin = createObj('pin', Object.assign({
        pageid: to.page, x: to.x, y: to.y,
        customizationType: 'icon', icon: e.q ? 'base-exclamation' : e.k === 'gr' ? 'base-scrollOpen' : 'base-lock', bgColor: colorOf(e.p) || '#242424', shape: 'teardrop', scale: 1,
        link: book ? book.id : '', linkType: book ? 'handout' : '', subLinkType: e.k === 'gr' ? 'headerPlayer' : 'headerGM', notesDesynced: true
      }, pinRights(e.k), pinLook(e)));
    } catch (err) { log(`${NAME}: ${err}`); }
    if (!pin) return 'Roll20 hat die Markierung nicht angenommen. Dafür braucht das Spiel die neue Kartenansicht.';
    e.pin = { id: pin.id, page: to.page, x: to.x, y: to.y };
    return '';
  };
  const dropPin = (e) => {
    const pin = e.pin && getObj('pin', e.pin.id);
    if (pin) pin.remove();
    delete e.pin;
  };

  const touch = (e) => {
    J().rev += 1;
    e.r = J().rev;
    if (e.k === 'gr') J().pub = (J().pub || 0) + 1;
    shareEntry(e);
    writeBooks();
  };
  const addEntry = (msg, o) => {
    const gm = playerIsGM(msg.playerid);
    const k = gm && o.k === 'sl' ? 'sl' : 'gr';
    const pl = getObj('player', msg.playerid);
    const now = Date.now();
    // Wer nach Mitternacht weiterspielt, bleibt in derselben Sitzung
    const last = J().list[J().list.length - 1];
    const today = /^\d{4}-\d\d-\d\d$/.test(o.d) ? o.d : new Date().toISOString().slice(0, 10);
    const pg = getObj('page', String(o.page || Campaign().get('playerpageid')));
    const e = {
      i: J().n + 1, o: k === 'gr' ? (J().on || 0) + 1 : undefined, k, d: last && now - last.t < 21600000 ? last.d : today, t: now, a: String((pl && pl.get('_displayname')) || 'Unbekannt').slice(0, 40), p: msg.playerid,
      q: QUEST[o.q] || '', gm: gm || undefined,
      m: k === 'sl' && pg ? String(pg.get('name') || '').slice(0, 60) : '', h: String(o.h || '').trim().slice(0, 80), x: String(o.x || '').slice(0, 6000)
    };
    if (!e.x.trim() && !e.h) return false;
    if (J().list.length >= MAX_ENTRIES || J().list.reduce((n, q) => n + String(q.x || '').length, 0) + e.x.length > MAX_TEXT) {
      tell(msg.playerid, 'Das Journal ist voll, der Eintrag wurde nicht gespeichert. Bitte löscht zuerst alte Einträge.');
      return false;
    }
    J().n = e.i;
    if (e.o) J().on = e.o;
    J().list.push(e);
    const from = gm && k === 'gr' && o.from ? J().list.find((x) => x.i === o.from && x.k === 'sl') : null;
    if (from) { from.s = true; touch(from); }      // im SL-Journal als geteilt vermerken
    const note = o.pin ? setPin(e, o.pin, msg) : '';
    touch(e);
    if (note) tell(msg.playerid, note);
    return true;
  };
  const changeEntry = (msg, o) => {
    const e = entryOf(msg.playerid, o.i);
    if (!e || !mayWrite(msg.playerid, e)) return false;
    const l = lockInfo(e);
    if (l && l.pid !== msg.playerid) { tell(msg.playerid, `${esc(l.n)} bearbeitet diesen Eintrag gerade. Deine Änderung wurde nicht gespeichert.`); return false; }
    // Hat inzwischen jemand anderes gespeichert, geht keine der beiden Fassungen verloren
    if (o.base && o.base !== (e.u || e.t)) {
      delete locks[e.i];
      if (!addEntry(msg, { k: e.k, d: e.d, h: `${String(o.h || titleOf(e)).trim().slice(0, 60)} (zweite Fassung)`, x: o.x })) return false;
      tell(msg.playerid, 'Der Eintrag wurde inzwischen von jemand anderem geändert. Deine Fassung steht als eigener Eintrag darunter.');
      return true;
    }
    const text = String(o.x || '').slice(0, 6000);
    if (J().list.reduce((n, q) => n + String(q.x || '').length, 0) - String(e.x || '').length + text.length > MAX_TEXT) {
      tell(msg.playerid, 'Das Journal ist voll. Die Änderung wurde nicht gespeichert.');
      return false;
    }
    e.h = String(o.h || '').trim().slice(0, 80);
    e.x = text;
    if (o.q !== undefined) e.q = QUEST[o.q] || '';
    e.u = Date.now();
    const pl = getObj('player', msg.playerid);
    e.b = e.p === msg.playerid ? '' : String((pl && pl.get('_displayname')) || '').slice(0, 40);
    delete locks[e.i];
    const pin = e.pin && getObj('pin', e.pin.id);
    if (pin) pin.set(pinLook(e));
    touch(e);
    return true;
  };

  // Belege ueber Erledigtes: eine Stunde lang, hoechstens 300 je Spieler. doneTo haelt fest, bis wann schon welche weggefallen sind.
  const addReceipt = (pid, id, sum, now) => {
    const list = (S().done[pid] || []).filter((x) => x[0] !== id).concat([[id, sum, now]]);
    const left = list.slice(-300).filter((x) => now - x[2] < 3600000);
    if (left.length < list.length) S().doneTo[pid] = Math.max(S().doneTo[pid] || 0, ...list.filter((x) => !left.includes(x)).map((x) => x[2]));
    S().done[pid] = left;
  };
  const onJournal = (msg, a, args) => {
    const pid = msg.playerid;
    // Waehrend der Namenspause nichts annehmen, was eine Antwort braucht: Der Text bliebe ohne Bestaetigung stehen und
    // wuerde doppelt gespeichert, eine Sperre bliebe haengen. Der Entwurf bleibt solange im Browser.
    const pl0 = onlinePlayer(pid);
    if (pl0 && !address(pl0) && !['lade', 'frei'].includes(a)) { hold(pid); return; }
    if (a === 'teil') {                           // langer Text in Stuecken: Kennung, Nummer, Anzahl, Inhalt
      const [id, nr, total, data, again] = args;
      const n = Number(nr);
      const all = Number(total);
      if (!/^\w{1,12}$/.test(id) || !Number.isInteger(all) || !Number.isInteger(n) || !(all >= 1 && all <= 40) || !(n >= 1 && n <= all) || !data || data.length > 1500) return;
      const now = Date.now();
      Object.keys(parts).filter((p) => now - parts[p].t > 60000).forEach((p) => delete parts[p]);
      const at = `${pid} ${id}`;
      if (!parts[at]) {
        // Mehrere Tabs duerfen gleichzeitig senden, aber nicht beliebig viel anfangen
        const mine = Object.keys(parts).filter((p) => parts[p].pid === pid).sort((x, y) => parts[x].t - parts[y].t);
        mine.slice(0, Math.max(0, mine.length - 3)).forEach((p) => delete parts[p]);
        parts[at] = { pid, all, t: now, got: [] };
      }
      if (parts[at].all !== all) { delete parts[at]; return; }
      parts[at].t = now;
      parts[at].got[n - 1] = data;
      if (parts[at].got.filter(Boolean).length < all) return;
      const text = parts[at].got.join('');
      delete parts[at];
      // Schon erledigt, nur die Bestaetigung ging verloren: noch einmal bestaetigen, nichts noch einmal tun
      const sum = checksum(text);
      if ((S().done[pid] || []).some((x) => x[0] === id && x[1] === sum)) { sendJournal(pid, { ok: id, alt: 1 }); return; }
      // w<Sekunden>: Das Browser-Skript wiederholt etwas, das es vor so langer Zeit zuerst geschickt hat. Reichen die Belege nicht
      // so weit zurueck, laesst sich nicht mehr sagen, ob es schon erledigt ist. Dann nichts tun und nachfragen lassen.
      const age = /^w(\d{1,9})$/.exec(again || '');
      if (age && now - Number(age[1]) * 1000 - 5000 <= (S().doneTo[pid] || 0)) { sendJournal(pid, { no: id, old: 1 }); return; }
      let o;
      try { o = JSON.parse(decodeURIComponent(text)); } catch (e) { sendJournal(pid, { no: id }); return; }
      if (!o || typeof o !== 'object' || Array.isArray(o)) return;
      const saved = o.loot && typeof o.loot === 'object' && !Array.isArray(o.loot) ? onLoot(msg, o.loot) : o.i ? changeEntry(msg, o) : addEntry(msg, o);
      if (saved) {
        addReceipt(pid, id, sum, now);
        const all1 = Object.keys(S().done);
        if (all1.length > 30) all1.filter((x) => !getObj('player', x)).forEach((x) => { delete S().done[x]; delete S().doneTo[x]; });
      }
      sendJournal(pid, saved ? { ok: id } : { no: id });      // erst danach gibt das Browser-Skript den Entwurf auf
      return;
    }
    if (a === 'lade') {
      if (Date.now() - (loadedAt[pid] || 0) < 2000) return;      // das ganze Journal ist gross, nicht im Sekundentakt schicken
      loadedAt[pid] = Date.now();
      readers[pid] = true;
      sendBook(pid);
      return;
    }
    const e = entryOf(pid, Number(args[0]));
    if (!e) return;
    if (a === 'sperre') {
      if (!mayWrite(pid, e)) return;
      const l = lockInfo(e);
      if (l && l.pid !== pid) { sendJournal(pid, { busy: numberFor(pid, e), n: l.n }); return; }
      const pl = getObj('player', pid);
      locks[e.i] = { pid, t: Date.now(), n: String((pl && pl.get('_displayname')) || 'Jemand') };
      sendJournal(pid, { edit: numberFor(pid, e) });
      shareEntry(e);
    } else if (a === 'frei') {
      if (locks[e.i] && locks[e.i].pid === pid) { delete locks[e.i]; shareEntry(e); }
    } else if (a === 'weg') {
      if (e.p !== pid && !playerIsGM(pid)) { tell(pid, 'Löschen kann einen Eintrag nur, wer ihn geschrieben hat, oder die Spielleitung.'); return; }
      dropPin(e);
      J().list = J().list.filter((x) => x !== e);
      J().rev += 1;
      shareEntry(e, true);
      writeBooks();
    } else if (a === 'pin') {
      const note = setPin(e, args[1] === 'token' ? 'token' : { page: args[1], x: Number(args[2]), y: Number(args[3]) }, msg);
      if (note) tell(pid, note);
      touch(e);
    } else if (a === 'quest') {
      if (args[1] !== 'keine' && !QUEST[args[1]]) return;
      e.q = QUEST[args[1]] || '';
      const pin = e.pin && getObj('pin', e.pin.id);
      if (pin) pin.set({ icon: e.q ? 'base-exclamation' : e.k === 'gr' ? 'base-scrollOpen' : 'base-lock' });
      touch(e);
    } else if (a === 'pinweg') {
      if (!playerIsGM(pid) && e.p !== pid) return;
      dropPin(e);
      touch(e);
    } else if (a === 'zeige' && e.pin && pageAllowed(pid, e.pin.page)) {
      sendPing(e.pin.x, e.pin.y, e.pin.page, pid, true, pid);
    }
  };

  // ---------- Gruppenbeute ----------
  const COINS = [['pm', 'PM'], ['gm', 'GM'], ['em', 'EM'], ['sm', 'SM'], ['km', 'KM']];
  const L = () => S().loot;
  const partyNames = () => [...new Set(findObjs({ _type: 'character' })
    .filter((c) => !c.get('archived') && String(c.get('controlledby') || '').split(',').some((pid) => pid && pid !== 'all' && !playerIsGM(pid)))
    .map((c) => String(c.get('name') || '').slice(0, 40)).filter(Boolean))].sort().slice(0, 20);
  const lootFor = (pid) => ({ coins: L().coins, log: L().log, names: partyNames(), items: L().items.filter((x) => !x.v || playerIsGM(pid)).map((x) => ({ i: numberFor(pid, x), n: x.n, c: x.c, x: x.x, to: x.to, v: x.v })) });
  const coinText = (c) => COINS.filter(([k]) => c[k]).map(([k, t]) => `${c[k]} ${t}`).join(', ');
  const lootBook = () => {
    let h = L().book ? getObj('handout', L().book) : null;
    if (!h) h = createObj('handout', { name: 'Gruppenbeute', inplayerjournals: 'all', archived: false });
    if (!h) return;
    L().book = h.id;
    const open = L().items.filter((x) => !x.v);
    const who = [...new Set(open.map((x) => x.to))].sort();
    h.set('notes', `<h2>Münzen</h2><p>${coinText(L().coins) || 'keine'}</p>${who.map((w) => `<h2>${w ? esc(w) : 'Noch nicht verteilt'}</h2><ul>${open.filter((x) => x.to === w)
      .map((x) => `<li>${x.c > 1 ? `${x.c} × ` : ''}${esc(x.n)}${x.x ? ` (${esc(x.x)})` : ''}</li>`).join('')}</ul>`).join('')}`);
  };
  let lootTimer = null;
  // Liefert, ob etwas geaendert wurde. Nur dann gilt der Vorgang als erledigt.
  const onLoot = (msg, o) => {
    const pid = msg.playerid;
    const gm = playerIsGM(pid);
    const pl = getObj('player', pid);
    const who = String((pl && pl.get('_displayname')) || 'Unbekannt').slice(0, 40);
    const it = L().items.find((x) => numberFor(pid, x) === o.i && (gm || !x.v));
    const number = (x) => { if (!x.v && !x.o) { L().on = (L().on || 0) + 1; x.o = L().on; } return x; };
    const clean = (t, n) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, n);
    const count = (v) => Math.min(9999, Math.max(1, Math.floor(Number(v)) || 1));
    let line = '';
    let quiet = false;
    if (o.op === 'geld') {
      const plus = {};
      for (const [k] of COINS) {
        const v = Math.trunc(Number((o.c || {})[k]) || 0);
        if (Math.abs(v) > 9999999) return false;
        if ((L().coins[k] || 0) + v < 0) { tell(pid, 'So viele Münzen sind nicht in der Kasse. Es wurde nichts geändert.'); sendJournal(pid, { loot: lootFor(pid) }); return false; }
        if (v) plus[k] = v;
      }
      if (!Object.keys(plus).length) return false;
      Object.keys(plus).forEach((k) => { L().coins[k] = (L().coins[k] || 0) + plus[k]; });
      line = COINS.filter(([k]) => plus[k]).map(([k, t]) => `${plus[k] > 0 ? '+' : '−'}${Math.abs(plus[k])} ${t}`).join(', ');
    } else if (o.op === 'teilen') {
      const n = Math.floor(Number(o.n));
      if (!(n >= 2 && n <= 20)) { tell(pid, 'Teilen geht durch 2 bis 20 Personen.'); return false; }
      const each = {};
      COINS.forEach(([k]) => { const q = Math.floor((L().coins[k] || 0) / n); if (q) { each[k] = q; L().coins[k] -= q * n; } });
      if (!Object.keys(each).length) { tell(pid, `Durch ${n} geteilt bleibt für niemanden eine ganze Münze.`); return false; }
      line = `Münzen durch ${n} geteilt: je ${coinText(each)}`;
      sendChat(NAME, `<b>Beute geteilt:</b> Jeder bekommt ${coinText(each)}. ${coinText(L().coins) ? `In der Kasse bleiben ${coinText(L().coins)}.` : ''} Bitte selbst im Bogen eintragen.`, null, { noarchive: true });
    } else if (o.op === 'neu') {
      const n = clean(o.n, 80);
      if (!n) return false;
      if (L().items.length >= 400) { tell(pid, 'Die Beuteliste ist voll.'); return false; }
      L().n += 1;
      quiet = gm && Boolean(o.v);
      L().items.push(number({ i: L().n, n, c: count(o.c), x: clean(o.x, 200), to: '', v: quiet || undefined }));
      line = `${count(o.c) > 1 ? `${count(o.c)} × ` : ''}${n} gefunden`;
    } else if (!it) { tell(pid, 'Dieses Beutestück gibt es nicht mehr.'); return false; }
    else if (o.op === 'gib') {
      const to = clean(o.to, 40);
      const c = Math.min(it.c, count(o.c === undefined ? it.c : o.c));
      if (to === it.to) return true;
      quiet = Boolean(it.v);
      const same = L().items.find((x) => x !== it && x.n === it.n && x.x === it.x && x.to === to && Boolean(x.v) === Boolean(it.v));
      if (!same && c < it.c && L().items.length >= 400) { tell(pid, 'Die Beuteliste ist voll. Der Stapel wurde nicht geteilt.'); return false; }
      it.c -= c;
      if (same) same.c += c;
      else { L().n += 1; L().items.push(number({ i: L().n, n: it.n, c, x: it.x, to, v: it.v })); }
      if (!it.c) L().items = L().items.filter((x) => x !== it);
      line = `${c > 1 ? `${c} × ` : ''}${it.n} an ${to || 'die Gruppe zurück'}`;
    } else if (o.op === 'zeigen' && gm) {
      delete it.v;
      number(it);
      line = `${it.n} gefunden`;
    } else if (o.op === 'weg') {
      const c = Math.min(it.c, count(o.c === undefined ? it.c : o.c));
      quiet = Boolean(it.v);
      it.c -= c;
      if (!it.c) L().items = L().items.filter((x) => x !== it);
      line = `${c > 1 ? `${c} × ` : ''}${it.n} verbraucht oder verkauft`;
    } else return false;
    J().rev += 1;
    L().g = J().rev;
    if (!quiet) {                       // Verdecktes hinterlaesst bei den Spielern keine Spur
      L().r = J().rev;
      J().pub = (J().pub || 0) + 1;
      L().log = L().log.concat({ a: who, t: Date.now(), x: line }).slice(-25);
    }
    Object.keys(readers).forEach((x) => {
      if (quiet && !playerIsGM(x)) return;
      if (onlinePlayer(x) && S().clients[x]) sendJournal(x, { loot: lootFor(x) });
      else hold(x);
    });
    clearTimeout(lootTimer);
    lootTimer = setTimeout(() => { try { lootBook(); } catch (e) { log(`${NAME}: ${e.stack || e}`); } }, 1500);
    return true;
  };

  // ---------- Kalender, Wetter und Reise ----------
  // Kalender von Harptos: zwoelf Monate zu 30 Tagen, dazwischen Festtage, die zu keinem Monat gehoeren
  const MONTHS = ['Hammer', 'Alturiak', 'Ches', 'Tarsakh', 'Mirtul', 'Kythorn', 'Flammleite', 'Eleasias', 'Eleint', 'Marpenoth', 'Uktar', 'Nachtal'];
  const FEASTS = { 0: 'Mittwinter', 3: 'Grüngras', 6: 'Mittsommer', 8: 'Erntefest', 10: 'Mondfest' };
  const isLeap = (y) => y % 4 === 0;
  const yearDays = (y) => {
    const out = [];
    MONTHS.forEach((n, m) => {
      for (let d = 1; d <= 30; d += 1) out.push({ m, d, t: `${d}. ${n}` });
      if (FEASTS[m]) out.push({ m, d: 0, t: FEASTS[m] });
      if (m === 6 && isLeap(y)) out.push({ m, d: -1, t: 'Schildtreffen' });
    });
    return out;
  };
  const beforeYear = (y) => 365 * y + Math.ceil(y / 4);
  const dayAt = (n) => {
    let y = Math.floor(n / 365.25);
    while (beforeYear(y + 1) <= n) y += 1;
    while (beforeYear(y) > n) y -= 1;
    return Object.assign({ y }, yearDays(y)[n - beforeYear(y)]);
  };
  const C = () => S().cal;
  const REGIONS = { kueste: ['Schwertküste', 4], norden: ['Der Norden', 0], berge: ['Gebirge', -7], eis: ['Eisiger Norden', -16], sueden: ['Warmer Süden', 12] };
  const WARMTH = [-3, -2, 3, 8, 14, 18, 20, 19, 14, 8, 2, -2];
  const roll6 = () => randomInteger(6);
  const makeWeather = (n) => {
    const day = dayAt(n);
    const temp = WARMTH[day.m] + REGIONS[C().region || 'norden'][1] + roll6() - roll6();
    const w = randomInteger(20);
    const wind = randomInteger(20);
    const cold = temp <= 0;
    const sky = w <= 6 ? ['☀️', 'klar'] : w <= 11 ? ['🌤️', 'leicht bewölkt'] : w <= 14 ? ['☁️', 'bedeckt'] : w === 15 ? ['🌫️', 'neblig']
      : w <= 18 ? (cold ? ['🌨️', 'leichter Schneefall'] : ['🌦️', 'leichter Regen']) : (cold ? ['❄️', 'starker Schneefall'] : temp > 14 && w === 20 ? ['⛈️', 'Gewitter'] : ['🌧️', 'starker Regen']);
    const strong = wind >= 18 || sky[1] === 'Gewitter';
    return { i: sky[0], x: sky[1], c: temp, w: strong ? 'starker Wind' : wind >= 11 ? 'mäßiger Wind' : 'kaum Wind', h: strong || undefined, r: w > 18 || undefined };
  };
  const weatherOf = (n) => {
    if (!C().w) C().w = {};
    if (!C().w[n]) {
      C().w[n] = makeWeather(n);
      Object.keys(C().w).map(Number).sort((a, b) => a - b).slice(0, -60).forEach((k) => { if (k !== n) delete C().w[k]; });
    }
    return C().w[n];
  };
  const hints = (w) => [w.r && 'Starker Niederschlag: Wahrnehmung per Sicht und Gehör mit Nachteil.', w.h && 'Starker Wind: Fernkampfangriffe mit Waffen und Wahrnehmung per Gehör mit Nachteil.',
    w.c <= -18 && 'Extreme Kälte: jede Stunde Rettungswurf auf Konstitution, SG 10, sonst Erschöpfung.', w.c >= 38 && 'Extreme Hitze: jede Stunde Rettungswurf auf Konstitution, SG 5 aufwärts, sonst Erschöpfung.'].filter(Boolean);
  const calFor = (gm) => {
    if (!C().on) return gm ? { off: 1 } : undefined;
    const d = dayAt(C().day);
    const w = weatherOf(C().day);
    const j = C().trip;
    return { t: d.t, y: d.y, d: d.d, m: d.m, i: w.i, x: w.x, c: w.c, w: w.w, reg: REGIONS[C().region || 'norden'][0], hints: gm ? hints(w) : undefined, r: gm ? C().region || 'norden' : undefined,
      trip: j ? { to: j.to, all: j.all, done: Math.min(j.all, j.log.reduce((a, x) => a + x.n, 0)), days: j.log.length, left: Math.ceil(Math.max(0, j.all - j.log.reduce((a, x) => a + x.n, 0)) / j.pace), pace: j.pace } : undefined };
  };
  const calText = () => {
    const c = calFor(false);
    if (!c) return 'Der Kalender ist noch nicht eingerichtet.';
    return `<b>${c.t} ${c.y} TZ</b><br>${c.i} ${c.x}, ${c.c} °C, ${c.w}${c.trip ? `<br>Reise nach ${esc(c.trip.to)}: ${c.trip.done} von ${c.trip.all} Meilen${c.trip.left ? `, noch etwa ${c.trip.left} ${c.trip.left === 1 ? 'Tag' : 'Tage'}` : ', angekommen'}` : ''}`;
  };
  const showCal = () => box([
    C().on ? calText() : '<b>Kalender</b><br>Noch nicht eingerichtet.', C().on ? hints(weatherOf(C().day)).map((x) => `<br><em>${x}</em>`).join('') : '', '<br>',
    C().on ? '[&#9664; Tag zurück](!leiste kal tag -1) [Nächster Tag &#9654;](!leiste kal tag 1) [Neues Wetter](!leiste kal wetter)<br>' : '',
    `[Datum setzen](!leiste kal datum ?{Tag, 0 = Festtag nach dem Monat|1} ?{Monat|${MONTHS.map((n, i) => `${n},${i + 1}`).join('|')}} ?{Jahr|${C().on ? dayAt(C().day).y : 1491}}) `,
    `[Region](!leiste kal region ?{Region|${Object.keys(REGIONS).map((k) => `${REGIONS[k][0]},${k}`).join('|')}})<br>`,
    C().on ? (C().trip ? '[Reisetag &#9654;](!leiste kal reisetag) [Reise beenden](!leiste kal reiseende)' : '[Reise beginnen](!leiste kal reise ?{Entfernung in Meilen|120} ?{Tempo|Normal,24|Langsam,18|Schnell,30} ?{Ziel|Nachtstein})') : ''
  ].join(''));
  const onCal = (msg, a, args) => {
    if (!a) { showCal(); return; }
    if (a === 'datum') {
      const [d, m, y] = args.map(Number);
      const day = y >= 1 && y <= 9999 ? yearDays(y).findIndex((x) => x.m === m - 1 && x.d === d) : -1;
      if (day < 0) { whisper('Diesen Tag gibt es nicht. Festtage (Tag 0) folgen auf Hammer, Tarsakh, Flammleite, Eleint und Uktar.'); return; }
      C().day = beforeYear(y) + day;
      C().on = true;
    } else if (a === 'region' && REGIONS[args[0]]) {
      C().region = args[0];
      if (C().on) { delete C().w[C().day]; weatherOf(C().day); }
    } else if (!C().on) { whisper('Bitte zuerst ein Datum setzen: <b>!leiste kal</b>'); }
    else if (a === 'tag') {
      const n = Number(args[0]);
      if (!Number.isInteger(n) || Math.abs(n) > 400 || C().day + n < 366) return;
      C().day += n;
      // Beim Zurueckgehen auch die Reisetage zuruecknehmen
      if (C().trip) C().trip.log = C().trip.log.filter((x) => x.s <= C().day);
    } else if (a === 'wetter') C().w[C().day] = makeWeather(C().day);
    else if (a === 'reise') {
      const all = Number(args[0]);
      const pace = Number(args[1]);
      const to = args.slice(2).join(' ').slice(0, 40);
      if (!(all > 0 && all < 10000) || !(pace > 0 && pace <= 500) || !to) { whisper('Bitte Entfernung, Tempo und Ziel angeben.'); return; }
      C().trip = { to, all: Math.round(all), pace, log: [] };
    } else if (a === 'reisetag' && C().trip) {
      C().day += 1;
      C().trip.log.push({ s: C().day, n: C().trip.pace });
      const c = calFor(false);
      sendChat(NAME, `<b>Reisetag ${c.trip.days}</b><br>${calText()}`, null, { noarchive: true });
    } else if (a === 'reiseende') delete C().trip;
    else if (a === 'aus') C().on = false;
  };

  // Leuchtspur eines Pointers an alle anderen mit Browser-Skript weiterreichen (nur Zahlen, nichts wird gespeichert)
  const spurAt = {};
  const relayTrail = (pid, page, data) => {
    if (!pageAllowed(pid, page) || !/^n?(-?\d{1,6},-?\d{1,6},-?\d{1,6};){1,24}$/.test(data)) return;
    if (Date.now() - (spurAt[pid] || 0) < 100) return;
    spurAt[pid] = Date.now();
    const color = (colorOf(pid) || '#e02b2b').slice(1);
    Object.keys(S().clients).filter((x) => x !== pid && pageAllowed(x, page))
      .forEach((x) => ini(x, `INISPUR1:${pid.replace(/\W/g, '').slice(-8)}:${color}:${page}:${data}:`));
  };

  // Ping: wer das Browser-Skript hat, bekommt die Animation, alle anderen den normalen Roll20-Ping in derselben Farbe
  const pingAt = {};
  const shortId = (pid) => pid.replace(/\W/g, '').slice(-8);
  const relayPing = (pid, page, data) => {
    const m = /^(-?\d{1,6}),(-?\d{1,6})$/.exec(data);
    if (!m || !pageAllowed(pid, page) || Date.now() - (pingAt[shortId(pid)] || { t: 0 }).t < 300) return;
    const p = { t: Date.now(), pid, page, x: Number(m[1]), y: Number(m[2]) };
    pingAt[shortId(pid)] = p;
    const color = (colorOf(pid) || '#e02b2b').slice(1);
    const others = findObjs({ _type: 'player' }).filter((x) => x.get('_online') && x.id !== pid && pageAllowed(x.id, page)).map((x) => x.id);
    others.filter((x) => S().clients[x]).forEach((x) => ini(x, `INIPING1:${shortId(pid)}:${color}:${page}:${p.x},${p.y}:`));
    const plain = others.filter((x) => !S().clients[x]);
    if (plain.length) sendPing(p.x, p.y, page, pid, false, plain);
  };
  // Ein Browser-Skript konnte die Stelle nicht berechnen: dann dort den normalen Roll20-Ping zeigen
  const plainPing = (pid, who) => {
    const p = pingAt[who];
    if (p && p.pid !== pid && pageAllowed(pid, p.page) && Date.now() - p.t < 4000) sendPing(p.x, p.y, p.page, p.pid, false, [pid]);
  };

  // ---------- Einstellungen der Mod mit Erklaerung ----------
  // Eine Tabelle fuer Chat und Browser-Skript: [Gruppe, Name im Speicher, Titel, Erklaerung, Auswahl]
  // Ohne Auswahl ist es ein Schalter, mit [min, max] eine Zahl, mit [[Wert, Text], ...] eine Liste.
  const SETTINGS = [
    ['Anzeige', 'on', 'Interface Update eingeschaltet', 'Der Hauptschalter. Ist er aus, verschwinden Leiste, Marker und Ansagen bei allen. Wieder einschalten geht im Chat mit !leiste an.'],
    ['Anzeige', 'source', 'Bilder in der Leiste', 'Nimmt das Bild des Tokens oder das Porträt aus dem Charakterbogen.', [['token', 'Bild des Tokens'], ['avatar', 'Porträt aus dem Bogen']]],
    ['Kampf', 'skip', 'Besiegte überspringen', 'Gegner mit 0 TP werden beim Weiterschalten ausgelassen. Figuren der Spieler bleiben wegen der Todesrettungswürfe dabei.'],
    ['Kampf', 'group', 'Gleiche Gegner zusammenfassen', 'Gleiche Gegner mit gleichem Wert, die direkt aufeinander folgen, teilen sich ein Porträt mit Anzahl.'],
    ['Kampf', 'shareInit', 'Gleiche Gegner würfeln gemeinsam', 'Beim Würfeln der Initiative bekommen gleiche Gegner denselben Wert. Aus: Jeder würfelt für sich.'],
    ['Kampf', 'useActs', 'Aktionen abhaken', 'Aktion, Bonus, Reaktion und Bewegung unter der Leiste. Zu Beginn des eigenen Zugs ist alles wieder frei.'],
    ['Kampf', 'soon', 'Ansage „als Nächstes dran“', 'Der nächste Spieler bekommt rechtzeitig einen Hinweis, damit er sich vorbereiten kann.'],
    ['Kampf', 'turnTime', 'Zug-Timer in Sekunden', 'Zeigt eine Uhr für den laufenden Zug. 0 schaltet sie aus, sonst sind 5 bis 3600 möglich. Es wird nicht von selbst weitergeschaltet.', [0, 3600]],
    ['Kampf', 'camera', 'Kamera schwenkt mit', 'Bei jedem Zugwechsel springt die Ansicht aller zur Figur am Zug. Verdeckte Gegner verrät das nicht.'],
    ['Kampf', 'hpBar', 'Balken mit den TP', 'Welcher Token-Balken die Trefferpunkte enthält. Stimmen Verletzungen oder Schaden nicht, ist hier meist der falsche Balken gewählt.', [[1, 'Balken 1'], [2, 'Balken 2'], [3, 'Balken 3']]],
    ['Spieler', 'hurt', 'Verletzungen zeigen', 'Porträts färben sich rot, je weniger TP eine Figur hat.'],
    ['Spieler', 'foeSecret', 'Verletzungen der Gegner verbergen', 'An: Nur du siehst sie. Aus: Auch die Spieler sehen, wie angeschlagen ein Gegner ist und ob seine Reaktion verbraucht ist. Zustände gehören nicht dazu, die gibst du je Token mit 👁 frei.'],
    ['Spieler', 'tokenFx', 'Zustände am Token zeigen', 'Zustände erscheinen auch als Symbol am Token, bis 9 Runden mit Restdauer. Bei NSC erst, wenn du das Token mit 👁 freigegeben hast.'],
    ['Spieler', 'playerPins', 'Spieler dürfen Markierungen setzen', 'Spieler können zu Einträgen im Journal eine Markierung auf die Karte setzen.'],
    ['Marker', 'effect', 'Marker um das Token am Zug', 'Der Lichtkranz um die Figur, die gerade dran ist: blau-weiß für Spieler, rot für NPC. Bilder wählst du im Chat unter !leiste, Marker.'],
    ['Marker', 'markerSize', 'Größe des Markers', 'Im Verhältnis zum Token, von 1 bis 4. Normal ist 1.5.', [1, 4]],
    ['Marker', 'layer', 'Ebene des Markers', 'Vordergrund liegt über den Tokens. Wähle Token-Ebene, falls der Marker bei euch nicht zu sehen ist.', [['foreground', 'Vordergrund'], ['objects', 'Token-Ebene']]],
    ['Marker', 'spin', 'Standbilder drehen', 'Unbewegte Marker drehen sich langsam. Animierte Marker bleiben, wie sie sind.']
  ];
  const settingText = (x) => {
    const v = S()[x[1]];
    if (!x[4]) return v ? 'an' : 'aus';
    if (x[1] === 'turnTime') return v ? `${v} s` : 'aus';
    return Array.isArray(x[4][0]) ? (x[4].find((o) => o[0] === v) || ['', String(v)])[1] : String(v);
  };
  // Liefert false, wenn der Wert nicht passt
  const setSetting = (key, text) => {
    const x = SETTINGS.find((s) => s[1] === key);
    if (!x) return false;
    let v = null;
    if (!x[4]) v = text === 'an' ? true : text === 'aus' ? false : null;
    else if (Array.isArray(x[4][0])) { const o = x[4].find((q) => String(q[0]) === text); v = o ? o[0] : null; }
    else if (/^\d{1,4}([.,]\d{1,2})?$/.test(text)) {
      const n = Number(text.replace(',', '.'));
      if (n >= x[4][0] && n <= x[4][1] && (key !== 'turnTime' || n === 0 || (n >= 5 && n % 1 === 0))) v = n;
    }
    if (v === null) return false;
    if (S()[key] === v) return true;
    S()[key] = v;
    if (key === 'turnTime') newTurn(readOrder(), true);
    if (key === 'hpBar') { lastHp = {}; conc = []; S().ds = {}; }     // sonst sieht der Wechsel wie Schaden aus
    return true;
  };
  // Nur die Einstellungen. Journal, Beute, Kalender, Marker-Bilder, Zustaende und die Zugreihenfolge bleiben.
  const resetSettings = () => {
    const def = freshState();
    SETTINGS.forEach(([, k]) => setSetting(k, typeof def[k] === 'boolean' ? (def[k] ? 'an' : 'aus') : String(def[k])));
    clear();
  };
  const sendSettings = (pid) => sendJournal(pid, { cfg: SETTINGS.map((x) => ({ g: x[0], k: x[1], n: x[2], x: x[3], o: x[4], v: S()[x[1]] })) });
  const GROUPS = [...new Set(SETTINGS.map((x) => x[0]))];
  const showSettings = (group) => {
    const g = GROUPS.find((x) => x.toLowerCase() === String(group).toLowerCase());
    if (!g) {
      box(`<b>Einstellungen der Mod</b><br>${GROUPS.map((q) => `[${q}](!leiste einstellungen ${q})<br>${SETTINGS.filter((x) => x[0] === q).map((x) => `${esc(x[2])}: <b>${esc(settingText(x))}</b>`).join('<br>')}`).join('<br>')}<br><em>Ein Klick auf eine Gruppe zeigt die Erklärungen und Knöpfe zum Ändern.</em><br>[Alles auf Standard](!leiste standard)`);
      return;
    }
    box(`<b>Einstellungen: ${g}</b><br>${SETTINGS.filter((x) => x[0] === g).map((x) => {
      const ask = !x[4] ? (S()[x[1]] ? 'aus' : 'an') : Array.isArray(x[4][0]) ? `?{Auswahl|${x[4].map((o) => `${o[1]},${o[0]}`).join('|')}}` : `?{Neuer Wert von ${x[4][0]} bis ${x[4][1]}|${S()[x[1]]}}`;
      return `<b>${esc(x[2])}</b>: ${esc(settingText(x))} [${x[4] ? 'ändern' : S()[x[1]] ? 'ausschalten' : 'einschalten'}](!leiste stelle ${x[1]} ${ask})<br><em>${esc(x[3])}</em>`;
    }).join('<br>')}<br>[Zur Übersicht](!leiste einstellungen)`);
  };

  const onChat = (msg) => {
    if (msg.type !== 'api' || !/^!(leiste|interface)(\s|$)/i.test(msg.content)) return;
    const [, cmdRaw = '', a = '', b = ''] = msg.content.trim().split(/\s+/);
    const cmd = cmdRaw.toLowerCase();
    if (cmd === 'weiter') {
      if (mayAdvance(msg.playerid)) { next(); safeDraw(); }
      // Der Spieler darf nicht merken, dass ein Verdeckter dran ist. Die Spielleitung bekommt dafuer Bescheid.
      else if (mayAdvance(msg.playerid, true) && Date.now() - askedNext > 10000) {
        askedNext = Date.now();
        whisper('Ein Spieler möchte weiterschalten. Gerade ist aber eine Figur dran, die er nicht sieht.');
      }
      return;
    }
    if (cmd === 'verbinden') {
      const known = S().clients[msg.playerid];
      S().clients[msg.playerid] = true;
      if (/^\w{8,40}$/.test(b)) giveKey(msg.playerid, b);
      if (!known || a !== 'still') {
        sendTo(msg.playerid);
        syncOverlay(msg.playerid);
      }
      return;
    }
    if (cmd === 'trank') {
      if (!POTIONS[a]) {
        tell(msg.playerid, `Welcher Heiltrank? ${Object.keys(POTIONS).map((k) => `[${POTIONS[k].n}](!leiste trank ${k}${b ? ` ${b}` : ''})`).join(' ')}`);
        return;
      }
      targets(msg, b, `trank ${a}`).forEach((t) => {
        const note = drink(t, a);
        if (note && playerIsGM(msg.playerid)) whisper(note);
        else if (note) tell(msg.playerid, note);
      });
      safeDraw();
      return;
    }
    if (cmd === 'initiative') {
      const mode = MODES.includes(a) ? a : 'normal';
      const known = readOrder().map((e) => e.id);
      const toks = targets(msg, b, `initiative ${mode}`);
      const fresh = toks.filter((t) => playerIsGM(msg.playerid) || !known.includes(t.id));
      if (toks.length && !fresh.length) { tell(msg.playerid, 'Deine Figur steht schon in der Leiste. Ändern kann den Wert nur die Spielleitung.'); return; }
      roll(fresh, mode, msg.playerid);
      return;
    }
    if (cmd === 'initbonus') {
      const v = /^[+-]?\d{1,2}$/.test(b) ? Number(b) : null;
      const toks = targets(msg, a === 'auswahl' ? '' : a, 'extras');
      if (v === null || !toks.length) { tell(msg.playerid, 'Bitte eine ganze Zahl angeben, z. B. 3 oder -1.'); return; }
      toks.forEach((t) => { S().inits[roleKey(t)] = v; });
      const mode = msg.content.trim().split(/\s+/)[4];
      if (!mode) { whisper(`Initiativebonus ${v} gespeichert.`); return; }
      const known = readOrder().map((e) => e.id);
      roll(toks.filter((t) => playerIsGM(msg.playerid) || !known.includes(t.id)), MODES.includes(mode) ? mode : 'normal', msg.playerid);
      return;
    }
    if (cmd === 'j') { onJournal(msg, a, msg.content.trim().split(/\s+/).slice(3)); syncOverlay(); return; }
    if (cmd === 'notiz') {
      const x = msg.content.trim().replace(/^!\w+\s+notiz\s*/i, '');
      if (!x) { tell(msg.playerid, 'So geht es: <b>!leiste notiz Der Wirt lügt</b>'); return; }
      if (addEntry(msg, { k: playerIsGM(msg.playerid) ? 'sl' : 'gr', x })) tell(msg.playerid, 'Notiz gespeichert.');
      syncOverlay();
      return;
    }
    if (cmd === 'konz') { rollConc(msg.playerid, Number(a), b).catch((e) => fail('Konzentration', e)); return; }
    if (cmd === 'tod') { onDeath(msg.playerid, a, b); return; }
    if (cmd === 'akt') { toggleAct(msg.playerid, a, b); return; }
    if (cmd === 'datum') { tell(msg.playerid, calText()); return; }
    if (cmd === 'ping') { relayPing(msg.playerid, a, b); return; }
    if (cmd === 'pingersatz') { plainPing(msg.playerid, a); return; }
    if (cmd === 'spur') { relayTrail(msg.playerid, a, b); return; }
    if (cmd === 'trennen') { delete S().clients[msg.playerid]; delete sentSig[msg.playerid]; return; }
    if (!playerIsGM(msg.playerid)) return;
    switch (cmd) {
      case 'zurück':
      case 'zurueck': back(); break;
      case 'sortieren': saveOrder(sorted(readOrder(), false)); break;
      case 'start':
        saveOrder(sorted(readOrder(), false));
        S().acts = {};
        S().round = 1;
        S().roundPub = 1;
        S().pages = {};
        S().undo = [];
        S().call = false;
        S().pubTurn = '';
        if (readOrder().length) {
          const o = readOrder();
          skipDown(o, startKey(o), true);
          newTurn(o);
          announce(o);
        }
        break;
      case 'runde': {
        const m = /^([+-]?)(\d{1,4})$/.exec(a);
        if (!m) { whisper('So geht es: <b>!leiste runde 3</b>, <b>+1</b> oder <b>-1</b>.'); return; }
        const was = S().round;
        S().round = Math.max(1, m[1] ? was + Number(m[1] + m[2]) : Number(m[2]));
        // Die Spieler sehen denselben Sprung. Ein verdeckter Zug am Rundenanfang bleibt dabei verdeckt.
        Object.values(S().pages).forEach((p) => { p.r = Math.max(1, p.r + S().round - was); });
        break;
      }
      case 'zustand': {
        const m = /^(.+?)(?:\s+(\d{1,3}))?$/.exec(msg.content.trim().split(/\s+/).slice(2).join(' '));
        const name = m ? m[1].replace(/[^\p{L}\p{N} .-]/gu, '').trim().slice(0, 24) : '';
        const toks = (msg.selected || []).map((x) => getObj('graphic', x._id)).filter(Boolean);
        if (!name || !toks.length) { whisper('Bitte zuerst Tokens auswählen. Beispiel: <b>!leiste zustand Vergiftet 3</b>'); return; }
        toks.forEach((t) => { if (name === 'Konzentration') forgetLost(t.id); changeEffects(t.id, withFx(name, Number(m[2] || 0))); });
        askKind(toks);
        break;
      }
      case 'zustandweg': {
        if (a === 'alle') {
          forgetLost();
          const keys = Object.keys(S().effects).concat(S().undo.map((h) => h.key), Object.values(S().pages).map((p) => p.k));
          [...new Set(keys)].forEach((k) => changeEffects(k, () => []));
          break;
        }
        const name = msg.content.trim().split(/\s+/).slice(3).join(' ');
        a.split(',').forEach((k) => { if (name === 'Konzentration') forgetLost(k); changeEffects(k, withoutFx(name)); });
        break;
      }
      case 'zustaende': showEffects(); return;
      case 'verstaerkung': {
        const v = /^\d{1,3}$/.test(a) ? Number(a) : -1;
        const toks = (msg.selected || []).map((x) => getObj('graphic', x._id)).filter((t) => t && t.get('layer') === 'gmlayer');
        if (v < 0 || !toks.length) { whisper('Bitte Tokens auf der <b>SL-Ebene</b> auswählen und eine Runde angeben, z. B. <b>!leiste verstaerkung 3</b>.'); return; }
        if (v && v <= S().round) { whisper(`Es läuft schon Runde ${S().round}. Bitte eine spätere Runde angeben.`); return; }
        toks.forEach((t) => { if (v) S().reinf[t.id] = v; else delete S().reinf[t.id]; });
        whisper(v ? `${toks.length} Token erscheinen zu Beginn von Runde ${v}.` : 'Verstärkung ist nicht mehr geplant.');
        break;
      }
      case 'flaeche': area(msg); return;
      case 'flaechefix': fixArea(a, b, msg.content.trim().split(/\s+/)[4]); break;
      case 'kal': onCal(msg, a, msg.content.trim().split(/\s+/).slice(3)); break;
      case 'aktionen': S().useActs = !S().useActs; break;
      case 'extras': showExtras(); return;
      case 'hilfe':
      case 'einstellungen': showSettings(a); return;
      case 'cfg': sendSettings(msg.playerid); return;
      case 'reset':
      case 'standard':
        if (a !== 'ja') {
          box('<b>Einstellungen zurücksetzen?</b><br>Alle Einstellungen der Mod bekommen wieder ihren Standardwert, auch der TP-Balken (3).  Journal, Beute, Kalender, Marker und Zugreihenfolge bleiben.<br>[Ja, zurücksetzen](!leiste standard ja)');
          return;
        }
        resetSettings();
        safeDraw();
        whisper('Die Einstellungen der Mod stehen wieder auf Standard.');
        if (b === 'cfg') sendSettings(msg.playerid);
        return;
      case 'stelle': {
        const x = SETTINGS.find((q) => q[1] === a);
        if (!setSetting(a, b)) whisper(x ? `<b>${esc(x[2])}</b>: Dieser Wert passt nicht. ${esc(x[3])}` : 'Diese Einstellung gibt es nicht.');
        safeDraw();
        if (msg.content.trim().endsWith(' cfg')) sendSettings(msg.playerid);
        else if (x) showSettings(x[0]);
        return;
      }
      case 'verwalten': menuFight(); return;
      case 'markermenue': menuMarker(); return;
      case 'aufruf': callAll(msg); break;
      case 'leeren':
        if (a !== 'ja') return;
        saveOrder([]);
        S().call = false;
        S().round = 1;
        S().undo = [];
        break;
      case 'sicht': {
        const toks = (b ? [getObj('graphic', b)] : (msg.selected || []).map((x) => getObj('graphic', x._id))).filter((t) => t && isFoe(t));
        if (!['sl', 'alle'].includes(a) || !toks.length) { whisper('Bitte zuerst Tokens von NSC auswählen. Beispiel: <b>!leiste sicht alle</b> oder <b>!leiste sicht sl</b>'); return; }
        toks.forEach((t) => { S().fxSee[t.id] = a === 'alle'; });
        break;
      }
      case 'gegnerinfo': S().foeSecret = !S().foeSecret; break;
      case 'spielerpins': S().playerPins = !S().playerPins; break;
      case 'gemeinsam': S().shareInit = !S().shareInit; break;
      case 'schaden':
      case 'heilen': {
        const tok = getObj('graphic', a);
        const n = /^\d{1,4}$/.test(b) ? Number(b) : 0;
        if (!tok || !n) { whisper('Bitte eine Zahl angeben, z. B. 7.'); return; }
        if (changeHp(tok, cmd === 'heilen' ? n : -n) === null) { whisper(`<b>${label(tok)}</b> hat keinen TP-Balken. Der richtige Balken lässt sich unter „Extras“ einstellen.`); return; }
        break;
      }
      case 'zeige': {
        const tok = getObj('graphic', a);
        if (tok) sendPing(tok.get('left'), tok.get('top'), pageOf(tok), msg.playerid, true, msg.playerid);
        return;
      }
      case 'zustandfuer': {
        const name = msg.content.trim().split(/\s+/).slice(4).join(' ').replace(/[^\p{L}\p{N} .-]/gu, '').trim().slice(0, 24);
        if (!getObj('graphic', a) || !/^\d{1,3}$/.test(b) || !name) return;
        if (name === 'Konzentration') forgetLost(a);
        changeEffects(a, withFx(name, Number(b)));
        askKind([getObj('graphic', a)]);
        break;
      }
      case 'verletzt': S().hurt = !S().hurt; break;
      case 'besiegte': S().skip = !S().skip; break;
      case 'gruppen': S().group = !S().group; break;
      case 'ansage': S().soon = !S().soon; break;
      case 'tpbalken':
        if (!/^[123]$/.test(a)) { whisper('Bitte 1, 2 oder 3 angeben.'); return; }
        setSetting('hpBar', a);
        break;
      case 'timer': {
        const v = /^\d{1,4}$/.test(a) ? Number(a) : -1;
        if (v !== 0 && !(v >= 5 && v <= 3600)) { whisper('Bitte Sekunden zwischen 5 und 3600 angeben, 0 = aus.'); return; }
        S().turnTime = v;
        newTurn(readOrder(), true);
        break;
      }
      case 'liste': showList(); return;
      case 'ini': {
        const o = readOrder();
        const had = o.length > 0;
        const n = (msg.selected || []).filter((x) => x._type === 'graphic' && setValue(o, x._id, a)).length;
        if (!n) { whisper('Bitte Tokens auswählen und eine Zahl angeben, z. B. <b>!leiste ini 17</b>.'); return; }
        saveOrder(sorted(o, had));
        break;
      }
      case 'wert': {
        const o = readOrder();
        if (!a.split(',').filter((k) => setValue(o, k, b)).length) { whisper('Das ging nicht. Bitte eine Zahl angeben, z. B. 17, +2 oder -2.'); return; }
        saveOrder(sorted(o, true));
        break;
      }
      case 'eintrag': {
        const v = num(a);
        const name = msg.content.trim().split(/\s+/).slice(3).join(' ').slice(0, 40);
        if (v === null || !name) { whisper('So geht es: <b>!leiste eintrag 20 Hortaktion</b>'); return; }
        const o = readOrder();
        const had = o.length > 0;
        o.push({ id: '-1', pr: v, custom: name });
        saveOrder(sorted(o, had));
        break;
      }
      case 'weg': {
        const o = readOrder();
        const rest = o.filter((e) => !a.split(',').includes(keyOf(e)));
        if (rest.length === o.length) return;
        saveOrder(rest);
        // Nur wenn jemand anders drankommt. Sonst wuerde das Entfernen eines Verdeckten die Uhr der Spieler neu starten.
        if (!rest.length || keyOf(rest[0]) !== keyOf(o[0])) newTurn(rest);
        break;
      }
      case 'markerliste': showMarkers(); return;
      case 'bogen': sendFoes(msg.playerid, msg.content.trim().split(/\s+/).slice(2).filter((x) => x !== 'neu'), a === 'neu'); return;
      case 'bogenlink': {
        const chr = getObj('character', a);
        if (chr) tell(msg.playerid, `[${esc(chr.get('name'))}](http://journal.roll20.net/character/${chr.id})`);
        return;
      }
      case 'npcwurf': rollFoe(msg.playerid, a, b, msg.content.trim().split(/\s+/)[4], msg.content.trim().endsWith(' offen')).catch((e) => fail('Gegnerwurf', e)); return;
      case 'kamera': S().camera = !S().camera; break;
      case 'an': S().on = true; break;
      case 'aus': S().on = false; break;
      case 'neu': clear(); break;
      case 'marker': {
        if (a === 'aus') { S().marker = ''; S().markers = { spieler: '', npc: '' }; break; }
        if (/^\d+$/.test(a)) {
          const x = S().gallery[Number(a) - 1];
          if (!x) { showMarkers(); return; }
          useMarker(x.src, ROLES[b.toLowerCase()]);
          break;
        }
        const role = ROLES[a.toLowerCase()];
        const pics = (msg.selected || []).map((x) => getObj('graphic', x._id)).filter((o) => o && usable(o.get('imgsrc')));
        if (!pics.length) { whisper('Bitte zuerst Marker-Bilder auf der Karte auswählen. Sie müssen aus deiner eigenen Bibliothek kommen.'); return; }
        pics.forEach((o) => {
          const src = usable(o.get('imgsrc'));
          if (/^[12](\.\d+)?$/.test(b)) S().factors[src] = Number(b);
          if (!S().gallery.some((x) => x.src === src)) S().gallery.push({ src, name: String(o.get('name') || '').slice(0, 30) });
        });
        // Ohne Rolle wird nur gespeichert, wenn schon Marker nach Rolle eingestellt sind
        const byRole = S().markers.spieler || S().markers.npc;
        if (role || !byRole) useMarker(usable(pics[0].get('imgsrc')), role);
        whisper(`${role ? `Marker für ${role === 'npc' ? 'NPCs' : 'Spieler'} gesetzt.` : `${pics.length} Marker gespeichert.`} Die Bilder auf der Karte kannst du jetzt löschen, in der Bibliothek müssen sie bleiben.`);
        showMarkers();
        break;
      }
      case 'rolle': {
        const toks = (b ? [getObj('graphic', b)] : (msg.selected || []).map((x) => getObj('graphic', x._id))).filter(Boolean);
        const role = ROLES[a.toLowerCase()];
        if (!toks.length || (!role && a !== 'auto')) { whisper('Bitte Tokens auswählen. Beispiel: <b>!leiste rolle spieler</b>, <b>npc</b> oder <b>auto</b>.'); return; }
        toks.forEach((t) => { if (role) S().roles[roleKey(t)] = role; else delete S().roles[roleKey(t)]; });
        whisper(toks.map((t) => `<b>${esc(t.get('name') || 'Token')}</b>: ${markerRole(t) === 'npc' ? 'NPC' : 'Spieler'}${role ? '' : ' (automatisch)'}`).join('<br>'));
        break;
      }
      case 'drehen': S().spin = !S().spin; break;
      case 'markergroesse': {
        const v = parseFloat(a.replace(',', '.'));
        if (!(v >= 1 && v <= 4)) { whisper('Bitte einen Wert zwischen 1 und 4 angeben (1.5 = normal).'); return; }
        S().markerSize = v;
        break;
      }
      case 'effekt': S().effect = !S().effect; break;
      case 'ebene':
        if (!LAYERS.includes(a)) { whisper(`Mögliche Ebenen: ${LAYERS.join(', ')}`); return; }
        S().layer = a;
        break;
      case 'quelle': S().source = S().source === 'avatar' ? 'token' : 'avatar'; break;
      default: menu(); return;
    }
    safeDraw();
  };

  on('ready', () => {
    initState();
    tidy();
    clear();
    if (damaged) whisper(`Im Spielstand waren ${damaged} beschädigte Einträge bei Zuständen oder Speicherbelegen. Sie wurden entfernt oder zurückgesetzt, alles andere ist erhalten. Bitte sieh die Zustände kurz durch.`);
    try { closePins(); } catch (e) { log(`${NAME}: ${e.stack || e}`); }
    if (typeof IniLeiste !== 'undefined') whisper('<b>Achtung:</b> Das alte Skript IniLeiste läuft noch mit. Bitte lösche es unter Mod-Skripte, sonst passiert alles doppelt.');
    on('chat:message', (msg) => {
      try { onChat(msg); } catch (e) {
        log(`${NAME}: ${e.stack || e}`);
        whisper(`Fehler: ${esc(e.message || e)}`);
      }
    });
    on('change:campaign:turnorder', safeDraw);
    // Beim Umbenennen zaehlen der alte und der neue Name
    ['add:attribute', 'change:attribute', 'change:attribute:current', 'change:attribute:name', 'destroy:attribute'].forEach((x) => on(x, (at, was) => {
      if ([at.get('name'), was && was.name].some((n) => KIND_NAMES.includes(n))) delete sheets[at.get('_characterid')];
    }));
    // Nach jeder Aenderung am Bogen liest der naechste Wurf neu
    ['add:attribute', 'change:attribute', 'destroy:attribute'].forEach((x) => on(x, (at) => staleFoe(at.get('_characterid'))));
    ['change:character', 'destroy:character'].forEach((x) => on(x, (chr) => staleFoe(chr.id)));
    ['change:player:_displayname', 'change:character:name', 'change:character:controlledby', 'add:character', 'destroy:character'].forEach((x) => on(x, () => { chars.at = 0; }));
    on('change:player:_online', (pl) => {
      if (!pl.get('_online')) { delete S().clients[pl.id]; dropParts(pl.id); delete sentSig[pl.id]; delete waiting[pl.id]; }
    });
    setInterval(safeDraw, CFG.pollMs);   // faengt auch Aenderungen durch andere Mods ab
    safeDraw();
    log(`${NAME} 8.5 bereit. Menue im Chat: !leiste`);
    whisper('<b>Interface Update 8.5 läuft.</b> Menü: <b>!leiste</b>');
  });

  return { redraw: safeDraw, next };
})();
