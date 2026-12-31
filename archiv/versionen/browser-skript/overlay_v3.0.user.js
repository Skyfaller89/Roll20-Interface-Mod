// ==UserScript==
// @name         IniLeiste Overlay für Roll20
// @namespace    inileiste
// @version      3.0
// @description  Zeigt die Zugreihenfolge fest am oberen Bildschirmrand. Braucht die Mod IniLeiste ab 3.0 im Spiel.
// @match        https://app.roll20.net/editor
// @match        https://app.roll20.net/editor/*
// @run-at       document-idle
// @noframes
// @grant        none
// ==/UserScript==
(() => {
  'use strict';

  if (typeof document === 'undefined') {   // versehentlich als Roll20-Mod eingefügt
    log('FALSCHE DATEI: Das ist das Browser-Skript für Tampermonkey. Hier gehört IniLeiste.js hinein.');
    return;
  }

  // ---- Das kannst du anpassen ----
  const CFG = {
    size: 56,          // Porträtgröße der Wartenden in Pixeln
    activeFactor: 4 / 3,
    gap: 3,
    activeGap: 5,      // etwas mehr Luft neben der Figur am Zug
    side: 112,         // Breite der Verzierung links und rechts
    showValues: true   // false = ohne Initiativewerte
  };
  // --------------------------------

  const MARK = /INILEISTE1:([0-9a-f]+):/;
  const TOP = 4;       // Abstand der Porträts zum oberen Rand
  const TEXT = 20;     // Höhe des Initiativewerts
  const TIP = 0.12;    // Länge der Wimpelspitze im Verhältnis zur Porträtgröße
  let last = 0;
  let connected = false;
  let model = { list: [], next: false };
  const cards = new Map();

  // ---------- Oberfläche ----------
  const host = document.createElement('div');
  host.id = 'inileiste-overlay';
  host.style.cssText = `position:fixed;top:0;left:0;z-index:9000;pointer-events:none;display:none`;
  const root = host.attachShadow({ mode: 'open' });
  const css = document.createElement('style');
  const low = 100 / (1 + TIP);
  const PENNANT = `polygon(0 0,50% 8%,100% 0,100% ${low}%,50% 100%,0 ${low}%)`;
  css.textContent = `
    .band{position:absolute;top:0;left:0;right:0;height:${CFG.size + 8}px;background:#151f22f0;
      -webkit-mask:linear-gradient(90deg,#0000,#000 120px,#000 calc(100% - 120px),#0000);
      mask:linear-gradient(90deg,#0000,#000 120px,#000 calc(100% - 120px),#0000)}
    .bar{position:relative;transform-origin:top center;transition:width .4s ease,margin .4s ease}
    .deco{position:absolute;top:${TOP}px;width:106px;height:${CFG.size}px;fill:none;stroke:#7d8c92;stroke-width:1.6;opacity:.75}
    .l{left:0}.r{right:0;transform:scaleX(-1)}
    .card{position:absolute;top:${TOP}px;left:0;text-align:center;border-radius:3px;transition:transform .4s cubic-bezier(.2,.8,.2,1),width .4s,opacity .25s}
    .active{z-index:2;filter:drop-shadow(0 2px 5px #000a)}
    .rim{position:relative;width:100%;padding-bottom:100%;background:#0b0f11;transition:padding .4s,clip-path .4s,background .3s;
      clip-path:polygon(0 0,50% 0,100% 0,100% 100%,50% 100%,0 100%)}
    .active .rim{padding-bottom:${100 + TIP * 100}%;background:#dfe3e4;clip-path:${PENNANT}}
    .pic{position:absolute;inset:1px;display:flex;align-items:center;justify-content:center;overflow:hidden;background:#27323a;
      color:#fff;font:700 20px Georgia,serif;clip-path:polygon(0 0,50% 0,100% 0,100% 100%,50% 100%,0 100%);transition:clip-path .4s}
    .active .pic{inset:2px;clip-path:${PENNANT}}
    .pic.long{font-size:12px}
    .pic img,.pic video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
    .foe .pic{background:#8f1d1d}
    .pic::after{content:'';position:absolute;left:0;right:0;bottom:0;top:100%;background:linear-gradient(#ff2020cc,#b00808e6);mix-blend-mode:multiply;transition:top .5s}
    .wounds .h1 .pic::after{top:55%}.wounds .h2 .pic::after{top:28%}.wounds .h3 .pic::after{top:0}
    .down .rim{filter:grayscale(1) brightness(.5)}
    .down .rim::after{content:'✕';position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;font:700 34px/1 sans-serif}
    .down .val{opacity:.5}
    .num{position:absolute;right:3px;bottom:3px;z-index:2;padding:0 4px;border-radius:3px;background:#151f22e6;color:#fff;font:700 12px/16px sans-serif}
    .active .num{bottom:14%}
    .num:empty{display:none}
    .fx{position:absolute;left:2px;top:2px;z-index:2;display:flex;flex-direction:column;gap:1px;align-items:flex-start}
    .hid .fx{top:19px}
    .fx span{padding:0 3px;border-radius:3px;background:#151f22e6;color:#fff;font:600 11px/16px sans-serif;white-space:nowrap}
    .gm .fx span{pointer-events:auto;cursor:pointer}
    .gm .fx span:hover{background:#8f1d1d}
    .time{position:absolute;left:0;top:0;width:100%;height:3px;transform-origin:left;background:#dfe8ea}
    .clock{position:absolute;right:0;top:${CFG.size + 13}px;width:${CFG.side - 6}px;height:24px;text-align:center;color:#fff;
      font:700 15px/24px Georgia,serif;text-shadow:0 1px 3px #000,0 0 2px #000}
    .clock.late{color:#ff7a7a}
    .you{position:absolute;left:50%;top:${Math.round(CFG.size * 4 / 3) + 42}px;transform:translateX(-50%);padding:6px 16px;border-radius:16px;
      background:#151f22f2;border:1px solid #dfe3e4;color:#fff;font:700 15px/1.3 Georgia,serif;white-space:nowrap;opacity:0;transition:opacity .4s}
    .you.show{opacity:1}
    .bar:not(.wounds) .foe .pic::after{top:0;background:linear-gradient(#e0202055,#c0101099);mix-blend-mode:multiply}
    .foe:not(.active) .rim{background:#c22a2a}
    .hid .rim{background:repeating-linear-gradient(45deg,#dfe3e4 0 5px,#151f22 5px 10px)}
    .hid:not(.active) .pic{inset:3px}
    .hid .pic img,.hid .pic video{opacity:.5;filter:grayscale(.6)}
    .hid .val{opacity:.8}
    .eye{display:none;position:absolute;left:3px;top:3px;z-index:2;padding:1px 4px;border-radius:3px;background:#151f22e6;color:#fff;font:600 9px/12px sans-serif}
    .hid .eye{display:block}
    .round{position:absolute;left:0;top:${CFG.size + 13}px;width:${CFG.side - 6}px;height:24px;text-align:center;color:#fff;
      font:700 15px/24px Georgia,serif;text-shadow:0 1px 3px #000,0 0 2px #000}
    .gm .round{pointer-events:auto;cursor:text;border-radius:4px}
    .gm .round:hover{background:#151f22cc;outline:1px solid #dfe8ea88}
    .val{height:${TEXT}px;margin-top:5px;color:#fff;font:700 15px/${TEXT}px Georgia,serif;text-shadow:0 1px 3px #000,0 0 2px #000}
    .active .val{margin-top:1px;font-size:19px;animation:pulse 1.6s ease-in-out infinite}
    button{position:absolute;right:${CFG.side - 66}px;top:${CFG.size / 2 - 8}px;width:28px;height:28px;border-radius:50%;border:1px solid #dfe8ea99;
      background:#1d282ecc;color:#fff;font-size:13px;cursor:pointer;pointer-events:auto;padding:0}
    button.back{right:auto;left:${CFG.side - 66}px}
    button:hover,button:focus-visible{background:#33454f;outline:none;border-color:#fff}
    button.sort{right:auto;left:${CFG.side - 100}px;font-size:16px}
    button.add{right:${CFG.side - 100}px;font-size:18px}
    button.del{display:none;right:-5px;top:-1px;margin:0;width:18px;height:18px;font-size:10px;line-height:15px;background:#8f1d1d;z-index:3}
    .gm .card{pointer-events:auto}
    .gm .card:hover .del,.del:focus-visible{display:block}
    .gm .val{cursor:text;border-radius:4px}
    .gm .val:hover{background:#151f22cc;outline:1px solid #dfe8ea88}
    input{box-sizing:border-box;width:100%;height:100%;padding:0;text-align:center;font:inherit;color:#fff;background:#151f22;border:1px solid #fff;border-radius:4px;outline:none}
    .pop{position:absolute;right:0;top:${CFG.size + 14}px;width:210px;padding:8px;box-sizing:border-box;background:#151f22;color:#fff;border:1px solid #7d8c92;border-radius:6px;font:13px/1.35 sans-serif;pointer-events:auto;z-index:5}
    .pop input{height:28px;margin-top:6px;font-size:15px}
    .pop .row{margin-top:9px;padding-top:8px;border-top:1px solid #7d8c9266}
    .pop .short{width:44px}
    .pop select{width:100%;height:28px;margin-top:6px;background:#151f22;color:#fff;border:1px solid #fff;border-radius:4px;font:14px sans-serif}
    button.go{position:static;width:auto;height:28px;margin-left:6px;padding:0 12px;border-radius:4px}
    button[hidden],.pop[hidden]{display:none}
    @keyframes pulse{0%,100%{text-shadow:0 1px 3px #000,0 0 2px #000}50%{text-shadow:0 1px 3px #000,0 0 12px #fff}}
    @media (prefers-reduced-motion:reduce){.card,.bar,.rim,.pic{transition:none}.active .val{animation:none}}`;
  const bar = document.createElement('div');
  bar.className = 'bar';
  const nextBtn = document.createElement('button');
  nextBtn.textContent = '▶';
  nextBtn.title = 'Nächster Zug';
  nextBtn.setAttribute('aria-label', 'Nächster Zug');
  nextBtn.addEventListener('click', () => say('!leiste weiter'));
  const NS = 'http://www.w3.org/2000/svg';
  const deco = (cls) => {               // eigenes Eckornament: Linie, Bogen und innere Strebe
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', `deco ${cls}`);
    svg.setAttribute('viewBox', '0 0 106 56');
    svg.setAttribute('preserveAspectRatio', 'xMaxYMin meet');
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', 'M0 1H105V56M58 1Q66 12 82 11Q94 12 94 24Q93 38 105 47M82 11V1M94 24H105');
    svg.append(path);
    return svg;
  };
  const band = document.createElement('div');
  band.className = 'band';
  const backBtn = document.createElement('button');
  backBtn.className = 'back';
  backBtn.textContent = '◀';
  backBtn.title = 'Zug zurück';
  backBtn.setAttribute('aria-label', 'Zug zurück');
  backBtn.addEventListener('click', () => say('!leiste zurueck'));
  const mk = (cls, text, title, fn) => {
    const b = document.createElement('button');
    b.className = cls;
    b.textContent = text;
    b.title = title;
    b.setAttribute('aria-label', title);
    b.addEventListener('click', fn);
    return b;
  };
  const NUM = /^[+-]?\d+([.,]\d+)?$/;       // 17 setzt, +2 und -2 verändern

  // Kleines Feld: Wert für die auf der Karte ausgewählten Tokens
  const pop = document.createElement('div');
  pop.className = 'pop';
  // Zustände und Verstärkung, ebenfalls für die gewählten Tokens
  pop.hidden = true;
  pop.textContent = 'Initiative für die auf der Karte gewählten Tokens (Enter = übernehmen)';
  const popIn = document.createElement('input');
  popIn.placeholder = 'z. B. 17 oder +2';
  popIn.setAttribute('aria-label', 'Initiative');
  pop.append(popIn);
  const ICONS = { Vergiftet: '🤢', Betäubt: '💫', Blind: '🙈', Taub: '🔇', Bezaubert: '💕', Verängstigt: '😱', Festgesetzt: '⛓️', Gelähmt: '⚡',
    Versteinert: '🗿', Liegend: '⬇️', Unsichtbar: '👻', Gepackt: '✊', Bewusstlos: '💤', Kampfunfähig: '🚫', Erschöpft: '🥵', Konzentration: '🎯',
    Brennend: '🔥', Verflucht: '🔮', Gesegnet: '✨' };
  const popRow = (text, fields, fn) => {
    const row = document.createElement('div');
    row.className = 'row';
    const go = document.createElement('button');
    go.className = 'go';
    go.textContent = 'Setzen';
    go.setAttribute('aria-label', `${text} setzen`);
    go.addEventListener('click', () => { if (fn()) pop.hidden = true; });
    fields.forEach((f) => f.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') pop.hidden = true;
      if (e.key === 'Enter') go.click();
    }));
    row.append(text, ...fields, go);
    pop.append(row);
  };
  const rounds = (label, value) => {
    const el = document.createElement('input');
    el.value = value;
    el.className = 'short';
    el.title = label;
    el.setAttribute('aria-label', label);
    return el;
  };
  const condSel = document.createElement('select');
  condSel.setAttribute('aria-label', 'Zustand');
  Object.keys(ICONS).forEach((n) => condSel.append(new Option(`${ICONS[n]} ${n}`, n)));
  const condFor = rounds('Dauer in Runden, 0 = bis auf Weiteres', '3');
  popRow('Zustand und Dauer in Runden', [condSel, condFor], () => /^\d{1,3}$/.test(condFor.value.trim()) && say(`!leiste zustand ${condSel.value} ${condFor.value.trim()}`));
  const comeAt = rounds('Runde, in der die Verstärkung auftaucht', '3');
  popRow('Verstärkung taucht auf in Runde', [comeAt], () => /^\d{1,3}$/.test(comeAt.value.trim()) && say(`!leiste verstaerkung ${comeAt.value.trim()}`));
  popIn.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') pop.hidden = true;
    if (e.key !== 'Enter' || !NUM.test(popIn.value.trim())) return;
    say(`!leiste ini ${popIn.value.trim()}`);
    pop.hidden = true;
  });
  const sortBtn = mk('sort', '⇅', 'Von hoch nach niedrig sortieren', () => say('!leiste sortieren'));
  const addBtn = mk('add', '+', 'Wert, Zustand oder Verstärkung für gewählte Tokens', () => {
    pop.hidden = !pop.hidden;
    popIn.value = '';
    if (!pop.hidden) popIn.focus();
  });
  bar.append(deco('l'), deco('r'), backBtn, nextBtn, sortBtn, addBtn, pop);
  // Klicks und Tasten in der Leiste sollen in Roll20 nichts auslösen
  ['mousedown', 'pointerdown', 'dblclick', 'keydown', 'keyup', 'keypress'].forEach((t) => host.addEventListener(t, (e) => e.stopPropagation()));

  // Rundenzähler, für den SL anklickbar
  const roundEl = document.createElement('div');
  roundEl.className = 'round';
  let roundEdit = false;
  const showRound = () => {
    if (roundEdit) return;
    roundEl.textContent = model.round ? `Runde ${model.round}` : '';
    roundEl.title = model.gm ? 'Klicken, um die Runde zu ändern' : '';
  };
  roundEl.addEventListener('click', () => {
    if (!model.gm || roundEdit) return;
    roundEdit = true;
    const box = document.createElement('input');
    box.setAttribute('aria-label', 'Runde');
    box.value = model.round;
    roundEl.replaceChildren(box);
    box.focus();
    box.select();
    const close = (save) => {
      if (!roundEdit) return;
      roundEdit = false;
      const v = box.value.trim();
      showRound();
      if (save && /^[+-]?\d{1,4}$/.test(v) && v !== String(model.round)) say(`!leiste runde ${v}`);
    };
    box.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') close(true);
      if (e.key === 'Escape') close(false);
    });
    box.addEventListener('blur', () => close(true));
  });
  bar.append(roundEl);

  // Zug-Timer: Balken ganz oben und Uhr rechts, läuft im Browser selbst weiter
  const timeEl = document.createElement('div');
  timeEl.className = 'time';
  const clockEl = document.createElement('div');
  clockEl.className = 'clock';
  let timeEnd = 0;
  let timeRun = null;
  const showClock = () => {
    if (!model.time) return;
    const t = Math.ceil(Math.max(0, timeEnd - performance.now()) / 1000);
    clockEl.textContent = t ? `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` : 'Zeit!';
    clockEl.classList.toggle('late', t <= 10);
  };
  const showTime = () => {
    if (timeRun) timeRun.cancel();
    timeRun = null;
    timeEl.style.display = clockEl.style.display = model.time ? '' : 'none';
    if (!model.time) return;
    const { total, left } = model.time;
    timeEnd = performance.now() + left;
    timeRun = timeEl.animate([
      { transform: `scaleX(${left / total})`, background: '#dfe8ea' },
      { transform: `scaleX(${(left / total) * 0.25})`, background: '#dfe8ea', offset: 0.75 },
      { transform: 'scaleX(0)', background: '#ff3030' }
    ], { duration: Math.max(1, left), fill: 'forwards' });
    showClock();
  };
  setInterval(showClock, 500);

  // Hinweis an den Spieler selbst
  const youEl = document.createElement('div');
  youEl.className = 'you';
  youEl.setAttribute('role', 'status');
  let youSig = '';
  let youTimer = null;
  const showYou = () => {
    const act = model.list.find((m) => m.active);
    const sig = model.you ? `${model.you}|${act ? act.key : ''}|${model.round}` : '';
    if (sig === youSig) return;
    youSig = sig;
    clearTimeout(youTimer);
    youEl.classList.toggle('show', Boolean(sig));
    if (!sig) return;
    youEl.textContent = model.you === 'now' ? 'Du bist am Zug!' : 'Du bist als Nächstes dran';
    youTimer = setTimeout(() => youEl.classList.remove('show'), 7000);
  };
  bar.append(timeEl, clockEl, youEl);

  // Initiativewert direkt in der Leiste ändern
  const edit = (c) => {
    if (!model.gm || !c.id || c.editing) return;
    const old = c.val.textContent;
    const box = document.createElement('input');
    c.editing = true;
    box.value = NUM.test(old) ? old : '';
    c.val.replaceChildren(box);
    box.focus();
    box.select();
    const close = (save) => {
      if (!c.editing) return;
      c.editing = false;
      const v = box.value.trim();
      const ok = save && NUM.test(v) && v !== old;
      c.val.textContent = ok && !/^[+-]/.test(v) ? v : c.shown;
      if (ok) say(`!leiste wert ${c.id} ${v}`);
    };
    box.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') close(true);
      if (e.key === 'Escape') close(false);
    });
    box.addEventListener('blur', () => close(true));
  };
  root.append(css, band, bar);

  const okUrl = (u) => {
    try { const x = new URL(u); return x.protocol === 'https:' && /(^|\.)(d20\.io|roll20\.net|amazonaws\.com)$/.test(x.hostname); } catch (e) { return false; }
  };

  const setPicture = (card, m) => {
    const id = `${m.src}|${m.alt}|${m.label}`;
    if (card.picId === id) return;
    card.picId = id;
    card.pic.textContent = m.label;      // bleibt sichtbar, falls das Bild nicht lädt
    card.pic.classList.toggle('long', m.label.length > 2);
    const urls = [...new Set([m.src, m.alt])].filter(okUrl);
    const load = () => {
      const u = urls.shift();
      if (!u || card.picId !== id) return;
      const film = /\.(webm|mp4)(\?|$)/i.test(u);
      const el = document.createElement(film ? 'video' : 'img');
      if (film) Object.assign(el, { muted: true, loop: true, autoplay: true, playsInline: true });
      el.addEventListener(film ? 'loadeddata' : 'load', () => { if (card.picId === id) card.pic.replaceChildren(el); });
      el.addEventListener('error', load);
      el.src = u;
    };
    load();
  };

  const put = (c, x, s) => {
    c.el.style.width = `${s}px`;
    c.el.style.transform = `translateX(${x}px)`;
    c.x = x;
  };

  // Zustände als kleine Symbole mit Restrunden, der SL entfernt sie per Klick
  const showFx = (c, list) => {
    const sig = JSON.stringify([list, model.gm]);
    if (c.fxSig === sig) return;
    c.fxSig = sig;
    const text = (f) => `${f.n}${f.l ? `, noch ${f.l} ${f.l === 1 ? 'Runde' : 'Runden'}` : ''}`;
    const shown = list.length > 3 ? list.slice(0, 2) : list;
    const chips = shown.map((f) => {
      const el = document.createElement('span');
      el.textContent = `${ICONS[f.n] || f.n.slice(0, 3)}${f.l || ''}`;
      el.title = text(f) + (model.gm ? ' (Klick entfernt)' : '');
      el.addEventListener('click', () => { if (model.gm && c.id) say(`!leiste zustandweg ${c.id} ${f.n}`); });
      return el;
    });
    if (shown.length < list.length) {
      const el = document.createElement('span');
      el.textContent = `+${list.length - shown.length}`;
      el.title = list.slice(shown.length).map(text).join('\n');
      chips.push(el);
    }
    c.fx.replaceChildren(...chips);
  };

  const newCard = () => {
    const el = document.createElement('div');
    const pic = document.createElement('div');
    const val = document.createElement('div');
    const rim = document.createElement('div');
    rim.className = 'rim';
    rim.append(pic);
    pic.className = 'pic';
    val.className = 'val';
    const del = mk('del', '✕', 'Aus der Zugreihenfolge entfernen', () => { if (model.gm && c.id) say(`!leiste weg ${c.id}`); });
    const eye = document.createElement('div');
    eye.className = 'eye';
    eye.textContent = 'verdeckt';
    const fx = document.createElement('div');
    fx.className = 'fx';
    const count = document.createElement('div');
    count.className = 'num';
    rim.append(count);
    el.append(rim, val, eye, fx, del);
    el.style.opacity = '0';
    bar.append(el);
    const c = { el, pic, val, eye, fx, count, x: 0 };
    val.addEventListener('click', () => edit(c));
    return c;
  };

  // Seitenleiste freihalten und die Leiste bei vielen Kämpfern verkleinern
  const fit = () => {
    const side = document.getElementById('rightsidebar');
    const r = side && side.getBoundingClientRect();
    const free = r && r.width > 0 && r.left > window.innerWidth / 2 ? Math.min(r.left, window.innerWidth) : window.innerWidth;
    const w = parseFloat(bar.style.width) || 0;
    host.style.width = `${free}px`;
    bar.style.marginLeft = `${(free - w) / 2}px`;
    bar.style.transform = `scale(${Math.min(1, free / (w || 1))})`;
  };

  const render = () => {
    const list = model.list;
    host.style.display = list.length ? 'block' : 'none';
    const keep = new Set(list.map((m) => m.key));
    cards.forEach((c, k) => { if (!keep.has(k)) { c.el.remove(); cards.delete(k); } });
    if (!list.length) return;
    showRound();
    nextBtn.hidden = !model.next;
    [backBtn, sortBtn, addBtn].forEach((b) => { b.hidden = !model.gm; });
    if (!model.gm) pop.hidden = true;
    bar.classList.toggle('gm', Boolean(model.gm));
    bar.classList.toggle('wounds', Boolean(model.wounds));
    showTime();
    showYou();
    const big = Math.round(CFG.size * CFG.activeFactor);
    let x = CFG.side;
    list.forEach((m, i) => {
      if (m.active && i) x += CFG.activeGap;
      const s = m.active ? big : CFG.size;
      let c = cards.get(m.key);
      const fresh = !c;
      if (fresh) { c = newCard(); cards.set(m.key, c); put(c, x + 40, s); void c.el.offsetWidth; }
      c.el.className = `card ${m.side === 'ally' || m.side === 'foe' ? m.side : ''} ${m.active ? 'active' : ''} ${m.hidden ? 'hid' : ''} ${m.down ? 'down' : `h${Number(m.hurt) || 0}`}`;
      c.eye.textContent = m.reinf ? `ab R. ${m.reinf}` : 'verdeckt';
      c.count.textContent = m.count > 1 ? (m.nth ? `${m.nth}/${m.count}` : `×${m.count}`) : '';
      showFx(c, m.fx || []);
      c.id = m.id;
      c.shown = CFG.showValues ? m.value : '';
      if (!c.editing) c.val.textContent = c.shown;
      c.val.title = model.gm ? 'Klicken, um den Wert zu ändern' : '';
      setPicture(c, m);
      put(c, x, s);
      c.el.style.opacity = '1';
      x += s + CFG.gap + (m.active ? CFG.activeGap : 0);
    });
    bar.style.width = `${x - CFG.gap + CFG.side}px`;
    bar.style.height = `${TOP + CFG.size + 4}px`;
    fit();
  };

  // Kleine Statusmeldung oben links, damit man sieht, woran es hängt
  const note = document.createElement('div');
  note.style.cssText = 'position:fixed;top:8px;left:70px;z-index:9001;padding:8px 12px;border-radius:6px;background:#151f22;color:#fff;font:14px/1.4 sans-serif;max-width:360px;cursor:pointer;box-shadow:0 2px 10px #0008';
  note.title = 'Klicken zum Ausblenden';
  note.addEventListener('click', () => note.remove());
  const tell = (text, ms) => {
    note.textContent = text;
    document.body.append(note);
    if (ms) setTimeout(() => { if (note.textContent === text) note.remove(); }, ms);
  };

  // ---------- Verbindung zur Mod über den Chat ----------
  const say = (text) => {
    const box = document.getElementById('textchat-input');
    const txt = box && box.querySelector('textarea');
    const btn = box && box.querySelector('button');
    if (!txt || !btn) return false;
    const draft = [txt.value, txt.selectionStart, txt.selectionEnd];
    txt.value = text;
    btn.click();
    txt.value = draft[0];
    try { txt.setSelectionRange(draft[1], draft[2]); } catch (e) { /* egal */ }
    return true;
  };

  const read = (node) => {
    if (node.nodeType !== 1) return;
    const hit = MARK.exec(node.textContent || '');
    if (!hit) return;
    const msgs = node.matches('.message') ? [node] : [...node.querySelectorAll('.message')];
    (msgs.length ? msgs : [node]).forEach((el) => {
      const m = MARK.exec(el.textContent || '');
      if (!m) return;
      el.style.setProperty('display', 'none', 'important');
      try {
        const data = JSON.parse(decodeURIComponent(m[1].match(/../g).map((h) => String.fromCharCode(parseInt(h, 16))).join('')));
        if (!Array.isArray(data.list) || data.t < last) return;
        last = data.t;
        if (!connected) tell('IniLeiste: verbunden ✓', 4000);
        connected = true;
        model = data;
        render();
      } catch (e) { console.warn('IniLeiste Overlay:', e); }
    });
  };

  const start = () => {
    const chat = document.getElementById('textchat');
    if (!chat || !document.getElementById('textchat-input')) { setTimeout(start, 1000); return; }
    document.body.append(host);
    read(chat);
    new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach(read))).observe(chat, { childList: true, subtree: true });
    window.addEventListener('resize', fit);
    setInterval(fit, 1000);              // Seitenleiste ein- oder ausgeklappt
    let tries = 0;
    tell('IniLeiste: verbinde mit der Mod …');
    const connect = () => {
      if (connected) return;
      if (tries >= 2) tell('IniLeiste: Die Mod antwortet nicht. Bitte in Roll20 unter Mod-Skripte prüfen, ob IniLeiste.js läuft.');
      if (tries >= 8) return;
      tries += 1;
      say('!leiste verbinden');
      setTimeout(connect, 8000);
    };
    setTimeout(connect, 3000);
    setInterval(() => { if (connected) say('!leiste verbinden still'); }, 120000);
  };
  start();
})();
