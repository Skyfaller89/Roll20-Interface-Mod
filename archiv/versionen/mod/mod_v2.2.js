/* IniLeiste 2.2 - animierte Portraet-Leiste fuer die Roll20-Zugreihenfolge
 * Chat: !leiste  (oeffnet das Menue, nur fuer den SL)
 */
/* global on, state, Campaign, getObj, createObj, sendChat, sendPing, playerIsGM, toBack, log */
var IniLeiste = IniLeiste || (() => {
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
    ringStep: 2,          // Drehung pro Schritt in Grad, nur bei Standbildern (0 = keine)
    ringColor: '#f0b93a', // einfacher Ring, solange kein Marker-Bild gewaehlt ist
    pollMs: 1000,         // so oft wird auf Aenderungen geprueft
    colorBar: '#151f22',     // Hintergrund der Leiste
    colorDeco: '#7d8c92',    // Eckornamente
    colorAlly: '#8fa3ab',    // Rahmen: von Spielern gesteuert
    colorFoe: '#c22a2a',     // Rahmen: Gegner und NSC
    colorOther: '#5f6f76',   // Rahmen: eigene Eintraege, z. B. Rundenzaehler
    tintFoe: '#e58a8a',      // Rottoenung der Gegnerbilder ('transparent' = keine)
    colorActive: '#ffffff',
    colorText: '#ffffff',
    font: 'Contrail One'
  };
  // --------------------------------------------------------------------

  const NAME = 'IniLeiste';
  const FONT_SIZES = [8, 10, 12, 14, 16, 18, 20, 22, 26, 32, 40, 56, 72, 100, 200, 300];
  const LAYERS = ['foreground', 'objects'];
  const isJump = () => Campaign().get('_release') === 'jumpgate';

  let cards = {};        // key -> Karte auf dem Spielfeld
  let decor = [];        // Hintergrund
  let current = '';      // Signatur der zuletzt gezeichneten Leiste
  let layoutSig = '';
  let timer = null;
  let ring = null;       // Strahlenkranz um das Token am Zug
  let ringTimer = null;
  let followAt = null;   // Platz der Leiste, wenn sie dem Zug folgt
  let lastTurn = null;
  let gmRow = { sig: '', objs: [] };   // Zeile mit verdeckten Gegnern, nur auf der SL-Ebene
  let roundTxt = null;
  let lastKeys = null;   // Reihenfolge beim letzten Blick, fuer den Rundenzaehler
  let goingBack = false;
  const warned = {};

  const S = () => state[NAME];
  const font = (px) => FONT_SIZES.reduce((a, b) => (Math.abs(b - px) < Math.abs(a - px) ? b : a));
  const esc = (t) => String(t).replace(/[&<>"'@{}[\]%|()]/g, (c) => `&#${c.charCodeAt(0)};`);
  const whisper = (html) => sendChat(NAME, `/w gm ${html}`, null, { noarchive: true });

  const initState = () => {
    const defaults = { on: true, bar: true, clients: {}, effect: true, marker: '', gallery: [], follow: false, camera: false, gmRow: true, round: 1, markerSize: 1.5, scale: 1.6, layer: isJump() ? 'foreground' : 'objects', source: 'token', pos: {}, portraits: {}, objs: [] };
    const old = state[NAME] || {};
    if (old.ver !== 13) {            // Werte aus aelteren Versionen anheben
      delete old.layer;
      if (old.scale === 1) delete old.scale;
    }
    state[NAME] = Object.assign(defaults, old, { ver: 13 });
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

  // full = true liefert auch Verdecktes und darf nur an den SL gehen
  const readModel = (full) => {
    const order = readOrder();
    const seen = {};
    const list = [];
    const page = fightPage(order);
    order.forEach((e, i) => {
      const isTok = e.id && e.id !== '-1';
      const tok = isTok ? getObj('graphic', e.id) : null;
      if (isTok && !tok) return;
      const hidden = Boolean(tok) && isHidden(tok, page);
      if (hidden && !full) return;   // Verstecktes nie verraten
      const base = tok ? tok.id : `c:${e.custom}`;
      seen[base] = (seen[base] || 0) + 1;
      const src = tok ? portrait(tok) : '';
      list.push({
        key: `${base}#${seen[base]}`,
        active: i === 0,
        end: atEnd(e),
        hidden,
        gmLabel: tok ? initials(tok.get('name')) : '',
        id: keyOf(e),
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
    return { page, round: S().round, list: fixedOrder(list) };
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

  const makeCard = (pageid, m, p) => {
    const card = { src: m.src, side: m.side, label: m.label, value: m.value, pos: Object.assign({}, p) };
    if (m.src) {
      card.img = remember(createObj('graphic', Object.assign(noFade(), {
        subtype: 'token', pageid, layer: S().layer, imgsrc: m.src, name: '',
        left: p.x, top: p.y, width: p.s, height: p.s,
        tint_color: m.side === 'foe' ? CFG.tintFoe : 'transparent'
      })));
    }
    if (!card.img) {
      card.lab = remember(createObj('text', {
        pageid, layer: S().layer, text: m.label, font_family: CFG.font, color: CFG.colorText,
        font_size: font(m.label.length > 2 ? p.s * 0.22 : p.s * 0.45), left: p.x, top: p.y, width: p.s, height: p.s * 0.5
      }));
    }
    card.txt = remember(createObj('text', {
      pageid, layer: S().layer, text: m.value, font_family: CFG.font,
      color: CFG.colorText, font_size: font(p.f), left: p.x, top: p.ty, width: p.s, height: p.f * 1.3
    }));
    return card;
  };

  const place = (c, p) => {
    c.pos = p;
    if (c.img) c.img.set({ left: p.x, top: p.y, width: p.s, height: p.s });
    if (c.lab) c.lab.set({ left: p.x, top: p.y });
    if (c.txt) c.txt.set({ left: p.x, top: p.ty });
    moveTo(c.frame, p.fx === undefined ? p.x : p.fx, p.cy);
  };

  const dropCard = (c) => { forget(c.frame); forget(c.img); forget(c.lab); forget(c.txt); };

  const stop = () => { if (timer) clearInterval(timer); timer = null; };

  // ---------- Marker um das Token am Zug ----------
  const isFilm = (src) => /\.(webm|mp4)(\?|$)/i.test(src);

  const makeMarker = (pageid, layer, x, y, d) => {
    if (S().marker) {
      const img = remember(createObj('graphic', Object.assign(noFade(), {
        subtype: 'token', pageid, layer, imgsrc: S().marker, name: '',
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
    return poly(pageid, layer, x, y, e, e, pts, 'transparent', CFG.ringColor, 6);
  };

  const dropRing = () => {
    if (ringTimer) clearInterval(ringTimer);
    ringTimer = null;
    if (ring) ring.objs.forEach(forget);
    ring = null;
  };

  // hiddenToo nur fuer Dinge verwenden, die auf der SL-Ebene landen
  const activeToken = (hiddenToo) => {
    const o = readOrder();
    const e = o[0];
    const tok = e && e.id && e.id !== '-1' ? getObj('graphic', e.id) : null;
    return tok && (hiddenToo || !isHidden(tok, fightPage(o))) ? tok : null;
  };

  const ringTick = () => {
    const tok = ring && getObj('graphic', ring.id);
    if (!tok || tok.get('layer') !== ring.tokLayer) { dropRing(); return; }
    const x = tok.get('left');
    const y = tok.get('top');
    const moved = x !== ring.x || y !== ring.y;
    ring.x = x;
    ring.y = y;
    const o = ring.objs[0];
    if (!o) return;
    if (moved) moveTo(o, x, y);
    if (S().marker && !isFilm(S().marker) && CFG.ringStep) {
      ring.angle = (ring.angle + CFG.ringStep) % 360;
      o.set({ rotation: ring.angle });
    }
  };

  const updateRing = () => {
    const tok = S().on && S().effect ? activeToken(true) : null;
    if (!tok) { dropRing(); return; }
    const d = Math.max(tok.get('width') || 70, tok.get('height') || 70) * S().markerSize;
    const pageid = tok.get('_pageid') || tok.get('pageid');
    const layer = isHidden(tok, fightPage(readOrder())) ? 'gmlayer' : S().layer;
    if (ring && ring.id === tok.id && ring.layer === layer && ring.d === d && ring.pageid === pageid && ring.src === S().marker) return;
    dropRing();
    const x = tok.get('left');
    const y = tok.get('top');
    const objs = [makeMarker(pageid, layer, x, y, d)].filter(Boolean);
    ring = { id: tok.id, layer, tokLayer: tok.get('layer'), d, pageid, src: S().marker, x, y, angle: 0, objs };
    ringTimer = setInterval(() => {
      try { ringTick(); } catch (e) { log(`${NAME}: ${e.stack || e}`); dropRing(); }
    }, CFG.ringMs);
  };

  const clear = () => {
    stop();
    dropRing();
    S().objs.forEach(([type, id]) => {
      const o = getObj(type, id);
      if (o) { try { o.remove(); } catch (e) { /* egal */ } }
    });
    S().objs = [];
    cards = {};
    decor = [];
    gmRow = { sig: '', objs: [] };
    roundTxt = null;
    current = '';
    layoutSig = '';
  };

  // Leiste ueber (oder unter) das Token am Zug setzen. Berechnet wird nur bei Zugwechsel, nicht bei jeder Bewegung.
  const followPos = (h, page) => {
    if (!S().follow) { followAt = null; return null; }
    const tok = activeToken();
    if (tok && (!followAt || followAt.id !== tok.id || followAt.h !== h)) {
      const half = (Math.max(tok.get('width') || 70, tok.get('height') || 70) * S().markerSize) / 2;
      const above = tok.get('top') - half - h - 30;
      followAt = { id: tok.id, h, page, x: tok.get('left'), y: above > 5 ? above : tok.get('top') + half + 40 };
    }
    return followAt && followAt.page === page ? followAt : null;
  };

  // Bei Zugwechsel die Ansicht aller Spieler auf das Token am Zug schwenken
  const moveCamera = () => {
    const e = readOrder()[0];
    const id = e ? e.id : '';
    if (id === lastTurn) return;
    const first = lastTurn === null;
    lastTurn = id;
    const tok = activeToken();
    if (first || !S().on || !S().camera || !tok) return;
    sendPing(tok.get('left'), tok.get('top'), tok.get('_pageid') || tok.get('pageid'), null, true);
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
    if (!S().on || !S().bar || !model.list.length) {
      if (layoutSig) clear();
      return;
    }
    const L = layout(model);
    if (!L) return;
    const sig = JSON.stringify([model, L, S().layer]);
    if (sig === current) return;
    stop();

    const lsig = JSON.stringify([model.page, S().layer, L.cx, L.cy, L.w, L.h, L.hasActive]);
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
        pageid: model.page, layer: S().layer, text: `Runde ${model.round}`, font_family: CFG.font, color: CFG.colorText,
        font_size: font(22 * L.k), left: L.cx - bx, top: by + bh / 2 + 22 * L.k, width: bw, height: 28 * L.k
      }));
      layoutSig = lsig;
    }
    current = sig;
    if (roundTxt) roundTxt.set({ text: `Runde ${model.round}` });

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
      if (c.txt) {
        c.txt.set({ text: m.value, font_size: font(to.f), color: m.active ? CFG.colorActive : CFG.colorText });
      }
      if (c.lab) c.lab.set({ color: m.active ? CFG.colorActive : CFG.colorText });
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
  let sentSig = '';
  const toHex = (t) => encodeURIComponent(t).split('').map((c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('');

  const sendTo = (pid, list) => {
    const pl = getObj('player', pid);
    if (!pl || !pl.get('_online')) return;
    const who = String(pl.get('_displayname')).replace(/"/g, '');
    const gm = playerIsGM(pid);
    // Spieler bekommen Verdecktes gar nicht erst geschickt
    const out = list.filter((m) => gm || !m.hidden).map((m) => Object.assign({}, m,
      gm ? { label: m.gmLabel || m.label } : { id: '' }, { gmLabel: undefined, hidden: m.hidden || undefined }));
    const data = JSON.stringify({ t: Date.now(), next: mayAdvance(pid), gm, round: S().round, list: out });
    sendChat(NAME, `/w "${who}" INILEISTE1:${toHex(data)}:`, null, { noarchive: true });
  };

  const overlayList = () => (S().on ? readModel(true).list.map((m) => ({
    key: m.key, id: m.id, active: m.active, side: m.side, value: m.value, label: m.label, gmLabel: m.gmLabel, hidden: m.hidden,
    src: S().source === 'avatar' ? m.src || m.raw : m.raw || m.src, alt: m.src
  })) : []);

  const syncOverlay = () => {
    const ids = Object.keys(S().clients);
    if (!ids.length) { sentSig = ''; return; }
    const list = overlayList();
    const sig = JSON.stringify([S().round, list]);
    if (sig === sentSig) return;
    sentSig = sig;
    ids.forEach((pid) => sendTo(pid, list));
  };

  // Verdeckte Gegner als eigene Zeile unter der Leiste. Alles liegt auf der SL-Ebene, Spieler bekommen es nie zu sehen.
  const drawGmRow = () => {
    const full = readModel(true);
    const list = full.list.filter((m) => m.hidden);
    const pg = getObj('page', full.page);
    if (!S().on || !S().bar || !S().gmRow || !list.length || !pg) {
      gmRow.objs.forEach(forget);
      gmRow = { sig: '', objs: [] };
      return;
    }
    const open = readModel();
    const L = open.list.length ? layout(open) : null;
    const pageW = Number(pg.get('width')) * 70;
    const n = list.length;
    const units = CFG.margin * 2 + n * CFG.size + (n - 1) * CFG.gap;
    const k = Math.min(L ? L.k : S().scale, (pageW * 0.96) / units);
    const w = Math.max(units * k, 150 * k);
    const title = 24 * k;
    const h = title + (CFG.margin * 2 + CFG.size + CFG.textHeight) * k;
    const cx = Math.min(Math.max(L ? L.cx : pageW / 2, w / 2), pageW - w / 2);
    const top = L ? L.cy + L.h / 2 + 10 * k : 10;
    const sig = JSON.stringify([full.page, list, k, cx, top]);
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
        tint_color: m.side === 'foe' ? CFG.tintFoe : 'transparent'
      })) : null;
      objs.push(img || text(m.gmLabel, x, y, s * 0.45, CFG.colorText));
      objs.push(box(x, y, s + 2 * k, s + 2 * k, 'transparent', m.active ? CFG.colorActive : CFG[SIDE[m.side]], m.active ? 6 : 3));
      objs.push(text(m.value, x, y + s / 2 + (CFG.textHeight / 2) * k, 22 * k, CFG.colorText));
      x += s + CFG.gap * k;
    });
    const sink = () => { try { if (bg && getObj(bg.get('_type'), bg.id)) toBack(bg); } catch (e) { log(`${NAME}: ${e}`); } };
    sink();
    setTimeout(sink, 500);
    gmRow = { sig, objs: objs.filter(Boolean) };
  };

  // ---------- Rundenzaehler ----------
  // Erkennt Zugwechsel an der Reihenfolge selbst, zaehlt also auch bei den Roll20-Pfeilen und anderen Mods mit.
  const trackRound = () => {
    const o = readOrder();
    const cur = o.map(keyOf);
    const prev = lastKeys;
    const back1 = goingBack;
    lastKeys = cur;
    goingBack = false;
    if (!cur.length) { S().round = 1; return; }
    if (!prev || prev.length !== cur.length || cur.length < 2 || prev.join() === cur.join()) return;
    const fwd = prev.slice(1).concat(prev[0]).join() === cur.join();
    const bwd = [prev[prev.length - 1]].concat(prev.slice(0, -1)).join() === cur.join();
    const start = keyOf(fixedOrder(o.map((e) => ({ e, end: atEnd(e), value: e.pr })))[0].e);
    if (bwd && (back1 || !fwd)) {
      if (prev[0] === start) S().round = Math.max(1, S().round - 1);
    } else if (fwd && cur[0] === start) S().round += 1;
  };

  const safeDraw = () => {
    try { trackRound(); moveCamera(); draw(); drawGmRow(); updateRing(); syncOverlay(); } catch (e) { log(`${NAME}: ${e.stack || e}`); }
  };

  // ---------- Befehle ----------
  const next = () => {
    const o = readOrder();
    if (o.length < 2) return;
    o.push(o.shift());
    const n = o[0];
    const step = parseFloat(n.formula);
    if (n.id === '-1' && !isNaN(step)) n.pr = (parseFloat(n.pr) || 0) + step;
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
    const step = parseFloat(o[0].formula);           // Rundenzaehler wieder herunterzaehlen
    if (o[0].id === '-1' && !isNaN(step)) o[0].pr = (parseFloat(o[0].pr) || 0) - step;
    o.unshift(o.pop());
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
      return `${i ? '' : '&#9654; '}<b>${esc(nameOf(e))}</b> [${old}](!leiste wert ${k} ?{Neuer Wert für ${plain} - auch +2 oder -2|${old}}) [&#10005;](!leiste weg ${k})`;
    });
    whisper(`<div style="border:1px solid #7d8c92;padding:6px;background:#f7f1e3;color:#222"><b>Werte ändern</b> (auf die Zahl klicken)<br>${rows.join('<br>')}</div>`);
  };

  const showMarkers = () => {
    const g = S().gallery;
    if (!g.length) { whisper('Noch keine Marker gespeichert. Zieh Marker-Bilder auf die Karte, wähle sie aus und klicke auf „Gewählte Bilder speichern“.'); return; }
    whisper(`<b>Marker wählen</b><br>${g.map((x, i) => {
      const pic = isFilm(x.src) ? '' : `<img src="${x.src}" width="50" height="50"> `;
      return `${pic}[${x.src === S().marker ? '&#10003; ' : ''}${i + 1}${x.name ? ` ${esc(x.name)}` : ''}](!leiste marker ${i + 1})`;
    }).join(' ')}`);
  };

  const mayAdvance = (pid) => {
    if (playerIsGM(pid)) return true;
    const e = readOrder()[0];
    const tok = e && e.id !== '-1' ? getObj('graphic', e.id) : null;
    if (!tok) return false;
    const ctl = controllers(tok);
    return ctl.includes(pid) || ctl.includes('all');
  };

  const menu = () => whisper([
    '<div style="border:1px solid #5b4a2a;padding:6px;background:#f7f1e3;color:#222">',
    `<b>Ini-Leiste</b> (${S().on ? 'an' : 'aus'}, Größe ${S().scale}, Ebene ${S().layer})<br>`,
    '<b>Kampf</b><br>',
    '[&#9664; Zurück](!leiste zurueck) [Weiter &#9654;](!leiste weiter) ',
    '[Hoch &rarr; niedrig sortieren](!leiste sortieren)<br>',
    `Runde <b>${S().round}</b> [-1](!leiste runde -1) [+1](!leiste runde +1) [Ändern](!leiste runde ?{Runde|${S().round}}) [Neuer Kampf](!leiste start)<br>`,
    '[Werte ändern](!leiste liste) ',
    '[Gewählte Tokens: Wert setzen](!leiste ini ?{Initiative - auch +2 oder -2|10}) ',
    '[Eigener Eintrag](!leiste eintrag ?{Initiative|20} ?{Name|Hortaktion})<br>',
    '<b>Marker am Token</b><br>',
    '[Marker wählen](!leiste markerliste) [Gewählte Bilder speichern](!leiste marker) ',
    '[Größe](!leiste markergroesse ?{Größe im Verhältnis zum Token|1.5}) ',
    `[Marker ${S().effect ? 'aus' : 'an'}](!leiste effekt)<br>`,
    '<b>Leiste</b><br>',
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
    '[Ebene](!leiste ebene ?{Ebene|foreground|objects})',
    '</div>'
  ].join(''));

  const onChat = (msg) => {
    if (msg.type !== 'api' || !/^!leiste(\s|$)/i.test(msg.content)) return;
    const [, cmdRaw = '', a = '', b = ''] = msg.content.trim().split(/\s+/);
    const cmd = cmdRaw.toLowerCase();
    if (cmd === 'weiter') {
      if (mayAdvance(msg.playerid)) { next(); safeDraw(); }
      return;
    }
    if (cmd === 'verbinden') {
      const known = S().clients[msg.playerid];
      S().clients[msg.playerid] = true;
      if (!known || a !== 'still') {
        const list = overlayList();
        sendTo(msg.playerid, list);
        if (!sentSig) sentSig = JSON.stringify([S().round, list]);
      }
      return;
    }
    if (cmd === 'trennen') { delete S().clients[msg.playerid]; return; }
    if (!playerIsGM(msg.playerid)) return;
    const page = readModel().page;
    switch (cmd) {
      case 'zurück':
      case 'zurueck': back(); break;
      case 'sortieren': saveOrder(sorted(readOrder(), false)); break;
      case 'start':
        saveOrder(sorted(readOrder(), false));
        S().round = 1;
        break;
      case 'runde': {
        const m = /^([+-]?)(\d{1,4})$/.exec(a);
        if (!m) { whisper('So geht es: <b>!leiste runde 3</b>, <b>+1</b> oder <b>-1</b>.'); return; }
        S().round = Math.max(1, m[1] ? S().round + Number(m[1] + m[2]) : Number(m[2]));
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
        if (!setValue(o, a, b)) { whisper('Das ging nicht. Bitte eine Zahl angeben, z. B. 17, +2 oder -2.'); return; }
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
        const i = o.findIndex((e) => keyOf(e) === a);
        if (i < 0) return;
        o.splice(i, 1);
        saveOrder(o);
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
        if (a === 'aus') { S().marker = ''; break; }
        if (/^\d+$/.test(a)) {
          const x = S().gallery[Number(a) - 1];
          if (!x) { showMarkers(); return; }
          S().marker = x.src;
          S().effect = true;
          break;
        }
        const pics = (msg.selected || []).map((x) => getObj('graphic', x._id)).filter((o) => o && usable(o.get('imgsrc')));
        if (!pics.length) { whisper('Bitte zuerst Marker-Bilder auf der Karte auswählen. Sie müssen aus deiner eigenen Bibliothek kommen.'); return; }
        pics.forEach((o) => {
          const src = usable(o.get('imgsrc'));
          if (!S().gallery.some((x) => x.src === src)) S().gallery.push({ src, name: String(o.get('name') || '').slice(0, 30) });
        });
        S().marker = usable(pics[0].get('imgsrc'));
        S().effect = true;
        whisper(`${pics.length} Marker gespeichert. Die Bilder auf der Karte kannst du jetzt löschen, in der Bibliothek müssen sie bleiben.`);
        showMarkers();
        break;
      }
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
    clear();
    on('chat:message', (msg) => {
      try { onChat(msg); } catch (e) {
        log(`${NAME}: ${e.stack || e}`);
        whisper(`Fehler: ${esc(e.message || e)}`);
      }
    });
    on('change:campaign:turnorder', safeDraw);
    on('change:player:_online', (pl) => { if (!pl.get('_online')) delete S().clients[pl.id]; });
    setInterval(safeDraw, CFG.pollMs);   // faengt auch Aenderungen durch andere Mods ab
    safeDraw();
    log(`${NAME} 2.2 bereit. Menue im Chat: !leiste`);
    whisper('<b>IniLeiste 2.2 läuft.</b> Menü: <b>!leiste</b>');
  });

  return { redraw: safeDraw, next };
})();
