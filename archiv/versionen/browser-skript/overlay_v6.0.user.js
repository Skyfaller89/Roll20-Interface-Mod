// ==UserScript==
// @name         Interface Update für Roll20
// @namespace    inileiste
// @version      6.0
// @description  Feste Leiste mit Initiative, Heiltränken, Aktionen, Journal, Beute, Kalender, Pointer und Ping. Braucht die Mod Interface Update ab 6.0 im Spiel.
// @match        https://app.roll20.net/editor
// @match        https://app.roll20.net/editor/*
// @run-at       document-idle
// @noframes
// @grant        none
// ==/UserScript==
(() => {
  'use strict';

  if (typeof document === 'undefined') {   // versehentlich als Roll20-Mod eingefügt
    log('FALSCHE DATEI: Das ist das Browser-Skript für Tampermonkey. Hier gehört InterfaceUpdate.js hinein.');
    return;
  }

  // ---- Das kannst du anpassen ----
  const CFG = {
    size: 56,          // Porträtgröße der Wartenden in Pixeln
    activeFactor: 4 / 3,
    gap: 3,
    activeGap: 5,      // etwas mehr Luft neben der Figur am Zug
    side: 214          // Breite der Verzierung links und rechts
  };
  // --------------------------------

  // ---------- Persönliche Einstellungen, gelten nur in diesem Browser ----------
  const STORE = 'inileiste-einstellungen';
  const DEFAULTS = { clear: 6, size: 100, values: true, deco: true, hints: true, pointer: true, key: 'KeyB', keyName: 'B', latch: false, share: true, noteKey: 'KeyJ', noteName: 'J', ping: true, pingKey: 'KeyX', pingName: 'X', acts: true };
  const prefs = { ...DEFAULTS };
  try {
    const old = JSON.parse(localStorage.getItem(STORE)) || {};
    Object.keys(DEFAULTS).forEach((k) => { if (typeof old[k] === typeof DEFAULTS[k]) prefs[k] = old[k]; });
  } catch (e) { /* dann gelten die Standardwerte */ }
  const savePrefs = () => { try { localStorage.setItem(STORE, JSON.stringify(prefs)); } catch (e) { /* nur bis zum Neuladen */ } };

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
    .band{position:absolute;top:0;left:0;right:0;height:calc(${CFG.size + 8}px * var(--scale,1));background:#151f22;opacity:var(--solid,.94);
      -webkit-mask:linear-gradient(90deg,#0000,#000 120px,#000 calc(100% - 120px),#0000);
      mask:linear-gradient(90deg,#0000,#000 120px,#000 calc(100% - 120px),#0000)}
    .bar{position:relative;transform-origin:top center;transition:width .4s ease,margin .4s ease}
    .deco{position:absolute;top:${TOP}px;width:106px;height:${CFG.size}px;fill:none;stroke:#7d8c92;stroke-width:1.6;opacity:.75}
    .l{left:${CFG.side - 112}px}.r{right:${CFG.side - 112}px;transform:scaleX(-1)}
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
    .ds{position:absolute;left:0;right:0;bottom:3px;z-index:2;display:none;justify-content:center}
    .ds.on{display:flex}.card:not(.active) .pips{gap:1.5px;padding:2px 3px}.card:not(.active) .pips i{width:5px;height:5px}.active .ds{bottom:16%}
    .pips{display:inline-flex;gap:2px;padding:2px 4px;border-radius:8px;background:#151f22e6;font:600 10px/10px sans-serif;color:#fff}
    .pips i{width:7px;height:7px;border-radius:50%;box-sizing:border-box;border:1px solid #6fd08c}.pips i.f{border-color:#ff7a7a}
    .pips i.on{background:#6fd08c}.pips i.f.on{background:#ff5a5a}.pips i.gap{border:0;width:2px}
    .dead .rim{filter:grayscale(1) brightness(.45)}
    .re{position:absolute;left:3px;bottom:3px;z-index:2;display:none;width:16px;height:16px;border-radius:50%;background:#151f22e6}
    .re.on{display:block}.re svg{display:block;width:14px;height:14px;margin:1px}.active .re{bottom:16%}
    .under{position:absolute;left:50%;top:${Math.round(CFG.size * 4 / 3) + 42}px;transform:translateX(-50%);z-index:4;display:flex;flex-direction:column;align-items:center;gap:7px}
    .acts4{display:flex;align-items:center;gap:4px;padding:4px 6px;border-radius:16px;background:#151f22e6;color:#fff;font:12px/1 sans-serif;white-space:nowrap}
    .acts4>span{padding:0 4px;max-width:110px;overflow:hidden;text-overflow:ellipsis}
    .acts4 button,.ask button{position:static;width:auto;height:26px;border-radius:13px;padding:0 9px 0 6px;font-size:12px;display:inline-flex;align-items:center;gap:5px}
    .acts4 svg,.pop .mini svg{width:14px;height:14px;flex:none}
    .acts4 button[aria-pressed=true],.pop .mini[aria-pressed=true]{opacity:.5;text-decoration:line-through}
    .acts4 button[aria-pressed=true] svg,.pop .mini[aria-pressed=true] svg,.re svg{filter:grayscale(1)}
    .acts4[hidden],.ask[hidden]{display:none}
    .ask{padding:10px 14px;border-radius:8px;border:1px solid #d9b45a;background:#151f22f5;color:#fff;font:14px/1.4 sans-serif;text-align:center;pointer-events:auto;box-shadow:0 4px 18px #000a}
    .ask div+div{margin-top:7px}.ask .set2+.ask1{margin-top:12px;padding-top:12px;border-top:1px solid #7d8c9266}
    .ask .set2{display:flex;gap:6px;justify-content:center}.ask button{padding:0 11px}.ask button:disabled{opacity:.5}
    .ask .main{background:#d9b45a;border-color:#d9b45a;color:#151f22;font-weight:700}.ask .main:hover{background:#efcf7f}
    .ask .pips{margin-left:8px;vertical-align:1px}
    button.cal{right:auto;left:0;top:${CFG.size + 39}px;width:${CFG.side - 6}px;height:22px;border:0;border-radius:4px;background:none;font:13px/22px sans-serif;text-shadow:0 1px 3px #000,0 0 2px #000;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    button.cal:hover{background:#151f22cc}
    .pop.cal-pop{right:auto;left:0;top:${CFG.size + 66}px;width:270px;max-height:calc((100vh - 150px) / var(--scale,1));overflow:auto}
    .pop .hint{margin-top:6px;padding:6px;border-radius:4px;background:#3a2f16;font-size:12px}
    .pop .line select{margin:0;min-width:0;flex:1}.pop.cal-pop *+b{margin-top:14px}.pop .line .long{flex:1;width:0;min-width:0;text-align:left;padding:0 8px}
    .pop .way{height:8px;margin:8px 0 4px;border-radius:4px;background:#0b0f11;overflow:hidden}.pop .way i{display:block;height:100%;background:#d9b45a}
    button.area{right:${CFG.side - 202}px;font-size:14px}
    .pop .mini{display:flex;align-items:center;justify-content:center}
    .pop .pip{border-radius:50%!important;width:22px!important;height:22px!important;flex:none!important;border:2px solid #6fd08c}.pop .pip.on{background:#6fd08c}.pop .pip.f{border-color:#ff5a5a}.pop .pip.f.on{background:#ff5a5a}
    .pop .line em{font-style:normal;font-size:12px;align-self:center;min-width:76px}
    .fx{position:absolute;left:2px;top:2px;z-index:2;display:flex;flex-direction:column;gap:1px;align-items:flex-start}
    .hid .fx{top:19px}
    .fx span{padding:0 3px;border-radius:3px;background:#151f22e6;color:#fff;font:600 11px/16px sans-serif;white-space:nowrap}
    .gm .fx span{pointer-events:auto;cursor:pointer}
    .gm .fx span:hover{background:#8f1d1d}
    .time{position:absolute;left:0;top:0;width:100%;height:3px;transform-origin:left;background:#dfe8ea}
    .clock{position:absolute;right:0;top:${CFG.size + 13}px;width:${CFG.side - 6}px;height:24px;text-align:center;color:#fff;
      font:700 15px/24px Georgia,serif;text-shadow:0 1px 3px #000,0 0 2px #000}
    .clock.late{color:#ff7a7a}
    .you{padding:6px 16px;border-radius:16px;
      background:#151f22f2;border:1px solid #dfe3e4;color:#fff;font:700 15px/1.3 Georgia,serif;white-space:nowrap;opacity:0;height:0;margin:0;padding-top:0!important;padding-bottom:0!important;border-width:0!important;overflow:hidden;transition:opacity .4s}
    .you.show{opacity:1;height:auto;padding:6px 16px!important;border-width:1px!important}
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
    button.ini{right:auto;left:${CFG.side - 134}px}
    button.pot{right:${CFG.side - 134}px}
    button.ini,button.pot{border-color:#d9b45a;background:#2c2618}
    button.ini svg,button.pot svg{display:block;width:20px;height:20px;margin:3px}
    button.call{animation:call 1.1s ease-in-out infinite}
    @keyframes call{0%,100%{box-shadow:0 0 0 0 #f0b93a00}50%{box-shadow:0 0 12px 4px #f0b93acc}}
    .pop.left{right:auto;left:0}
    .pop.card-pop{right:auto;width:224px}
    .pop b{display:block;font-size:14px}
    .pop button+b{margin-top:12px}
    .pop.wide-pop{width:262px}
    .pop .wide,.pop .flask{position:static;display:flex;align-items:center;gap:8px;width:100%;height:auto;min-height:32px;margin-top:6px;padding:3px 10px;border-radius:4px;font-size:14px;text-align:left}
    .pop .flask svg{flex:none;width:28px;height:28px}
    .pop .flask small{margin-left:auto;opacity:.75;font-size:12px}
    .pop .line{display:flex;gap:6px;margin-top:6px}
    .pop .line input{width:56px;margin:0;flex:none}
    .pop .line button{position:static;flex:1;width:auto;height:28px;padding:0 6px;border-radius:4px}
    .pop .hurt{background:#8f1d1d}.pop .heal{background:#1f6b3a}
    .gm .rim{cursor:pointer}
    button.book{right:auto;left:${CFG.side - 168}px;font-size:14px}
    button.ping{right:auto;left:${CFG.side - 202}px}
    button.ping svg{display:block;width:18px;height:18px;margin:4px}
    button.book.new::after{content:'';position:absolute;right:-2px;top:-2px;width:9px;height:9px;border-radius:50%;background:#f0b93a}
    button.gear{right:${CFG.side - 168}px;font-size:16px}
    .nodeco .deco{display:none}
    .pop.wide-pop{max-height:calc((100vh - 90px) / var(--scale,1));overflow:auto}
    .pop label+b,.pop .tick+b{margin-top:14px;padding-top:10px;border-top:1px solid #7d8c9266}
    .pop .set{display:block;margin-top:10px}
    .pop .set span{display:flex;justify-content:space-between}
    .pop input[type=range]{width:100%;height:22px;margin:2px 0 0;padding:0;border:0;background:none;accent-color:#d9b45a;cursor:pointer}
    .pop .tick{display:flex;align-items:center;gap:8px;margin-top:9px;cursor:pointer}
    .pop input[type=checkbox]{flex:none;width:16px;height:16px;margin:0;accent-color:#d9b45a;cursor:pointer}
    .pop input:focus-visible{outline:2px solid #d9b45a;outline-offset:2px}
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
    .win,.jot{position:absolute;right:14px;top:112px;width:min(390px,calc(100% - 28px));max-height:calc(100vh - 130px);display:flex;flex-direction:column;box-sizing:border-box;padding:12px;
      background:#151f22;color:#fff;border:1px solid #7d8c92;border-radius:8px;box-shadow:0 6px 24px #000a;font:14px/1.45 sans-serif;pointer-events:auto;z-index:6}
    .win{height:min(620px,calc(100vh - 130px));overflow:hidden}
    .jot{right:auto;left:50%;transform:translateX(-50%);z-index:7}
    .win[hidden],.jot[hidden],.win [hidden],.jot [hidden]{display:none!important}
    .win b,.jot b{font-size:16px}
    .win button,.jot button{position:static;width:auto;height:28px;padding:0 10px;border-radius:4px;font-size:13px}
    .win button:disabled{opacity:.45;cursor:not-allowed}
    .win .main,.jot .main{background:#d9b45a;border-color:#d9b45a;color:#151f22;font-weight:700}
    .win .main:hover,.jot .main:hover{background:#efcf7f}
    .win .head{display:flex;justify-content:space-between;align-items:center}
    .win .tabs{display:flex;gap:4px;margin-top:8px}
    .win .tabs button{flex:1}
    .win .tabs button[aria-pressed=true]{background:#dfe3e4;color:#151f22;font-weight:700}
    .win .tools{display:flex;gap:6px;margin-top:8px}
    .win .tools input{flex:1;height:30px;text-align:left;padding:0 8px}
    .win select{height:30px;max-width:150px;background:#151f22;color:#fff;border:1px solid #7d8c92;border-radius:4px;font:13px sans-serif}
    .win .list{flex:1;overflow:auto;margin-top:8px;padding-right:4px}
    .win .day{position:sticky;top:0;padding:4px 0;background:#151f22;color:#d9b45a;font-weight:700;font-size:13px}
    .win .entry{margin:0 0 8px;padding:8px 10px;background:#1f2c31;border-radius:6px}
    .win .erledigt .text,.win .gescheitert .text{opacity:.65}
    .win .entry select{float:right;height:26px;margin-left:8px}
    .win .entry b{overflow-wrap:anywhere}
    .win .text b{display:inline;font-size:inherit}.text{overflow-wrap:anywhere}.text p,.text ul,.text h4{margin:4px 0}.text ul{padding-left:20px}.text h4{font-size:15px}.text a{color:#8fc7ff}
    .win .meta{margin-top:4px;color:#a9b8bd;font-size:12px}
    .win .acts{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}
    .win .acts button{height:24px;padding:0 8px;font-size:12px;background:none}
    .win .acts button:hover{background:#33454f}
    .win .empty{padding:28px 12px;text-align:center;color:#a9b8bd}
    .foot{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;align-items:center;margin-top:10px}
    .jot .tick{display:flex;align-items:center;gap:6px;margin-right:auto;cursor:pointer}
    .jot input[type=checkbox]{flex:none;width:16px;height:16px;accent-color:#d9b45a}
    .win textarea,.jot textarea{box-sizing:border-box;width:100%;margin-top:8px;padding:8px;background:#0f1719;color:#fff;border:1px solid #7d8c92;border-radius:4px;font:14px/1.45 sans-serif;resize:vertical}
    .win .edit input{height:32px;text-align:left;padding:0 8px;font-weight:700}
    .win .format{display:flex;gap:4px;margin-top:8px}.win .bold{font-weight:800}.win .ital{font-style:italic}
    .win .look{margin-top:8px;padding:8px;border:1px dashed #7d8c9288;border-radius:4px;min-height:24px}
    .win .warn{margin-bottom:8px;padding:8px;background:#3a2f16;border-radius:4px;font-size:13px}
    .win .purse{display:grid;grid-template-columns:repeat(5,1fr);gap:5px;text-align:center}
    .win .purse b{display:block;font-size:17px}.win .purse small{color:#a9b8bd}
    .win .purse input{height:28px;margin-top:4px}
    .win .row2{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:8px}.win .row2 input{height:28px;width:48px}.win .row2 .grow{flex:1;width:auto;min-width:0;text-align:left;padding:0 8px}
    .win .row2+.day,.win .row2+div .day{margin-top:8px}.win .row2 .tick{display:flex;align-items:center;gap:6px;margin-right:auto}.win input[type=checkbox]{flex:none;width:16px!important;height:16px!important;accent-color:#d9b45a}
    .win .item{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:5px;padding:7px 9px;background:#1f2c31;border-radius:6px}
    .win .item .what{flex:1 1 130px;min-width:0;overflow-wrap:anywhere}.win .item small{display:block;color:#a9b8bd}
    .win .item select,.win .item button,.win .item input{height:26px;font-size:12px}.win .item input{width:40px}.win .item select{max-width:130px}.win .item button{background:none;padding:0 8px}.win .item button:hover{background:#33454f}
    .win .hiddenitem{border:1px dashed #d9b45a}
    .win details{margin-top:10px;color:#a9b8bd;font-size:12px}.win summary{cursor:pointer}
    .win :focus-visible,.jot :focus-visible{outline:2px solid #d9b45a;outline-offset:1px}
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
    if (!only(pop)) return;
    popIn.value = '';
    popIn.focus();
  });
  // ---------- Heiltränke und Initiative, für Spieler und SL ----------
  const POTIONS = [
    ['klein', 'Heiltrank', '2W4+2', '#e0454f', 0.34], ['gross', 'Großer Heiltrank', '4W4+4', '#e8364a', 0.5],
    ['ueberlegen', 'Überlegener Heiltrank', '8W4+8', '#d92a78', 0.68], ['vorzueglich', 'Vorzüglicher Heiltrank', '10W4+20', '#f0b93a', 0.86]
  ];
  const draw = (markup) => {
    const t = document.createElement('template');
    t.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true">${markup}</svg>`;
    return t.content.firstChild;
  };
  // Eigenes Flaschensymbol: je stärker der Trank, desto voller und bauchiger
  let flaskNo = 0;
  const flask = (color, fill, n) => {
    flaskNo += 1;
    const id = `f${flaskNo}`;       // eindeutig, sonst beschneiden sich die Symbole gegenseitig
    const w = 7 + n * 1.2;
    const body = `M13 10V5h6v5c${w - 3} 2 ${w} 6 ${w} 10 0 5-3 8-${w} 8h-6c-${w - 3} 0-${w}-3-${w}-8 0-4 3-8 ${w}-10z`;
    const y = 29 - 18 * fill;
    return draw(`<clipPath id="${id}"><path d="${body}"/></clipPath><path d="${body}" fill="#cfe4ea33"/>
      <g clip-path="url(#${id})"><rect x="0" y="${y}" width="32" height="32" fill="${color}"/><ellipse cx="16" cy="${y}" rx="14" ry="1.6" fill="#fff" opacity=".45"/>
      <circle cx="13" cy="25" r="1.3" fill="#fff" opacity=".6"/><circle cx="19" cy="22" r="1" fill="#fff" opacity=".6"/></g>
      <path d="${body}" fill="none" stroke="#eef4f6" stroke-width="1.5" stroke-linejoin="round"/><rect x="12" y="2" width="8" height="4" rx="1" fill="#a8743c"/>
      ${n === 3 ? '<path d="M27 3l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z" fill="#ffe9a8"/>' : ''}`);
  };
  const newPop = (cls) => {
    const el = document.createElement('div');
    el.className = `pop ${cls}`;
    el.hidden = true;
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape') el.hidden = true; });
    bar.append(el);
    return el;
  };
  const wide = (cls, text, fn) => {
    const b = document.createElement('button');
    b.className = cls;
    b.textContent = text;
    b.addEventListener('click', fn);
    return b;
  };
  const heading = (text) => { const b = document.createElement('b'); b.textContent = text; return b; };
  const only = (el) => {                // immer nur ein Feld offen
    const open = el.hidden;
    [pop, potPop, iniPop, cardPop, setPop, calPop, areaPop].forEach((p) => { p.hidden = true; });
    el.hidden = !open;
    return open;
  };
  const potionRows = (target, close) => POTIONS.map(([id, name, dice, color, fill], n) => {
    const b = wide('flask', '', () => { say(`!leiste trank ${id}${target() ? ` ${target()}` : ''}`); close(); });
    const small = document.createElement('small');
    small.textContent = dice;
    b.append(flask(color, fill, n), name, small);
    b.setAttribute('aria-label', `${name} ${dice}`);
    return b;
  });

  const potPop = newPop('wide-pop');
  const potBtn = mk('pot', '', 'Heiltrank trinken', () => {
    if (!only(potPop)) return;
    potPop.replaceChildren(heading(model.gm ? 'Heiltrank für die gewählten Tokens' : 'Heiltrank für deine Figur'), ...potionRows(() => '', () => { potPop.hidden = true; }));
  });
  potBtn.append(flask('#e8364a', 0.6, 1));

  const iniPop = newPop('left');
  const iniBtn = mk('ini', '', 'Initiative', () => {
    if (!only(iniPop)) return;
    const go = (cmd) => () => { say(`!leiste ${cmd}`); iniPop.hidden = true; };
    const modes = [['Normal', 'normal'], ['Vorteil', 'vorteil'], ['Nachteil', 'nachteil']];
    const rollRow = document.createElement('div');
    rollRow.className = 'line';
    rollRow.append(...modes.map(([t, m]) => wide('', t, go(`initiative ${m}`))));
    if (!model.gm) { iniPop.replaceChildren(heading('Initiative würfeln'), rollRow); return; }
    const clear = wide('wide', 'Leiste leeren', () => {
      if (clear.dataset.sure) go('leeren ja')();
      else { clear.dataset.sure = '1'; clear.textContent = 'Wirklich leeren? Noch einmal klicken'; }
    });
    iniPop.replaceChildren(heading('Initiative'),
      wide('wide', '1. Alle würfeln lassen', go('aufruf')), wide('wide', '2. Kampf starten (Runde 1)', go('start')),
      heading('Nur gewählte Tokens würfeln'), rollRow, clear);
  });
  iniBtn.append(draw('<path d="M16 2l12.500 7v14L16 30 3.500 23V9z" fill="#3a2f16" stroke="#f0d58a" stroke-width="1.600" stroke-linejoin="round"/><path d="M16 2v6M3.500 9L8 21M28.500 9L24 21M16 8L8 21h16zM3.500 9L16 8l12.500 1M3.500 23L8 21l8 9 8-9 4.500 2" fill="none" stroke="#f0d58a" stroke-width="1.200" stroke-linejoin="round"/>'));

  // ---------- Aktionen abhaken, offene Würfe, Todesrettung ----------
  const ACTS = [
    ['a', 'Aktion', '<circle cx="16" cy="16" r="12" fill="#5fc27e"/>'],
    ['b', 'Bonus', '<path d="M16 4l13 23H3z" fill="#f0973a"/>'],
    ['r', 'Reaktion', '<path d="M27 25V17c0-5-4-8-9-8h-6V3L2 12l10 9v-6h6c2 0 3 1 3 3v7z" fill="#c58af0"/>'],
    ['w', 'Bewegung', '<path d="M4 6l10 10L4 26M16 6l10 10-10 10" fill="none" stroke="#6fb6ff" stroke-width="5"/>']
  ];
  const under = document.createElement('div');
  under.className = 'under';
  const actsEl = document.createElement('div');
  actsEl.className = 'acts4';
  actsEl.hidden = true;
  let actsSig = '';
  const showActs = () => {
    const a = prefs.acts && model.acts;
    const sig = JSON.stringify([a, model.gm]);
    if (sig === actsSig) return;
    actsSig = sig;
    actsEl.hidden = !a;
    if (!a) return;
    const who = document.createElement('span');
    who.textContent = a.n;
    who.title = a.n;
    // Außerhalb des eigenen Zugs zählt nur die Reaktion
    actsEl.replaceChildren(who, ...ACTS.filter(([k]) => a.on || k === 'r').map(([k, name, icon]) => {
      const b = wide('', '', () => {
        b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));     // sofort zeigen, die Mod bestätigt gleich
        actsSig = '';
        say(`!leiste akt ${a.i} ${k}`);
      });
      const gone = a.u.includes(k);
      b.append(draw(icon), name);
      b.title = `${name}${k === 'b' ? 'aktion' : ''} ${gone ? 'ist verbraucht (Klick gibt sie zurück)' : 'als verbraucht abhaken'}`;
      b.setAttribute('aria-pressed', String(gone));
      return b;
    }));
  };

  const pips = (d) => {
    const el = document.createElement('span');
    el.className = 'pips';
    if (d.x) { el.textContent = d.x === 'tot' ? '☠ tot' : 'stabil'; return el; }
    el.title = `Todesrettung: ${d.s} Erfolge, ${d.f} Fehlschläge`;
    const dot = (cls) => { const i = document.createElement('i'); i.className = cls; return i; };
    el.append(...[1, 2, 3].map((n) => dot(d.s >= n ? 'on' : '')), dot('gap'), ...[1, 2, 3].map((n) => dot(d.f >= n ? 'f on' : 'f')));
    return el;
  };
  const showDeath = (c, d) => {
    const sig = JSON.stringify(d || 0);
    if (c.dsSig === sig) return;
    c.dsSig = sig;
    c.ds.classList.toggle('on', Boolean(d));
    c.ds.replaceChildren(...(d ? [pips(d)] : []));
  };

  const askEl = document.createElement('div');
  askEl.className = 'ask';
  askEl.hidden = true;
  askEl.setAttribute('role', 'alert');
  let askSig = '';
  const showAsk = () => {
    const list = model.ask || [];
    const sig = JSON.stringify(list);
    if (sig === askSig) return;
    askSig = sig;
    askEl.hidden = !list.length;
    const line = (cls, ...kids) => { const el = document.createElement('div'); el.className = cls; el.append(...kids); return el; };
    askEl.replaceChildren(...list.flatMap((q) => {
      const buttons = [];
      const go = (text, cmd, cls = '') => {
        const b = wide(cls, text, () => {
          buttons.forEach((x) => { x.disabled = true; });         // kein doppelter Wurf
          setTimeout(() => buttons.forEach((x) => { x.disabled = false; }), 4000);
          say(`!leiste ${cmd}`);
        });
        buttons.push(b);
        return b;
      };
      if (q.k === 'tod') return [line('ask1', `${q.n}: Todesrettungswurf`, pips(q)), line('set2', go('Würfeln', `tod ${q.i} wurf`, 'main'))];
      return [line('ask1', `${q.n}: Konzentration halten, SG ${q.dc}`),
        line('set2', go('Würfeln', `konz ${q.i} normal`, 'main'), go('Vorteil', `konz ${q.i} vorteil`), go('Nachteil', `konz ${q.i} nachteil`)),
        line('set2', go('Selbst geschafft', `konz ${q.i} geschafft`), go('Verloren', `konz ${q.i} verloren`))];
    }));
  };

  // ---------- Flächenschaden (nur SL) ----------
  const field = (text, value, cls) => {
    const el = document.createElement('input');
    el.value = value;
    el.className = cls;
    el.placeholder = el.title = text;
    el.setAttribute('aria-label', text);
    return el;
  };
  const choice = (text, list, value) => {
    const el = document.createElement('select');
    el.title = text;
    el.setAttribute('aria-label', text);
    list.forEach(([v, t]) => el.append(new Option(t, v, false, String(v) === String(value))));
    return el;
  };
  const inLine = (...kids) => { const el = document.createElement('div'); el.className = 'line'; el.append(...kids); return el; };
  const areaPop = newPop('area-pop');
  const areaDmg = field('Schaden, z. B. 8W6 oder 28', '8W6', 'long');
  const areaDc = field('SG', '15', 'short');
  const areaSave = choice('Rettungswurf', [['dex', 'Geschicklichkeit'], ['con', 'Konstitution'], ['wis', 'Weisheit'], ['str', 'Stärke'], ['int', 'Intelligenz'], ['cha', 'Charisma'], ['kein', 'Kein Rettungswurf']], 'dex');
  const areaGood = choice('Bei Erfolg', [['halb', 'Erfolg: halber Schaden'], ['nichts', 'Erfolg: kein Schaden']], 'halb');
  const areaHow = choice('Wurf', [['normal', 'Normaler Wurf'], ['vorteil', 'Mit Vorteil'], ['nachteil', 'Mit Nachteil']], 'normal');
  const areaGo = () => {
    const dmg = areaDmg.value.replace(/\s+/g, '');
    if (!/^[+-]?(\d{0,2}[wd]\d{1,3}|\d{1,4})([+-](\d{0,2}[wd]\d{1,3}|\d{1,4})){0,5}$/i.test(dmg)) { areaDmg.focus(); areaDmg.select(); return; }
    if (areaSave.value !== 'kein' && !/^([1-9]|[1-3]\d|40)$/.test(areaDc.value.trim())) { areaDc.focus(); areaDc.select(); return; }
    say(`!leiste flaeche ${dmg} ${areaSave.value} ${areaDc.value.trim() || 0} ${areaGood.value} ${areaHow.value}`);
    areaPop.hidden = true;
  };
  areaSave.addEventListener('change', () => { areaDc.disabled = areaGood.disabled = areaHow.disabled = areaSave.value === 'kein'; });
  [areaDmg, areaDc].forEach((el) => el.addEventListener('keydown', (e) => { if (e.key === 'Enter') areaGo(); }));
  areaPop.append(heading('Flächenschaden'), 'Wähle erst alle Getroffenen auf der Karte aus.', inLine(areaDmg), areaSave, inLine(areaDc, areaGood), areaHow, wide('wide hurt', 'Würfeln und anwenden', areaGo));
  areaDc.style.flex = '0 0 44px';
  const areaBtn = mk('area', '💥', 'Flächenschaden', () => { if (only(areaPop)) { areaDmg.focus(); areaDmg.select(); } });

  // ---------- Kalender, Wetter und Reise ----------
  const MONTHS = ['Hammer', 'Alturiak', 'Ches', 'Tarsakh', 'Mirtul', 'Kythorn', 'Flammleite', 'Eleasias', 'Eleint', 'Marpenoth', 'Uktar', 'Nachtal'];
  const FEASTS = { 0: 'Mittwinter', 3: 'Grüngras', 6: 'Mittsommer', 8: 'Erntefest', 10: 'Mondfest' };
  const calPop = newPop('cal-pop');
  const calBtn = mk('cal', '', 'Kalender', () => { if (only(calPop)) fillCal(); });
  let calSig = '';
  const showCal = () => {
    const c = model.cal;
    calBtn.hidden = !c;
    if (!c) calPop.hidden = true;
    const sig = JSON.stringify([c, model.gm]);
    if (sig === calSig) return;
    calSig = sig;
    if (!c) return;
    calBtn.textContent = c.off ? '📅 Kalender einrichten' : `${c.i} ${c.t}, ${c.c} °C`;
    calBtn.title = c.off ? 'Kalender einrichten' : `${c.t} ${c.y} TZ, ${c.x}, ${c.c} °C, ${c.w}`;
    calBtn.setAttribute('aria-label', calBtn.title);
    if (!calPop.hidden) fillCal();
  };
  const fillCal = () => {
    const c = model.cal || { off: 1 };
    const out = [];
    const cal = (cmd) => () => say(`!leiste kal ${cmd}`);
    if (!c.off) {
      out.push(heading(`${c.t} ${c.y} TZ`), `${c.i} ${c.x}, ${c.c} °C, ${c.w} (${c.reg})`);
      (c.hints || []).forEach((x) => { const el = document.createElement('div'); el.className = 'hint'; el.textContent = x; out.push(el); });
      if (model.gm) {
        const reg = choice('Region', [['kueste', 'Schwertküste'], ['norden', 'Der Norden'], ['berge', 'Gebirge'], ['eis', 'Eisiger Norden'], ['sueden', 'Warmer Süden']], c.r);
        reg.addEventListener('change', () => say(`!leiste kal region ${reg.value}`));
        out.push(inLine(wide('', '◀ Tag', cal('tag -1')), wide('', 'Tag ▶', cal('tag 1')), small('🎲 Wetter', 'Neues Wetter auswürfeln', cal('wetter'))), reg);
      }
      if (c.trip) {
        const way = document.createElement('div');
        way.className = 'way';
        const fill = document.createElement('i');
        fill.style.width = `${(100 * c.trip.done) / c.trip.all}%`;
        way.append(fill);
        out.push(heading(`Reise nach ${c.trip.to}`), way,
          `${c.trip.done} von ${c.trip.all} Meilen, ${c.trip.left ? `noch etwa ${c.trip.left} ${c.trip.left === 1 ? 'Tag' : 'Tage'}` : 'angekommen'}`);
        if (model.gm) out.push(inLine(...(c.trip.left ? [wide('', 'Reisetag ▶', cal('reisetag'))] : []), wide('', 'Reise beenden', cal('reiseende'))));
      } else if (model.gm) {
        const to = field('Ziel', '', 'long');
        const far = field('Meilen', '120', 'short');
        const pace = choice('Tempo', [[24, 'Normal, 24 am Tag'], [18, 'Langsam, 18 am Tag'], [30, 'Schnell, 30 am Tag']], 24);
        out.push(heading('Neue Reise'), inLine(to, far), pace, wide('wide', 'Reise beginnen', () => {
          if (!to.value.trim()) { to.focus(); return; }
          if (!/^\d{1,4}$/.test(far.value.trim())) { far.focus(); return; }
          say(`!leiste kal reise ${far.value.trim()} ${pace.value} ${to.value.trim()}`);
        }));
      }
    }
    if (model.gm) {
      const month = choice('Monat', MONTHS.map((n, i) => [i + 1, n]), c.off ? 1 : c.m + 1);
      const day = choice('Tag', [], 0);
      const days = (keep) => {
        const feast = FEASTS[month.value - 1];
        day.replaceChildren(...Array.from({ length: 30 }, (_, i) => new Option(`${i + 1}.`, i + 1)), ...(feast ? [new Option(feast, 0)] : []));
        day.value = [...day.options].some((x) => x.value === String(keep)) ? keep : 1;
      };
      days(c.off ? 1 : c.d);
      month.addEventListener('change', () => days(day.value));
      const year = field('Jahr', c.off ? '1491' : c.y, 'short');
      out.push(heading('Datum setzen'), inLine(day, month, year), wide('wide', c.off ? 'Kalender starten' : 'Übernehmen', () => {
        if (/^\d{1,4}$/.test(year.value.trim())) say(`!leiste kal datum ${day.value} ${month.value} ${year.value.trim()}`);
        else year.focus();
      }));
    }
    calPop.replaceChildren(...out);
  };

  // ---------- Klick aufs Porträt: Schaden, Heilung, Trank, Zustand (nur SL) ----------
  const cardPop = newPop('card-pop');
  let cardKey = '';
  const openCard = (c, key) => {
    if (!model.gm) return;
    if (cardKey !== key) cardPop.hidden = true;
    cardKey = key;
    if (only(cardPop)) fillCard(c.x);
  };
  const fillCard = (x) => {
    const m = model.list.find((q) => q.key === cardKey);
    if (!m || !m.who || !m.who.length) { cardPop.hidden = true; return; }
    const pick = document.createElement('select');
    pick.setAttribute('aria-label', 'Figur');
    const alive = m.nth ? m.who[m.nth - 1] : m.who[0];
    m.who.forEach((w) => pick.append(new Option(`${w.n}${w.h ? ` (${w.h} TP)` : ''}`, w.i, false, w === alive)));
    pick.style.marginTop = '0';
    const close = () => { cardPop.hidden = true; };
    const amount = document.createElement('input');
    amount.placeholder = 'TP';
    amount.setAttribute('aria-label', 'Trefferpunkte');
    amount.inputMode = 'numeric';
    const hp = (cmd) => () => {
      if (!/^\d{1,4}$/.test(amount.value.trim())) { amount.focus(); return; }
      say(`!leiste ${cmd} ${pick.value} ${amount.value.trim()}`);
      close();
    };
    const row = document.createElement('div');
    row.className = 'line';
    row.append(amount, wide('hurt', 'Schaden', hp('schaden')), wide('heal', 'Heilen', hp('heilen')));
    amount.addEventListener('keydown', (e) => { if (e.key === 'Enter') hp('schaden')(); });
    const cond = condSel.cloneNode(true);
    const lasts = rounds('Dauer in Runden, 0 = bis auf Weiteres', '3');
    const row2 = document.createElement('div');
    row2.className = 'line';
    row2.append(lasts, wide('', 'Zustand geben', () => {
      if (!/^\d{1,3}$/.test(lasts.value.trim())) return;
      say(`!leiste zustandfuer ${pick.value} ${lasts.value.trim()} ${cond.value}`);
      close();
    }));
    const flasks = document.createElement('div');
    flasks.className = 'line';
    flasks.append(...POTIONS.map(([id, name, dice, color, fill], n) => {
      const b = wide('', '', () => { say(`!leiste trank ${id} ${pick.value}`); close(); });
      b.title = `${name} ${dice}`;
      b.setAttribute('aria-label', `${name} geben`);
      const icon = flask(color, fill, n);
      icon.style.cssText = 'width:22px;height:22px;display:block;margin:auto';
      b.append(icon);
      return b;
    }));
    const more = [];
    const used = document.createElement('div');
    used.className = 'line';
    const showUsed = () => {
      const w = m.who.find((q) => q.i === pick.value) || {};
      used.replaceChildren(...ACTS.map(([k, name, icon]) => {
        const b = wide('mini', '', () => { say(`!leiste akt ${pick.value} ${k}`); close(); });
        b.append(draw(icon));
        b.title = `${name}${(w.u || '').includes(k) ? ' verbraucht' : ''}`;
        b.setAttribute('aria-label', name);
        b.setAttribute('aria-pressed', String((w.u || '').includes(k)));
        return b;
      }));
    };
    pick.addEventListener('change', showUsed);
    showUsed();
    if (model.acts || m.who.some((w) => w.u)) more.push(used);
    if (m.ds) {
      [['s', 'Erfolge'], ['f', 'Fehlschläge']].forEach(([k, name]) => {
        const line = div('line');
        const em = document.createElement('em');
        em.textContent = name;
        line.append(em, ...[1, 2, 3].map((n) => {
          const b = wide(`pip ${k} ${m.ds[k] >= n ? 'on' : ''}`, '', () => { say(`!leiste tod ${pick.value} ${k}${m.ds[k] === n ? n - 1 : n}`); close(); });
          b.setAttribute('aria-label', `${n} ${name}`);
          return b;
        }));
        more.push(line);
      });
    }
    cardPop.replaceChildren(pick, row, flasks, cond, row2, ...more, wide('wide', 'Zum Token springen', () => { say(`!leiste zeige ${pick.value}`); close(); }));
    cardPop.style.left = `${Math.max(0, Math.min(x, (parseFloat(bar.style.width) || 0) - 224))}px`;
    amount.focus();
  };

  // ---------- Einstellungen: jeder stellt seine eigene Leiste ein ----------
  const applyPrefs = () => {
    host.style.setProperty('--solid', 1 - prefs.clear / 100);
    bar.classList.toggle('nodeco', !prefs.deco);
    if (!prefs.pointer) pointerOff();
    if (model.t) render();
  };
  const slider = (text, key, min, max, live) => {
    const wrap = document.createElement('label');
    wrap.className = 'set';
    const head = document.createElement('span');
    const val = document.createElement('span');
    const el = document.createElement('input');
    Object.assign(el, { type: 'range', min, max, step: 'any' });
    el.value = prefs[key];
    el.setAttribute('aria-label', text);
    const show = () => {
      val.textContent = `${Math.round(el.value)} %`;
      el.setAttribute('aria-valuetext', val.textContent);
    };
    const take = () => { prefs[key] = Number(el.value); applyPrefs(); };
    el.addEventListener('input', () => { show(); if (live) take(); });
    el.addEventListener('change', () => { take(); savePrefs(); });
    head.append(text, val);
    wrap.append(head, el);
    show();
    return wrap;
  };
  const tick = (text, key) => {
    const wrap = document.createElement('label');
    wrap.className = 'tick';
    const el = document.createElement('input');
    el.type = 'checkbox';
    el.checked = prefs[key];
    el.addEventListener('change', () => { prefs[key] = el.checked; applyPrefs(); savePrefs(); });
    wrap.append(el, text);
    return wrap;
  };
  // ---------- Pointer: weißer Punkt mit Rand und Leuchtspur in der Spielerfarbe ----------
  // Die Übertragung an die anderen übernimmt der eingebaute Roll20-Pointer (Taste B). Hier kommen
  // die eigene Darstellung und die frei wählbare Taste dazu.
  const ink = document.createElement('canvas');
  ink.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:9500;pointer-events:none;display:none';
  const pen = ink.getContext('2d');
  const noCursor = document.createElement('style');
  noCursor.textContent = 'html.inileiste-pointer *{cursor:none!important}html.inileiste-place *{cursor:crosshair!important}';
  const LIFE = 900;                    // so lange leuchtet die Spur nach (ms)
  let pointing = false;
  let frame = 0;
  let mouse = null;
  let trail = [];
  let faking = false;
  let recording = null;

  const drawTrail = (points, color, now) => {
    pen.fillStyle = color;
    // Je Abschnitt eine geschlossene, spitz zulaufende Fläche, damit sich halbtransparente Teile nicht überlappen
    const runs = [];
    points.forEach((p) => {
      if (p.gap || !runs.length) runs.push([]);
      const run = runs[runs.length - 1];
      const q = run[run.length - 1];
      if (!q || Math.hypot(p.x - q.x, p.y - q.y) > 1.5) run.push(p);
    });
    [[9, 0.25], [4.5, 0.9]].forEach(([half, alpha]) => {     // weicher Schein, dann kräftiger Kern
      pen.globalAlpha = alpha;
      runs.filter((run) => run.length > 1).forEach((run) => {
        const side = (dir) => run.map((p, n) => {
          const a = run[Math.max(0, n - 1)];
          const b = run[Math.min(run.length - 1, n + 1)];
          const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
          const r = dir * half * (1 - (now - p.t) / LIFE);
          return [p.x - ((b.y - a.y) / len) * r, p.y + ((b.x - a.x) / len) * r];
        });
        pen.beginPath();
        side(1).concat(side(-1).reverse()).forEach(([x, y], n) => (n ? pen.lineTo(x, y) : pen.moveTo(x, y)));
        pen.closePath();
        pen.fill();
      });
    });
  };

  // ---------- Bildschirm <-> Karte ----------
  // Roll20 legt für jedes Token ein Element (Name, Balken) über die Karte. Aus deren Bildschirmposition und den
  // Kartenkoordinaten der Tokens ergeben sich Zoom und Ausschnitt. Es zählt die Lösung, der die meisten Tokens zustimmen.
  let view = null;                     // { page, k, x, y, anchors }
  let viewAt = 0;
  let viewWhy = '';
  const pageNow = () => {
    try {
      const C = window.Campaign;
      const p = C.activePage();
      return p && p.thegraphics ? p : C.pages.get(p);
    } catch (e) { return null; }
  };
  const boxOf = (el) => [...el.children].find((c) => c.style && /px$/.test(c.style.width) && c.style.pointerEvents === 'none') || null;
  const seenBoxes = () => {
    const out = [];
    document.querySelectorAll('#tabletop-ui-layer .overlay').forEach((el) => {
      const box = out.length < 30 ? boxOf(el) : null;
      const q = box && box.getBoundingClientRect();
      if (!q || q.width < 3) return;
      const plate = el.querySelector('.nameplate-container');
      out.push({ box, w: q.width, h: q.height, x: q.left + q.width / 2, y: q.top + q.height / 2, name: plate ? plate.textContent.trim() : '' });
    });
    return out;
  };
  const solveView = () => {
    viewAt = performance.now();
    const page = pageNow();
    const models = (page && page.thegraphics && page.thegraphics.models) || [];
    const tokens = models.slice(-300).map((m) => ({ m, x: +m.get('left'), y: +m.get('top'), w: +m.get('width'), h: +m.get('height'), name: String(m.get('name') || '') }))
      .filter((t) => t.w > 0 && t.h > 0 && Number.isFinite(t.x + t.y));
    const boxes = seenBoxes();
    viewWhy = !page ? 'Seite nicht lesbar' : !tokens.length ? 'keine Tokens auf der Seite' : !boxes.length ? 'keine Token-Anzeigen im Bild' : '';
    view = null;
    if (viewWhy) return;
    const votes = new Map();
    boxes.forEach((b, i) => tokens.forEach((t) => {
      const k = b.w / t.w;
      if (Math.abs(b.h / t.h / k - 1) > 0.03) return;
      const key = [Math.round(Math.log(k) * 40), Math.round((b.x - k * t.x) / 6), Math.round((b.y - k * t.y) / 6)].join();
      const v = votes.get(key) || { n: 0, seen: new Set(), b, t };
      if (!v.seen.has(i)) { v.seen.add(i); v.n += b.name && b.name === t.name ? 1.5 : 1; }
      if (b.name && b.name === t.name) { v.b = b; v.t = t; }
      votes.set(key, v);
    }));
    // Nachbarfelder mitzählen, sonst trennt das Runden zusammengehörige Stimmen
    const sum = [...votes].map(([key, v]) => {
      const [a, b, c] = key.split(',').map(Number);
      let n = 0;
      for (let i = -1; i < 2; i += 1) for (let j = -1; j < 2; j += 1) for (let l = -1; l < 2; l += 1) n += (votes.get([a + i, b + j, c + l].join()) || { n: 0 }).n;
      return { v, n, at: [a, b, c] };
    }).sort((p, q) => q.n - p.n);
    const best = sum[0];
    const rival = best && sum.find((q) => q.at.some((c, i) => Math.abs(c - best.at[i]) > 2));
    if (!best || (rival && rival.n >= best.n)) { viewWhy = 'Tokens nicht eindeutig zuzuordnen'; return; }
    const k = best.v.b.w / best.v.t.w;
    const x = best.v.b.x - k * best.v.t.x;
    const y = best.v.b.y - k * best.v.t.y;
    const anchors = [];
    boxes.forEach((b) => {
      const t = anchors.length < 5 && tokens.find((q) => Math.abs(q.w * k - b.w) < 2 && Math.hypot(k * q.x + x - b.x, k * q.y + y - b.y) < 5);
      if (t) anchors.push({ box: b.box, token: t.m });
    });
    view = { page: String(page.id), anchors };
    refreshView();
  };
  // Zwischen zwei vollen Berechnungen genügen bis zu fünf Tokens als Anker. Wird eines gerade gezogen, überstimmen es die anderen.
  const refreshView = () => {
    if (!view) return;
    const all = view.anchors.filter((a) => a.box.isConnected).map((a) => {
      const q = a.box.getBoundingClientRect();
      const k = q.width / a.token.get('width');
      return { k, x: q.left + q.width / 2 - k * a.token.get('left'), y: q.top + q.height / 2 - k * a.token.get('top') };
    }).filter((c) => c.k > 0.01 && Number.isFinite(c.x + c.y));
    const like = (c) => all.filter((d) => Math.abs(d.k / c.k - 1) < 0.03 && Math.hypot(d.x - c.x, d.y - c.y) < 12).length;
    const best = all.map((c) => ({ c, n: like(c) })).sort((p, q) => q.n - p.n)[0];
    if (!best || (all.length > 1 && best.n < 2)) { view = null; return; }
    Object.assign(view, best.c);
  };
  const needView = () => {
    if (view) refreshView();
    const page = view && pageNow();
    if (view && (!page || String(page.id) !== view.page)) view = null;
    if (view ? view.anchors.length < 2 && performance.now() - viewAt > 3000 : performance.now() - viewAt > 150) solveView();
    return view;
  };

  // ---------- Spur an andere senden und von anderen zeigen ----------
  const STEP = 200;                    // so oft wird ein Stück Spur verschickt (ms)
  let sendBuf = [];
  let sendTimer = null;
  let fresh = true;
  let warned = '';
  const remote = new Map();            // Absender -> { color, page, pts }

  const flushTrail = () => {
    const v = sendBuf.length ? needView() : null;
    if (v) {
      const t0 = sendBuf[0].t;
      const every = Math.ceil(sendBuf.length / 12);
      const some = sendBuf.filter((p, i) => i % every === 0 || i === sendBuf.length - 1);
      say(`!leiste spur ${v.page} ${fresh ? 'n' : ''}${some.map((p) => `${Math.round(p.t - t0)},${Math.round((p.x - v.x) / v.k)},${Math.round((p.y - v.y) / v.k)};`).join('')}`);
      fresh = false;
    } else if (sendBuf.length && warned !== viewWhy) {
      warned = viewWhy;
      tell(`Deine Leuchtspur ist gerade nur bei dir zu sehen (${viewWhy}).`, 6000);
    }
    sendBuf = [];
    if (!pointing) { clearInterval(sendTimer); sendTimer = null; }
  };
  const shareStart = () => {
    if (!prefs.share || !connected) return;
    fresh = true;
    if (!sendTimer) sendTimer = setInterval(flushTrail, STEP);
  };
  const shareMove = (p) => {
    if (!sendTimer) return;
    const q = sendBuf[sendBuf.length - 1];
    if (!q || Math.hypot(p.x - q.x, p.y - q.y) > 3) sendBuf.push(p);
  };

  const SPUR = /INISPUR1:(\w+):([0-9a-f]{6}):([\w-]+):(n?)([\d,;-]+):/;
  const showRemote = (m) => {
    const [, who, color, page, start, data] = m;
    const old = remote.get(who);
    const go = old && old.page === page && !start ? old : { page, pts: old && old.page === page ? old.pts : [] };
    go.color = `#${color}`;
    const lastT = go.pts.length ? go.pts[go.pts.length - 1].t : 0;
    const base = Math.max(performance.now() + 40, lastT + 15);
    data.split(';').filter(Boolean).forEach((x, i) => {
      const [dt, mx, my] = x.split(',').map(Number);
      go.pts.push({ t: base + Math.min(Math.max(dt, 0), 400), mx, my, gap: Boolean(start) && i === 0 });
    });
    go.pts = go.pts.slice(-300);
    remote.set(who, go);
    wake();
  };

  // ---------- Ping wie in D&D Beyond: Farbschein über rund vier Felder, weiße Ringe laufen nach außen ----------
  const PING = 2600;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  let pings = [];                      // { t, color, page, mx, my } oder, nur bei mir, { t, color, x, y }
  const drawPing = (x, y, k, color, age) => {
    const R = Math.min(340, Math.max(110, 315 * k));
    const glow = Math.min(1, age / 180) * Math.min(1, (PING - age) / 700);
    const g = pen.createRadialGradient(x, y, 0, x, y, R);
    [[0, 'b8'], [0.35, 'a0'], [0.65, '58'], [1, '00']].forEach(([at, a]) => g.addColorStop(at, color + a));
    pen.globalAlpha = glow;
    pen.fillStyle = g;
    pen.fillRect(x - R, y - R, 2 * R, 2 * R);
    const ring = (r, a) => {
      pen.beginPath();
      pen.arc(x, y, r, 0, Math.PI * 2);
      pen.globalAlpha = a * 0.35;
      pen.lineWidth = 5;
      pen.strokeStyle = '#000';
      pen.stroke();
      pen.globalAlpha = a;
      pen.lineWidth = 2.2;
      pen.strokeStyle = '#fff';
      pen.stroke();
    };
    if (calm.matches) [0.3, 0.6].forEach((r) => ring(R * r, glow));
    else {
      [0, 480, 960].forEach((start) => {
        const q = (age - start) / 1500;
        if (q > 0 && q < 1) ring(10 + (R * 0.88 - 10) * (1 - (1 - q) ** 1.6), Math.min(1, (1 - q) * 2.2));
      });
    }
    ring(10, glow);
    pen.beginPath();
    pen.arc(x, y, 5, 0, Math.PI * 2);
    pen.fillStyle = '#fff';
    pen.fill();
    pen.lineWidth = 2;
    pen.strokeStyle = color;
    pen.stroke();
  };
  const addPing = (p) => { pings = pings.concat({ ...p, t: performance.now() }).slice(-12); wake(); };
  const myColor = () => (/^#[0-9a-f]{6}$/i.test(model.color || '') ? model.color : '#e02b2b');

  let pinged = 0;
  const pingAt = (x, y) => {
    if (!connected || performance.now() - pinged < 350) return;
    const under = document.elementFromPoint(x, y);
    if (under && under.closest('#rightsidebar, #textchat, .ui-dialog, #inileiste-overlay')) return;
    pinged = performance.now();
    const v = needView();
    if (!v) {
      addPing({ color: myColor(), x, y });
      tell(`Dein Ping ist gerade nur bei dir zu sehen (${viewWhy}). Halte stattdessen die linke Maustaste auf der Karte gedrückt.`, 7000);
      return;
    }
    const at = { page: v.page, mx: Math.round((x - v.x) / v.k), my: Math.round((y - v.y) / v.k) };
    addPing({ ...at, color: myColor() });
    say(`!leiste ping ${at.page} ${at.mx},${at.my}`);
  };

  const PINGED = /INIPING1:(\w+):([0-9a-f]{6}):([\w-]+):(-?\d+),(-?\d+):/i;
  const showPing = ([, who, color, page, mx, my]) => {
    const here = pageNow();
    if (here && String(here.id) !== page) return;
    if (needView()) addPing({ color: `#${color}`, page, mx: Number(mx), my: Number(my) });
    else say(`!leiste pingersatz ${who}`);
  };

  const paint = () => {
    frame = 0;
    const now = performance.now();
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(window.innerWidth * dpr);
    const h = Math.round(window.innerHeight * dpr);
    if (ink.width !== w || ink.height !== h) { ink.width = w; ink.height = h; }
    pen.setTransform(dpr, 0, 0, dpr, 0, 0);
    pen.clearRect(0, 0, w, h);
    trail = trail.filter((p) => now - p.t < LIFE);
    const color = /^#[0-9a-f]{6}$/i.test(model.color || '') ? model.color : '#e02b2b';
    pings = pings.filter((p) => now - p.t < PING);
    pings.forEach((p) => {
      const age = Math.max(0, now - p.t);
      if (!p.page) { drawPing(p.x, p.y, 0.6, p.color, age); return; }
      const v = needView();
      if (v && v.page === p.page) drawPing(v.x + p.mx * v.k, v.y + p.my * v.k, v.k, p.color, age);
    });
    drawTrail(trail, color, now);
    remote.forEach((g, who) => {
      g.pts = g.pts.filter((p) => now - p.t < LIFE);
      if (!g.pts.length) { remote.delete(who); return; }
      const v = needView();
      if (v && v.page === g.page) drawTrail(g.pts.filter((p) => p.t <= now).map((p) => ({ t: p.t, gap: p.gap, x: v.x + p.mx * v.k, y: v.y + p.my * v.k })), g.color, now);
    });
    pen.globalAlpha = 1;
    if (pointing && mouse) {
      pen.beginPath();
      pen.arc(mouse.x, mouse.y, 7, 0, Math.PI * 2);
      pen.fillStyle = '#fff';
      pen.shadowColor = '#000a';
      pen.shadowBlur = 5;
      pen.fill();
      pen.shadowBlur = 0;
      pen.shadowColor = 'transparent';
      pen.strokeStyle = color;
      pen.lineWidth = 3.5;
      pen.stroke();
    }
    if (pointing || trail.length || remote.size || pings.length) frame = requestAnimationFrame(paint);
    else ink.style.display = 'none';
  };
  const wake = () => { ink.style.display = 'block'; if (!frame) frame = requestAnimationFrame(paint); };

  // Dem Roll20-Pointer die Taste B vorspielen, wenn eine andere Taste gewählt ist
  const fakeB = (type) => {
    const ev = new KeyboardEvent(type, { key: 'b', code: 'KeyB', keyCode: 66, which: 66, bubbles: true, cancelable: true, composed: true });
    faking = true;
    try { (document.activeElement || document.body).dispatchEvent(ev); } finally { faking = false; }
  };
  const pointerOn = (fake) => {
    if (pointing) return;
    pointing = true;
    if (trail.length) trail.push({ ...trail[trail.length - 1], gap: true });
    if (mouse) trail.push({ ...mouse, t: performance.now(), gap: true });
    document.documentElement.classList.add('inileiste-pointer');
    if (fake) fakeB('keydown');
    shareStart();
    wake();
  };
  const pointerOff = (fake = true) => {
    if (!pointing) return;
    pointing = false;
    document.documentElement.classList.remove('inileiste-pointer');
    if (fake) fakeB('keyup');
    wake();
  };

  const comboOf = (e) => ['ctrl', 'alt', 'shift', 'meta'].filter((k) => e[`${k}Key`]).concat(e.code).join('+');
  const isB = () => prefs.key === 'KeyB';
  const typing = (e) => {
    const el = e.composedPath()[0];
    return el && el.nodeType === 1 && (el.isContentEditable || /^(textarea|select)$/i.test(el.tagName)
      || (/^input$/i.test(el.tagName) && !/^(checkbox|radio|range|button|submit|color)$/i.test(el.type)));
  };
  const swallow = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };

  window.addEventListener('keydown', (e) => {
    if (faking) return;
    if (recording) { recording(e); return; }
    if (placing && e.code === 'Escape') { swallow(e); placeEnd(null); return; }
    if (connected && !e.repeat && !typing(e) && comboOf(e) === prefs.noteKey) { swallow(e); quickNote(); return; }
    if (prefs.ping && connected && mouse && !typing(e) && comboOf(e) === prefs.pingKey && !(prefs.pointer && prefs.key === prefs.pingKey)) {
      swallow(e);
      if (!e.repeat) pingAt(mouse.x, mouse.y);
      return;
    }
    if (!prefs.pointer || typing(e) || comboOf(e) !== prefs.key) return;
    if (!isB()) swallow(e);
    if (e.repeat) { if (prefs.latch) swallow(e); return; }
    if (!prefs.latch) { pointerOn(!isB()); return; }
    // Umschalten: Beim Ausschalten bekommt Roll20 nur noch das Loslassen von B zu sehen
    if (pointing) { swallow(e); pointerOff(true); } else pointerOn(!isB());
  }, true);
  window.addEventListener('keyup', (e) => {
    if (faking || !pointing || e.code !== prefs.key.split('+').pop()) return;
    if (prefs.latch) { swallow(e); return; }
    if (isB()) pointerOff(false);
    else { swallow(e); pointerOff(true); }
  }, true);
  window.addEventListener('blur', () => pointerOff(true));
  window.addEventListener('pointermove', (e) => {
    const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    (list.length ? list : [e]).forEach((p) => {
      mouse = { x: p.clientX, y: p.clientY };
      if (!pointing) return;
      const p1 = { ...mouse, t: performance.now() };
      trail.push(p1);
      shareMove(p1);
    });
  }, { capture: true, passive: true });

  const keyButton = (what, keyAt, nameAt) => {
    const b = wide('wide', '', () => {
      if (recording) return;
      b.textContent = 'Jetzt Taste drücken … (Esc = abbrechen)';
      recording = (e) => {
        swallow(e);
        if (/^(Control|Alt|Shift|Meta|OS|AltGraph)/.test(e.key) || !e.code) return;      // auf die eigentliche Taste warten
        recording = null;
        if (e.code !== 'Escape') {
          pointerOff();
          prefs[keyAt] = comboOf(e);
          const names = { ctrl: 'Strg', alt: 'Alt', shift: 'Umschalt', meta: 'Win' };
          const own = e.key === ' ' ? 'Leertaste' : e.key.length === 1 ? e.key.toUpperCase() : e.key;
          prefs[nameAt] = prefs[keyAt].split('+').slice(0, -1).map((k) => names[k]).concat(own).join(' + ');
          savePrefs();
        }
        show();
      };
    });
    const show = () => { b.textContent = `${what}: ${prefs[nameAt]} (zum Ändern klicken)`; };
    b.addEventListener('blur', () => { if (recording) { recording = null; show(); } });
    show();
    return b;
  };

  const setPop = newPop('wide-pop');
  const fillSettings = () => {
    const rows = [
      heading('Meine Leiste'),
      slider('Transparenz des Hintergrunds', 'clear', 0, 100, true),
      slider('Größe', 'size', 60, 150, false),      // erst beim Loslassen, sonst wandert der Regler unter der Maus weg
      tick('Initiativewerte zeigen', 'values'),
      tick('Verzierung zeigen', 'deco'),
      tick('Hinweis, wenn ich dran bin', 'hints'),
      tick('Aktionen zum Abhaken zeigen', 'acts'),
      heading('Pointer'),
      tick('Pointer benutzen', 'pointer'),
      keyButton('Taste', 'key', 'keyName'),
      tick('Einmal drücken statt halten', 'latch'),
      tick('Meine Leuchtspur mit anderen teilen', 'share'),
      heading('Ping'),
      tick('Ping-Taste benutzen', 'ping'),
      keyButton('Taste', 'pingKey', 'pingName'),
      heading('Journal'),
      keyButton('Schnellnotiz', 'noteKey', 'noteName'),
      wide('wide', 'Standard wiederherstellen', () => { pointerOff(); Object.assign(prefs, DEFAULTS); applyPrefs(); savePrefs(); fillSettings(); })
    ];
    if (model.gm) rows.push(wide('wide', 'SL-Menü im Chat öffnen', () => { say('!leiste'); setPop.hidden = true; }));
    setPop.replaceChildren(...rows);
  };
  // ---------- Kampagnen-Journal ----------
  // Einfache Formatierung: # Überschrift, - Liste, **fett**, *kursiv*, {rot|Text}, [Text](https://…)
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

  const toDom = (nodes) => nodes.map((n) => {
    if (typeof n === 'string') return document.createTextNode(n);
    const el = document.createElement({ color: 'span' }[n.t] || n.t);
    if (n.t === 'a') Object.assign(el, { href: n.v, target: '_blank', rel: 'noopener noreferrer' });
    if (n.t === 'color') el.style.color = { '#b3261e': '#ff8a7e', '#1f5fae': '#7fb8ff', '#1f7a3d': '#7ed99a', '#9a6b00': '#f0c860', '#7a3fa0': '#d3a2f2' }[n.v];
    el.append(...toDom(n.c));
    return el;
  });

  const jr = { on: false, list: new Map(), tab: 'gr', day: '', find: '', edit: null };
  const STATUS = [['offen', 'Offen'], ['erledigt', 'Erledigt'], ['gescheitert', 'Gescheitert']];
  const seenKey = `inileiste-gelesen-${window.campaign_id || ''}`;
  let seenRev = 0;
  try { seenRev = Number(localStorage.getItem(seenKey)) || 0; } catch (e) { /* dann gilt alles als neu */ }
  const div = (cls, ...kids) => { const el = document.createElement('div'); el.className = cls; el.append(...kids); return el; };
  const small = (text, title, fn, cls = '') => {
    const b = wide(cls, text, fn);
    if (title) { b.title = title; b.setAttribute('aria-label', title); }
    return b;
  };
  const dateText = (d) => String(d).split('-').reverse().join('.');
  const clockText = (t) => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  const today = () => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; };

  const pack = (o) => encodeURIComponent(JSON.stringify(o)).replace(/[!'()*~]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  const sendEntry = (o) => sendPack({ ...o, d: today(), page: (pageNow() || {}).id });
  const sendPack = (o) => {
    const parts = pack(o).match(/.{1,1500}/g);
    const id = Math.random().toString(36).slice(2, 9);
    parts.forEach((x, i) => say(`!leiste j teil ${id} ${i + 1} ${parts.length} ${x}`));
  };

  // Markierung setzen: nächster Klick auf die Karte bestimmt die Stelle
  let placing = null;
  const placeEnd = (at) => {
    const done = placing;
    placing = null;
    document.documentElement.classList.remove('inileiste-place');
    note.remove();
    if (done) done(at);
  };
  const askPlace = (fn, text) => {
    if (!needView()) { fn('token'); return; }
    placing = fn;
    document.documentElement.classList.add('inileiste-place');
    tell(text || 'Klicke auf die Stelle der Karte, an der die Markierung stehen soll (Esc = abbrechen)');
  };
  ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'].forEach((t) => window.addEventListener(t, (e) => {
    if (t === 'pointerdown' && !placing) mouse = { x: e.clientX, y: e.clientY };
    if (!placing || e.composedPath().includes(host) || e.composedPath().includes(note)) return;
    swallow(e);
    if (t !== 'click') return;
    const v = needView();
    placeEnd(v ? { page: v.page, x: Math.round((e.clientX - v.x) / v.k), y: Math.round((e.clientY - v.y) / v.k) } : 'token');
  }, true));

  // Schnellnotiz
  const jot = div('jot');
  jot.hidden = true;
  const jotText = document.createElement('textarea');
  jotText.rows = 3;
  jotText.maxLength = 6000;
  jotText.placeholder = 'Kurz festhalten … (Enter = speichern, Umschalt + Enter = neue Zeile)';
  jotText.setAttribute('aria-label', 'Schnellnotiz');
  const box = (text) => {
    const el = document.createElement('input');
    el.type = 'checkbox';
    const wrap = document.createElement('label');
    wrap.className = 'tick';
    wrap.append(el, text);
    return { el, wrap };
  };
  const jotAll = box('Für die Spieler sichtbar');
  const jotPin = box('Markierung setzen');
  const saveJot = () => {
    const x = jotText.value.trim();
    if (!x) { jotText.focus(); return; }
    const o = { k: model.gm && !jotAll.el.checked ? 'sl' : 'gr', x };
    jot.hidden = true;
    jotText.value = '';
    jotText.blur();
    const go = (at) => { sendEntry(at ? { ...o, pin: at } : o); if (at !== 'token') tell('Notiz gespeichert ✓', 2500); };
    if (jotPin.el.checked && model.jpin) askPlace(go);
    else go(null);
  };
  const quickNote = () => {
    if (!jot.hidden) { jotText.focus(); return; }
    jotAll.wrap.hidden = !model.gm;
    jotPin.wrap.hidden = !model.jpin;
    jotAll.el.checked = jotPin.el.checked = false;
    jot.hidden = false;
    jotText.focus();
  };
  jot.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { jot.hidden = true; jotText.blur(); }
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.target === jotText) { e.preventDefault(); saveJot(); }
  });
  jot.append(heading('Schnellnotiz'), jotText, div('foot', jotAll.wrap, jotPin.wrap, small('Speichern', '', saveJot, 'main')));

  // Journal-Fenster
  const win = div('win');
  win.hidden = true;
  win.setAttribute('role', 'dialog');
  win.setAttribute('aria-label', 'Kampagnen-Journal');
  const winTabs = div('tabs');
  const winFind = document.createElement('input');
  Object.assign(winFind, { type: 'search', placeholder: 'Suchen …' });
  winFind.setAttribute('aria-label', 'Journal durchsuchen');
  winFind.addEventListener('input', () => { jr.find = winFind.value.trim().toLowerCase(); fillList(); });
  const winDay = document.createElement('select');
  winDay.setAttribute('aria-label', 'Sitzung');
  winDay.addEventListener('change', () => { jr.day = winDay.value; fillList(); });
  const winBody = div('list');
  const winFoot = div('foot');
  const winTools = div('tools', winFind, winDay);
  win.append(div('head', heading('Kampagnen-Journal'), small('✕', 'Journal schließen', () => toggleBook(false), 'x')), winTabs, winTools, winBody, winFoot);

  const inTab = (e) => (jr.tab === 'quest' ? e.k === 'gr' && e.q : e.k === jr.tab && (jr.tab === 'sl' || !e.q));
  const markSeen = () => {
    if (!jr.on || !model.jrev || model.jrev === seenRev) return;
    seenRev = model.jrev;
    try { localStorage.setItem(seenKey, seenRev); } catch (e) { /* egal */ }
  };
  const showBadge = () => { markSeen(); bookBtn.classList.toggle('new', !jr.on && (model.jrev || 0) > seenRev); };

  const card = (e) => {
    const meta = [e.gm && e.k === 'gr' ? 'Von der Spielleitung' : e.a, clockText(e.t), e.m, e.b ? `bearbeitet von ${e.b}` : e.u ? 'bearbeitet' : '', e.s ? 'mit Spielern geteilt' : ''].filter(Boolean).join(' · ');
    const tools = div('acts');
    if (e.pin) tools.append(small('📍 Zeigen', 'Zur Markierung springen', () => say(`!leiste j zeige ${e.i}`)));
    if (model.jpin) {
      tools.append(small(e.pin ? 'Versetzen' : '📍 Markierung setzen', e.pin ? 'Markierung versetzen' : 'Markierung auf der Karte setzen', () => askPlace((at) => {
        if (at === 'token') say(`!leiste j pin ${e.i} token`);
        else if (at) say(`!leiste j pin ${e.i} ${at.page} ${at.x} ${at.y}`);
      })));
      if (e.pin && e.own) tools.append(small('Entfernen', 'Markierung entfernen', () => say(`!leiste j pinweg ${e.i}`)));
    }
    if (model.gm && e.k === 'sl') tools.append(small('Teilen …', 'Mit den Spielern teilen', () => openEditor({ k: 'gr', q: e.q, h: e.h, x: e.x, from: e.i })));
    const locked = e.lock ? `${e.lock} schreibt gerade …` : '';
    const change = small('Bearbeiten', locked || 'Eintrag bearbeiten', () => { jr.want = e.i; say(`!leiste j sperre ${e.i}`); });
    change.disabled = Boolean(e.lock);
    if (!e.gm || model.gm) tools.append(change);      // Infos der Spielleitung ändert nur sie selbst
    if (e.own) {
      const del = small('Löschen', 'Eintrag löschen', () => {
        if (del.dataset.sure) say(`!leiste j weg ${e.i}`);
        else { del.dataset.sure = '1'; del.textContent = 'Wirklich löschen?'; }
      });
      tools.append(del);
    }
    const el = div(`entry ${e.q || ''}`);
    el.dataset.id = e.i;
    if (e.h) el.append(heading(e.h));
    if (e.q) {
      const st = document.createElement('select');
      st.setAttribute('aria-label', 'Status der Quest');
      STATUS.forEach(([v, t]) => st.append(new Option(t, v, false, v === e.q)));
      st.addEventListener('change', () => say(`!leiste j quest ${e.i} ${st.value}`));
      el.append(st);
    }
    el.append(div('text', ...toDom(blocks(e.x))), div('meta', locked || meta), tools);
    return el;
  };

  const fillList = () => {
    if (win.hidden || jr.edit) return;
    const tabs = [['quest', 'Quests'], ['gr', model.gm ? 'Spieler' : 'Notizen'], ['beute', 'Beute']].concat(model.gm ? [['sl', 'Nur SL']] : []);
    winTabs.replaceChildren(...tabs.map(([k, t]) => {
      const b = small(t, '', () => { jr.tab = k; jr.day = ''; fillList(); });
      b.setAttribute('aria-pressed', String(jr.tab === k));
      return b;
    }));
    if (jr.tab === 'beute') { fillLoot(); return; }
    const all = [...jr.list.values()].filter(inTab);
    const days = [...new Set(all.map((e) => e.d))].sort().reverse();
    if (!days.includes(jr.day)) jr.day = '';
    winDay.replaceChildren(new Option('Alle Sitzungen', ''), ...days.map((d) => new Option(dateText(d), d, false, d === jr.day)));
    winDay.hidden = jr.tab === 'quest';
    const hits = all.filter((e) => (!jr.day || e.d === jr.day || jr.tab === 'quest') && (!jr.find || `${e.h} ${e.x} ${e.a} ${e.m}`.toLowerCase().includes(jr.find)));
    const rank = { offen: 0, erledigt: 1, gescheitert: 2 };
    hits.sort((a, b) => (jr.tab === 'quest' ? rank[a.q] - rank[b.q] || b.t - a.t : (a.d === b.d ? a.t - b.t : a.d < b.d ? 1 : -1)));
    const out = [];
    let group = '';
    hits.forEach((e) => {
      const g = jr.tab === 'quest' ? STATUS.find((q) => q[0] === e.q)[1] : `Sitzung vom ${dateText(e.d)}`;
      if (g !== group) { group = g; out.push(div('day', g)); }
      out.push(card(e));
    });
    const empty = jr.find ? 'Nichts gefunden.' : { quest: 'Noch keine Quests. Lege die erste mit „Neue Quest“ an.', gr: 'Noch keine Notizen. Halte fest, was ihr erlebt.', sl: 'Noch keine Einträge. Hier liest nur die Spielleitung mit.' }[jr.tab];
    winBody.replaceChildren(...(out.length ? out : [div('empty', empty)]));
    winTools.hidden = winTabs.hidden = false;
    winFoot.replaceChildren(small(jr.tab === 'quest' ? 'Neue Quest' : 'Neuer Eintrag', '', () => openEditor({ k: jr.tab === 'sl' ? 'sl' : 'gr', q: jr.tab === 'quest' ? 'offen' : '', h: '', x: '' }), 'main'));
  };

  // ---------- Gruppenbeute ----------
  // Die Eingabefelder bleiben stehen, wenn neue Daten kommen, damit beim Tippen nichts verloren geht
  const sendLoot = (o) => sendPack({ loot: o });
  const COINS = [['pm', 'Platin'], ['gm', 'Gold'], ['em', 'Elektrum'], ['sm', 'Silber'], ['km', 'Kupfer']];
  const lootUi = {};
  const buildLoot = () => {
    const ui = lootUi;
    ui.have = {};
    ui.put = {};
    const cells = COINS.map(([k, name]) => {
      ui.have[k] = heading('0');
      ui.put[k] = field(`${name} eintragen`, '', '');
      ui.put[k].placeholder = '';
      ui.put[k].inputMode = 'numeric';
      const small2 = document.createElement('small');
      small2.textContent = name;
      return div('', ui.have[k], small2, ui.put[k]);
    });
    const money = (sign) => () => {
      const c = {};
      let bad = null;
      COINS.forEach(([k]) => {
        const v = ui.put[k].value.trim();
        if (/^\d{1,7}$/.test(v)) c[k] = sign * Number(v);
        else if (v) bad = ui.put[k];
      });
      if (bad) { bad.focus(); bad.select(); return; }
      if (!Object.values(c).some(Boolean)) { ui.put.gm.focus(); return; }
      sendLoot({ op: 'geld', c });
      COINS.forEach(([k]) => { ui.put[k].value = ''; });
    };
    ui.heads = field('Personen', '', '');
    const share = small('Teilen durch', 'Münzen gleichmäßig verteilen', () => {
      if (!/^([2-9]|1\d|20)$/.test(ui.heads.value.trim())) { ui.heads.focus(); return; }
      if (!share.dataset.sure) { share.dataset.sure = '1'; share.textContent = 'Wirklich teilen durch'; setTimeout(() => { delete share.dataset.sure; share.textContent = 'Teilen durch'; }, 4000); return; }
      delete share.dataset.sure;
      share.textContent = 'Teilen durch';
      sendLoot({ op: 'teilen', n: Number(ui.heads.value) });
    });
    ui.name = field('Gegenstand', '', 'grow');
    ui.count = field('Anzahl', '1', '');
    ui.note = field('Notiz, z. B. Wert (freiwillig)', '', 'grow');
    ui.hide = box('Noch vor den Spielern verbergen');
    const add = () => {
      if (!ui.name.value.trim()) { ui.name.focus(); return; }
      sendLoot({ op: 'neu', n: ui.name.value, c: Number(ui.count.value) || 1, x: ui.note.value, v: model.gm && ui.hide.el.checked ? 1 : 0 });
      ui.name.value = ui.note.value = '';
      ui.count.value = '1';
      ui.name.focus();
    };
    [ui.name, ui.count, ui.note].forEach((el) => el.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); }));
    ui.items = div('');
    ui.log = document.createElement('details');
    ui.root = div('', div('day', 'Kasse'), div('purse', ...cells), div('row2', small('Einnehmen', 'Münzen in die Kasse legen', money(1)), small('Ausgeben', 'Münzen aus der Kasse nehmen', money(-1)), share, ui.heads),
      div('day', 'Gegenstand hinzufügen'), div('row2', ui.name, ui.count), div('row2', ui.note, small('Hinzufügen', '', add, 'main')), div('row2', ui.hide.wrap), ui.items, ui.log);
  };
  const lootItem = (e, names) => {
    const what = div('what', e.c > 1 ? `${e.c} × ${e.n}` : e.n);
    if (e.x) { const t = document.createElement('small'); t.textContent = e.x; what.append(t); }
    const n = field('Wie viele', e.c, '');
    const many = () => (e.c > 1 && /^\d{1,4}$/.test(n.value.trim()) ? Math.max(1, Number(n.value)) : e.c);
    const to = choice('Wer bekommt es', [['', 'Gruppe'], ...names.map((x) => [x, x])], e.to);
    to.addEventListener('change', () => sendLoot({ op: 'gib', i: e.i, to: to.value, c: many() }));
    const gone = small('Weg', 'Verbraucht oder verkauft', () => {
      if (gone.dataset.sure) sendLoot({ op: 'weg', i: e.i, c: many() });
      else { gone.dataset.sure = '1'; gone.textContent = 'Wirklich weg?'; }
    });
    const el = div(`item ${e.v ? 'hiddenitem' : ''}`, what, ...(e.c > 1 ? [n] : []), to, gone);
    if (e.v && model.gm) el.append(small('Spielern zeigen', '', () => sendLoot({ op: 'zeigen', i: e.i })));
    return el;
  };
  const fillLoot = () => {
    const l = jr.loot || { coins: {}, items: [], log: [], names: [] };
    if (!lootUi.root) buildLoot();
    COINS.forEach(([k]) => { lootUi.have[k].textContent = (l.coins[k] || 0).toLocaleString('de-DE'); });
    if (!lootUi.heads.value && l.names.length > 1) lootUi.heads.value = Math.min(20, l.names.length);
    lootUi.hide.wrap.hidden = !model.gm;
    const names = [...new Set(l.names.concat(l.items.map((e) => e.to)).filter(Boolean))];
    const groups = [['Noch verborgen', l.items.filter((e) => e.v)], ['Noch nicht verteilt', l.items.filter((e) => !e.v && !e.to)], ...names.map((n) => [n, l.items.filter((e) => !e.v && e.to === n)])].filter((g) => g[1].length);
    lootUi.items.replaceChildren(...groups.flatMap(([t, es]) => [div('day', t), ...es.map((e) => lootItem(e, names))]));
    const sum = document.createElement('summary');
    sum.textContent = 'Verlauf';
    lootUi.log.hidden = !l.log.length;
    lootUi.log.replaceChildren(sum, ...l.log.slice().reverse().map((e) => div('', `${new Date(e.t).toLocaleDateString('de-DE')}, ${e.a}: ${e.x}`)));
    winTools.hidden = true;
    winTabs.hidden = false;
    if (lootUi.root.parentNode !== winBody || winBody.childNodes.length !== 1) winBody.replaceChildren(lootUi.root);
    winFoot.replaceChildren();
  };

  const openEditor = (o) => {
    jr.edit = o;
    winTools.hidden = winTabs.hidden = true;
    const title = document.createElement('input');
    Object.assign(title, { value: o.h || '', placeholder: o.q ? 'Name der Quest' : 'Titel (freiwillig)', maxLength: 80 });
    title.setAttribute('aria-label', 'Titel');
    const area = document.createElement('textarea');
    Object.assign(area, { value: o.x || '', maxLength: 6000, rows: 9 });
    area.setAttribute('aria-label', 'Text');
    const look = div('text look');
    const show = () => look.replaceChildren(...toDom(blocks(area.value)));
    area.addEventListener('input', show);
    const around = (pre, post, sample) => () => {
      const { selectionStart: a, selectionEnd: b } = area;
      area.setRangeText(pre + (area.value.slice(a, b) || sample) + post, a, b, 'end');
      area.focus();
      show();
    };
    const line = (pre) => () => {
      const from = area.value.lastIndexOf('\n', area.selectionStart - 1) + 1;
      const to = area.selectionEnd;
      area.setRangeText(area.value.slice(from, to).split('\n').map((x) => pre + x).join('\n'), from, to, 'end');
      area.focus();
      show();
    };
    const ink = document.createElement('select');
    ink.setAttribute('aria-label', 'Textfarbe');
    ink.append(new Option('Farbe', ''), ...[['rot', 'Rot'], ['blau', 'Blau'], ['gruen', 'Grün'], ['gold', 'Gold'], ['lila', 'Lila']].map(([v, t]) => new Option(t, v)));
    ink.addEventListener('change', () => { if (ink.value) around(`{${ink.value}|`, '}', 'Text')(); ink.value = ''; });
    const bar2 = div('format', small('F', 'Fett', around('**', '**', 'fett'), 'bold'), small('K', 'Kursiv', around('*', '*', 'kursiv'), 'ital'), small('H', 'Überschrift', line('# ')),
      small('•', 'Liste', line('- ')), small('🔗', 'Link', around('[', '](https://)', 'Text')), ink);
    const done = () => { jr.edit = null; jr.want = 0; fillList(); };
    const save = () => {
      if (!area.value.trim() && !title.value.trim()) { area.focus(); return; }
      sendEntry(o.i ? { i: o.i, h: title.value, x: area.value } : { k: o.k, q: o.q, h: title.value, x: area.value, from: o.from });
      if (!o.i) jr.tab = o.k === 'sl' ? 'sl' : o.q ? 'quest' : 'gr';
      done();
    };
    winBody.replaceChildren(div('edit', ...(o.from ? [div('warn', 'Diese Fassung sehen die Spieler. Streiche, was sie nicht wissen sollen. Dein SL-Eintrag bleibt unverändert.')] : []), title, bar2, area, look));
    winFoot.replaceChildren(small('Abbrechen', '', () => { if (o.i) say(`!leiste j frei ${o.i}`); done(); }), small(o.from ? 'Mit Spielern teilen' : 'Speichern', '', save, 'main'));
    show();
    (o.h || o.x ? area : title).focus();
  };

  const toggleBook = (on) => {
    jr.on = on;
    win.hidden = !on;
    if (!on) { if (jr.edit && jr.edit.i) say(`!leiste j frei ${jr.edit.i}`); jr.edit = null; return; }
    if (model.gm && jr.tab === 'gr' && !jr.list.size) jr.tab = 'sl';
    say('!leiste j lade');
    fillList();
    showBadge();
  };
  win.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !jr.edit) toggleBook(false); });
  const bookBtn = mk('book', '📖', 'Kampagnen-Journal', () => { only({ hidden: false }); toggleBook(win.hidden); });

  const JRN = /INIJRN1:(\d+):(\d+):(\d+):([\w%.-]+):/;
  const jrParts = new Map();
  const readJournal = ([, id, n, all, x]) => {
    const got = jrParts.get(id) || [];
    got[n - 1] = x;
    jrParts.set(id, got);
    if (got.filter(Boolean).length < Number(all)) return;
    jrParts.delete(id);
    const o = JSON.parse(decodeURIComponent(got.join('')));
    if (o.all) jr.list.clear();
    (o.set || []).forEach((e) => jr.list.set(e.i, e));
    if (o.del) jr.list.delete(o.del);
    if (o.loot) jr.loot = o.loot;
    if (o.busy) tell(`${o.n} bearbeitet diesen Eintrag gerade.`, 4000);
    const mine = o.edit && jr.want === o.edit && jr.list.get(o.edit);
    if (mine && !win.hidden) openEditor(mine);
    else fillList();
  };

  // Ping-Knopf: der nächste Klick auf die Karte setzt den Ping
  const pingBtn = mk('ping', '', 'Ping setzen', () => {
    only({ hidden: false });
    askPlace((at) => {
      if (at === 'token') { tell(`Der Ping geht gerade nicht (${viewWhy}). Halte stattdessen die linke Maustaste auf der Karte gedrückt.`, 7000); return; }
      const v = at && needView();
      if (v) pingAt(v.x + at.x * v.k, v.y + at.y * v.k);
    }, 'Klicke auf die Stelle der Karte, die du zeigen willst (Esc = abbrechen)');
  });
  pingBtn.innerHTML = '<svg viewBox="0 0 18 18" fill="none" stroke="#fff" stroke-width="1.6"><circle cx="9" cy="9" r="7.6"/><circle cx="9" cy="9" r="4.2"/><circle cx="9" cy="9" r="1.4" fill="#fff"/></svg>';
  const gearBtn = mk('gear', '⚙', 'Meine Leiste einstellen', () => { if (only(setPop)) fillSettings(); });

  bar.append(deco('l'), deco('r'), backBtn, nextBtn, sortBtn, addBtn, potBtn, iniBtn, gearBtn, bookBtn, pingBtn, areaBtn, calBtn, pop);
  // Klicks und Tasten in der Leiste sollen in Roll20 nichts auslösen
  ['mousedown', 'pointerdown', 'dblclick', 'keydown', 'keyup', 'keypress'].forEach((t) => host.addEventListener(t, (e) => e.stopPropagation()));

  // Rundenzähler, für den SL anklickbar
  const roundEl = document.createElement('div');
  roundEl.className = 'round';
  let roundEdit = false;
  const showRound = () => {
    if (roundEdit) return;
    roundEl.textContent = model.list.length ? `Runde ${model.round}` : 'Kein Kampf';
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
  let timeSeen = 0;
  const showTime = () => {
    if (timeSeen === model.t) return;       // nur bei neuen Daten, sonst liefe die Uhr zurück
    timeSeen = model.t;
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
    const sig = model.roll ? 'roll' : model.you ? `${model.you}|${act ? act.key : ''}` : '';
    if (sig === youSig) return;
    youSig = sig;
    clearTimeout(youTimer);
    youEl.classList.toggle('show', Boolean(sig) && prefs.hints);
    if (!sig || !prefs.hints) return;
    youEl.textContent = model.roll ? 'Würfle Initiative!' : model.you === 'now' ? 'Du bist am Zug!' : 'Du bist als Nächstes dran';
    youTimer = setTimeout(() => youEl.classList.remove('show'), 7000);
  };
  under.append(actsEl, youEl, askEl);
  bar.append(timeEl, clockEl, under);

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
  root.append(css, band, bar, win, jot);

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
    const ds = document.createElement('div');
    ds.className = 'ds';
    const re = document.createElement('div');
    re.className = 're';
    re.title = 'Reaktion verbraucht';
    re.append(draw(ACTS[2][2]));
    rim.append(count, ds, re);
    el.append(rim, val, eye, fx, del);
    el.style.opacity = '0';
    bar.append(el);
    const c = { el, pic, val, eye, fx, count, ds, re, x: 0 };
    val.addEventListener('click', () => edit(c));
    rim.addEventListener('click', () => openCard(c, c.key));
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
    const scale = Math.min(prefs.size / 100, free / (w || 1));
    bar.style.transform = `scale(${scale})`;
    host.style.setProperty('--scale', scale);
  };

  const render = () => {
    const list = model.list;
    host.style.display = model.off ? 'none' : 'block';   // bleibt auch ohne Kampf stehen
    const keep = new Set(list.map((m) => m.key));
    cards.forEach((c, k) => { if (!keep.has(k)) { c.el.remove(); cards.delete(k); } });
    if (model.off) return;
    showRound();
    if (!cardPop.hidden && !list.some((m) => m.key === cardKey && m.who)) cardPop.hidden = true;
    iniBtn.classList.toggle('call', Boolean(model.roll));
    nextBtn.hidden = !model.next || !list.length;
    backBtn.hidden = sortBtn.hidden = !model.gm || !list.length;
    addBtn.hidden = !model.gm;
    if (!model.gm) pop.hidden = cardPop.hidden = true;
    bar.classList.toggle('gm', Boolean(model.gm));
    bar.classList.toggle('wounds', Boolean(model.wounds));
    showTime();
    showYou();
    showActs();
    showAsk();
    showCal();
    areaBtn.hidden = !model.gm;
    if (!model.gm) areaPop.hidden = true;
    showBadge();
    bookBtn.hidden = !model.jrev && model.jrev !== 0;
    const big = Math.round(CFG.size * CFG.activeFactor);
    let x = CFG.side;
    list.forEach((m, i) => {
      if (m.active && i) x += CFG.activeGap;
      const s = m.active ? big : CFG.size;
      let c = cards.get(m.key);
      const fresh = !c;
      if (fresh) { c = newCard(); cards.set(m.key, c); put(c, x + 40, s); void c.el.offsetWidth; }
      c.el.className = `card ${m.side === 'ally' || m.side === 'foe' ? m.side : ''} ${m.active ? 'active' : ''} ${m.hidden ? 'hid' : ''} ${m.ds && m.ds.x === 'tot' ? 'dead' : ''} ${m.down ? 'down' : `h${Number(m.hurt) || 0}`}`;
      c.eye.textContent = m.reinf ? `ab R. ${m.reinf}` : 'verdeckt';
      c.count.textContent = m.count > 1 ? (m.nth ? `${m.nth}/${m.count}` : `×${m.count}`) : '';
      showFx(c, m.fx || []);
      showDeath(c, m.ds);
      c.re.classList.toggle('on', Boolean(m.re));
      c.id = m.id;
      c.key = m.key;
      c.shown = prefs.values ? m.value : '';
      if (!c.editing) c.val.textContent = c.shown;
      c.val.title = model.gm ? 'Klicken, um den Wert zu ändern' : '';
      setPicture(c, m);
      put(c, x, s);
      c.el.style.opacity = '1';
      x += s + CFG.gap + (m.active ? CFG.activeGap : 0);
    });
    bar.style.width = `${(list.length ? x - CFG.gap : x) + CFG.side}px`;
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
    const text = node.textContent || '';
    const book = text.includes('INIJRN1') && JRN.exec(text);
    if (book) {
      const el = node.matches('.message') ? node : [...node.querySelectorAll('.message')].pop() || node;
      el.style.setProperty('display', 'none', 'important');
      if (connected) { try { readJournal(book); } catch (e) { console.warn('Interface Update:', e); } }
      return;
    }
    const ping = text.includes('INIPING1') && PINGED.exec(text);
    if (ping) {
      const el = node.matches('.message') ? node : [...node.querySelectorAll('.message')].pop() || node;
      el.style.setProperty('display', 'none', 'important');
      if (connected) showPing(ping);
      return;
    }
    const spur = text.includes('INISPUR1') && SPUR.exec(text);
    if (spur) {
      const el = node.matches('.message') ? node : [...node.querySelectorAll('.message')].pop() || node;
      el.style.setProperty('display', 'none', 'important');
      if (connected) showRemote(spur);          // alte Nachrichten beim Laden nicht abspielen
      return;
    }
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
        if (!connected) tell('Interface Update: verbunden ✓', 4000);
        connected = true;
        model = data;
        render();
      } catch (e) { console.warn('Interface Update:', e); }
    });
  };

  const start = () => {
    const chat = document.getElementById('textchat');
    if (!chat || !document.getElementById('textchat-input')) { setTimeout(start, 1000); return; }
    applyPrefs();
    document.head.append(noCursor);
    document.body.append(host, ink);
    read(chat);
    new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach(read))).observe(chat, { childList: true, subtree: true });
    window.addEventListener('resize', fit);
    setInterval(fit, 1000);              // Seitenleiste ein- oder ausgeklappt
    let tries = 0;
    tell('Interface Update: verbinde mit der Mod …');
    const connect = () => {
      if (connected) return;
      if (tries >= 2) tell('Interface Update: Die Mod antwortet nicht. Bitte in Roll20 unter Mod-Skripte prüfen, ob InterfaceUpdate.js läuft.');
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
