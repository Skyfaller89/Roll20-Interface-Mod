/* Interface Update 6.3 (frueher IniLeiste) - Leiste, Journal und Pointer fuer Roll20
 * Chat: !leiste  (oeffnet das Menue, nur fuer den SL)
 */
/* global IniLeiste, on, state, Campaign, getObj, findObjs, createObj, sendChat, sendPing, playerIsGM, toBack, log, randomInteger, getSheetItem */
var InterfaceUpdate = InterfaceUpdate || (() => {
  'use strict';

  // ---------- Einstellungen, die du gefahrlos aendern kannst ----------
  const CFG = {
    size: 60,             // Portraetgroesse der Wartenden in Pixeln (70 = 1 Feld)
    activeFactor: 4 / 3,  // wer am Zug ist, ist 1/3 groesser
    gap: 6,               // Abstand zwischen den Portraets
    margin: 6,            // Innenabstand der Leiste
    wing: 84,             // Breite der Verzierung links und rechts
    textHeight: 28,       // Platz fuer den Initiativewert
    frames: 8,            // Animationsschritte
    frameMs: 60,          // Millisekunden pro Schritt
    ringMs: 120,          // so oft folgt der Marker dem Token (Millisekunden)
    ringStep: 2,          // Grad pro Schritt, wenn Standbilder sich drehen sollen (Menue)
    ringColors: { spieler: '#a8dcff', npc: '#ff2a2a' }, // einfacher Ring, solange kein Marker-Bild gewaehlt ist
    pollMs: 1000,         // so oft wird auf Aenderungen geprueft
    colorBar: '#151f22',     // Hintergrund der Leiste
    colorDeco: '#7d8c92',    // Eckornamente
    colorAlly: '#8fa3ab',    // Rahmen: von Spielern gesteuert
    colorFoe: '#c22a2a',     // Rahmen: Gegner und NSC
    colorOther: '#5f6f76',   // Rahmen: eigene Eintraege, z. B. Rundenzaehler
    tintFoe: '#e58a8a',      // Rottoenung der Gegnerbilder ('transparent' = keine)
    tintHurt: ['transparent', '#ff9a9a', '#ff5a5a', '#ff2a2a'],   // unverletzt, bis 1/2, bis 1/4, 0 TP
    tintDown: '#4a4a4a',     // besiegt
    colorActive: '#ffffff',
    colorText: '#ffffff',
    font: 'Contrail One'
  };
  // --------------------------------------------------------------------

  const NAME = 'Interface Update';
  const KEY = 'IniLeiste';       // Speicherplatz im Spiel, bleibt gleich, damit nichts verloren geht
  const FONT_SIZES = [8, 10, 12, 14, 16, 18, 20, 22, 26, 32, 40, 56, 72, 100, 200, 300];
  const LAYERS = ['foreground', 'objects'];
  const isJump = () => Campaign().get('_release') === 'jumpgate';

  let cards = {};        // key -> Karte auf dem Spielfeld
  let decor = [];        // Hintergrund
  let current = '';      // Signatur der zuletzt gezeichneten Leiste
  let layoutSig = '';
  let timer = null;
  const rings = {};      // Marker: 'pub' sehen alle, 'gm' liegt auf der SL-Ebene
  let lastHp = {};       // TP der Konzentrierten beim letzten Blick
  let followAt = null;   // Platz der Leiste, wenn sie dem Zug folgt
  let lastTurn = null;
  let gmRow = { sig: '', objs: [] };   // Zeile mit verdeckten Gegnern, nur auf der SL-Ebene
  let roundTxt = null;
  let timerTxt = null;
  let lastKeys = null;   // Reihenfolge beim letzten Blick, fuer den Rundenzaehler
  let goingBack = false;
  const warned = {};

  const S = () => state[KEY];
  const font = (px) => FONT_SIZES.reduce((a, b) => (Math.abs(b - px) < Math.abs(a - px) ? b : a));
  const esc = (t) => String(t).replace(/[&<>"'@{}[\]%|()]/g, (c) => `&#${c.charCodeAt(0)};`);
  const whisper = (html) => sendChat(NAME, `/w gm ${html}`, null, { noarchive: true });

  const freshState = () => ({ on: true, bar: true, clients: {}, keys: {}, effect: true, marker: '', markers: { spieler: '', npc: '' }, roles: {}, factors: {}, spin: false, gallery: [], follow: false, camera: false, gmRow: true, round: 1,
      hurt: true, skip: true, group: true, soon: true, hpBar: 3, turnTime: 0, turnAt: 0, turnAtPub: 0, pubTurn: '', always: true, foeSecret: true, shareInit: true, call: false, inits: {}, journal: { n: 0, rev: 0, list: [], books: {} }, playerPins: true, ds: {}, acts: {}, useActs: true, loot: { n: 0, r: 0, coins: {}, items: [], log: [] }, cal: { on: false }, effects: {}, undo: [], reinf: {}, markerSize: 1.5, scale: 1.6, layer: isJump() ? 'foreground' : 'objects', source: 'token', pos: {}, portraits: {}, objs: [] });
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
    ['journal', 'loot', 'cal', 'markers'].forEach((k) => { now[k] = fill(defaults[k], now[k]); });
    now.journal.list = now.journal.list.filter((e) => kind(e) === 'object');
    now.loot.items = now.loot.items.filter((e) => kind(e) === 'object');
    Object.keys(now.effects).forEach((k) => { if (!Array.isArray(now.effects[k])) delete now.effects[k]; });
    state[KEY] = Object.assign(now, { ver: 13 });
  };
  // Beim Start vergessen, was zu geloeschten Tokens gehoert
  const tidy = () => ['effects', 'ds', 'acts', 'reinf'].forEach((k) => Object.keys(S()[k]).forEach((id) => {
    if (!id.startsWith('c:') && !getObj('graphic', id)) delete S()[k][id];
  }));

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

  // Seite, auf der gekaempft wird: die der Spieler, sonst die des ersten sichtbaren Tokens
  const fightPage = (order) => {
    const pages = order.map((e) => (e.id && e.id !== '-1' ? getObj('graphic', e.id) : null))
      .filter((t) => t && t.get('layer') !== 'gmlayer').map(pageOf);
    const main = Campaign().get('playerpageid');
    return !pages.length || pages.includes(main) ? main : pages[0];
  };

  // Noch nicht im Spiel: Token auf der SL-Ebene oder auf einer anderen Seite (ausser die Gruppe ist aufgeteilt)
  const isHidden = (tok, page) => tok.get('layer') === 'gmlayer'
    || (pageOf(tok) !== page && !Campaign().get('playerspecificpages'));

  const isOpen = (e, page) => {
    if (!e.id || e.id === '-1') return true;
    const tok = getObj('graphic', e.id);
    return Boolean(tok) && !isHidden(tok, page);
  };

  // Wen sehen die Spieler am Zug? Ist ein Verdeckter dran, bleibt die letzte sichtbare Figur markiert.
  const publicEntry = (o) => {
    if (!o.length) return null;
    const page = fightPage(o);
    if (isOpen(o[0], page)) return o[0];
    const fits = (e) => isOpen(e, page) && !isDown(tokenOf(e));
    return o.find((e) => keyOf(e) === S().pubTurn && fits(e)) || o.find((e) => fits(e) && !atEnd(e)) || null;
  };

  // full = true liefert auch Verdecktes und darf nur an den SL gehen
  const readModel = (full) => {
    const order = readOrder();
    const seen = {};
    const list = [];
    const page = fightPage(order);
    const top = full ? order[0] : publicEntry(order);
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
        fx: secret ? [] : effectsOf(keyOf(e)).map((f) => ({ n: f.n, l: f.l })),
        ds: tok && S().ds[tok.id] ? { s: S().ds[tok.id].s, f: S().ds[tok.id].f, x: S().ds[tok.id].x || undefined } : undefined,
        re: Boolean(tok) && !secret && usedOf(tok.id).includes('r'),
        who: full && tok ? [{ i: tok.id, n: tok.get('name') || 'Token', h: hpText(tok), u: usedOf(tok.id) }] : undefined,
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
      if (tok && !src && !warned[nameKey(tok)]) {
        warned[nameKey(tok)] = true;
        whisper(`Kein nutzbares Bild für <b>${esc(tok.get('name') || 'Token')}</b> (kommt nicht aus deiner Bibliothek). Über <b>!leiste</b> &rarr; „Bild zuweisen“ kannst du eins festlegen.`);
      }
    });
    return { page, round: S().round, list: groupList(fixedOrder(list)) };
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

  // Rechteck mit abgeschraegten Ecken
  const plate = (pageid, cx, cy, w, h, cut, fill, stroke, sw) => poly(pageid, S().layer, cx, cy, w, h, [
    [cut, 0], [w - cut, 0], [w, cut], [w, h - cut], [w - cut, h], [cut, h], [0, h - cut], [0, cut], [cut, 0]
  ], fill, stroke, sw);

  // Eckornament aus einer durchgehenden Linie; dir 1 = links, -1 = rechts gespiegelt
  const bracket = (pageid, cx, cy, w, h, dir) => poly(pageid, S().layer, cx, cy, w, h, [
    [0, 0], [0.55, 0], [0.62, 0.14], [0.78, 0.17], [0.88, 0.32], [0.9, 0.55], [1, 0.72], [1, 1], [1, 0], [0, 0]
  ].map(([x, y]) => [(dir > 0 ? x : 1 - x) * w, y * h]), 'transparent', CFG.colorDeco, 2);

  const moveTo = (o, x, y) => { if (o) o.set(o.get('_type') === 'pathv2' ? { x, y } : { left: x, top: y }); };

  const SIDE = { ally: 'colorAlly', foe: 'colorFoe', other: 'colorOther' };
  const makeFrame = (pageid, m, p) => (m.active
    ? poly(pageid, S().layer, p.x, p.cy, p.cw, p.ch,       // Wimpel mit Spitze nach unten
      [[0, 0], [p.cw, 0], [p.cw, p.ch * 0.84], [p.cw / 2, p.ch], [0, p.ch * 0.84], [0, 0]],
      'transparent', CFG.colorActive, 5)
    : poly(pageid, S().layer, p.x, p.cy, p.cw, p.ch,
      [[0, 0], [p.cw, 0], [p.cw, p.ch], [0, p.ch], [0, 0]], 'transparent', CFG[SIDE[m.side]], 3));

  const tintOf = (m) => {
    if (m.down) return CFG.tintDown;
    if (S().hurt) return CFG.tintHurt[m.hurt];
    return m.side === 'foe' ? CFG.tintFoe : 'transparent';
  };
  const valueText = (m) => {
    if (m.count < 2) return m.value;
    return m.nth ? `${m.value} (${m.nth}/${m.count})` : `${m.value} ×${m.count}`;
  };
  const textColor = (m) => {
    if (m.down) return CFG.colorOther;
    return m.active ? CFG.colorActive : CFG.colorText;
  };

  // Zustaende als dunkler Streifen oben im Portraet
  const makeBadge = (pageid, layer, m, p) => {
    if (!m.fx.length) return null;
    const lines = m.fx.slice(0, 3).map((f) => `${f.n.slice(0, 11)}${f.l ? ` ${f.l}` : ''}`);
    if (m.fx.length > 3) lines[2] = `+${m.fx.length - 2} weitere`;
    const fs = font(p.s * 0.13);
    const h = lines.length * fs * 1.35 + 4;
    const dy = -p.s / 2 + h / 2;
    const bg = poly(pageid, layer, p.x, p.y + dy, p.s, h, [[0, 0], [p.s, 0], [p.s, h], [0, h], [0, 0]], CFG.colorBar, CFG.colorDeco, 1);
    const txt = remember(createObj('text', {
      pageid, layer, text: lines.join('\n'), font_family: CFG.font, color: CFG.colorText,
      font_size: fs, left: p.x, top: p.y + dy, width: p.s, height: h
    }));
    return { bg, txt, dy };
  };
  const dropBadge = (b) => { if (b) { forget(b.bg); forget(b.txt); } };

  const makeCard = (pageid, m, p) => {
    const card = { tint: tintOf(m), src: m.src, side: m.side, label: m.label, value: m.value, pos: Object.assign({}, p) };
    if (m.src) {
      card.img = remember(createObj('graphic', Object.assign(noFade(), {
        subtype: 'token', pageid, layer: S().layer, imgsrc: m.src, name: '',
        left: p.x, top: p.y, width: p.s, height: p.s,
        tint_color: tintOf(m)
      })));
    }
    if (!card.img) {
      card.lab = remember(createObj('text', {
        pageid, layer: S().layer, text: m.label, font_family: CFG.font, color: CFG.colorText,
        font_size: font(m.label.length > 2 ? p.s * 0.22 : p.s * 0.45), left: p.x, top: p.y, width: p.s, height: p.s * 0.5
      }));
    }
    card.txt = remember(createObj('text', {
      pageid, layer: S().layer, text: valueText(m), font_family: CFG.font,
      color: CFG.colorText, font_size: font(p.f), left: p.x, top: p.ty, width: p.s, height: p.f * 1.3
    }));
    return card;
  };

  const place = (c, p) => {
    c.pos = p;
    if (c.img) c.img.set({ left: p.x, top: p.y, width: p.s, height: p.s });
    if (c.lab) c.lab.set({ left: p.x, top: p.y });
    if (c.txt) c.txt.set({ left: p.x, top: p.ty });
    if (c.badge) {
      moveTo(c.badge.bg, p.x, p.y + c.badge.dy);
      moveTo(c.badge.txt, p.x, p.y + c.badge.dy);
    }
    moveTo(c.frame, p.fx === undefined ? p.x : p.fx, p.cy);
  };

  const dropCard = (c) => { dropBadge(c.badge); forget(c.frame); forget(c.img); forget(c.lab); forget(c.txt); };

  const stop = () => { if (timer) clearInterval(timer); timer = null; };

  // ---------- Marker um das Token am Zug ----------
  const isFilm = (src) => /\.(webm|mp4)(\?|$)/i.test(src);

  // ---- Spieler oder NPC? Entscheidet, welcher Marker erscheint.
  // 1. von Hand festgelegt  2. Charakterbogen ist als NPC markiert  3. von einem Spieler gesteuert
  const sheets = {};
  const npcSheet = (id) => {
    if (!sheets[id] || Date.now() - sheets[id].at > 30000) {      // die Suche durch alle Werte ist teuer
      const at = findObjs({ _type: 'attribute', _characterid: id }).find((x) => x.get('name') === 'npc');
      sheets[id] = { at: Date.now(), npc: Boolean(at) && /^(1|on|true)$/i.test(String(at.get('current')).trim()) };
    }
    return sheets[id].npc;
  };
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
  const dropRings = () => ['pub', 'gm'].forEach(dropRing);

  // hiddenToo nur fuer Dinge verwenden, die auf der SL-Ebene landen
  const activeToken = (hiddenToo) => {
    const o = readOrder();
    return tokenOf(hiddenToo ? o[0] : publicEntry(o));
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
    const open = show ? activeToken() : null;
    setRing('pub', open);
    setRing('gm', real && isHidden(real, fightPage(readOrder())) ? real : null);
  };

  const clear = () => {
    stop();
    dropRings();
    S().objs.forEach(([type, id]) => {
      const o = getObj(type, id);
      if (o) { try { o.remove(); } catch (e) { /* egal */ } }
    });
    S().objs = [];
    cards = {};
    decor = [];
    gmRow = { sig: '', objs: [] };
    roundTxt = null;
    timerTxt = null;
    current = '';
    layoutSig = '';
  };

  // Leiste ueber (oder unter) das Token am Zug setzen. Berechnet wird nur bei Zugwechsel, nicht bei jeder Bewegung.
  const followPos = (h, page) => {
    if (!S().follow) { followAt = null; return null; }
    const tok = activeToken();
    if (tok && (!followAt || followAt.id !== tok.id || followAt.h !== h)) {
      const half = markerWidth(tok) / 2;
      const above = tok.get('top') - half - h - 30;
      followAt = { id: tok.id, h, page, x: tok.get('left'), y: above > 5 ? above : tok.get('top') + half + 40 };
    }
    return followAt && followAt.page === page ? followAt : null;
  };

  // Bei Zugwechsel die Ansicht aller Spieler auf das Token am Zug schwenken
  const moveCamera = () => {
    const e = publicEntry(readOrder());
    const id = e ? keyOf(e) : '';
    if (id === lastTurn) return;
    const first = lastTurn === null;
    lastTurn = id;
    const tok = activeToken();
    if (first || !S().on || !S().camera || !tok) return;
    sendPing(tok.get('left'), tok.get('top'), tok.get('_pageid') || tok.get('pageid'), null, true);
  };

  const timeLeft = (at = S().turnAtPub) => (S().turnTime ? Math.max(0, S().turnTime * 1000 - (Date.now() - at)) : 0);
  const roundText = (model) => (model.list.length ? `Runde ${model.round}` : 'Kein Kampf');
  const clock = () => {
    const t = Math.ceil(timeLeft() / 1000);
    return t ? `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` : 'Zeit!';
  };
  const updateTimer = () => {
    if (!timerTxt || !S().turnTime) return;
    const t = clock();
    if (timerTxt.get('text') !== t) timerTxt.set({ text: t, color: timeLeft() <= 10000 ? CFG.tintHurt[2] : CFG.colorText });
  };

  const layout = (model) => {
    const pg = getObj('page', model.page);
    if (!pg) return null;
    const pageW = Number(pg.get('width')) * 70;
    const n = model.list.length;
    const hasActive = model.list.some((m) => m.active);
    const units = (CFG.margin + CFG.wing) * 2 + n * CFG.size + (n - 1) * CFG.gap
      + (hasActive ? CFG.size * (CFG.activeFactor - 1) + CFG.gap : 0);
    const k = Math.min(S().scale, (pageW * 0.96) / units);
    const w = units * k;
    const big = CFG.size * CFG.activeFactor * k;
    const tip = CFG.textHeight * 1.5 * k;
    const h = big + tip + CFG.margin * 2 * k;
    const pos = followPos(h, model.page) || S().pos[model.page];
    const cx = Math.min(Math.max(pos ? pos.x : pageW / 2, w / 2), pageW - w / 2);
    const top = pos ? pos.y : 10;
    let x = cx - w / 2 + (CFG.margin + CFG.wing) * k;
    const slots = model.list.map((m, i) => {
      const s = m.active ? big : CFG.size * k;
      const y0 = top + CFG.margin * k;
      if (m.active && i) x += (CFG.gap / 2) * k;
      const ch = m.active ? s + tip : s;
      const slot = {
        x: x + s / 2, y: y0 + s / 2, s, ty: y0 + s + (m.active ? tip * 0.4 : (CFG.textHeight / 2) * k), f: (m.active ? 28 : 22) * k,
        cy: y0 + ch / 2, cw: s + 2 * k, ch: ch + 2 * k
      };
      x += s + (m.active ? 1.5 : 1) * CFG.gap * k;
      return slot;
    });
    return { cx, cy: top + h / 2, w, h, k, slots, hasActive };
  };

  const draw = () => {
    const model = readModel();
    if (!S().on || !S().bar || (!model.list.length && !S().always)) {
      if (layoutSig) clear();
      return;
    }
    const L = layout(model);
    if (!L) return;
    model.list.forEach((m) => { delete m.ds; delete m.re; });
    const sig = JSON.stringify([model, L, S().layer, S().turnTime > 0, S().hurt]);
    if (sig === current) return;
    stop();

    const lsig = JSON.stringify([model.page, S().layer, L.cx, L.cy, L.w, L.h, L.hasActive, S().turnTime > 0]);
    const fresh = lsig !== layoutSig;
    if (fresh) {
      const samePage = layoutSig && JSON.parse(layoutSig)[0] === model.page && JSON.parse(layoutSig)[1] === S().layer;
      if (!samePage) clear();
      decor.forEach(forget);
      const bw = (CFG.wing - 8) * L.k;
      const bh = CFG.size * L.k;
      const by = L.cy - L.h / 2 + CFG.margin * L.k + bh / 2;
      const bx = L.w / 2 - (CFG.margin + CFG.wing / 2) * L.k;
      decor = [
        plate(model.page, L.cx, L.cy, L.w, L.h, 10 * L.k, CFG.colorBar, CFG.colorBar, 1),
        bracket(model.page, L.cx - bx, by, bw, bh, 1),
        bracket(model.page, L.cx + bx, by, bw, bh, -1)
      ];
      forget(roundTxt);
      roundTxt = remember(createObj('text', {
        pageid: model.page, layer: S().layer, text: roundText(model), font_family: CFG.font, color: CFG.colorText,
        font_size: font(22 * L.k), left: L.cx - bx, top: by + bh / 2 + 22 * L.k, width: bw, height: 28 * L.k
      }));
      forget(timerTxt);
      timerTxt = S().turnTime ? remember(createObj('text', {
        pageid: model.page, layer: S().layer, text: clock(), font_family: CFG.font, color: CFG.colorText,
        font_size: font(22 * L.k), left: L.cx + bx, top: by + bh / 2 + 22 * L.k, width: bw, height: 28 * L.k
      })) : null;
      layoutSig = lsig;
    }
    current = sig;
    if (roundTxt) roundTxt.set({ text: roundText(model) });

    const wanted = {};
    model.list.forEach((m) => { wanted[m.key] = true; });
    Object.keys(cards).forEach((k) => { if (!wanted[k]) { dropCard(cards[k]); delete cards[k]; } });

    let created = false;
    const moves = model.list.map((m, i) => {
      const to = L.slots[i];
      let c = cards[m.key];
      if (c && (c.src !== m.src || c.label !== m.label || c.side !== m.side)) { dropCard(c); c = null; }
      if (!c) {
        c = makeCard(model.page, m, Object.assign({}, to, { s: Math.max(4, to.s * 0.2) }));
        // Platzhalter wachsen nicht mit, daher gleich in Endgroesse setzen
        if (c.lab) c.lab.set({ font_size: font(m.label.length > 2 ? to.s * 0.22 : to.s * 0.45) });
        cards[m.key] = c;
        created = true;
      }
      const look = JSON.stringify([m.active, m.side, to.cw, to.ch]);
      if (c.look !== look) {
        forget(c.frame);
        c.frame = makeFrame(model.page, m, Object.assign({}, to, { x: c.pos.x }));
        c.look = look;
        created = true;
      }
      if (c.txt) c.txt.set({ text: valueText(m), font_size: font(m.count > 1 ? to.f * 0.8 : to.f), color: textColor(m) });
      if (c.lab) c.lab.set({ color: !m.down && m.hurt ? CFG.tintHurt[m.hurt] : textColor(m) });
      const tint = tintOf(m);
      if (c.img && c.tint !== tint) c.img.set({ tint_color: tint });
      c.tint = tint;
      const fxLook = JSON.stringify([m.fx, to.s]);
      if (c.fxLook !== fxLook) {
        dropBadge(c.badge);
        c.badge = makeBadge(model.page, S().layer, m, Object.assign({}, to, { x: c.pos.x }));
        c.fxLook = fxLook;
        if (c.badge) created = true;
      }
      const from = Object.assign({}, c.pos);
      // Wer vom Anfang ans Ende wandert, schrumpft links weg und waechst rechts neu
      const wrap = to.x - from.x > (CFG.size + CFG.gap) * L.k * 1.5;
      return { c, from, to, wrap };
    });

    // Einzige Stelle, an der die Reihenfolge zaehlt: Hintergrund ganz nach hinten.
    // Zur Sicherheit ein zweites Mal, falls Roll20 noch mit dem Anlegen beschaeftigt war.
    if (fresh || created) {
      const back = () => {
        try { if (decor[0] && getObj(decor[0].get('_type'), decor[0].id)) toBack(decor[0]); } catch (e) { log(`${NAME}: ${e}`); }
      };
      back();
      setTimeout(back, 500);
    }

    const lerp = (a, b, t) => a + (b - a) * t;
    let f = 0;
    timer = setInterval(() => {
      try {
      f += 1;
      const raw = Math.min(1, f / CFG.frames);
      const t = 1 - Math.pow(1 - raw, 3);
      moves.forEach(({ c, from, to, wrap }) => {
        if (raw === 1) { place(c, Object.assign({}, to)); return; }
        if (wrap) {
          const first = raw < 0.5;
          const p = first ? from : to;
          const q = first ? 1 - raw * 2 : raw * 2 - 1;
          place(c, Object.assign({}, p, { s: Math.max(4, p.s * q), fx: to.x, cy: to.cy }));
          return;
        }
        if (from.x === to.x && from.y === to.y && from.s === to.s && from.ty === to.ty) return;
        place(c, { x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t), s: lerp(from.s, to.s, t), ty: lerp(from.ty, to.ty, t), f: to.f, cy: to.cy });
      });
      if (raw === 1) stop();
      } catch (e) { stop(); log(`${NAME}: ${e.stack || e}`); }
    }, CFG.frameMs);
  };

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
  let chars = { at: 0, names: new Set() };
  const address = (pl) => {
    const name = plainName(pl.get('_displayname'));
    const twins = findObjs({ _type: 'player' }).filter((x) => x.id !== pl.id && plainName(x.get('_displayname')) === name);
    if (playerIsGM(pl.id)) {
      if (Date.now() - chars.at > 10000) chars = { at: Date.now(), names: new Set(findObjs({ _type: 'character' }).map((x) => plainName(x.get('name')))) };
      return !name || twins.length || chars.names.has(name) ? 'gm' : quoted(pl);
    }
    if (twins.length && !warned[`zwilling:${name}`]) {
      warned[`zwilling:${name}`] = true;
      whisper(`Zwei Personen heißen <b>${esc(pl.get('_displayname'))}</b>. Bitte gebt euch verschiedene Namen, sonst landen Nachrichten beim Falschen.`);
    }
    return quoted(pl);
  };
  const tell = (pid, html) => {
    const pl = onlinePlayer(pid);
    if (pl) sendChat(NAME, `/w ${address(pl)} ${html}`, null, { noarchive: true });
  };
  // Nachrichten an das Browser-Skript tragen einen Schluessel, den nur dieser Spieler kennt. So kann sie niemand faelschen.
  const sealOf = (pid) => {
    if (!S().keys[pid]) S().keys[pid] = Array.from({ length: 16 }, () => (randomInteger(36) - 1).toString(36)).join('');
    return S().keys[pid];
  };
  const ini = (pid, text) => tell(pid, `${text}K${sealOf(pid)}:`);

  // Spieler bekommen Verdecktes und TP-Zahlen gar nicht erst geschickt
  const overlayList = (gm) => (S().on ? readModel(gm).list.map((m) => ({
    key: m.key, id: gm ? m.id : '', active: m.active, side: m.side, value: m.value, label: gm ? m.gmLabel || m.label : m.label,
    hidden: m.hidden || undefined, hurt: m.hurt, down: m.down, ds: m.ds, re: m.re || undefined, fx: m.fx, count: m.count, nth: m.nth, reinf: m.reinf || undefined, who: m.who,
    src: S().source === 'avatar' ? m.src || m.raw : m.raw || m.src, alt: m.src
  })) : []);

  // Farbe, die sich der Spieler in Roll20 gegeben hat, fuer seinen Pointer
  const colorOf = (pid) => {
    const pl = getObj('player', pid);
    const c = pl ? String(pl.get('color')) : '';
    return /^#[0-9a-f]{6}$/i.test(c) ? c : undefined;
  };

  // Aenderungen an Gegnern duerfen bei den Spielern nicht einmal eine leere Nachricht ausloesen
  const forSig = (gm) => {
    const ok = (id) => gm || (getObj('graphic', id) && !isSecret(getObj('graphic', id)));
    return [Object.keys(S().acts).filter(ok).map((k) => k + S().acts[k]), conc.filter((c) => ok(c.id)).map((c) => c.i + c.id + c.dc), Object.keys(S().ds).filter(ok).map((k) => [k, S().ds[k]])];
  };
  const overlaySig = (gm) => JSON.stringify([journalRev(gm), forSig(gm), S().useActs, calFor(gm), S().playerPins, Object.keys(S().clients).map(colorOf), S().on, S().round, S().hurt, S().soon, S().turnTime, S().call,
    S().turnTime ? (gm ? S().turnAt : S().turnAtPub) : 0, !gm && readOrder().slice(0, 1).map(keyOf), overlayList(gm)]);

  const sendTo = (pid) => {
    const pl = onlinePlayer(pid);
    if (!pl) return;
    const gm = playerIsGM(pid);
    const data = JSON.stringify({ t: Date.now(), next: mayAdvance(pid), gm, color: colorOf(pid), jrev: journalRev(gm), jpin: gm || S().playerPins || undefined, off: !S().on || undefined, round: S().round, wounds: S().hurt,
      time: S().turnTime ? { total: S().turnTime * 1000, left: timeLeft(gm ? S().turnAt : S().turnAtPub) } : undefined,
      acts: actsFor(pid), ask: asksFor(pid), cal: calFor(gm), you: gm ? '' : roleOf(pid), roll: (!gm && S().call && missing(pid).length > 0) || undefined, list: overlayList(gm) });
    ini(pid, `INILEISTE1:${toHex(data)}:`);
  };

  const syncOverlay = (known) => {
    const ids = Object.keys(S().clients);
    if (!ids.length) { sentSig = {}; return; }
    [true, false].forEach((gm) => {
      const mine = ids.filter((pid) => playerIsGM(pid) === gm);
      if (!mine.length) return;
      const sig = overlaySig(gm);
      if (sig === sentSig[gm]) return;
      sentSig[gm] = sig;
      mine.filter((pid) => pid !== known).forEach(sendTo);
    });
  };

  // Verdeckte Gegner als eigene Zeile unter der Leiste. Alles liegt auf der SL-Ebene, Spieler bekommen es nie zu sehen.
  const drawGmRow = () => {
    const full = readModel(true);
    const list = full.list.filter((m) => m.hidden);
    list.forEach((m) => { delete m.re; m.who = undefined; });
    const pg = getObj('page', full.page);
    if (!S().on || !S().bar || !S().gmRow || !list.length || !pg) {
      gmRow.objs.forEach(forget);
      gmRow = { sig: '', objs: [] };
      return;
    }
    const open = readModel();
    const L = open.list.length || S().always ? layout(open) : null;
    const pageW = Number(pg.get('width')) * 70;
    const n = list.length;
    const units = CFG.margin * 2 + n * CFG.size + (n - 1) * CFG.gap;
    const k = Math.min(L ? L.k : S().scale, (pageW * 0.96) / units);
    const w = Math.max(units * k, 150 * k);
    const title = 24 * k;
    const h = title + (CFG.margin * 2 + CFG.size + CFG.textHeight) * k;
    const cx = Math.min(Math.max(L ? L.cx : pageW / 2, w / 2), pageW - w / 2);
    const top = L ? L.cy + L.h / 2 + 10 * k : 10;
    const sig = JSON.stringify([full.page, list, k, cx, top, S().hurt]);
    if (sig === gmRow.sig) return;
    gmRow.objs.forEach(forget);
    const layer = 'gmlayer';
    const page = full.page;
    const s = CFG.size * k;
    const text = (t, x, y, px, color) => remember(createObj('text', {
      pageid: page, layer, text: t, font_family: CFG.font, color, font_size: font(px), left: x, top: y, width: s, height: px * 1.3
    }));
    const box = (x, y, bw, bh, fill, stroke, sw) => poly(page, layer, x, y, bw, bh,
      [[0, 0], [bw, 0], [bw, bh], [0, bh], [0, 0]], fill, stroke, sw);
    const bg = box(cx, top + h / 2, w, h, CFG.colorBar, CFG.colorDeco, 2);
    const objs = [bg, text('Verdeckt (nur SL)', cx, top + title * 0.6, 16 * k, CFG.colorDeco)];
    let x = cx - (n * CFG.size + (n - 1) * CFG.gap) * k / 2 + s / 2;
    const y = top + title + CFG.margin * k + s / 2;
    list.forEach((m) => {
      const img = m.src ? remember(createObj('graphic', {
        subtype: 'token', pageid: page, layer, imgsrc: m.src, name: '', left: x, top: y, width: s, height: s,
        tint_color: tintOf(m)
      })) : null;
      objs.push(img || text(m.gmLabel, x, y, s * 0.45, CFG.colorText));
      objs.push(box(x, y, s + 2 * k, s + 2 * k, 'transparent', m.active ? CFG.colorActive : CFG[SIDE[m.side]], m.active ? 6 : 3));
      const badge = makeBadge(page, layer, m, { x, y, s });
      if (badge) objs.push(badge.bg, badge.txt);
      objs.push(text(m.reinf ? `${m.value} (R${m.reinf})` : valueText(m), x, y + s / 2 + (CFG.textHeight / 2) * k, 22 * k, CFG.colorText));
      x += s + CFG.gap * k;
    });
    const sink = () => { try { if (bg && getObj(bg.get('_type'), bg.id)) toBack(bg); } catch (e) { log(`${NAME}: ${e}`); } };
    sink();
    setTimeout(sink, 500);
    gmRow = { sig, objs: objs.filter(Boolean) };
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

  // Am Ende des eigenen Zugs laeuft jeder Zustand um eine Runde ab
  const tickEffects = (key) => {
    const done = { key, names: [], gone: [] };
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
    const list = effectsOf(key).map((f) => (h.names.includes(f.n) && f.l ? { n: f.n, l: f.l + 1 } : f));
    h.gone.forEach((n) => { if (!list.some((f) => f.n === n)) list.push({ n, l: 1 }); });
    putEffects(key, list);
  };

  // Naechste sichtbare Figur aus Sicht der Spieler. Besiegte und Rundenzaehler zaehlen nicht.
  const nextUp = (o) => {
    const pub = publicEntry(o);
    if (!pub) return null;
    const page = fightPage(o);
    const i = o.indexOf(pub);
    return o.slice(i + 1).concat(o.slice(0, i)).find((e) => !atEnd(e) && isOpen(e, page) && !(S().skip && isDown(tokenOf(e)))) || null;
  };

  const announce = (o) => {
    // Bei verdeckten Gegnern keine Ansage, sonst waere ihr Zug zu bemerken
    if (!S().on || !S().soon || !o.length || !isOpen(o[0], fightPage(o))) return;
    const tok = tokenOf(nextUp(o));
    if (!tok) return;
    controllers(tok).filter((pid) => pid === 'all' || !playerIsGM(pid))
      .forEach((pid) => tell(pid, `<b>${esc(tok.get('name') || 'Deine Figur')}</b> ist als Nächstes dran.`));
  };

  // Fuer das Browser-Skript: ist dieser Spieler jetzt oder als Naechstes dran?
  const roleOf = (pid) => {
    const o = readOrder();
    const mine = (e) => {
      const tok = tokenOf(e);
      return Boolean(tok) && controllers(tok).includes(pid);
    };
    if (!S().soon) return '';
    if (mine(publicEntry(o))) return 'now';
    return mine(nextUp(o)) ? 'next' : '';
  };

  const newTurn = (o) => {
    S().turnAt = Date.now();
    if (!o.length || isOpen(o[0], fightPage(o))) {
      S().turnAtPub = S().turnAt;
      S().pubTurn = o.length ? keyOf(o[0]) : '';
    } else if (!S().turnAtPub) S().turnAtPub = S().turnAt;
  };

  const oneStep = (from, to, start, fwd) => {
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
    if (!cur.length) { S().round = 1; S().pubTurn = ''; S().acts = {}; return; }
    if ((prev ? prev[0] !== cur[0] : !S().turnAt) || (S().pubTurn !== cur[0] && isOpen(o[0], fightPage(o)))) newTurn(o);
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

  // ---------- Trefferpunkte und Konzentration ----------
  const label = (tok) => esc(tok.get('name') || 'Token');
  const owners = (tok) => controllers(tok).filter((pid) => pid !== 'all' && !playerIsGM(pid));
  const isSecret = (tok) => !controllers(tok).length || isHidden(tok, fightPage(readOrder()));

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
  const loseConc = (id) => {
    putEffects(id, effectsOf(id).filter((f) => f.n !== 'Konzentration'));
    conc = conc.filter((c) => c.id !== id);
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
        loseConc(k);
        delete now[k];
        text = `<b>${label(tok)}</b> ist bei 0 TP: Die Konzentration endet.`;
      } else {
        concNo += 1;
        conc.push({ i: concNo, id: k, dc: concDc(old - v), b: fromBlast });
        text += concButtons(concNo);
      }
      whisper(text);
      if (!isSecret(tok)) owners(tok).forEach((pid) => tell(pid, text));
    });
    lastHp = now;
  };

  const rollConc = async (pid, i, how) => {
    const c = conc.find((x) => x.i === i);
    const tok = c && getObj('graphic', c.id);
    if (!tok) { tell(pid, 'Dieser Rettungswurf ist schon erledigt.'); return; }
    if (!playerIsGM(pid) && !controllers(tok).includes(pid)) return;
    conc = conc.filter((x) => x !== c);           // sofort, damit ein Doppelklick nicht zweimal wuerfelt
    let ok = how === 'geschafft';
    let text = '';
    if (!ok && how !== 'verloren') {
      const res = await rollSave(tok, 'con', how);
      ok = res.sum >= c.dc;
      text = ` (${res.text} = <b>${res.sum}</b> gegen SG ${c.dc})`;
    }
    if (!ok) loseConc(tok.id);
    report(tok, `<b>${label(tok)}</b> ${ok ? 'hält die Konzentration' : 'verliert die Konzentration'}${text}.`);
    safeDraw();
  };

  // Ergebnisse sehen alle, bei Gegnern und Verdeckten nur die Spielleitung
  const report = (tok, html) => {
    if (isSecret(tok)) whisper(html);
    else sendChat(NAME, html, null, { noarchive: true });
  };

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
    const names = npcSheet(id) ? [`npc_${ab}_save`, `${long}_mod`, `${long}_save_bonus`] : [`${long}_save_bonus`, `${long}_mod`];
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
  const deathDue = (tok) => {
    const d = S().ds[tok.id];
    if (!d || d.x) return false;
    if (!inFight(tok.id)) return true;
    const act = activeToken();
    return Boolean(act) && act.id === tok.id && d.r !== S().turnAtPub;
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
        const act = activeToken();
        S().ds[id] = { s: 0, f: 0, x: '', r: act && act.id === id ? S().turnAtPub : 0 };   // im laufenden Zug noch kein Wurf
        report(tok, `<b>${label(tok)}</b> ist bei 0 TP. ${inFight(id) ? 'Ab dem nächsten eigenen Zug stehen' : 'Jetzt stehen'} Todesrettungswürfe an.`);
      }
      // Wer kein Browser-Skript hat, bekommt den Knopf im Chat
      const key = `${id}|${inFight(id) ? S().turnAtPub : S().ds[id].s + S().ds[id].f}`;
      if (!deathDue(tok) || askedDeath[id] === key || isSecret(tok)) return;
      askedDeath[id] = key;
      owners(tok).filter((pid) => !S().clients[pid]).forEach((pid) => tell(pid, `<b>${label(tok)}</b>: [Todesrettungswurf würfeln](!leiste tod ${id} wurf)`));
    });
  };
  const onDeath = (pid, id, what) => {
    const tok = getObj('graphic', id);
    const d = tok && S().ds[id];
    const gm = playerIsGM(pid);
    if (!d) { tell(pid, 'Für diese Figur steht kein Todesrettungswurf an.'); return; }
    if (what === 'wurf') {
      if (!gm && !controllers(tok).includes(pid)) return;
      if (d.x || (!gm && !deathDue(tok))) { tell(pid, 'Gerade steht kein Todesrettungswurf an.'); return; }
      const w = randomInteger(20);
      d.r = S().turnAtPub;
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
    if (!playerIsGM(pid) && (!controllers(tok).includes(pid) || isHidden(tok, fightPage(readOrder())))) return;
    const u = usedOf(id);
    const to = u.includes(a) ? u.replace(a, '') : u + a;
    if (to) S().acts[id] = to;
    else delete S().acts[id];
    safeDraw();
  };
  // Die Spielleitung sieht die Figur am Zug, ein Spieler immer die eigene
  const actsFor = (pid) => {
    const o = readOrder();
    if (!S().useActs || !o.length) return undefined;
    const pack1 = (tok, on) => ({ i: tok.id, n: tok.get('name') || 'Deine Figur', u: usedOf(tok.id), on });
    if (playerIsGM(pid)) {
      const tok = tokenOf(o[0]);
      return tok ? pack1(tok, true) : undefined;
    }
    const page = fightPage(o);
    const mine = o.map(tokenOf).filter((t) => t && controllers(t).includes(pid) && !isHidden(t, page));
    const act = tokenOf(publicEntry(o));
    const tok = mine.find((t) => act && t.id === act.id) || mine[0];
    return tok ? pack1(tok, Boolean(act) && act.id === tok.id) : undefined;
  };

  // Offene Wuerfe fuer das Browser-Skript: der Spieler bekommt seine, die Spielleitung alle, um die sich sonst niemand kuemmert
  const asksFor = (pid) => {
    const gm = playerIsGM(pid);
    const mine = (tok) => {
      if (!gm) return controllers(tok).includes(pid) && !isHidden(tok, fightPage(readOrder()));
      return !owners(tok).some((x) => onlinePlayer(x)) || isSecret(tok);
    };
    const out = [];
    conc.forEach((c) => {
      const tok = getObj('graphic', c.id);
      if (tok && mine(tok)) out.push({ k: 'konz', i: c.i, n: tok.get('name') || 'Token', dc: c.dc });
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
  let blasts = [];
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
        const row = { id, res, ok, f, done: hurt(tok, Math.floor(hit.sum * f)) };
        b.rows.push(row);
        if (res && !isSecret(tok)) owners(tok).forEach((pid) => tell(pid, `<b>${label(tok)}</b>: Rettungswurf ${SAVES[ab][1]} ${res.text} = <b>${res.sum}</b>, ${ok ? 'geschafft' : 'misslungen'}. <b>${Math.floor(hit.sum * f)} Schaden</b>.`));
      });
      safeDraw();
      fromBlast = 0;
      blasts = blasts.concat(b).slice(-5);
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
      tok.set({ [`${bar}_value`]: to });
      row.done = was - to;
      row.f = f;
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
    if (isSecret(tok)) whisper(html);
    else sendChat(NAME, html, null, { noarchive: true });
    return to === null ? `<b>${label(tok)}</b> hat keinen TP-Balken. Bitte die ${sum} TP selbst eintragen.` : '';
  };

  // ---------- Eigene Figuren eines Spielers ----------
  const ownTokens = (pid) => findObjs({ _type: 'graphic', _pageid: fightPage(readOrder()) })
    .filter((t) => t.get('layer') === 'objects' && t.get('represents') && controllers(t).includes(pid));
  const missing = (pid) => {
    const known = readOrder().map((e) => e.id);
    return ownTokens(pid).filter((t) => !known.includes(t.id));
  };

  // Welche Tokens sind gemeint? Angegeben, ausgewaehlt oder die einzige eigene Figur
  const targets = (msg, id, again) => {
    const pid = msg.playerid;
    const gm = playerIsGM(pid);
    const mine = (t) => t && (gm || (controllers(t).some((x) => x === pid || x === 'all') && t.get('layer') === 'objects'));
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
  const readSheet = async (id, name) => {
    try {
      if (typeof getSheetItem === 'function') {
        let late = null;
        const stopAt = new Promise((done) => { late = setTimeout(done, 4000); });       // manche Boegen antworten nie
        try { return await Promise.race([getSheetItem(id, name), stopAt]); } finally { clearTimeout(late); }
      }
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
    if (!done.length) return;
    const o = readOrder();
    const had = o.length > 0;
    done.forEach(({ tok, res }) => {
      setValue(o, tok.id, String(Math.abs(res.pr)));
      o.find((e) => e.id === tok.id).pr = res.pr;
    });
    saveOrder(sorted(o, had));
    const line = ({ tok, res }) => `<b>${label(tok)}</b>: Initiative <b>${res.pr}</b> (${res.text})`;
    const open = done.filter((x) => !isSecret(x.tok));
    const secret = done.filter((x) => isSecret(x.tok));
    if (open.length) sendChat(NAME, open.map(line).join('<br>'), null, { noarchive: true });
    if (secret.length) whisper(secret.map(line).join('<br>'));
    safeDraw();
  };
  const roll = (toks, mode, pid) => {
    if (toks.length) rollInitiative(toks, mode, pid).catch((e) => { log(`${NAME}: ${e.stack || e}`); whisper(`Fehler beim Würfeln: ${esc(e.message || e)}`); });
  };
  const MODES = ['normal', 'vorteil', 'nachteil'];
  const MODE_ASK = '?{Wurf|Normal,normal|Vorteil,vorteil|Nachteil,nachteil}';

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

  const makeButtons = (pid) => {
    const want = { 'Leiste-Heiltrank': `!leiste trank ${POTION_ASK}`, 'Leiste-Initiative': `!leiste initiative ${MODE_ASK}` };
    Object.keys(want).forEach((name) => {
      const old = findObjs({ _type: 'macro', name })[0];
      if (old) old.set({ action: want[name], visibleto: 'all', istokenaction: true });
      else createObj('macro', { playerid: pid, _playerid: pid, name, action: want[name], visibleto: 'all', istokenaction: true });
    });
    whisper('Fertig. Wer ein Token auswählt, sieht jetzt oben die Knöpfe <b>Leiste-Heiltrank</b> und <b>Leiste-Initiative</b>.');
  };

  const failed = {};
  const fail = (name, e) => {
    const text = String((e && e.stack) || e);
    const old = failed[name];
    if (old && old.text === text && Date.now() - old.at < 60000) return;       // denselben Fehler nicht jede Sekunde melden
    failed[name] = { text, at: Date.now() };
    log(`${NAME} (${name}): ${text}`);
  };
  const STEPS = [['Runde', trackRound], ['Konzentration', checkConcentration], ['Todesrettung', checkDeaths], ['Verstärkung', bringReinforcements], ['Kamera', moveCamera],
    ['Leiste', () => draw()], ['Verdeckte', () => drawGmRow()], ['Marker', () => updateRing()], ['Timer', () => updateTimer()], ['Browser', () => syncOverlay()]];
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
    `[Zustände und Verletzungen der Gegner sehen: ${S().foeSecret ? 'nur SL' : 'alle'}](!leiste gegnerinfo)<br>`,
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

  const mayAdvance = (pid) => {
    if (playerIsGM(pid)) return true;
    const e = readOrder()[0];
    const tok = e && e.id !== '-1' ? getObj('graphic', e.id) : null;
    if (!tok) return false;
    const ctl = controllers(tok);
    return ctl.includes(pid) || ctl.includes('all');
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
    '[Kampf verwalten](!leiste verwalten) [Marker](!leiste markermenue) [Leiste](!leiste leistenmenue) [Extras](!leiste extras)<br>',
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

  const menuBar = () => box([
    `<b>Leiste</b> (Größe ${S().scale}, Ebene ${S().layer})<br>`,
    '[Knöpfe für Spieler ohne Browser-Skript anlegen](!leiste knoepfe)<br>',
    `[Auch ohne Kampf zeigen: ${yes(S().always)}](!leiste immer)<br>`,
    `[Folgt dem Zug: ${S().follow ? 'ja' : 'nein'}](!leiste folgen) `,
    `[Kamera schwenkt mit: ${S().camera ? 'ja' : 'nein'}](!leiste kamera)<br>`,
    '[Größe](!leiste groesse ?{Größe|1.6}) ',
    '[Zum gewählten Token](!leiste hier) ',
    '[Oben Mitte](!leiste oben) ',
    '[Bild zuweisen](!leiste bild &#64;{target|Kreatur|token_id} &#64;{target|Bildquelle|token_id}) ',
    `[Bilder: ${S().source === 'avatar' ? 'Avatar' : 'Token'}](!leiste quelle)<br>`,
    `[Verdeckte Gegner für SL: ${S().gmRow ? 'ja' : 'nein'}](!leiste verdeckt) `,
    `[Leiste auf der Karte ${S().bar ? 'aus' : 'an'}](!leiste karte) `,
    `[Alles ${S().on ? 'ausschalten' : 'einschalten'}](!leiste ${S().on ? 'aus' : 'an'}) `,
    '[Neu zeichnen](!leiste neu) ',
    '[Ebene](!leiste ebene ?{Ebene|foreground|objects})'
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
  const journalRev = (gm) => J().list.reduce((a, e) => (gm || e.k === 'gr' ? Math.max(a, e.r) : a), gm ? S().loot.g || S().loot.r : S().loot.r);
  const titleOf = (e) => e.h || String(e.x).replace(/[#*{}[\]|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40) || 'Notiz';
  const readers = {};       // wer das Journal gerade geladen hat
  const locks = {};         // Eintrag -> wer ihn gerade bearbeitet
  const parts = {};         // unvollstaendig empfangene Texte
  const LOCK_MS = 300000;
  const MAX_ENTRIES = 1500;      // Schutz fuer den Spielspeicher von Roll20
  const MAX_TEXT = 2000000;
  let bookTimer = null;

  const pack = (o) => encodeURIComponent(JSON.stringify(o)).replace(/[!'()*~]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  let packNo = 0;
  const sendJournal = (pid, o) => {
    const data = pack(o).match(/.{1,6000}/g);
    packNo += 1;
    data.forEach((x, i) => ini(pid, `INIJRN1:${packNo}:${i + 1}:${data.length}:${x}:`));
  };
  const lockInfo = (e) => {
    const l = locks[e.i];
    return l && Date.now() - l.t < LOCK_MS ? { pid: l.pid, n: l.n } : null;
  };
  const forClient = (e, pid) => {
    const l = lockInfo(e);
    return { i: e.i, k: e.k, d: e.d, t: e.t, u: e.u, a: e.a, b: e.b, m: e.m, h: e.h, x: e.x, q: e.q, gm: e.gm, s: playerIsGM(pid) ? e.s : undefined, pin: Boolean(e.pin), own: e.p === pid || playerIsGM(pid), lock: l && l.pid !== pid ? l.n : undefined };
  };
  const shareEntry = (e, gone) => Object.keys(readers).forEach((pid) => {
    if (!onlinePlayer(pid) || !S().clients[pid]) { delete readers[pid]; return; }
    if (mayRead(pid, e.k)) sendJournal(pid, gone ? { del: e.i } : { set: [forClient(e, pid)] });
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
  const setPin = (e, at, msg) => {
    if (!playerIsGM(msg.playerid) && !S().playerPins) return 'Markierungen setzt in diesem Spiel nur die Spielleitung.';
    let to = null;
    if (at === 'token') {
      const tok = (msg.selected || []).map((x) => getObj('graphic', x._id)).filter(Boolean)[0];
      if (tok && (playerIsGM(msg.playerid) || controllers(tok).includes(msg.playerid))) to = { page: pageOf(tok), x: tok.get('left'), y: tok.get('top') };
      if (!to) return 'Der Eintrag ist gespeichert, aber ohne Markierung: Bitte ein Token auswählen und beim Eintrag auf „Markierung setzen“ klicken.';
    } else {
      const pg = at && getObj('page', String(at.page));
      if (!pg || !Number.isFinite(at.x) || !Number.isFinite(at.y)) return 'Die Stelle für die Markierung war nicht lesbar.';
      to = { page: pg.id, x: Math.round(Math.min(Math.max(at.x, 0), pg.get('width') * 70)), y: Math.round(Math.min(Math.max(at.y, 0), pg.get('height') * 70)) };
    }
    dropPin(e);
    const book = bookOf(e.k);
    let pin = null;
    try {
      pin = createObj('pin', Object.assign({
        pageid: to.page, x: to.x, y: to.y, visibleTo: e.k === 'gr' ? 'all' : '', tooltipVisibleTo: 'all', tooltipTitleVisibleTo: 'all', notesVisibleTo: 'all', nameplateVisibleTo: 'all',
        customizationType: 'icon', icon: e.q ? 'base-exclamation' : e.k === 'gr' ? 'base-scrollOpen' : 'base-lock', bgColor: colorOf(e.p) || '#242424', shape: 'teardrop', scale: 1,
        link: book ? book.id : '', linkType: book ? 'handout' : '', subLinkType: e.k === 'gr' ? 'headerPlayer' : 'headerGM', notesDesynced: true
      }, pinLook(e)));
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
    J().n += 1;
    const e = {
      i: J().n, k, d: last && now - last.t < 21600000 ? last.d : today, t: now, a: String((pl && pl.get('_displayname')) || 'Unbekannt').slice(0, 40), p: msg.playerid,
      q: QUEST[o.q] || '', gm: gm || undefined,
      m: k === 'sl' && pg ? String(pg.get('name') || '').slice(0, 60) : '', h: String(o.h || '').trim().slice(0, 80), x: String(o.x || '').slice(0, 6000)
    };
    if (!e.x.trim() && !e.h) return;
    if (J().list.length >= MAX_ENTRIES || J().list.reduce((n, q) => n + String(q.x || '').length, 0) + e.x.length > MAX_TEXT) {
      tell(msg.playerid, 'Das Journal ist voll, der Eintrag wurde nicht gespeichert. Bitte löscht zuerst alte Einträge.');
      return;
    }
    J().list.push(e);
    const from = gm && k === 'gr' && o.from ? J().list.find((x) => x.i === o.from && x.k === 'sl') : null;
    if (from) { from.s = true; touch(from); }      // im SL-Journal als geteilt vermerken
    const note = o.pin ? setPin(e, o.pin, msg) : '';
    touch(e);
    if (note) tell(msg.playerid, note);
  };
  const changeEntry = (msg, o) => {
    const e = J().list.find((x) => x.i === o.i);
    if (!e || !mayWrite(msg.playerid, e)) return;
    const l = lockInfo(e);
    if (l && l.pid !== msg.playerid) { tell(msg.playerid, `${esc(l.n)} bearbeitet diesen Eintrag gerade. Deine Änderung wurde nicht gespeichert.`); return; }
    // Hat inzwischen jemand anderes gespeichert, geht keine der beiden Fassungen verloren
    if (o.base && o.base !== (e.u || e.t)) {
      delete locks[e.i];
      addEntry(msg, { k: e.k, d: e.d, h: `${String(o.h || titleOf(e)).trim().slice(0, 60)} (zweite Fassung)`, x: o.x });
      tell(msg.playerid, 'Der Eintrag wurde inzwischen von jemand anderem geändert. Deine Fassung steht als eigener Eintrag darunter.');
      return;
    }
    e.h = String(o.h || '').trim().slice(0, 80);
    e.x = String(o.x || '').slice(0, 6000);
    if (o.q !== undefined) e.q = QUEST[o.q] || '';
    e.u = Date.now();
    const pl = getObj('player', msg.playerid);
    e.b = e.p === msg.playerid ? '' : String((pl && pl.get('_displayname')) || '').slice(0, 40);
    delete locks[e.i];
    const pin = e.pin && getObj('pin', e.pin.id);
    if (pin) pin.set(pinLook(e));
    touch(e);
  };

  const onJournal = (msg, a, args) => {
    const pid = msg.playerid;
    if (a === 'teil') {                           // langer Text in Stuecken: Kennung, Nummer, Anzahl, Inhalt
      const [id, nr, total, data] = args;
      const n = Number(nr);
      const all = Number(total);
      if (!/^\w{1,12}$/.test(id) || !(all >= 1 && all <= 40) || !(n >= 1 && n <= all) || !data) return;
      if (!parts[pid] || parts[pid].id !== id) parts[pid] = { id, got: [] };
      parts[pid].got[n - 1] = data;
      if (parts[pid].got.filter(Boolean).length < all) return;
      const text = parts[pid].got.join('');
      delete parts[pid];
      const o = JSON.parse(decodeURIComponent(text));
      if (o.loot) onLoot(msg, o.loot);
      else if (o.i) changeEntry(msg, o);
      else addEntry(msg, o);
      return;
    }
    if (a === 'lade') {
      readers[pid] = true;
      sendJournal(pid, { all: 1, set: J().list.filter((e) => mayRead(pid, e.k)).map((e) => forClient(e, pid)), loot: lootFor(pid) });
      return;
    }
    const e = J().list.find((x) => x.i === Number(args[0]));
    if (!e || !mayRead(pid, e.k)) return;
    if (a === 'sperre') {
      if (!mayWrite(pid, e)) return;
      const l = lockInfo(e);
      if (l && l.pid !== pid) { sendJournal(pid, { busy: e.i, n: l.n }); return; }
      const pl = getObj('player', pid);
      locks[e.i] = { pid, t: Date.now(), n: String((pl && pl.get('_displayname')) || 'Jemand') };
      sendJournal(pid, { edit: e.i });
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
    } else if (a === 'zeige' && e.pin) {
      sendPing(e.pin.x, e.pin.y, e.pin.page, pid, true, pid);
    }
  };

  // ---------- Gruppenbeute ----------
  const COINS = [['pm', 'PM'], ['gm', 'GM'], ['em', 'EM'], ['sm', 'SM'], ['km', 'KM']];
  const L = () => S().loot;
  const partyNames = () => [...new Set(findObjs({ _type: 'character' })
    .filter((c) => !c.get('archived') && String(c.get('controlledby') || '').split(',').some((pid) => pid && pid !== 'all' && !playerIsGM(pid)))
    .map((c) => String(c.get('name') || '').slice(0, 40)).filter(Boolean))].sort().slice(0, 20);
  const lootFor = (pid) => ({ coins: L().coins, log: L().log, names: partyNames(), items: L().items.filter((x) => !x.v || playerIsGM(pid)) });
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
  const onLoot = (msg, o) => {
    const pid = msg.playerid;
    const gm = playerIsGM(pid);
    const pl = getObj('player', pid);
    const who = String((pl && pl.get('_displayname')) || 'Unbekannt').slice(0, 40);
    const it = L().items.find((x) => x.i === o.i && (gm || !x.v));
    const clean = (t, n) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, n);
    const count = (v) => Math.min(9999, Math.max(1, Math.floor(Number(v)) || 1));
    let line = '';
    let quiet = false;
    if (o.op === 'geld') {
      const plus = {};
      for (const [k] of COINS) {
        const v = Math.trunc(Number((o.c || {})[k]) || 0);
        if (Math.abs(v) > 9999999) return;
        if ((L().coins[k] || 0) + v < 0) { tell(pid, 'So viele Münzen sind nicht in der Kasse. Es wurde nichts geändert.'); sendJournal(pid, { loot: lootFor(pid) }); return; }
        if (v) plus[k] = v;
      }
      if (!Object.keys(plus).length) return;
      Object.keys(plus).forEach((k) => { L().coins[k] = (L().coins[k] || 0) + plus[k]; });
      line = COINS.filter(([k]) => plus[k]).map(([k, t]) => `${plus[k] > 0 ? '+' : '−'}${Math.abs(plus[k])} ${t}`).join(', ');
    } else if (o.op === 'teilen') {
      const n = Math.floor(Number(o.n));
      if (!(n >= 2 && n <= 20)) return;
      const each = {};
      COINS.forEach(([k]) => { const q = Math.floor((L().coins[k] || 0) / n); if (q) { each[k] = q; L().coins[k] -= q * n; } });
      if (!Object.keys(each).length) { tell(pid, `Durch ${n} geteilt bleibt für niemanden eine ganze Münze.`); return; }
      line = `Münzen durch ${n} geteilt: je ${coinText(each)}`;
      sendChat(NAME, `<b>Beute geteilt:</b> Jeder bekommt ${coinText(each)}. ${coinText(L().coins) ? `In der Kasse bleiben ${coinText(L().coins)}.` : ''} Bitte selbst im Bogen eintragen.`, null, { noarchive: true });
    } else if (o.op === 'neu') {
      const n = clean(o.n, 80);
      if (!n || L().items.length >= 400) return;
      L().n += 1;
      quiet = gm && Boolean(o.v);
      L().items.push({ i: L().n, n, c: count(o.c), x: clean(o.x, 200), to: '', v: quiet || undefined });
      line = `${count(o.c) > 1 ? `${count(o.c)} × ` : ''}${n} gefunden`;
    } else if (!it) return;
    else if (o.op === 'gib') {
      const to = clean(o.to, 40);
      const c = Math.min(it.c, count(o.c === undefined ? it.c : o.c));
      if (to === it.to) return;
      quiet = Boolean(it.v);
      it.c -= c;
      const same = L().items.find((x) => x !== it && x.n === it.n && x.x === it.x && x.to === to && Boolean(x.v) === Boolean(it.v));
      if (same) same.c += c;
      else { L().n += 1; L().items.push({ i: L().n, n: it.n, c, x: it.x, to, v: it.v }); }
      if (!it.c) L().items = L().items.filter((x) => x !== it);
      line = `${c > 1 ? `${c} × ` : ''}${it.n} an ${to || 'die Gruppe zurück'}`;
    } else if (o.op === 'zeigen' && gm) {
      delete it.v;
      line = `${it.n} gefunden`;
    } else if (o.op === 'weg') {
      const c = Math.min(it.c, count(o.c === undefined ? it.c : o.c));
      quiet = Boolean(it.v);
      it.c -= c;
      if (!it.c) L().items = L().items.filter((x) => x !== it);
      line = `${c > 1 ? `${c} × ` : ''}${it.n} verbraucht oder verkauft`;
    } else return;
    J().rev += 1;
    L().g = J().rev;
    if (!quiet) {                       // Verdecktes hinterlaesst bei den Spielern keine Spur
      L().r = J().rev;
      L().log = L().log.concat({ a: who, t: Date.now(), x: line }).slice(-25);
    }
    Object.keys(readers).forEach((x) => { if (onlinePlayer(x) && S().clients[x] && (!quiet || playerIsGM(x))) sendJournal(x, { loot: lootFor(x) }); });
    clearTimeout(lootTimer);
    lootTimer = setTimeout(() => { try { lootBook(); } catch (e) { log(`${NAME}: ${e.stack || e}`); } }, 1500);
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
    if (!/^[\w-]{5,40}$/.test(page) || !/^n?(-?\d{1,6},-?\d{1,6},-?\d{1,6};){1,24}$/.test(data)) return;
    if (Date.now() - (spurAt[pid] || 0) < 100) return;
    spurAt[pid] = Date.now();
    const color = (colorOf(pid) || '#e02b2b').slice(1);
    Object.keys(S().clients).filter((x) => x !== pid)
      .forEach((x) => ini(x, `INISPUR1:${pid.replace(/\W/g, '').slice(-8)}:${color}:${page}:${data}:`));
  };

  // Ping: wer das Browser-Skript hat, bekommt die Animation, alle anderen den normalen Roll20-Ping in derselben Farbe
  const pingAt = {};
  const shortId = (pid) => pid.replace(/\W/g, '').slice(-8);
  const relayPing = (pid, page, data) => {
    const m = /^(-?\d{1,6}),(-?\d{1,6})$/.exec(data);
    if (!m || !getObj('page', page) || Date.now() - (pingAt[shortId(pid)] || { t: 0 }).t < 300) return;
    const p = { t: Date.now(), pid, page, x: Number(m[1]), y: Number(m[2]) };
    pingAt[shortId(pid)] = p;
    const color = (colorOf(pid) || '#e02b2b').slice(1);
    const others = findObjs({ _type: 'player' }).filter((x) => x.get('_online') && x.id !== pid).map((x) => x.id);
    others.filter((x) => S().clients[x]).forEach((x) => ini(x, `INIPING1:${shortId(pid)}:${color}:${page}:${p.x},${p.y}:`));
    const plain = others.filter((x) => !S().clients[x]);
    if (plain.length) sendPing(p.x, p.y, page, pid, false, plain);
  };
  // Ein Browser-Skript konnte die Stelle nicht berechnen: dann dort den normalen Roll20-Ping zeigen
  const plainPing = (pid, who) => {
    const p = pingAt[who];
    if (p && p.pid !== pid && Date.now() - p.t < 4000) sendPing(p.x, p.y, p.page, p.pid, false, [pid]);
  };

  // ---------- Einstellungen der Mod mit Erklaerung ----------
  // Eine Tabelle fuer Chat und Browser-Skript: [Gruppe, Name im Speicher, Titel, Erklaerung, Auswahl]
  // Ohne Auswahl ist es ein Schalter, mit [min, max] eine Zahl, mit [[Wert, Text], ...] eine Liste.
  const SETTINGS = [
    ['Anzeige', 'on', 'Interface Update eingeschaltet', 'Der Hauptschalter. Ist er aus, verschwinden Leiste, Marker und Ansagen bei allen. Wieder einschalten geht im Chat mit !leiste an.'],
    ['Anzeige', 'always', 'Leiste auch ohne Kampf zeigen', 'Die Leiste auf der Karte bleibt stehen, wenn niemand in der Zugreihenfolge ist.'],
    ['Anzeige', 'bar', 'Leiste auf der Karte', 'Die zweite Leiste direkt auf der Karte, für alle ohne Browser-Skript. Nutzt ihr es alle, kannst du sie ausschalten.'],
    ['Anzeige', 'scale', 'Größe der Leiste auf der Karte', 'Von 0.3 bis 5, normal ist 1.6. Die Leiste im Browser stellt jeder selbst unter dem Zahnrad ein.', [0.3, 5]],
    ['Anzeige', 'layer', 'Ebene der Leiste auf der Karte', 'Vordergrund liegt über den Tokens. Wähle Token-Ebene, falls die Leiste bei euch nicht zu sehen ist.', [['foreground', 'Vordergrund'], ['objects', 'Token-Ebene']]],
    ['Anzeige', 'follow', 'Leiste auf der Karte folgt dem Zug', 'Die Kartenleiste springt jeweils zur Figur, die am Zug ist.'],
    ['Anzeige', 'gmRow', 'Zweite Reihe mit verdeckten Gegnern', 'Zeigt dir auf der SL-Ebene die Gegner, die noch nicht zu sehen sind. Spieler sehen diese Reihe nicht.'],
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
    ['Spieler', 'foeSecret', 'Zustände und Verletzungen der Gegner verbergen', 'An: Nur du siehst sie. Aus: Auch die Spieler sehen, wie angeschlagen ein Gegner ist.'],
    ['Spieler', 'playerPins', 'Spieler dürfen Markierungen setzen', 'Spieler können zu Einträgen im Journal eine Markierung auf die Karte setzen.'],
    ['Marker', 'effect', 'Marker um das Token am Zug', 'Der Lichtkranz um die Figur, die gerade dran ist: blau-weiß für Spieler, rot für NPC. Bilder wählst du im Chat unter !leiste, Marker.'],
    ['Marker', 'markerSize', 'Größe des Markers', 'Im Verhältnis zum Token, von 1 bis 4. Normal ist 1.5.', [1, 4]],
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
    if (key === 'follow') followAt = null;
    if (key === 'turnTime') newTurn(readOrder());
    if (key === 'hpBar') { lastHp = {}; conc = []; S().ds = {}; }     // sonst sieht der Wechsel wie Schaden aus
    return true;
  };
  // Nur die Einstellungen. Journal, Beute, Kalender, Marker-Bilder, Zustaende und die Zugreihenfolge bleiben.
  const resetSettings = () => {
    const def = freshState();
    SETTINGS.forEach(([, k]) => setSetting(k, typeof def[k] === 'boolean' ? (def[k] ? 'an' : 'aus') : String(def[k])));
    S().pos = {};
    followAt = null;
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
      return;
    }
    if (cmd === 'verbinden') {
      const known = S().clients[msg.playerid];
      S().clients[msg.playerid] = true;
      if (/^\w{8,40}$/.test(b)) tell(msg.playerid, `INIKEY1:${b}:${sealOf(msg.playerid)}:`);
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
      addEntry(msg, { k: playerIsGM(msg.playerid) ? 'sl' : 'gr', x });
      tell(msg.playerid, 'Notiz gespeichert.');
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
    if (cmd === 'trennen') { delete S().clients[msg.playerid]; return; }
    if (!playerIsGM(msg.playerid)) return;
    const page = readModel().page;
    switch (cmd) {
      case 'zurück':
      case 'zurueck': back(); break;
      case 'sortieren': saveOrder(sorted(readOrder(), false)); break;
      case 'start':
        saveOrder(sorted(readOrder(), false));
        S().acts = {};
        S().round = 1;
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
        S().round = Math.max(1, m[1] ? S().round + Number(m[1] + m[2]) : Number(m[2]));
        break;
      }
      case 'zustand': {
        const m = /^(.+?)(?:\s+(\d{1,3}))?$/.exec(msg.content.trim().split(/\s+/).slice(2).join(' '));
        const name = m ? m[1].replace(/[^\p{L}\p{N} .-]/gu, '').trim().slice(0, 24) : '';
        const toks = (msg.selected || []).map((x) => getObj('graphic', x._id)).filter(Boolean);
        if (!name || !toks.length) { whisper('Bitte zuerst Tokens auswählen. Beispiel: <b>!leiste zustand Vergiftet 3</b>'); return; }
        toks.forEach((t) => putEffects(t.id, effectsOf(t.id).filter((f) => f.n !== name).concat({ n: name, l: Number(m[2] || 0) })));
        break;
      }
      case 'zustandweg': {
        if (a === 'alle') { S().effects = {}; break; }
        const name = msg.content.trim().split(/\s+/).slice(3).join(' ');
        a.split(',').forEach((k) => putEffects(k, effectsOf(k).filter((f) => f.n !== name)));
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
          box('<b>Einstellungen zurücksetzen?</b><br>Alle Einstellungen der Mod bekommen wieder ihren Standardwert, auch der TP-Balken (3). Die Leiste auf der Karte steht wieder oben in der Mitte. Journal, Beute, Kalender, Marker und Zugreihenfolge bleiben.<br>[Ja, zurücksetzen](!leiste standard ja)');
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
      case 'leistenmenue': menuBar(); return;
      case 'knoepfe': makeButtons(msg.playerid); return;
      case 'aufruf': callAll(msg); break;
      case 'leeren':
        if (a !== 'ja') return;
        saveOrder([]);
        S().call = false;
        S().round = 1;
        S().undo = [];
        break;
      case 'immer': S().always = !S().always; break;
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
        putEffects(a, effectsOf(a).filter((f) => f.n !== name).concat({ n: name, l: Number(b) }));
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
        newTurn(readOrder());
        break;
      }
      case 'verdeckt': S().gmRow = !S().gmRow; break;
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
        newTurn(readOrder());
        break;
      }
      case 'markerliste': showMarkers(); return;
      case 'folgen': S().follow = !S().follow; followAt = null; break;
      case 'kamera': S().camera = !S().camera; break;
      case 'an': S().on = true; break;
      case 'aus': S().on = false; break;
      case 'karte': S().bar = !S().bar; break;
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
        const toks = (msg.selected || []).map((x) => getObj('graphic', x._id)).filter(Boolean);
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
      case 'oben': delete S().pos[page]; break;
      case 'größe':
      case 'groesse': {
        const v = parseFloat(a.replace(',', '.'));
        if (!(v >= 0.3 && v <= 5)) { whisper('Bitte eine Größe zwischen 0.3 und 5 angeben.'); return; }
        S().scale = v;
        break;
      }
      case 'hier': {
        const sel = (msg.selected || [])[0];
        const o = sel && getObj(sel._type, sel._id);
        if (!o || o.get('left') === undefined) { whisper('Bitte zuerst ein Token auswählen.'); return; }
        S().pos[o.get('_pageid') || o.get('pageid')] = { x: o.get('left'), y: o.get('top') };
        break;
      }
      case 'ebene':
        if (!LAYERS.includes(a)) { whisper(`Mögliche Ebenen: ${LAYERS.join(', ')}`); return; }
        S().layer = a;
        break;
      case 'quelle': S().source = S().source === 'avatar' ? 'token' : 'avatar'; break;
      case 'bild': {
        const t = getObj('graphic', a);
        const q = getObj('graphic', b);
        const src = q ? usable(q.get('imgsrc')) : '';
        if (!t || !src) { whisper('Das ging nicht. Die Bildquelle muss ein Token mit einem Bild sein, das du selbst hochgeladen hast.'); return; }
        S().portraits[portraitKey(t)] = src;
        S().portraits[nameKey(t)] = src;
        break;
      }
      default: menu(); return;
    }
    safeDraw();
  };

  on('ready', () => {
    initState();
    tidy();
    clear();
    if (typeof IniLeiste !== 'undefined') whisper('<b>Achtung:</b> Das alte Skript IniLeiste läuft noch mit. Bitte lösche es unter Mod-Skripte, sonst passiert alles doppelt.');
    on('chat:message', (msg) => {
      try { onChat(msg); } catch (e) {
        log(`${NAME}: ${e.stack || e}`);
        whisper(`Fehler: ${esc(e.message || e)}`);
      }
    });
    on('change:campaign:turnorder', safeDraw);
    ['add:attribute', 'change:attribute:current'].forEach((x) => on(x, (at) => { if (at.get('name') === 'npc') delete sheets[at.get('_characterid')]; }));
    on('change:player:_online', (pl) => { if (!pl.get('_online')) delete S().clients[pl.id]; });
    setInterval(safeDraw, CFG.pollMs);   // faengt auch Aenderungen durch andere Mods ab
    safeDraw();
    log(`${NAME} 6.3 bereit. Menue im Chat: !leiste`);
    whisper('<b>Interface Update 6.3 läuft.</b> Menü: <b>!leiste</b>');
  });

  return { redraw: safeDraw, next };
})();
