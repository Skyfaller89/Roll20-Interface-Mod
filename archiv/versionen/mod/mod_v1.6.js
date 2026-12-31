/* IniLeiste 1.6 - animierte Portraet-Leiste fuer die Roll20-Zugreihenfolge
 * Chat: !leiste  (oeffnet das Menue, nur fuer den SL)
 */
/* global on, state, Campaign, getObj, createObj, sendChat, playerIsGM, toBack, log */
var IniLeiste = IniLeiste || (() => {
  'use strict';

  // ---------- Einstellungen, die du gefahrlos aendern kannst ----------
  const CFG = {
    size: 60,             // Portraetgroesse der Wartenden in Pixeln (70 = 1 Feld)
    activeFactor: 4 / 3,  // wer am Zug ist, ist 1/3 groesser
    gap: 12,              // Abstand zwischen den Portraets
    margin: 14,           // Innenabstand der Leiste
    textHeight: 34,       // Platz fuer den Initiativewert
    frames: 8,            // Animationsschritte
    frameMs: 60,          // Millisekunden pro Schritt
    ringMs: 120,          // so oft folgt der Marker dem Token (Millisekunden)
    ringStep: 2,          // Drehung pro Schritt in Grad, nur bei Standbildern (0 = keine)
    ringColor: '#f0b93a', // einfacher Ring, solange kein Marker-Bild gewaehlt ist
    pollMs: 1000,         // so oft wird auf Aenderungen geprueft
    colorBar: '#120e0c',     // Hintergrund der Leiste
    colorBorder: '#8a6a3b',  // Bronzerand
    colorAlly: '#4f9bb0',    // Rahmen: von Spielern gesteuert
    colorFoe: '#a8392b',     // Rahmen: Gegner und NSC
    colorOther: '#7d7060',   // Rahmen: eigene Eintraege, z. B. Rundenzaehler
    colorActive: '#f0b93a',
    colorText: '#f3e7cf',
    font: 'Contrail One'
  };
  // --------------------------------------------------------------------

  const NAME = 'IniLeiste';
  const FONT_SIZES = [8, 10, 12, 14, 16, 18, 20, 22, 26, 32, 40, 56, 72, 100, 200, 300];
  const LAYERS = ['foreground', 'objects'];
  const isJump = () => Campaign().get('_release') === 'jumpgate';

  let cards = {};        // key -> Karte auf dem Spielfeld
  let decor = [];        // Hintergrund
  let gems = [];         // Schmucksteine an der aktiven Karte
  let current = '';      // Signatur der zuletzt gezeichneten Leiste
  let layoutSig = '';
  let timer = null;
  let ring = null;       // Strahlenkranz um das Token am Zug
  let ringTimer = null;
  const warned = {};

  const S = () => state[NAME];
  const font = (px) => FONT_SIZES.reduce((a, b) => (Math.abs(b - px) < Math.abs(a - px) ? b : a));
  const esc = (t) => String(t).replace(/[&<>"'@{}[\]%|()]/g, (c) => `&#${c.charCodeAt(0)};`);
  const whisper = (html) => sendChat(NAME, `/w gm ${html}`, null, { noarchive: true });

  const initState = () => {
    const defaults = { on: true, bar: true, clients: {}, effect: true, marker: '', markerSize: 1.5, scale: 1.6, layer: isJump() ? 'foreground' : 'objects', source: 'token', pos: {}, portraits: {}, objs: [] };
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

  const readModel = () => {
    const order = readOrder();
    const seen = {};
    const list = [];
    let page = '';
    order.forEach((e, i) => {
      const isTok = e.id && e.id !== '-1';
      const tok = isTok ? getObj('graphic', e.id) : null;
      if (isTok && !tok) return;
      if (tok && tok.get('layer') === 'gmlayer') return;   // Verstecktes nie verraten
      if (tok && !page) page = tok.get('_pageid') || tok.get('pageid');
      const base = tok ? tok.id : `c:${e.custom}`;
      seen[base] = (seen[base] || 0) + 1;
      const src = tok ? portrait(tok) : '';
      list.push({
        key: `${base}#${seen[base]}`,
        active: i === 0,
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
    if (!page) page = Campaign().get('playerpageid');
    return { page, list };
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

  const gem = (pageid, cx, cy, d) => poly(pageid, S().layer, cx, cy, d, d,
    [[d / 2, 0], [d, d / 2], [d / 2, d], [0, d / 2], [d / 2, 0]], CFG.colorActive, CFG.colorBar, 2);

  const moveTo = (o, x, y) => { if (o) o.set(o.get('_type') === 'pathv2' ? { x, y } : { left: x, top: y }); };

  const SIDE = { ally: 'colorAlly', foe: 'colorFoe', other: 'colorOther' };
  const makeFrame = (pageid, m, p) => plate(pageid, p.x, p.cy, p.cw, p.ch, p.cw * 0.1,
    'transparent', m.active ? CFG.colorActive : CFG[SIDE[m.side]], m.active ? 4 : 3);

  const makeCard = (pageid, m, p) => {
    const card = { src: m.src, label: m.label, value: m.value, pos: Object.assign({}, p) };
    if (m.src) {
      card.img = remember(createObj('graphic', Object.assign(noFade(), {
        subtype: 'token', pageid, layer: S().layer, imgsrc: m.src, name: '',
        left: p.x, top: p.y, width: p.s, height: p.s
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

  const makeMarker = (pageid, x, y, d) => {
    if (S().marker) {
      const img = remember(createObj('graphic', Object.assign(noFade(), {
        subtype: 'token', pageid, layer: S().layer, imgsrc: S().marker, name: '',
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
    return poly(pageid, S().layer, x, y, e, e, pts, 'transparent', CFG.ringColor, 6);
  };

  const dropRing = () => {
    if (ringTimer) clearInterval(ringTimer);
    ringTimer = null;
    if (ring) ring.objs.forEach(forget);
    ring = null;
  };

  const activeToken = () => {
    const e = readOrder()[0];
    const tok = e && e.id && e.id !== '-1' ? getObj('graphic', e.id) : null;
    return tok && tok.get('layer') !== 'gmlayer' ? tok : null;   // Verstecktes nie verraten
  };

  const ringTick = () => {
    const tok = ring && getObj('graphic', ring.id);
    if (!tok || tok.get('layer') === 'gmlayer') { dropRing(); return; }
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
    const tok = S().on && S().effect ? activeToken() : null;
    if (!tok) { dropRing(); return; }
    const d = Math.max(tok.get('width') || 70, tok.get('height') || 70) * S().markerSize;
    const pageid = tok.get('_pageid') || tok.get('pageid');
    if (ring && ring.id === tok.id && ring.d === d && ring.pageid === pageid && ring.src === S().marker) return;
    dropRing();
    const x = tok.get('left');
    const y = tok.get('top');
    const objs = [makeMarker(pageid, x, y, d)].filter(Boolean);
    ring = { id: tok.id, d, pageid, src: S().marker, x, y, angle: 0, objs };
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
    gems = [];
    current = '';
    layoutSig = '';
  };

  const layout = (model) => {
    const pg = getObj('page', model.page);
    if (!pg) return null;
    const pageW = Number(pg.get('width')) * 70;
    const n = model.list.length;
    const hasActive = model.list[0].active;
    const units = CFG.margin * 2 + n * CFG.size + (n - 1) * CFG.gap
      + (hasActive ? CFG.size * (CFG.activeFactor - 1) : 0);
    const k = Math.min(S().scale, (pageW * 0.96) / units);
    const w = units * k;
    const big = CFG.size * CFG.activeFactor * k;
    const h = big + (CFG.margin * 2 + CFG.textHeight) * k;
    const pos = S().pos[model.page];
    const cx = Math.min(Math.max(pos ? pos.x : pageW / 2, w / 2), pageW - w / 2);
    const top = pos ? pos.y : 10;
    let x = cx - w / 2 + CFG.margin * k;
    const slots = model.list.map((m) => {
      const s = m.active ? big : CFG.size * k;
      const y0 = top + CFG.margin * k;
      const ch = s + CFG.textHeight * k;
      const slot = {
        x: x + s / 2, y: y0 + s / 2, s, ty: y0 + s + (CFG.textHeight / 2) * k, f: (m.active ? 30 : 22) * k,
        cy: y0 + ch / 2, cw: s + 6 * k, ch: ch + 6 * k
      };
      x += s + CFG.gap * k;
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
      decor.concat(gems).forEach(forget);
      const pad = 5 * L.k;
      decor = [
        plate(model.page, L.cx, L.cy, L.w, L.h, 14 * L.k, CFG.colorBar, CFG.colorBorder, 3),
        plate(model.page, L.cx, L.cy, L.w - pad * 2, L.h - pad * 2, 11 * L.k, 'transparent', CFG.colorBorder, 1)
      ];
      gems = L.hasActive ? [-1, 1].map((d) => gem(model.page, L.slots[0].x, L.slots[0].cy + d * L.slots[0].ch / 2, 14 * L.k)) : [];
      layoutSig = lsig;
    }
    current = sig;

    const wanted = {};
    model.list.forEach((m) => { wanted[m.key] = true; });
    Object.keys(cards).forEach((k) => { if (!wanted[k]) { dropCard(cards[k]); delete cards[k]; } });

    let created = false;
    const moves = model.list.map((m, i) => {
      const to = L.slots[i];
      let c = cards[m.key];
      if (c && (c.src !== m.src || c.label !== m.label)) { dropCard(c); c = null; }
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
    const data = JSON.stringify({ t: Date.now(), next: mayAdvance(pid), list });
    sendChat(NAME, `/w "${who}" INILEISTE1:${toHex(data)}:`, null, { noarchive: true });
  };

  const overlayList = () => (S().on ? readModel().list.map((m) => ({
    key: m.key, active: m.active, side: m.side, value: m.value, label: m.label,
    src: S().source === 'avatar' ? m.src || m.raw : m.raw || m.src, alt: m.src
  })) : []);

  const syncOverlay = () => {
    const ids = Object.keys(S().clients);
    if (!ids.length) { sentSig = ''; return; }
    const list = overlayList();
    const sig = JSON.stringify(list);
    if (sig === sentSig) return;
    sentSig = sig;
    ids.forEach((pid) => sendTo(pid, list));
  };

  const safeDraw = () => {
    try { draw(); updateRing(); syncOverlay(); } catch (e) { log(`${NAME}: ${e.stack || e}`); }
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
    '[Nächster Zug](!leiste weiter) ',
    `[${S().on ? 'Ausschalten' : 'Einschalten'}](!leiste ${S().on ? 'aus' : 'an'}) `,
    '[Neu zeichnen](!leiste neu) ',
    `[Leiste auf der Karte ${S().bar ? 'aus' : 'an'}](!leiste karte) `,
    `[Token-Marker ${S().effect ? 'aus' : 'an'}](!leiste effekt)<br>`,
    '[Gewähltes Bild als Marker](!leiste marker) ',
    '[Marker-Größe](!leiste markergroesse ?{Größe im Verhältnis zum Token|1.5})<br>',
    '[Größe](!leiste groesse ?{Größe, 1 = normal|1}) ',
    '[Zum gewählten Token](!leiste hier) ',
    '[Oben Mitte](!leiste oben)<br>',
    '[Bild zuweisen](!leiste bild &#64;{target|Kreatur|token_id} &#64;{target|Bildquelle|token_id}) ',
    `[Quelle: ${S().source === 'avatar' ? 'Avatar' : 'Token'}](!leiste quelle) `,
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
        if (!sentSig) sentSig = JSON.stringify(list);
      }
      return;
    }
    if (cmd === 'trennen') { delete S().clients[msg.playerid]; return; }
    if (!playerIsGM(msg.playerid)) return;
    const page = readModel().page;
    switch (cmd) {
      case 'an': S().on = true; break;
      case 'aus': S().on = false; break;
      case 'karte': S().bar = !S().bar; break;
      case 'neu': clear(); break;
      case 'marker': {
        if (a === 'aus') { S().marker = ''; break; }
        const sel = (msg.selected || [])[0];
        const o = sel && getObj('graphic', sel._id);
        const src = o ? usable(o.get('imgsrc')) : '';
        if (!src) { whisper('Bitte zuerst das Marker-Bild auf der Karte auswählen. Es muss aus deiner eigenen Bibliothek kommen.'); return; }
        S().marker = src;
        S().effect = true;
        whisper('Marker übernommen. Das Bild auf der Karte kannst du jetzt löschen.');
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
    log(`${NAME} 1.6 bereit. Menue im Chat: !leiste`);
    whisper('<b>IniLeiste 1.6 läuft.</b> Menü: <b>!leiste</b>');
  });

  return { redraw: safeDraw, next };
})();
