// ==UserScript==
// @name         Interface Update für Roll20
// @namespace    inileiste
// @version      9.6
// @description  Feste Leiste mit Initiative, Heiltränken, Ansichten, neues Interface, Aktionen, Journal, Beute, Kalender, Pointer und Ping. Läuft nur zusammen mit der Mod Interface Update ab 8.5 im Spiel.
// @match        https://app.roll20.net/editor
// @match        https://app.roll20.net/editor/*
// @run-at       document-idle
// @noframes
// @grant        none
// ==/UserScript==

/* global log */
(() => {
  'use strict';

  const VERSION = '9.6';
  if (typeof document === 'undefined') { // versehentlich als Roll20-Mod eingefügt
    log('FALSCHE DATEI: Das ist das Browser-Skript für Tampermonkey. Hier gehört InterfaceUpdate.js hinein.');
    return;
  }

  if (document.getElementById('inileiste-overlay')) { // zwei Fassungen in Tampermonkey
    console.warn('Interface Update läuft schon. Bitte die ältere Fassung in Tampermonkey löschen.');
    return;
  }

  // ---- Das kannst du anpassen ----
  const CFG = {
    size: 56, // Porträtgröße der Wartenden in Pixeln
    activeFactor: 4 / 3,
    gap: 3,
    activeGap: 5, // etwas mehr Luft neben der Figur am Zug
    side: 214 // Breite der Verzierung links und rechts
  };
  // --------------------------------

  // ---------- Persönliche Einstellungen, gelten nur in diesem Browser ----------
  const STORE = 'inileiste-einstellungen';
  const DEFAULTS = { clear: 6, size: 100, values: true, deco: true, hints: true, pointer: true, key: 'KeyB', keyName: 'B', latch: false, share: true, noteKey: 'KeyJ', noteName: 'J', ping: true, pingKey: 'KeyX', pingName: 'X', acts: true, foes: true, foeView: 'auf', foeX: 112, foeY: 128, foeZoom: 80, foeOpen: false,
    view: 'roll20', viewLast: 'neu', viewShow: 'roll20', eyeX: 62, eyeY: 74, viewKey: 'F8', viewName: 'F8', iconW: 'a', iconE: 'a', iconS: 'a', iconA: 'a' };
  const prefs = { ...DEFAULTS };
  try {
    const old = JSON.parse(localStorage.getItem(STORE)) || {};
    Object.keys(DEFAULTS).forEach((k) => { if (typeof old[k] === typeof DEFAULTS[k]) prefs[k] = old[k]; });
    prefs.clear = Math.min(100, Math.max(0, prefs.clear));
    prefs.size = Math.min(150, Math.max(60, prefs.size));
  } catch (e) { /* dann gelten die Standardwerte */ }
  const savePrefs = () => { try { localStorage.setItem(STORE, JSON.stringify(prefs)); } catch (e) { /* nur bis zum Neuladen */ } };

  const MARK = /INILEISTE1:([0-9a-f]+):/;
  const TOP = 4; // Abstand der Porträts zum oberen Rand
  const TEXT = 20; // Höhe des Initiativewerts
  const TIP = 0.12; // Länge der Wimpelspitze im Verhältnis zur Porträtgröße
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
    .active .val{margin-top:1px;font-size:19px;text-shadow:0 1px 3px #000,0 0 9px #fff9}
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
    button.call::before{content:"";position:absolute;inset:-1px;border-radius:50%;box-shadow:0 0 12px 4px #f0b93acc;will-change:opacity;animation:pulse 1.1s ease-in-out infinite;pointer-events:none}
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
    .win .meta,.jot .meta{margin-top:4px;color:#a9b8bd;font-size:12px}
    .win .acts{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}
    .win .acts button{height:24px;padding:0 8px;font-size:12px;background:none}
    .win .acts button:hover{background:#33454f}
    .win .line2{display:flex;justify-content:space-between;align-items:center;gap:10px}.cfg .line2 b{font-size:14px}.cfg .line2>:last-child{float:none;flex:none;margin:0}
    .cfg .line2 input{width:62px;height:28px}.cfg .switch{min-width:52px}.cfg .why{margin-top:4px;color:#c3ced2;font-size:13px;line-height:1.4}.cfg .day{z-index:1}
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
    .foes{position:fixed;width:330px;max-height:calc((100vh - var(--top,128px) - 14px) / var(--fz,.8));transform:scale(var(--fz,.8));transform-origin:0 0;display:flex;flex-direction:column;box-sizing:border-box;
      background:#151f22f5;color:#fff;border:1px solid #7d8c92;border-radius:8px;box-shadow:0 6px 24px #000a;font:14px/1.45 sans-serif;pointer-events:auto;z-index:5}
    .foes[hidden],.foes [hidden],button.foetab[hidden]{display:none!important}
    .foes button{position:static;flex:none;width:auto;height:26px;min-width:26px;padding:0 7px;border-radius:4px;font-size:13px}
    .foes .grip{display:flex;align-items:center;gap:4px;padding:7px 8px;border-bottom:1px solid #7d8c9266;cursor:move;touch-action:none;user-select:none}
    .foes .grip b{flex:1;font:700 16px Georgia,serif}
    .foes .grip button[aria-pressed=true]{background:#d9b45a;color:#151f22}
    .foes .scroll{overflow:auto;padding:6px;overscroll-behavior:contain}
    .foe1{margin-bottom:6px;background:#1f2c31;border:1px solid #33454f;border-radius:6px;overflow:hidden}.foe1:last-child{margin:0}
    .foe1.now{border-color:#dfe3e4;box-shadow:0 0 0 1px #dfe3e4}
    .foe1 .top{display:flex;align-items:center;gap:8px;padding:6px 8px;cursor:pointer}
    .foe1 .top .face{position:relative;flex:none;width:38px;height:38px;overflow:hidden;border-radius:4px;background:#8f1d1d;display:flex;align-items:center;justify-content:center;font-weight:700}
    .foe1 .face img,.foe1 .face video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
    .foe1 .who{flex:1;min-width:0}.foe1 .who b{display:block;font:700 16px/1.2 Georgia,serif;overflow-wrap:anywhere}.foe1 .who small{color:#a9b8bd;font-size:12px}
    .foe1 .life{display:flex;align-items:center;gap:5px;padding:3px 8px}.foes .life .aim{flex:1;min-width:0;padding:0 4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left;font-size:14px;background:none;border-color:transparent}.foes .life .aim[aria-pressed=true]{border-color:#d9b45a}.foes .life.one .aim{border-color:transparent;pointer-events:none}.foe1 .life em{font-style:normal;font-weight:700}
    .foe1 .life input{flex:none;width:46px;height:26px}.foe1 .life.dead .aim{text-decoration:line-through;opacity:.6}
    .foe1 .life .hurt{background:#8f1d1d}.foe1 .life .heal{background:#1f6b3a}
    .foe1 .body{padding:4px 10px 10px}.foe1 .body h4{margin:10px 0 3px;padding-bottom:2px;border-bottom:1px solid #d9b45a;color:#d9b45a;font:700 15px Georgia,serif}
    .foe1 p{margin:3px 0;overflow-wrap:anywhere;white-space:pre-line}.foe1 p b{color:#ecdcb2}.foe1 .kind{font-style:italic;color:#c3ced2}
    .foe1 .abil{display:grid;grid-template-columns:repeat(6,1fr);gap:4px;margin:8px 0;text-align:center;font-size:12px}
    .foe1 .abil b{display:block;color:#d9b45a}.foe1 .abil button{width:100%;min-width:0;height:22px;margin-top:3px;padding:0;font-size:12px}
    .foe1 .roll{display:inline-block;height:auto;min-height:22px;margin:2px 4px 2px 0;padding:1px 7px;background:#2c2618;border-color:#d9b45a;font-size:12px}
    .foes .see{opacity:.45}.foes .see[aria-pressed=true]{opacity:1;background:#d9b45a;color:#151f22}
    .foes button:disabled{opacity:.5;cursor:default}
    .foes :focus-visible{outline:2px solid #d9b45a;outline-offset:1px}
    button.foetab{position:fixed;right:auto;width:auto;height:32px;padding:0 11px;border-radius:16px;border-color:#d9b45a;background:#2c2618;font-size:13px;z-index:5}
    @keyframes pulse{0%,100%{opacity:0}50%{opacity:1}}
    @media (prefers-reduced-motion:reduce){.card,.bar,.rim,.pic{transition:none}button.call::before{animation:none}}`;
  const bar = document.createElement('div');
  bar.className = 'bar';
  const nextBtn = document.createElement('button');
  nextBtn.textContent = '▶';
  nextBtn.title = 'Nächster Zug';
  nextBtn.setAttribute('aria-label', 'Nächster Zug');
  nextBtn.addEventListener('click', () => say('!leiste weiter'));
  const NS = 'http://www.w3.org/2000/svg';
  const deco = (cls) => { // eigenes Eckornament: Linie, Bogen und innere Strebe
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
  const NUM = /^[+-]?\d+([.,]\d+)?$/; // 17 setzt, +2 und -2 verändern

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
    const id = `f${flaskNo}`; // eindeutig, sonst beschneiden sich die Symbole gegenseitig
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
  const only = (el) => { // immer nur ein Feld offen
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
        b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); // sofort zeigen, die Mod bestätigt gleich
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
          buttons.forEach((x) => { x.disabled = true; }); // kein doppelter Wurf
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
    const alive = m.who.find((w) => w.a) || m.who[0];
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
    // Wer sieht die Zustände dieser Figur? Nur bei NSC, Spielerfiguren sind immer offen.
    const see = document.createElement('select');
    see.setAttribute('aria-label', 'Zustände sichtbar für');
    see.append(new Option('Zustände: nur SL', 'sl'), new Option('Zustände: SL und Spieler', 'alle'));
    const showSee = () => {
      const w = m.who.find((q) => q.i === pick.value) || {};
      see.hidden = w.v === undefined;
      see.value = w.v ? 'alle' : 'sl';
    };
    see.addEventListener('change', () => { say(`!leiste sicht ${see.value} ${pick.value}`); close(); });
    pick.addEventListener('change', showSee);
    showSee();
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
    cardPop.replaceChildren(pick, row, flasks, cond, row2, see, ...more, wide('wide', 'Zum Token springen', () => { say(`!leiste zeige ${pick.value}`); close(); }));
    cardPop.style.left = `${Math.max(0, Math.min(x, (parseFloat(bar.style.width) || 0) - 224))}px`;
    amount.focus();
  };

  // ---------- Einstellungen: jeder stellt seine eigene Leiste ein ----------
  const applyPrefs = () => {
    host.style.setProperty('--solid', 1 - prefs.clear / 100);
    bar.classList.toggle('nodeco', !prefs.deco);
    if (!prefs.pointer) pointerOff();
    if (model.t) render();
    if (viewShown) applyView();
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
  const LIFE = 900; // so lange leuchtet die Spur nach (ms)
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
    [[9, 0.25], [4.5, 0.9]].forEach(([half, alpha]) => { // weicher Schein, dann kräftiger Kern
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
  let view = null; // { page, k, x, y, anchors }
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
  const STEP = 200; // so oft wird ein Stück Spur verschickt (ms)
  let sendBuf = [];
  let sendTimer = null;
  let fresh = true;
  let warned = '';
  const remote = new Map(); // Absender -> { color, page, pts }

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
    const here = pageNow();
    if (here && String(here.id) !== page) return;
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
  let pings = []; // { t, color, page, mx, my } oder, nur bei mir, { t, color, x, y }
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
    if (under && under.closest('#rightsidebar, #textchat, .ui-dialog, #inileiste-overlay, #iu-ansicht, #iu-schalter')) return;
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
    // Die Kartenumrechnung nur einmal je Animationsbild lesen.
    let checked = false;
    let current = null;
    const frameView = () => {
      if (!checked) { checked = true; current = needView(); }
      return current;
    };
    pings.forEach((p) => {
      const age = Math.max(0, now - p.t);
      if (!p.page) { drawPing(p.x, p.y, 0.6, p.color, age); return; }
      const v = frameView();
      if (v && v.page === p.page) drawPing(v.x + p.mx * v.k, v.y + p.my * v.k, v.k, p.color, age);
    });
    drawTrail(trail, color, now);
    remote.forEach((g, who) => {
      g.pts = g.pts.filter((p) => now - p.t < LIFE);
      if (!g.pts.length) { remote.delete(who); return; }
      const v = frameView();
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
    // Notausgang: geht auch, wenn die Leiste nicht mehr zu sehen ist
    if (!e.repeat && comboOf(e) === 'shift+F8') {
      swallow(e);
      if (Date.now() - resetAt < 5000) { resetAt = 0; resetMine(); } else { resetAt = Date.now(); tell('Zum Zurücksetzen deines Interface noch einmal Umschalt + F8 drücken.', 5000); }
      return;
    }
    if (!e.repeat && comboOf(e) === prefs.viewKey && (!typing(e) || /^F\d+$/.test(e.code))) { swallow(e); flipView(); return; }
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
        if (/^(Control|Alt|Shift|Meta|OS|AltGraph)/.test(e.key) || !e.code) return; // auf die eigentliche Taste warten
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
  // Zweiter Klick bestätigt
  const sure = (text, fn) => {
    const b = wide('wide', text, () => {
      if (b.dataset.sure) { delete b.dataset.sure; b.textContent = text; fn(); return; }
      b.dataset.sure = '1';
      b.textContent = 'Wirklich zurücksetzen? Noch einmal klicken';
      setTimeout(() => { delete b.dataset.sure; b.textContent = text; }, 5000);
    });
    return b;
  };
  const resetMine = () => {
    pointerOff();
    Object.assign(prefs, DEFAULTS);
    savePrefs();
    [win, cfgWin, jot].forEach((el) => { if (el !== win || !jr.edit) el.hidden = true; }); // Angefangenes im Journal nicht verwerfen
    deskSig = '';
    applyPrefs();
    if (!setPop.hidden) fillSettings();
    tell('Dein Interface steht wieder auf Standard.', 5000);
  };
  const resetMod = () => say(`!leiste standard ja${cfgWin.hidden ? '' : ' cfg'}`);
  let resetAt = 0;
  const fillSettings = () => {
    const rows = [
      ...viewSettings(),
      heading('Meine Leiste'),
      slider('Transparenz des Hintergrunds', 'clear', 0, 100, true),
      slider('Größe', 'size', 60, 150, false), // erst beim Loslassen, sonst wandert der Regler unter der Maus weg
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
      heading('Zurücksetzen'),
      sure('Mein Interface zurücksetzen', resetMine)
    ];
    if (model.gm) rows.splice(rows.length - 2, 0, heading('Gegnerbögen'), tick('Gegnerbögen im Kampf öffnen', 'foes'));
    if (model.gm) rows.push(sure('Mod-Einstellungen zurücksetzen', resetMod));
    if (model.gm) rows.unshift(wide('wide mod', 'Einstellungen der Mod mit Erklärung', () => { setPop.hidden = true; toggleCfg(true); }));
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
  // Eine Eingabe gilt erst als gespeichert, wenn die Mod das bestätigt. done(true) = gespeichert, sonst bleibt sie stehen.
  // Kommt die Bestätigung erst nach dem Zeitablauf, folgt auf done(false) noch done(true, true).
  const saving = new Map(); // Kennung -> { draft, done, late, out }
  // Die Kennung gehört zum Entwurf, nicht zum Inhalt: Zwei gleiche Notizen sind zwei Vorgänge. Wird derselbe Entwurf unverändert
  // noch einmal geschickt, behält er sie. Daran erkennt die Mod, dass sie ihn schon hat.
  const sendSafe = (o, more, done, draft = {}) => {
    const key = JSON.stringify(o);
    const now = Date.now();
    if (draft.key !== key) Object.assign(draft, { key, id: Math.random().toString(36).slice(2, 9), parts: pack({ ...o, ...more }).match(/.{1,1500}/g), at: 0 });
    const { id, parts } = draft;
    if (saving.has(id) && !saving.get(id).out) return; // genau dieser Entwurf ist gerade unterwegs
    saving.forEach((x, k) => { if (x.out && now - x.out > 1800000) saving.delete(k); });
    const again = draft.at ? ` w${Math.ceil((now - draft.at) / 1000)}` : '';
    if (!draft.at) draft.at = now;
    if (!parts.every((t, i) => say(`!leiste j teil ${id} ${i + 1} ${parts.length} ${t}${again}`))) {
      tell('Der Roll20-Chat ist nicht erreichbar. Deine Eingabe ist noch da, bitte versuche es gleich noch einmal.', 6000);
      done(false);
      return;
    }
    const x = { draft, done, out: 0 };
    x.late = setTimeout(() => {
      x.out = Date.now();
      tell('Keine Antwort von der Mod. Deine Eingabe ist noch da. Schicke sie unverändert noch einmal ab: Ist sie schon gespeichert, wird sie nicht doppelt angelegt.', 8000);
      done(false);
    }, 10000);
    saving.set(id, x);
  };
  const answered = (o) => {
    const id = o.ok || o.no;
    const x = saving.get(id);
    if (!x) return;
    clearTimeout(x.late);
    saving.delete(id);
    if (x.draft.id === id) x.draft.key = null; // erledigt oder abgelehnt: Das nächste Abschicken ist ein neuer Vorgang
    if (o.old) tell('Ob das schon gespeichert wurde, lässt sich nicht mehr feststellen. Bitte sieh im Journal oder in der Beute nach. Schickst du es noch einmal ab, wird es neu angelegt.', 12000);
    else if (o.no) tell('Nicht gespeichert. Deine Eingabe ist noch da. Den Grund nennt der Chat.', 6000);
    if (o.ok) x.done(true, Boolean(x.out));
    else if (!x.out) x.done(false);
    if (o.alt) tell('War schon gespeichert, nichts doppelt angelegt.', 4000);
  };
  const sendEntry = (o, done, draft) => sendSafe(o, { d: today(), page: (pageNow() || {}).id }, done, draft);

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
    if (!placing || (e.composedPath().includes(host) || e.composedPath().includes(deskHost) || e.composedPath().includes(eyeHost)) || e.composedPath().includes(note)) return;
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
  const jotLeft = div('meta');
  // Eine nicht bestätigte Notiz kommt als Ganzes zurück: Text, Sichtbarkeit, Markierung und Kennung gehören zusammen.
  // Sie wird nie mit anderem vermischt, sonst könnte Geheimes in einer öffentlichen Notiz landen.
  let jotBack = null; // die zurückgekommene Notiz, die gerade im Feld steht
  const jotWaiting = []; // weitere, sie folgen einzeln, sobald das Feld frei ist
  const jotSame = (n) => jotBack === n && jotText.value.trim() === n.x && jotAll.el.checked === n.all && jotPin.el.checked === n.pin;
  const jotShow = () => { // bei leerem Feld die nächste zeigen
    if (!jotText.value.trim()) {
      jotBack = jotWaiting.shift() || null;
      jotText.value = jotBack ? jotBack.x : '';
      if (jotBack) {
        jotAll.el.checked = jotBack.all;
        jotPin.el.checked = jotBack.pin;
        openJot();
      }
    }
    const n = jotWaiting.length;
    jotLeft.hidden = !n;
    jotLeft.textContent = n === 1 ? 'Noch eine Notiz ohne Bestätigung, sie folgt nach dieser.' : `Noch ${n} Notizen ohne Bestätigung, sie folgen nach dieser.`;
  };
  const openJot = () => {
    if (!jot.hidden) return;
    jotAll.wrap.hidden = !model.gm;
    jotPin.wrap.hidden = !model.jpin;
    if (!jotBack) jotAll.el.checked = jotPin.el.checked = false;
    jot.hidden = false;
  };
  const saveJot = () => {
    const x = jotText.value.trim();
    if (!x) { jotText.focus(); return; }
    // Unverändert noch einmal: derselbe Vorgang mit derselben Stelle auf der Karte. Alles andere ist eine neue Notiz.
    const again = jotBack && jotSame(jotBack);
    const n = again ? jotBack : { x, all: jotAll.el.checked, pin: jotPin.el.checked, draft: {}, o: { k: model.gm && !jotAll.el.checked ? 'sl' : 'gr', x } };
    const ask = !again && n.pin && model.jpin;
    jotBack = null;
    jot.hidden = true;
    jotText.value = '';
    jotText.blur();
    const back = (ok, late) => {
      if (ok) {
        const i = jotWaiting.indexOf(n);
        if (i >= 0) jotWaiting.splice(i, 1);
        if (late && jotSame(n)) { jotText.value = ''; jot.hidden = true; } // nur genau diese, nichts anderes im Feld
        tell('Notiz gespeichert ✓', 2500);
      } else {
        jotWaiting.push(n);
        openJot();
      }
      jotShow();
    };
    const go = (at) => {
      if (at) n.o.pin = at;
      sendEntry(n.o, back, n.draft);
    };
    if (ask) askPlace(go);
    else go(null);
    jotShow();
  };
  const quickNote = () => {
    openJot();
    jotShow();
    jotText.focus();
  };
  // Geleert oder ganz überschrieben: Was folgt, ist eine neue Notiz und erbt die Sichtbarkeit der alten nicht
  let jotAllMarked = false;
  jotText.addEventListener('beforeinput', () => { jotAllMarked = jotText.selectionStart === 0 && jotText.selectionEnd === jotText.value.length; });
  jotText.addEventListener('input', () => {
    if (jotBack && (jotAllMarked || !jotText.value.trim())) {
      jotBack = null;
      jotAll.el.checked = jotPin.el.checked = false;
    }
    jotAllMarked = false;
  });
  jot.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { jot.hidden = true; jotText.blur(); }
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.target === jotText) { e.preventDefault(); saveJot(); }
  });
  jotLeft.hidden = true;
  jot.append(heading('Schnellnotiz'), jotText, jotLeft, div('foot', jotAll.wrap, jotPin.wrap, small('Speichern', '', saveJot, 'main')));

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
    if (!e.gm || model.gm) tools.append(change); // Infos der Spielleitung ändert nur sie selbst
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
  // Hier ist der Knopf mit seinen Feldern der Entwurf: Dieselbe Buchung geht erst wieder, wenn die vorige beantwortet ist
  const lootDrafts = new Map();
  const sendLoot = (o, done = () => {}) => {
    lootDrafts.forEach((x, k) => { if (!x.key) lootDrafts.delete(k); });
    const k = JSON.stringify(o);
    if (!lootDrafts.has(k)) lootDrafts.set(k, {});
    sendSafe({ loot: o }, {}, done, lootDrafts.get(k));
  };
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
      // Erst leeren, wenn es angekommen ist, und nur, was seitdem niemand geändert hat
      const typed = COINS.map(([k]) => [ui.put[k], ui.put[k].value]);
      sendLoot({ op: 'geld', c }, (ok) => { if (ok) typed.forEach(([el, v]) => { if (el.value === v) el.value = ''; }); });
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
      const typed = [[ui.name, ui.name.value, ''], [ui.note, ui.note.value, ''], [ui.count, ui.count.value, '1']];
      sendLoot({ op: 'neu', n: ui.name.value, c: Number(ui.count.value) || 1, x: ui.note.value, v: model.gm && ui.hide.el.checked ? 1 : 0 }, (ok) => {
        if (!ok) return;
        typed.forEach(([el, v, empty]) => { if (el.value === v) el.value = empty; });
      });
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

  // Solange geschrieben wird, bleibt der Eintrag für andere gesperrt
  setInterval(() => { if (jr.edit && jr.edit.i) say(`!leiste j sperre ${jr.edit.i}`); }, 120000);
  const openEditor = (o) => {
    jr.edit = o;
    jr.want = 0;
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
    let busy = false;
    const draft = {};
    const save = () => {
      if (!area.value.trim() && !title.value.trim()) { area.focus(); return; }
      if (busy) return;
      busy = true;
      saveBtn.disabled = title.disabled = area.disabled = true;
      const typed = [title.value, area.value];
      sendEntry(o.i ? { i: o.i, h: title.value, x: area.value, base: o.u || o.t } : { k: o.k, q: o.q, h: title.value, x: area.value, from: o.from }, (ok, late) => {
        // Zu spät bestätigt und inzwischen weitergeschrieben: offen lassen
        if (late && (busy || jr.edit !== o || title.value !== typed[0] || area.value !== typed[1])) return;
        busy = saveBtn.disabled = title.disabled = area.disabled = false;
        if (jr.edit !== o) return; // inzwischen geschlossen
        if (!ok) { area.focus(); return; }
        if (!o.i) jr.tab = o.k === 'sl' ? 'sl' : o.q ? 'quest' : 'gr';
        done();
      }, draft);
    };
    const saveBtn = small(o.from ? 'Mit Spielern teilen' : 'Speichern', '', save, 'main');
    winBody.replaceChildren(div('edit', ...(o.from ? [div('warn', 'Diese Fassung sehen die Spieler. Streiche, was sie nicht wissen sollen. Dein SL-Eintrag bleibt unverändert.')] : []), title, bar2, area, look));
    winFoot.replaceChildren(small('Abbrechen', '', () => { if (o.i) say(`!leiste j frei ${o.i}`); done(); }), saveBtn);
    show();
    (o.h || o.x ? area : title).focus();
  };

  const toggleBook = (on) => {
    jr.on = on;
    win.hidden = !on;
    if (on) cfgWin.hidden = true;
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
    const count = Number(all);
    const index = Number(n);
    if (!Number.isInteger(count) || count < 1 || count > 4096 || !Number.isInteger(index) || index < 1 || index > count || x.length > 6000) return;
    const now = Date.now();
    jrParts.forEach((v, k) => { if (now - v.at > 60000) jrParts.delete(k); });
    if (!jrParts.has(id)) {
      if (jrParts.size >= 8) jrParts.delete(jrParts.keys().next().value);
      jrParts.set(id, { count, at: now, got: [], received: 0 });
    }
    const p = jrParts.get(id);
    if (p.count !== count) { jrParts.delete(id); return; }
    p.at = now;
    if (!p.got[index - 1]) p.received += 1;
    p.got[index - 1] = x;
    if (p.received !== count) return;
    jrParts.delete(id);
    const o = JSON.parse(decodeURIComponent(p.got.join('')));
    if (!o || typeof o !== 'object' || Array.isArray(o)) return;
    if (o.cfg) { fillCfg(o.cfg); return; }
    if (o.foe) { readFoe(o.foe); return; }
    if (o.ok || o.no) {
      answered(o);
      return;
    }
    if (o.all) jr.list.clear();
    (o.set || []).forEach((e) => jr.list.set(e.i, e));
    if (o.del) jr.list.delete(o.del);
    if (o.loot) jr.loot = o.loot;
    if (o.busy) tell(`${o.n} bearbeitet diesen Eintrag gerade.`, 4000);
    const mine = o.edit && jr.want === o.edit && jr.list.get(o.edit);
    if (mine && !win.hidden) openEditor(mine);
    else fillList();
  };

  // ---------- Gegnerbögen (nur SL): kompakte Wertekästen aller NSC der Zugreihenfolge ----------
  const foeWin = div('foes');
  foeWin.hidden = true;
  foeWin.setAttribute('role', 'region');
  foeWin.setAttribute('aria-label', 'Gegnerbögen');
  const foeTab = document.createElement('button');
  foeTab.className = 'foetab';
  foeTab.hidden = true;
  const foeData = new Map(); // Bogen -> Werte
  const foeAsked = new Map(); // Bogen -> Zeit der letzten Anfrage
  const foeShut = new Set(); // zugeklappte Bögen
  let foeCards = new Map();
  let foeSig = '';
  let foeTurn = '';
  let foeCount = 0;
  const plus = (n) => (n < 0 ? `−${-n}` : `+${n}`);
  const setFoeView = (v) => { prefs.foeView = v; savePrefs(); showFoes(); };
  const foeBtn = (text, title, fn) => {
    const b = document.createElement('button');
    b.textContent = text;
    b.title = title;
    b.setAttribute('aria-label', title);
    b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
    return b;
  };
  const foeTitle = document.createElement('b');
  const foeSmall = foeBtn('–', 'Gegnerbögen minimieren', () => setFoeView(prefs.foeView === 'klein' ? 'auf' : 'klein'));
  const foeLoud = foeBtn('👁', 'Würfe offen zeigen', () => { prefs.foeOpen = !prefs.foeOpen; savePrefs(); showFoes(); });
  const foeTries = new Map(); // Bogen -> vergebliche Anfragen
  const zoomFoes = (by) => { prefs.foeZoom = Math.max(50, Math.min(120, prefs.foeZoom + by)); savePrefs(); placeFoes(); };
  const foeGrip = div('grip', foeTitle, foeLoud, foeBtn('A−', 'Gegnerbögen kleiner', () => zoomFoes(-10)), foeBtn('A+', 'Gegnerbögen größer', () => zoomFoes(10)),
    foeBtn('⟳', 'Bögen neu lesen', () => askFoes([...foeCards.values()].map((c) => c.id), true)), foeSmall, foeBtn('✕', 'Gegnerbögen ausblenden', () => setFoeView('zu')));
  const foeList = div('scroll');
  foeWin.append(foeGrip, foeList);
  foeTab.addEventListener('click', () => setFoeView('auf'));

  // Immer ganz im Bild halten, auch nach einer Änderung der Fenstergröße
  const placeFoes = () => {
    const z = Math.min(prefs.foeZoom / 100, (window.innerWidth - 8) / 330); // auf schmalen Fenstern kleiner statt abgeschnitten
    const x = Math.max(0, Math.min(window.innerWidth - 330 * z, prefs.foeX));
    const y = Math.max(0, Math.min(window.innerHeight - Math.min(160, window.innerHeight / 2), prefs.foeY));
    [foeWin, foeTab].forEach((el) => { el.style.left = `${x}px`; el.style.top = `${y}px`; });
    foeWin.style.setProperty('--fz', z);
    foeWin.style.setProperty('--top', `${y}px`);
  };
  let foeDrag = null;
  foeGrip.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('button')) return;
    const r = foeWin.getBoundingClientRect();
    foeDrag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
    foeGrip.setPointerCapture(e.pointerId);
  });
  foeGrip.addEventListener('pointermove', (e) => {
    if (!foeDrag) return;
    prefs.foeX = e.clientX - foeDrag.dx;
    prefs.foeY = e.clientY - foeDrag.dy;
    placeFoes();
  });
  ['pointerup', 'pointercancel'].forEach((t) => foeGrip.addEventListener(t, () => {
    if (!foeDrag) return;
    foeDrag = null;
    prefs.foeX = Math.round(parseFloat(foeWin.style.left));
    prefs.foeY = Math.round(parseFloat(foeWin.style.top));
    savePrefs();
  }));
  window.addEventListener('resize', placeFoes);

  const foeWait = (id) => { const f = foeData.get(id); return f ? (f.none ? 30000 : Infinity) : 10000; }; // Fehlendes später noch einmal versuchen
  let foeLate = null;
  const askFoes = (ids, fresh) => {
    const now = performance.now();
    if (fresh) foeTries.clear();
    const need = [...new Set(ids)].filter((id) => id && id !== '-' && (fresh || (now - (foeAsked.get(id) || -1e9) > foeWait(id) && (foeTries.get(id) || 0) < 3)));
    // Die Mod nimmt höchstens 20 Bögen je Anfrage
    for (let i = 0; i < need.length; i += 20) {
      const part = need.slice(i, i + 20);
      if (!say(`!leiste bogen${fresh ? ' neu' : ''} ${part.join(' ')}`)) break;
      part.forEach((id) => { foeAsked.set(id, now); foeTries.set(id, (foeTries.get(id) || 0) + 1); });
    }
    // Den nächsten fälligen Versuch selbst wecken. Ohne neue Nachricht der Mod würde sonst niemand nachsehen.
    clearTimeout(foeLate);
    const due = [...new Set(ids)].filter((id) => id && id !== '-' && foeWait(id) !== Infinity && (foeTries.get(id) || 0) < 3)
      .map((id) => (foeAsked.has(id) ? foeAsked.get(id) + foeWait(id) - now : 3000));
    if (due.length) foeLate = setTimeout(() => showFoes(), Math.max(500, Math.min(...due) + 200));
  };
  const readFoe = (f) => {
    if (!f || !f.i || !model.gm) return;
    foeData.set(f.i, f);
    if (!f.none) foeTries.delete(f.i);
    showFoes();
  };
  // Eine Zeile je Figur: TP ansehen, Schaden und Heilung eintragen
  const lifeRow = (w, pick) => {
    const row = div('life');
    const name = foeBtn('', '', pick);
    name.className = 'aim';
    const hp = document.createElement('em');
    const n = document.createElement('input');
    const go = (kind) => {
      if (!/^\d{1,4}$/.test(n.value.trim()) || !Number(n.value)) { n.focus(); return; }
      if (say(`!leiste ${kind} ${w.i} ${n.value.trim()}`)) n.value = '';
      else tell('Der Chat ist gerade nicht erreichbar. Die Eingabe bleibt stehen.', 4000);
    };
    const hurt = foeBtn('−', '', () => go('schaden'));
    const heal = foeBtn('+', '', () => go('heilen'));
    hurt.classList.add('hurt');
    heal.classList.add('heal');
    n.addEventListener('keydown', (e) => { if (e.key === 'Enter') go('schaden'); });
    const see = foeBtn('👁', '', () => say(`!leiste sicht ${see.getAttribute('aria-pressed') === 'true' ? 'sl' : 'alle'} ${w.i}`));
    see.classList.add('see');
    row.append(name, see, hp, n, hurt, heal);
    const seen = (on) => {
      see.setAttribute('aria-pressed', String(on));
      see.title = on ? 'Zustände: SL und Spieler sehen sie. Klick: nur SL' : 'Zustände: nur SL sieht sie. Klick: für Spieler freigeben';
      see.setAttribute('aria-label', `Zustände von ${name.textContent} für Spieler sichtbar`);
    };
    const named = (text) => {
      if (name.textContent === text) return;
      name.textContent = text;
      n.setAttribute('aria-label', `TP-Änderung für ${text}`);
      [[name, `Würfe für ${text}`], [hurt, `Schaden für ${text}`], [heal, `Heilung für ${text}`]].forEach(([b, t]) => { b.title = t; b.setAttribute('aria-label', t); });
    };
    return { row, name, hp, named, seen };
  };
  const fact = (name, text) => {
    const p = document.createElement('p');
    const b = document.createElement('b');
    b.textContent = `${name} `;
    p.append(b, text);
    return p;
  };
  const statBlock = (f, tok) => {
    const roll = (what) => say(`!leiste npcwurf ${tok()} ${what} ${f.rev}${prefs.foeOpen ? ' offen' : ''}`);
    const rollBtn = (text, title, what) => { const b = foeBtn(text, title, () => roll(what)); b.classList.add('roll'); return b; };
    // Fehlt ein Wert im Bogen, gibt es einen Strich und keinen Wurf
    const shut = (b, title) => { b.disabled = true; b.title = `${title}: im Bogen nicht lesbar`; b.setAttribute('aria-label', b.title); return b; };
    const known = (v) => v !== null && v !== undefined;
    const die = (v, text, title, what) => { const b = foeBtn(known(v) ? text(plus(v)) : text('–'), title, () => roll(what)); return known(v) ? b : shut(b, title); };
    if (f.none) return [fact('Kein Bogen lesbar.', 'Der Bogen fehlt oder lässt sich nicht auslesen.')];
    const out = [];
    if (f.ty) { const k = div('kind'); k.textContent = f.ty; out.push(k); }
    const facts = (list) => list.filter((x) => x[1]).forEach(([n, t]) => out.push(fact(n, t)));
    facts([['Rüstungsklasse', f.ac && `${f.ac}${f.acx ? ` (${f.acx})` : ''}`], ['Trefferpunkte', f.hp && `${f.hp}${f.hpf ? ` (${f.hpf})` : ''}`], ['Bewegungsrate', f.sp]]);
    out.push(div('abil', ...['STÄ', 'GES', 'KON', 'INT', 'WEI', 'CHA'].map((n, i) => {
      const [score, mod, save] = f.ab[i];
      const b = document.createElement('b');
      b.textContent = n;
      return div('', b, known(score) ? `${score}` : '–', die(mod, (v) => v, `Probe ${n}`, `a${i}`), die(save, (v) => `R ${v}`, `Rettungswurf ${n}`, `s${i}`));
    })));
    if (f.sk.length) {
      const p = fact('Fertigkeiten', '');
      p.append(...f.sk.map(([n, v], i) => { const b = die(v, (t) => `${n} ${t}`, `${n} würfeln`, `f${i}`); b.classList.add('roll'); return b; }));
      out.push(p);
    }
    facts([['Schadensanfälligkeiten', f.vu], ['Schadensresistenzen', f.re], ['Schadensimmunitäten', f.im], ['Zustandsimmunitäten', f.ci], ['Sinne', f.se], ['Sprachen', f.la], ['Herausforderungsgrad', f.cr]]);
    f.sec.forEach((s, si) => {
      const h = document.createElement('h4');
      h.textContent = s.t;
      out.push(h, ...s.a.map((a, ai) => {
        const p = fact(a.n ? `${a.n}.` : '', '');
        const hits = [a.hq ? 'Angriff –' : a.hit !== undefined && `Angriff ${plus(a.hit)}`, ...(a.dmg || []).map((d) => `${d.d} ${d.t}`.trim())].filter(Boolean);
        if (hits.length) { const b = rollBtn(`🎲 ${hits.join(' · ')}`, `${a.n} würfeln`, `x${si}.${ai}`); p.append(a.hq ? shut(b, `${a.n} würfeln`) : b); }
        p.append([a.r && `Reichweite ${a.r.replace(/\.$/, '')}. `, a.x].filter(Boolean).join(''));
        return p;
      }));
    });
    return out;
  };
  // Den echten Bogen öffnen. Klappt das nicht direkt, kommt ein Link in den Chat.
  const openSheet = (id) => {
    try { window.Campaign.characters.get(id).view.showDialog(); } catch (e) { say(`!leiste bogenlink ${id}`); tell('Der Link zum Bogen steht im Chat.', 4000); }
  };
  const makeFoe = (key, id) => {
    const face = div('face');
    const name = document.createElement('b');
    const info = document.createElement('small');
    const link = foeBtn('↗', 'Ganzen Bogen öffnen', () => openSheet(id));
    link.hidden = id === '-';
    const fold = foeBtn('▾', 'Bogen auf- oder zuklappen', () => { if (foeShut.has(key)) foeShut.delete(key); else foeShut.add(key); showFoes(); });
    const top = div('top', face, div('who', name, info), link, fold);
    top.addEventListener('click', () => fold.click());
    const lives = div('lives');
    const body = div('body');
    return { id, el: div('foe1', top, lives, body), pic: face, name, info, fold, lives, body, rows: new Map(), tok: '', act: '', pick: '', shown: null };
  };

  const showFoes = () => {
    // Gleiche NSC teilen sich einen Bogen, jede Figur behält ihre eigenen TP. Ohne Bogen zählt die Figur selbst.
    const groups = new Map();
    if (model.gm && prefs.foes && !model.off) {
      model.list.forEach((m) => (m.who || []).filter((w) => w.c).forEach((w) => {
        const key = w.c === '-' ? w.i : w.c;
        if (!groups.has(key)) groups.set(key, { id: w.c, m, who: [], now: false });
        const g = groups.get(key);
        if (!g.who.some((x) => x.i === w.i)) g.who.push(w);
        if (m.active) { g.now = true; g.m = m; }
      }));
    }
    const count = groups.size;
    if (count && !foeCount) prefs.foeView = 'auf'; // neuer Kampf: Bögen öffnen sich von selbst
    foeCount = count;
    foeWin.hidden = !count || prefs.foeView === 'zu';
    foeTab.hidden = !count || prefs.foeView !== 'zu';
    if (!count) { foeCards.forEach((c) => { c.picId = null; c.el.remove(); }); foeData.clear(); foeAsked.clear(); foeTries.clear(); clearTimeout(foeLate); foeCards = new Map(); foeShut.clear(); foeSig = ''; foeTurn = ''; return; }
    foeTab.textContent = `📜 Gegnerbögen (${count})`;
    foeTab.title = 'Gegnerbögen einblenden';
    foeTitle.textContent = `Gegner (${count})`;
    const slim = prefs.foeView === 'klein';
    foeSmall.textContent = slim ? '▢' : '–';
    foeSmall.title = slim ? 'Gegnerbögen vergrößern' : 'Gegnerbögen minimieren';
    foeSmall.setAttribute('aria-label', foeSmall.title);
    foeLoud.setAttribute('aria-pressed', String(prefs.foeOpen));
    placeFoes();
    askFoes([...groups.values()].map((g) => g.id));
    foeCards.forEach((c, k) => { if (!groups.has(k)) { c.picId = null; c.el.remove(); foeCards.delete(k); } });
    groups.forEach((g, k) => {
      let c = foeCards.get(k);
      if (!c) { c = makeFoe(k, g.id); foeCards.set(k, c); }
      const f = foeData.get(g.id);
      setPicture(c, g.m);
      // Gewürfelt wird für die Figur am Zug, sonst für die angeklickte, sonst für die erste, die noch steht
      const gone = (w) => /^0(\/|$)/.test(w.h || '');
      const act = (g.who.find((w) => w.a) || {}).i || '';
      if (act !== c.act) { c.act = act; if (act) c.pick = ''; }
      c.tok = (g.who.find((w) => w.i === c.pick) || g.who.find((w) => w.i === act) || g.who.find((w) => !gone(w)) || g.who[0]).i;
      c.name.textContent = (f && f.n) || g.who[0].n.replace(/ \d+$/, '');
      c.info.textContent = [f && f.ac && `RK ${f.ac}`, `Initiative ${g.m.value}`, g.m.hidden && 'verdeckt'].filter(Boolean).join(' · ');
      c.el.classList.toggle('now', g.now);
      const shut = slim || foeShut.has(k);
      c.fold.textContent = shut ? '▸' : '▾';
      c.fold.hidden = slim;
      c.body.hidden = shut;
      g.who.forEach((w) => {
        if (!c.rows.has(w.i)) { const r = lifeRow(w, () => { c.pick = w.i; showFoes(); }); c.rows.set(w.i, r); c.lives.append(r.row); }
        const r = c.rows.get(w.i);
        r.named(w.n);
        r.seen(Boolean(w.v));
        r.name.setAttribute('aria-pressed', String(w.i === c.tok));
        r.row.classList.toggle('one', g.who.length < 2);
        r.hp.textContent = w.h ? `${w.h} TP` : 'ohne TP';
        r.row.classList.toggle('dead', gone(w));
      });
      c.rows.forEach((r, i) => { if (!g.who.some((w) => w.i === i)) { r.row.remove(); c.rows.delete(i); } });
      const late = !f && foeTries.get(g.id) >= 2;
      const want = g.id === '-' ? 'ohne' : f || (late ? 'keine Antwort' : 'warten');
      if (c.shown !== want) {
        c.shown = want;
        c.body.replaceChildren(...(f && g.id !== '-' ? statBlock(f, () => c.tok) : [fact('', g.id === '-' ? 'Mit diesem Token ist kein Bogen verknüpft.' : late ? 'Keine Antwort von der Mod. Mit ⟳ neu versuchen.' : 'Bogen wird gelesen …')]));
      }
    });
    const order = [...groups.keys()].join();
    if (order !== foeSig) { foeSig = order; foeList.append(...[...groups.keys()].map((k) => foeCards.get(k).el)); }
    // Wer am Zug ist, rückt ins Bild, außer die SL bedient das Fenster gerade
    const now = [...groups].find(([, g]) => g.now);
    const turn = now ? `${now[0]}|${now[1].m.key}|${model.round}` : '';
    if (turn !== foeTurn) {
      foeTurn = turn;
      if (now && !foeWin.hidden && !foeWin.matches(':hover') && !foeWin.contains(root.activeElement)) foeList.scrollTop = foeCards.get(now[0]).el.offsetTop - foeList.offsetTop - 6;
    }
  };

  // ---------- Einstellungen der Mod mit Erklärung (nur SL) ----------
  const cfgWin = div('win cfg');
  cfgWin.hidden = true;
  const cfgBody = div('list');
  const toggleCfg = (on) => {
    cfgWin.hidden = !on;
    if (!on) return;
    only({ hidden: false });
    toggleBook(false);
    cfgBody.replaceChildren(div('empty', 'Einstellungen werden geladen …'));
    say('!leiste cfg');
    setTimeout(() => { if (cfgBody.querySelector('.empty')) cfgBody.replaceChildren(div('empty', 'Die Mod hat nicht geantwortet. Für diese Übersicht braucht sie Version 6.1 oder neuer.')); }, 5000);
  };
  cfgWin.append(div('head', heading('Einstellungen der Mod'), small('✕', 'Einstellungen schließen', () => toggleCfg(false), 'x')), div('meta', 'Gelten für alle im Spiel. Deine persönliche Ansicht stellst du unter ⚙ ein.'), cfgBody);
  cfgWin.addEventListener('keydown', (e) => { if (e.key === 'Escape') toggleCfg(false); });
  const fillCfg = (list) => {
    if (cfgWin.hidden) return;
    const at = cfgBody.scrollTop;
    const focus = root.activeElement && root.activeElement.dataset.cfg;
    let group = '';
    cfgBody.replaceChildren(...list.flatMap((x) => {
      const send = (v) => {
        say(`!leiste stelle ${x.k} ${v} cfg`);
        if (x.k === 'on' && v === 'aus') tell('Interface Update ist jetzt für alle ausgeschaltet. Mit !leiste an im Chat kommt es zurück.', 12000);
      };
      let el;
      if (!x.o) {
        el = small(x.v ? 'An' : 'Aus', '', () => send(x.v ? 'aus' : 'an'), `switch ${x.v ? 'main' : ''}`);
        el.setAttribute('aria-pressed', String(Boolean(x.v)));
      } else if (Array.isArray(x.o[0])) {
        el = choice(x.n, x.o, x.v);
        el.removeAttribute('title');
        el.addEventListener('change', () => send(el.value));
      } else {
        el = field(x.n, String(x.v), 'short');
        el.removeAttribute('title');
        el.inputMode = 'decimal';
        const take = () => {
          const n = Number(el.value.trim().replace(',', '.'));
          if (!el.value.trim() || !(n >= x.o[0] && n <= x.o[1])) { el.value = x.v; return; }
          if (n !== x.v) send(String(n));
        };
        el.addEventListener('change', take);
        el.addEventListener('keydown', (e) => { if (e.key === 'Enter') el.blur(); });
      }
      el.dataset.cfg = x.k;
      el.setAttribute('aria-label', x.n);
      const row = div('entry', div('line2', heading(x.n), el), div('why', x.x));
      const out = x.g === group ? [row] : [div('day', x.g), row];
      group = x.g;
      return out;
    }));
    cfgBody.append(sure('Alles auf Standard', resetMod));
    cfgBody.scrollTop = at;
    const again = focus && cfgBody.querySelector(`[data-cfg="${focus}"]`);
    if (again) again.focus();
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
    if (timeSeen === model.t) return; // nur bei neuen Daten, sonst liefe die Uhr zurück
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
  root.append(css, band, bar, foeWin, foeTab, win, cfgWin, jot);

  const okUrl = (u) => {
    try { const x = new URL(u); return x.protocol === 'https:' && /(^|\.)(d20\.io|roll20\.net|amazonaws\.com)$/.test(x.hostname); } catch (e) { return false; }
  };

  const setPicture = (card, m) => {
    const id = `${m.src}|${m.alt}|${m.label}`;
    if (card.picId === id) return;
    card.picId = id;
    card.pic.textContent = m.label; // bleibt sichtbar, falls das Bild nicht lädt
    card.pic.classList.toggle('long', m.label.length > 2);
    const sizes = (u) => ['med', 'max', 'thumb', 'original'].map((n) => String(u || '').replace(/\/[^/?]+(\.[a-z0-9]+)(\?|$)/i, `/${n}$1$2`));
    const all = [...new Set([m.src, m.alt, ...sizes(m.src), ...sizes(m.alt)])].filter(okUrl);
    let urls = [...all];
    let rounds = 0;
    let shown = false;
    const load = () => {
      if (card.picId !== id || shown) return;
      const u = urls.shift();
      if (!u) { // nichts ging: später noch einmal versuchen, oft war es nur ein Aussetzer
        rounds += 1;
        if (all.length && rounds < 4) {
          urls = [...all];
          setTimeout(load, 5000 * rounds);
        }
        return;
      }
      const film = /\.(webm|mp4)(\?|$)/i.test(u);
      const el = document.createElement(film ? 'video' : 'img');
      if (film) Object.assign(el, { muted: true, loop: true, autoplay: true, playsInline: true });
      let over = false;
      const nextOne = () => { if (!over) { over = true; load(); } };
      const late = setTimeout(nextOne, 8000); // manche Adressen antworten gar nicht
      el.addEventListener(film ? 'loadeddata' : 'load', () => {
        over = true;
        clearTimeout(late);
        if (card.picId !== id || shown) return; // ein langsames Bild darf noch kommen, aber kein neueres verdrängen
        shown = true;
        card.pic.replaceChildren(el);
      });
      el.addEventListener('error', () => { clearTimeout(late); nextOne(); });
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
    const free = !bare() && r && r.width > 0 && r.left > window.innerWidth / 2 ? Math.min(r.left, window.innerWidth) : window.innerWidth;
    const w = parseFloat(bar.style.width) || 0;
    host.style.width = `${free}px`;
    bar.style.marginLeft = `${(free - w) / 2}px`;
    const scale = Math.min(prefs.size / 100, free / (w || 1));
    bar.style.transform = `scale(${scale})`;
    host.style.setProperty('--scale', scale);
  };

  const render = () => {
    const list = model.list;
    host.style.display = model.off || !hasBar() ? 'none' : 'block'; // bleibt auch ohne Kampf stehen
    const keep = new Set(list.map((m) => m.key));
    cards.forEach((c, k) => { if (!keep.has(k)) { c.picId = null; c.el.remove(); cards.delete(k); } });
    showFoes();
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
    if (!model.gm) areaPop.hidden = cfgWin.hidden = true;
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
  let noteLate = null;
  const tell = (text, ms) => {
    clearTimeout(noteLate); // sonst räumt ein älterer Hinweis den neuen vorzeitig weg
    note.textContent = text;
    document.body.append(note);
    if (ms) noteLate = setTimeout(() => note.remove(), ms);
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

  // Nachrichten der Mod tragen einen Schlüssel, den nur dieses Browser-Skript und die Mod kennen.
  // Ohne ihn könnte jeder Mitspieler durch getippten Text eine falsche Leiste oder falsche Einträge zeigen.
  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(12)), (v) => (v % 36).toString(36)).join('');
  const MINE = /INI(?:LEISTE|JRN|PING|SPUR|KEY)1:/;
  let seal = '';
  // Erledigte Nachrichten leeren und später entfernen, sonst wächst der Chat bei jedem Pointer und Zug weiter
  const used = [];
  const stash = (el) => {
    el.style.setProperty('display', 'none', 'important');
    el.replaceChildren();
    if (used.includes(el)) return;
    used.push(el);
    if (used.length > 25) used.shift().remove();
  };
  // Nur Nachrichten ausblenden, die ganz aus einer technischen Nachricht bestehen. Wer so etwas mitten im Satz schreibt, bleibt lesbar.
  const PURE = /^(?:\(From [^)]*\):?\s*)?INI(?:KEY1:\w+:\w{16}|LEISTE1:[0-9a-f]+:K\w{16}|JRN1:\d+:\d+:\d+:[^\s:]*:K\w{16}|(?:SPUR|PING)1:\S+:K\w{16}):$/;
  const technical = (el) => {
    const copy = el.cloneNode(true);
    copy.querySelectorAll('.by, .tstamp, .avatar, .spacer').forEach((x) => x.remove());
    return PURE.test(copy.textContent.trim());
  };
  const handle = (text) => {
    const hit = MARK.exec(text);
    if (hit) {
      const data = JSON.parse(decodeURIComponent(hit[1].match(/../g).map((h) => String.fromCharCode(parseInt(h, 16))).join('')));
      if (!Array.isArray(data.list) || data.t < last) return;
      last = data.t;
      if (!connected) tell(`Interface Update ${VERSION}: verbunden ✓`, 4000);
      connected = true;
      model = data;
      render();
      return;
    }
    if (!connected) return; // alte Nachrichten beim Laden nicht abspielen
    const book = JRN.exec(text);
    const ping = !book && PINGED.exec(text);
    const spur = !book && !ping && SPUR.exec(text);
    if (book) readJournal(book);
    else if (ping) showPing(ping);
    else if (spur) showRemote(spur);
  };
  const read = (node) => {
    if (node.nodeType !== 1 || !MINE.test(node.textContent || '')) return;
    const all = node.matches('.message') ? [node] : [...node.querySelectorAll('.message')];
    (all.length ? all : [node.closest('.message') || node]).forEach((el) => {
      const text = el.textContent || '';
      if (!MINE.test(text)) return;
      const signed = /:K(\w{16}):\s*$/.exec(text);
      const key = /INIKEY1:(\w+):(\w{16}):\s*$/.exec(text);
      if (key) {
        if (key[1] !== nonce) { if (technical(el)) stash(el); return; } // für einen anderen Tab bestimmt
        stash(el);
        if (seal && seal !== key[2]) { last = 0; connected = false; jrParts.clear(); }
        seal = key[2];
        return;
      }
      // Vor dem Schlüsselaustausch und mit fremdem Schlüssel keinerlei Nutzdaten annehmen
      if (!seal || !signed || signed[1] !== seal) {
        if (signed && technical(el)) stash(el); // für jemand anderen bestimmt; Getipptes bleibt sichtbar stehen
        return;
      }
      stash(el);
      try { handle(text); } catch (e) { console.warn('Interface Update:', e); }
    });
  };

  // ---------- Ansichten: Roll20 behalten, ausblenden oder durch das neue Interface ersetzen ----------
  const VIEWS = {
    roll20: ['Roll20 mit Leiste', 'Alles von Roll20 und dazu die Leiste'],
    leiste: ['Nur die Leiste', 'Roll20 ist ausgeblendet, oben bleibt die Leiste'],
    karte: ['Nur die Karte', 'Alles ist ausgeblendet, auch die Leiste'],
    ohne: ['Roll20 ohne Leiste', 'Das gewohnte Roll20, die Leiste ist aus'],
    neu: ['Neues Interface', 'Die neue Oberfläche ersetzt die von Roll20']
  };
  const SETS = [['k', 'A: Klar'], ['a', 'B: Abenteuer'], ['j', 'C: Juwel'], ['d', 'D: Arkan'], ['e', 'E: Siegel'], ['f', 'F: Pergament']];
  const UI_ICONS = {
    werkzeuge: {
      auswahl: ["Auswahl","<path d=\"M8 4l17 12-8 1.5 4.5 8.5-4 2-4.5-8.5L8 25z\"/>","<path d=\"M26.5 3L28 4.5 13.5 21.5l-4-4z\"/><path d=\"M5.5 15.5l10 10-2 2-3.2-3.2L6 28.5 3.5 26l4.2-4.3-3.7-3.7z\"/>","<path fill=\"#d7e3ff\" d=\"M7 3v24l6-5.5 4 8 5-2.5-4-7.5h8z\"/><path fill=\"#7f9df0\" d=\"M7 3l19 16.5h-8l4 7.5-2.5 1.3z\"/>","<path d=\"M16 3l4 9 9 4-9 4-4 9-4-9-9-4 9-4z\"/><circle cx=\"16\" cy=\"16\" r=\"2.5\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#8f2733\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#c4505c\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M14.5 9h3v21h-3zM17 3c7 0 11 4 11 10-3-2.5-7-3-11-2zM15 3C8 3 4 7 4 13c3-2.5 7-3 11-2z\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><path d=\"M7 25L22 6l3 3L10 27zM7 25l-1 4 4-2M19 10l3 3M12 28h12\"/></g>"],
      schieben: ["Verschieben","<path d=\"M16 3v26M3 16h26M12 7l4-4 4 4M12 25l4 4 4-4M7 12l-4 4 4 4M25 12l4 4-4 4\"/>","<path d=\"M10 14V7.5a2 2 0 014 0V13h1V5a2 2 0 014 0v8h1V7a2 2 0 014 0v8h.6v-3.5a1.9 1.9 0 013.8 0V20c0 6-3.5 9.5-9 9.5-4.5 0-6.5-2-8.5-5.5l-4.5-7.5c-1.3-2.3 1.7-4 3.3-2z\"/>","<path fill=\"#f2c078\" d=\"M9 15V8a2.2 2.2 0 014.4 0v5V5.5a2.2 2.2 0 014.4 0V13V7a2.2 2.2 0 014.4 0v8-3a2.2 2.2 0 014.3 0v8c0 6-3.5 9-8.5 9-4.5 0-6.5-2-8.5-5.5L5 17c-1-2.5 2-4 4-2z\"/><path fill=\"#7a4a24\" d=\"M10.5 23h15.7l-1.7 6h-11z\"/>","<circle cx=\"16\" cy=\"16\" r=\"6\"/><path d=\"M16 2v5M16 25v5M2 16h5M25 16h5M13 4.5L16 2l3 2.5M13 27.5l3 2.5 3-2.5M4.5 13L2 16l2.5 3M27.5 13l2.5 3-2.5 3\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#8f2733\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#c4505c\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M10 2h9v14c5 1 10 3 10 8v3H10zM10 28.5h19V31H10zM2 8h6v2.5H2zM4 14h4v2.5H4zM2 20h6v2.5H2z\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><path d=\"M4 20c6 6 18 6 24 0l-3 7H7zM16 20V4M16 5c6 2 8 6 8 11h-8M14 8c-4 2-6 5-6 9h6\"/></g>"],
      zeichnen: ["Zeichnen","<path d=\"M5 27l1.5-7L21 5.5l5.5 5.5L12 25.5zM18 8.5l5.5 5.5\"/>","<path d=\"M28 3C17 4 9.5 10.5 8 21l-4 7.5 1.5.8L9.5 23c10 .5 17-6 18.5-20zM22 8.5L10.5 21l-1-.8z\" fill-rule=\"evenodd\"/>","<path fill=\"#8a5a33\" d=\"M27 3l2.5 2.5-14 16-4.5-4.5z\"/><path fill=\"#d9dde2\" d=\"M11 17l4.5 4.5-2 2L9 19z\"/><path fill=\"#ff6b6b\" d=\"M9 19l4.5 4.5C12 28 7 29 2.5 28.5 5.5 27 5 20.5 9 19z\"/>","<path d=\"M5 27c4-8 10-16 20-22-2 11-9 17-16 18M5 27l7-10M14 19c4 0 7-1 9-3\"/><path d=\"M23 25l1 2 2 1-2 1-1 2-1-2-2-1 2-1z\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#8f2733\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#c4505c\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M20 2l10 10-5 3-8-8zM16 8l8 8-9 10-12 4 8-8a2.5 2.5 0 10-1.5-1.5l-7 8L6 17z\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><path d=\"M9 16h13v10a3 3 0 01-3 3h-7a3 3 0 01-3-3zM11 16v-3h9v3M15 13L26 3c0 5-3 8-7 10M12 21h7\"/></g>"],
      text: ["Text","<path d=\"M6 9V5h20v4M16 5v22M12 27h8\"/>","<path d=\"M7 3h17a4 4 0 014 4v2h-5v16a4 4 0 01-4 4H6a4 4 0 01-3-4v-1h13v1.5h2V7a2 2 0 00-2-2H9v17H6V6a3 3 0 011-3zm4 6h6v1.8h-6zm0 4h6v1.8h-6zm0 4h4v1.8h-4z\" fill-rule=\"evenodd\"/>","<path fill=\"#f3e2b8\" d=\"M5 4h18a4 4 0 014 4v18a3 3 0 01-3 3H9V8a4 4 0 00-4-4z\"/><path fill=\"#c79a55\" d=\"M5 4a3.5 3.5 0 00-3 3.5V11h7V8a4 4 0 00-4-4z\"/><path fill=\"#5b3a86\" d=\"M12.5 11h11v4h-1.8l-.5-1.8h-2V22h1.8v2h-6v-2h1.8v-8.8h-2l-.5 1.8h-1.8z\"/>","<path d=\"M10 4v24M10 7l12 7-12 6M22 24v4M19 26h6\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#8f2733\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#c4505c\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M6 2h20v28H6zm9 4v7l-4-4v4l4 4v9h2v-9l4-4V9l-4 4V6z\" fill-rule=\"evenodd\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><path d=\"M9 28L15 5h2l6 23M11 19h10M6 28h6M20 28h6M13 5h5\"/></g>"],
      messen: ["Messen","<path d=\"M3 21L21 3l8 8-18 18zM8 16l3 3M12 12l4 4M16 8l3 3\"/>","<path d=\"M14.5 3h3v3.2a4 4 0 011.8 6.3l1.7 4a11 11 0 004-3.5l2.3 1.7a14 14 0 01-5.2 4.4L26.5 29 24 28.5l-4.5-8.3a14 14 0 01-7 0L8 28.5 5.5 29l7.2-16.5a4 4 0 011.8-6.3zM16 8.3a1.7 1.7 0 100 3.4 1.7 1.7 0 000-3.4zm-2.5 6l-1.2 3.2c2.4.7 5 .7 7.4 0l-1.2-3.2a4 4 0 01-5 0z\" fill-rule=\"evenodd\"/>","<path fill=\"#f6c94c\" d=\"M2.5 21.5l19-19 8 8-19 19z\"/><path fill=\"#a86f1c\" d=\"M7 17l1.5-1.5 3 3L10 20zM11 13l1.5-1.5 4.5 4.5-1.5 1.5zM15 9l1.5-1.5 3 3L18 12zM19 5l1.5-1.5L25 8l-1.5 1.5z\"/>","<path d=\"M5 27L27 27 5 5zM10 22v-5l5 5zM5 11h3M5 17h3M12 27v-3M19 27v-3\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#8f2733\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#c4505c\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M1 9h30v14H1zm4 0v6h2V9zm5 0v8h2V9zm5 0v6h2V9zm5 0v8h2V9zm5 0v6h2V9z\" fill-rule=\"evenodd\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><path d=\"M8 6c-5 0-5 6 0 6h16c5 0 5 6 0 6H9c-5 0-5 7 0 7h15M12 9v3M18 9v3M21 18v3M14 18v3M24 22l4 3-4 3\"/></g>"],
      wuerfel: ["Würfel","<path d=\"M16 3l11.5 6.5v13L16 29 4.5 22.5v-13zM16 9l7 11.5H9zM16 3v6M4.5 9.5L9 20.5 16 29l7-8.5 4.5-11\"/>","<path d=\"M15.2 2.5v5L5 9.3zm1.6 0L27 9.3 16.8 7.5zM16 9l7.3 11.8H8.7zM4 11l9.5-2.2-6 10.5zm24 0l-9.5-2.2 6 10.5zM4 13.5l3 7.5-3 1.2zm24 0l-3 7.5 3 1.2zM5 23.8l3.3-1.3 6.2 6.5zm22 0l-3.3-1.3-6.2 6.5zM10.2 22.3h11.6L16 28.5z\"/>","<path fill=\"#8b4be0\" d=\"M16 2l12.5 7v14L16 30 3.5 23V9z\"/><path fill=\"#c79bff\" d=\"M16 8.5l7.5 12.5h-15z\"/><path fill=\"#a873f0\" d=\"M16 2v6.5L8.5 21l-5-12zM16 2v6.5L23.5 21l5-12z\"/><path fill=\"#6a30b8\" d=\"M8.5 21h15L16 30z\"/>","<path d=\"M5 11l11-6 11 6v11l-11 6-11-6zM5 11l11 6 11-6M16 17v11\"/><path d=\"M16 9.5v2M10 18v2M22 18v2\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#8f2733\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#c4505c\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M4 4h16v16H4zm4 2.5a2 2 0 100 4 2 2 0 000-4zm8 7a2 2 0 100 4 2 2 0 000-4zM22 10h7v19H10v-7h12z\" fill-rule=\"evenodd\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><path d=\"M16 3L4 23h24zM16 3v14M4 23l12-6 12 6M10 28h12\"/></g>"],
      zugfolge: ["Zugreihenfolge","<path d=\"M8 3h16M8 29h16M10 3c0 7 2 9 6 13-4 4-6 6-6 13M22 3c0 7-2 9-6 13 4 4 6 6 6 13M13 25h6\"/>","<path d=\"M4 3l3-1 9 11.5L25 2l3 1-9.8 13L25 25l2.5-1 1 1.5-3 1.5-.5 3-2-.5v-2.5L16 18.8 9 27v2.5l-2 .5-.5-3-3-1.5 1-1.5 2.5 1 6.8-9z\"/>","<path fill=\"#a9703a\" d=\"M6 2h20v4H6zM6 26h20v4H6z\"/><path fill=\"#cfeaf5\" d=\"M8.5 6h15c0 5-2 7.5-5 10 3 2.5 5 5 5 10h-15c0-5 2-7.5 5-10-3-2.5-5-5-5-10z\"/><path fill=\"#f6b93b\" d=\"M11 10h10c-1 2-3 3.5-5 5-2-1.5-4-3-5-5zM16 19c3 2 5 4 5.5 7h-11c.5-3 2.5-5 5.5-7z\"/>","<circle cx=\"16\" cy=\"16\" r=\"12\"/><path d=\"M16 8v8l6 3M16 1v3M16 28v3M1 16h3M28 16h3\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#8f2733\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#c4505c\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M25 2l5 3c-2 5-5 9-9 11-4-1-7 0-9 2l-2 6-5-5 6-3c1-2 2-4 1-7C14 6 19 3 25 2zM8 21l3 3-6 6-3-3z\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><path d=\"M8 28V4M8 5c5-3 9 3 16 0v11c-7 3-11-3-16 0M13 9l3 3 4-4\"/></g>"],
      markierung: ["Markierung","<path d=\"M16 29C10 21 7 17 7 12a9 9 0 0118 0c0 5-3 9-9 17z\"/><circle cx=\"16\" cy=\"12\" r=\"3.5\"/>","<path d=\"M7 2h2.5v2H27l-4.5 6.5L27 17H9.5v13H7zM4 30h8.5\"/><path d=\"M3.5 28h9.5v2.3H3.5z\"/>","<path fill=\"#ef4f4f\" d=\"M16 30C9.5 21.5 6 17 6 12a10 10 0 0120 0c0 5-3.5 9.5-10 18z\"/><path fill=\"#b92f3a\" d=\"M16 2a10 10 0 0110 10c0 5-3.5 9.5-10 18z\"/><circle fill=\"#fff4dc\" cx=\"16\" cy=\"12\" r=\"4.2\"/>","<path d=\"M16 2l7 9-7 18-7-18zM9 11h14M16 2v27M4 27c3 3 21 3 24 0\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#8f2733\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#c4505c\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M14.5 2h3v5h9l3 3.5-3 3.5h-9v3h-3v-3h-8v-7h8zM13 19h6v7h5v4H8v-4h5z\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><path d=\"M5 7l6 6M11 7l-6 6M13 17c3 0 2 5 5 5M21 23c3 1 3-3 6-3M18 9c3-4 9-1 8 3-1 3-4 4-4 6-1-3-5-5-4-9z\"/></g>"],
      aufdecken: ["Aufdecken","<path d=\"M3 16c4-6 8-9 13-9s9 3 13 9c-4 6-8 9-13 9s-9-3-13-9z\"/><circle cx=\"16\" cy=\"16\" r=\"4\"/>","<path d=\"M16 2c6 2 9.5 8 9.5 14.5 0 5 1 8.5 3 13H3.5c2-4.5 3-8 3-13C6.5 10 10 4 16 2zm0 6c-4 1.5-5.5 5-5.5 8.5 0 3 2.3 5 5.5 5s5.5-2 5.5-5C21.5 13 20 9.5 16 8zm-3.7 7.5l2.9 1.5-2.6.8zm7.4 0l-2.9 1.5 2.6.8z\" fill-rule=\"evenodd\"/>","<path fill=\"#8fa3b8\" d=\"M8 26a6 6 0 01-.5-12A9 9 0 0125 12.5 6.8 6.8 0 0124 26z\"/><path fill=\"#c9d6e3\" d=\"M7.5 14A9 9 0 0125 12.5c-7-2-12 .5-13 5.5-1.5-1.5-3-3-4.5-4z\"/><path fill=\"#ffd45e\" d=\"M9 21c2-3 4.5-4.5 7-4.5s5 1.5 7 4.5c-2 3-4.5 4.5-7 4.5S11 24 9 21z\"/><circle fill=\"#3a2b12\" cx=\"16\" cy=\"21\" r=\"2.4\"/>","<path d=\"M16 5l13 21H3zM8.5 20c4-6 11-6 15 0-4 5-11 5-15 0z\"/><circle cx=\"16\" cy=\"20\" r=\"1.8\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#8f2733\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#c4505c\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M16 3C7 3 3 9 3 14c2-1 4-1 5 1 0 4 3 6 5 9l1 6h4l1-6c2-3 5-5 5-9 1-2 3-2 5-1 0-5-4-11-13-11zM8 11c3-1 5 0 6 3-3 1-5 0-6-3zm16 0c-3-1-5 0-6 3 3 1 5 0 6-3z\" fill-rule=\"evenodd\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><path d=\"M4 6l24 0M7 6c0 9-1 15-3 21 5-1 8-5 9-11M25 6c0 9 1 15 3 21-5-1-8-5-9-11M13 6v10M19 6v10M16 20v7M12 27h8\"/></g>"],
      licht: ["Licht und Wände","<path d=\"M12 24h8M13 28h6M16 3a9 9 0 00-5 16.5c1 .8 1 2 1 4.5h8c0-2.5 0-3.7 1-4.5A9 9 0 0016 3z\"/>","<path d=\"M16.5 1.5c.5 4 5.5 5.5 5.5 10 0 2.5-1.5 4.2-3.5 5h-5c-2-.8-3.5-2.5-3.5-5 0-2.5 1.5-3.5 2-5.5 1 .7 1.5 1.5 1.5 3 2-2 2.5-4.5 3-7.5zM11 18h10l-1 3.5h-1.2L17 30.5h-2l-1.8-9H12z\"/>","<path fill=\"#ff7b2e\" d=\"M16.5 1c.5 4.5 6.5 6 6.5 11.5 0 3.5-2.8 6-7 6s-7-2.5-7-6c0-3 1.8-4 2.3-6.5 1.3 1 1.7 2 1.7 3.5C15 7.5 16 5 16.5 1z\"/><path fill=\"#ffd45e\" d=\"M16.3 9c.2 2 3 3 3 5.7 0 2-1.5 3.3-3.3 3.3s-3.3-1.3-3.3-3.3c0-1.5 1-2 1.3-3.2.7.5.9 1 .9 1.8.9-1 1.3-2.5 1.4-4.3z\"/><path fill=\"#8a5a33\" d=\"M11 18.5h10l-3.5 12h-3z\"/>","<path d=\"M16 3l5 6-5 7-5-7zM7 14l4 5-4 8-3-8zM25 14l3 5-3 8-4-8zM16 20l3 4-3 5-3-5z\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#8f2733\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#c4505c\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M4 3h24v3l-3 2v18l3 2v2H4v-2l3-2V8L4 6zm8 6v17h8V13a4 4 0 00-8 0z\" fill-rule=\"evenodd\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><path d=\"M12 13h8v13h-8zM8 26h16M12 17c3 2 5-2 8 0M16 13v-2M16 3c-4 4-3 7 0 8 3-1 4-4 0-8z\"/></g>"],
      effekte: ["Effekte","<path d=\"M16 3l3 10 10 3-10 3-3 10-3-10-10-3 10-3zM26 4v5M23.5 6.5h5M6 24v4M4 26h4\"/>","<path d=\"M29 3c-1 4-3 5-2.5 9.5C28 21 22 29 13.5 29 7.5 29 3 24.7 3 19c0-6 5-10 10.5-9.5C18 10 20 6 29 3zM12.5 14A5.5 5.5 0 007 19.5c0 3 2.5 5.5 5.5 5.5-2-1.5-2.5-3.5-1.5-5.5 1.5 1.5 2.5 1 2.5-1 1.5 1.5 2 3.5 1 6 2-1 3.5-3 3.5-5.5A5.5 5.5 0 0012.5 14z\" fill-rule=\"evenodd\"/>","<path fill=\"#5a3416\" d=\"M3 26.5L18.5 11l2.5 2.5L5.5 29z\"/><path fill=\"#ffd45e\" d=\"M21 2l1.8 6.2L29 10l-6.2 1.8L21 18l-1.8-6.2L13 10l6.2-1.8z\"/><path fill=\"#6fd3ff\" d=\"M27 19l1 3 3 1-3 1-1 3-1-3-3-1 3-1z\"/><path fill=\"#ff8ad0\" d=\"M8 4l.9 2.6 2.6.9-2.6.9L8 11l-.9-2.6-2.6-.9 2.6-.9z\"/>","<path d=\"M18 2L6 18h9l-2 12L27 13h-9z\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#8f2733\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#c4505c\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M19 1L8 14h6l-5 9h5l-3 8 13-13h-6l6-7h-6zM3 6l5 3-2 2zM29 22l-5-2 1-2z\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><path d=\"M16 28c-9 0-12-6-10-12 1 3 3 4 4 3C8 12 13 9 14 3c5 3 5 8 4 11 2 0 3-2 3-4 4 5 6 9 4 13-1 3-4 5-9 5zM16 28c-4-2-4-6 0-9 4 3 4 7 0 9z\"/></g>"]
    },
    ebenen: {
      token: ["Token","<circle cx=\"16\" cy=\"16\" r=\"13\"/><circle cx=\"16\" cy=\"12.5\" r=\"4\"/><path d=\"M8 25c1-5 4-7 8-7s7 2 8 7\"/>","<path d=\"M16 2c5.5 0 9 4 9 9.5V20l-4.5 8.5h-2.7V17h4.7v-3.5H17.3V7h-2.6v6.5H9.5V17h4.7v11.5h-2.7L7 20v-8.5C7 6 10.5 2 16 2z\"/>","<circle fill=\"#2f7fd6\" cx=\"16\" cy=\"16\" r=\"14\"/><circle fill=\"#8cc4ff\" cx=\"16\" cy=\"16\" r=\"11.3\"/><circle fill=\"#f3d6b3\" cx=\"16\" cy=\"13\" r=\"4.5\"/><path fill=\"#1f4f8c\" d=\"M7.7 23.5C9 20 12 18.5 16 18.5s7 1.5 8.3 5a11.3 11.3 0 01-16.6 0z\"/>","<circle cx=\"16\" cy=\"16\" r=\"13\"/><path d=\"M16 5l3 7h7l-6 5 2 8-6-5-6 5 2-8-6-5h7z\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#26643f\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#4f9d70\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M3 3c0 6 2 9 6 10a7.5 7.5 0 0114 0c4-1 6-4 6-10 3 8 0 14-5 16l-2 5h-3v5h-6v-5h-3l-2-5C3 17 0 11 3 3zM10 16l5 1.5-4 2zm12 0l-5 1.5 4 2z\" fill-rule=\"evenodd\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><circle cx=\"16\" cy=\"9\" r=\"5\"/><path d=\"M12 13c0 5-2 8-4 11h16c-2-3-4-6-4-11M7 28h18v-4H7z\"/></g>"],
      sl: ["SL-Ebene","<path d=\"M4 24h24M5 20L3.5 8 11 13l5-9 5 9 7.5-5L27 20z\"/>","<path d=\"M3 7.5l7 4.5 6-9.5L22 12l7-4.5L26.5 22h-21zM5.5 24h21v4.5h-21z\"/>","<path fill=\"#f6c231\" d=\"M3 8l7.5 5L16 3.5 21.5 13 29 8l-2.5 15h-21z\"/><path fill=\"#c98a12\" d=\"M5.5 23h21v5h-21z\"/><circle fill=\"#e0414f\" cx=\"16\" cy=\"18\" r=\"2.5\"/><circle fill=\"#3fa6e8\" cx=\"9.5\" cy=\"19\" r=\"1.7\"/><circle fill=\"#3fa6e8\" cx=\"22.5\" cy=\"19\" r=\"1.7\"/>","<circle cx=\"16\" cy=\"13\" r=\"10\"/><path d=\"M8 25h16l2 4H6zM11 10c2-3 5-4 8-3M13 17l2-4 2 3 3-5\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#26643f\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#4f9d70\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M16 2C8 2 4 7 4 13c0 4 2 6 4 8v5h4v-3h2v3h4v-3h2v3h4v-5c2-2 4-4 4-8 0-6-4-11-12-11zM11 11a3 3 0 110 6 3 3 0 010-6zm10 0a3 3 0 110 6 3 3 0 010-6zm-5 6l2 4h-4z\" fill-rule=\"evenodd\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><path d=\"M5 28V9l5-5h12l5 5v19zM5 12h22M16 4v24M10 18v3M22 18v3\"/></g>"],
      karte: ["Karte","<path d=\"M4 8l8-4 8 4 8-4v20l-8 4-8-4-8 4zM12 4v20M20 8v20\"/>","<path d=\"M16 5l3 5.5L22 6l8 21H2l8.5-15 2.5 3.5zM15.7 9.5L13.5 17l3-1.5 2 2.5z\" fill-rule=\"evenodd\"/>","<path fill=\"#8fd18a\" d=\"M3 8l9-4v20l-9 4z\"/><path fill=\"#5fae6d\" d=\"M12 4l8 4v20l-8-4z\"/><path fill=\"#8fd18a\" d=\"M20 8l9-4v20l-9 4z\"/><path fill=\"#e8505b\" d=\"M22 11l1.5 1.5L25 11l1.5 1.5L25 14l1.5 1.5L25 17l-1.5-1.5L22 17l-1.5-1.5L22 14l-1.5-1.5z\"/><path fill=\"#fff\" d=\"M6 21h2v2H6zM10 18h2v2h-2zM14 18.5h2v2h-2zM17.5 16h2v2h-2z\"/>","<circle cx=\"16\" cy=\"16\" r=\"13\"/><path d=\"M3 16h26M16 3c-8 7-8 19 0 26M16 3c8 7 8 19 0 26M5 9c7 4 15 4 22 0M5 23c7-4 15-4 22 0\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#26643f\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#4f9d70\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M3 24l7-10 4 5 6-13 9 18zM2 26c4-2 6 2 10 0s6 2 10 0 5 1 8 0v4H2z\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><path d=\"M3 24l6-10 5 8M11 18l6-12 8 16M22 16l3-4 4 8M5 28c4-3 8 2 12-1s7 1 11-1\"/></g>"],
      vordergrund: ["Vordergrund","<path d=\"M11 11V4h17v17h-7M4 11h17v17H4z\"/>","<path d=\"M16 2l7 9h-3.5l5.5 7h-4l6 7.5h-9V30h-4v-4.5H5L11 18H7l5.5-7H9z\"/>","<path fill=\"#8a5a33\" d=\"M14 22h4v8h-4z\"/><path fill=\"#2f9d62\" d=\"M16 2a7 7 0 016.8 5.5 6.5 6.5 0 012 12A7 7 0 0116 23a7 7 0 01-8.8-3.5 6.5 6.5 0 012-12A7 7 0 0116 2z\"/><path fill=\"#5fc988\" d=\"M15 4.5a5 5 0 00-4 4.5 5 5 0 00-3 6c3 0 5-1 6-3s1.5-4.5 1-7.5z\"/>","<path d=\"M16 3l12 6-12 6L4 9zM4 16l12 6 12-6M4 22l12 6 12-6\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#26643f\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#4f9d70\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M6 13a7 7 0 0112-5 6 6 0 018 8 5 5 0 01-3 9H9a6 6 0 01-3-12zM8 27h16v3H8z\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><path d=\"M16 29V12M16 18l-6-5M16 15l6-5M10 14c-6 0-6-7-1-7 0-5 7-6 8-2 5-2 8 3 6 6 3 3-1 7-5 5M10 29h12\"/></g>"],
      lichtebene: ["Lichtebene","<circle cx=\"16\" cy=\"16\" r=\"5.5\"/><path d=\"M16 3v4M16 25v4M3 16h4M25 16h4M6.8 6.8l2.8 2.8M22.4 22.4l2.8 2.8M6.8 25.2l2.8-2.8M22.4 9.6l2.8-2.8\"/>","<path d=\"M14.5 2h3v2.5c3.5.5 5.5 2.5 6 5.5h-15c.5-3 2.5-5 6-5.5zM9 11.5h14l1.5 13.5h-17zm7 3c-.5 2.5-3 3.5-3 6 0 1.8 1.3 3 3 3s3-1.2 3-3c0-2.5-2.5-3.5-3-6zM6 26.5h20V30H6z\" fill-rule=\"evenodd\"/>","<path fill=\"#ffb02e\" d=\"M16 1l3 5.5 6-2-.5 6.2 6.5 2-4 4.8 3 5.5-6 1-1 6-5.7-2.5L12 31l-1.5-6-6-1 3-5.5-5-4.3 6-2.5L8 5l6 1.5z\"/><circle fill=\"#ffe28a\" cx=\"16\" cy=\"16\" r=\"7\"/>","<path d=\"M22 4a12 12 0 100 24 14 14 0 010-24zM25 11l1 3 3 1-3 1-1 3-1-3-3-1 3-1z\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#26643f\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#4f9d70\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M8 13a8 8 0 0116 0v2h5v3H3v-3h5zM14.5 1h3v3h-3zM3 6l2-2 2.5 2.5-2 2zM29 6l-2-2-2.5 2.5 2 2zM6 20h20v3H6zM10 25h12v3H10z\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><path d=\"M11 10h10l3 4v11H8V14zM8 28h16M12 10c0-7 8-7 8 0M16 15c-3 3-2 6 0 6s3-3 0-6z\"/></g>"]
    },
    seitenleiste: {
      chat: ["Chat","<path d=\"M4 6h24v16H15l-6 6v-6H4zM9 11h14M9 16h9\"/>","<path d=\"M16 3C8.3 3 2.5 7.5 2.5 13.5c0 3.5 2 6.5 5 8.3L6 29l7-5.2c1 .1 2 .2 3 .2 7.7 0 13.5-4.5 13.5-10.5S23.7 3 16 3zM9.5 11.5a2 2 0 110 4 2 2 0 010-4zm6.5 0a2 2 0 110 4 2 2 0 010-4zm6.5 0a2 2 0 110 4 2 2 0 010-4z\" fill-rule=\"evenodd\"/>","<path fill=\"#3e8ef0\" d=\"M5 3h18a3 3 0 013 3v10a3 3 0 01-3 3H12l-6 5v-5H5a3 3 0 01-3-3V6a3 3 0 013-3z\"/><path fill=\"#ffd45e\" d=\"M15 13h12a3 3 0 013 3v7a3 3 0 01-3 3v4l-5-4h-7a3 3 0 01-3-3v-7a3 3 0 013-3z\"/><path fill=\"#7a5410\" d=\"M16 17h10v1.8H16zM16 21h7v1.8h-7z\"/>","<path d=\"M16 4c8 0 13 4 13 10s-5 10-13 10l-7 5 1-6c-4-2-7-5-7-9C3 8 8 4 16 4z\"/><path d=\"M16 9l1.5 3.5L21 14l-3.5 1.5L16 19l-1.5-3.5L11 14l3.5-1.5z\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#24548a\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#5b8fc9\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M3 11c9 0 16-3 23-8v22c-6-4-10-6-15-7l1 9H7l-2-9H3zM28 10c3 2 3 6 0 8z\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><path d=\"M4 8h24v17H4zM4 8l12 10L28 8M4 25l9-9M28 25l-9-9\"/></g>"],
      bibliothek: ["Bibliothek","<path d=\"M4 5h24v22H4zM4 22l7-8 6 7 4-4 7 6\"/><circle cx=\"21\" cy=\"11\" r=\"2.5\"/>","<path d=\"M3 3h26v26H3zm3 3v20h20V6zm2.5 17.5l5-8.5 3.5 5 2.5-3 4 6.5zM20 8.5a2.7 2.7 0 110 5.4 2.7 2.7 0 010-5.4z\" fill-rule=\"evenodd\"/>","<path fill=\"#b9803a\" d=\"M2 4h28v24H2z\"/><path fill=\"#8fd0f5\" d=\"M5 7h22v18H5z\"/><circle fill=\"#ffe28a\" cx=\"21\" cy=\"12\" r=\"3\"/><path fill=\"#3f9a63\" d=\"M5 25v-3l7-8 6 7 3-3 6 5v2z\"/>","<circle cx=\"16\" cy=\"16\" r=\"13\"/><circle cx=\"16\" cy=\"16\" r=\"5\"/><path d=\"M16 3c4 3 5 6 4 9M29 16c-3 4-6 5-9 4M16 29c-4-3-5-6-4-9M3 16c3-4 6-5 9-4\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#24548a\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#5b8fc9\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M16 3C8 3 2 8 2 15.5S8 29 15 29c3 0 3-2 2-4s0-4 3-4h5c3 0 5-3 5-6C30 8 24 3 16 3zM9 11a2.5 2.5 0 110 5 2.5 2.5 0 010-5zm6-4a2.5 2.5 0 110 5 2.5 2.5 0 010-5zm8 3a2.5 2.5 0 110 5 2.5 2.5 0 010-5z\" fill-rule=\"evenodd\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><path d=\"M6 7h20v15H6zM10 22l-3 7M22 22l3 7M16 3v4M9 19l5-6 4 4 2-2 3 4\"/></g>"],
      journal: ["Journal","<path d=\"M7 3h19v26H7a3 3 0 01-3-3V6a3 3 0 013-3zM4 26a3 3 0 013-3h19M10 9h10M10 14h7\"/>","<path d=\"M8 2h19v21H8.5a2.3 2.3 0 000 4.5H27V30H8c-2.8 0-4.5-2-4.5-4.5v-19C3.5 4 5.3 2 8 2zm9 4l-5.5 7L17 20l5.5-7zm0 4l2.3 3-2.3 3-2.3-3zM9 24.5h18v1.5H9z\" fill-rule=\"evenodd\"/>","<path fill=\"#8c2f39\" d=\"M7 2h20v28H7a4 4 0 01-4-4V6a4 4 0 014-4z\"/><path fill=\"#f3e2b8\" d=\"M7 24h20v4H7a2 2 0 010-4z\"/><path fill=\"#f6c231\" d=\"M17 6l2 4.2 4.5.6-3.3 3.2.8 4.5-4-2.2-4 2.2.8-4.5-3.3-3.2 4.5-.6z\"/>","<path d=\"M6 4h16l4 4v20H6zM22 4v4h4M16 10l4 6-4 6-4-6z\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#24548a\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#5b8fc9\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M5 4a3 3 0 013-2h17v18h4v6a4 4 0 01-4 4H12a4 4 0 01-4-4V9H5zm7 4v2.5h9V8zm0 5v2.5h9V13zm0 7v5h1.5v-5z\" fill-rule=\"evenodd\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><path d=\"M8 4h17v24H8zM5 9h5M5 16h5M5 23h5M14 10h7M14 15h7M14 20h4\"/></g>"],
      kompendium: ["Kompendium","<path d=\"M16 8c-3-3-7-4-12-4v20c5 0 9 1 12 4 3-3 7-4 12-4V4c-5 0-9 1-12 4zM16 8v20\"/>","<path d=\"M15 7.5C12 5 8 4 2.5 4v19.5c5.5 0 9.5 1 12.5 3.5zM17 7.5C20 5 24 4 29.5 4v19.5c-5.5 0-9.5 1-12.5 3.5zM5.5 8.5c2.5.2 4.5.7 6.5 1.7v2c-2-1-4-1.5-6.5-1.7zm0 5c2.5.2 4.5.7 6.5 1.7v2c-2-1-4-1.5-6.5-1.7zm21-5v2c-2.5.2-4.5.7-6.5 1.7v-2c2-1 4-1.5 6.5-1.7zm0 5v2c-2.5.2-4.5.7-6.5 1.7v-2c2-1 4-1.5 6.5-1.7z\" fill-rule=\"evenodd\"/>","<path fill=\"#2c6b8f\" d=\"M1.5 6h29v22h-29z\"/><path fill=\"#fbf0d4\" d=\"M16 8c-3-3-7-4-12-4v20c5 0 9 1 12 3z\"/><path fill=\"#e6d3a5\" d=\"M16 8c3-3 7-4 12-4v20c-5 0-9 1-12 3z\"/><path fill=\"#e0414f\" d=\"M21 4.7l4-.6V16l-2-2-2 2.5z\"/><path fill=\"#8f7a4d\" d=\"M6.5 9c2.5.2 4.5.7 6.5 1.7v1.6c-2-1-4-1.5-6.5-1.7zm0 5c2.5.2 4.5.7 6.5 1.7v1.6c-2-1-4-1.5-6.5-1.7z\"/>","<path d=\"M4 7c5-2 9-1 12 2 3-3 7-4 12-2v19c-5-2-9-1-12 2-3-3-7-4-12-2zM16 9v19M16 1v4M10 2l1 3M22 2l-1 3\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#24548a\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#5b8fc9\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M3 4h6v24H3zM11 4h6v24h-6zM19.5 5l6-1.5L31 27l-6 1.5zM4.5 8v2h3V8zm8 0v2h3V8z\" fill-rule=\"evenodd\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><path d=\"M4 25h22v4H4zM6 19h22v6H6zM4 13h20v6H4zM10 13V8l8-3v8M8 16h5M12 22h8\"/></g>"],
      musik: ["Musik","<path d=\"M11 24V6l15-3v18M11 11l15-3\"/><circle cx=\"7.5\" cy=\"24\" r=\"3.5\"/><circle cx=\"22.5\" cy=\"21\" r=\"3.5\"/>","<path d=\"M25.5 2L30 6.5l-2 1-1-.6-6.5 6.6c1.2 2.7-.3 4.5-2 5.5-1 5.5-4 9.5-9 9.5-4 0-7-3-7-7 0-5 4-8 9.5-9 1-1.7 2.8-3.2 5.5-2L24.1 4l-.6-1zM12 16.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7z\" fill-rule=\"evenodd\"/>","<path fill=\"#c9702f\" d=\"M12 13c3-4 9-2 8 4-1 8-6 13-12 12S1.5 22 4 18c2-3 5-2 8-5z\"/><circle fill=\"#4a230e\" cx=\"11.5\" cy=\"20.5\" r=\"3.6\"/><path fill=\"#7a3f1a\" d=\"M15.5 13.5L25 4l3 3-9.5 9.5z\"/><path fill=\"#f6c231\" d=\"M24 2.5l5.5 5.5-1.8 1.5-5.2-5.2zM5.5 23.5l3 3-1 1-3-3z\"/>","<path d=\"M8 4c0 9 0 14 8 14s8-5 8-14M12 5v12M16 5v13M20 5v12M16 18v7M11 28h10M6 4h4M22 4h4\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#24548a\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#5b8fc9\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M2 8c12 0 16 6 25-5l3 3c-2 3-3 5-3 8 0 9-6 15-14 15-6 0-9-5-7-9 2-3 7-2 7 1 0 2-2 3-3 2 1 2 6 1 7-3 1-5-6-8-15-8z\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><path d=\"M5 12v11c0 6 22 6 22 0V12M5 12a11 5 0 1022 0 11 5 0 10-22 0zM5 15l5 11M16 17v10M27 15l-5 11M14 9l11-7M19 11l10-5\"/></g>"],
      sammlung: ["Sammlung","<path d=\"M4 9l14-4 6 18-14 4zM20 6l8 2-3 16-1.5-.4\"/><path d=\"M14 12l3.5 3-1.5 4.5-4-3z\"/>","<path d=\"M4.5 8L10 6.3 8.5 27 7 27.5zM12 3h15.5v26H12zm7.8 6.5L15.5 16l4.3 6.5L24 16z\" fill-rule=\"evenodd\"/>","<path fill=\"#5b3a86\" d=\"M3 9l12-5 9 20-12 5z\"/><path fill=\"#fbf0d4\" d=\"M12 3h16v24H12z\"/><path fill=\"#e0414f\" d=\"M20 9c1.5-2.5 5.5-1.5 5 1.8-.4 2.5-3 4.7-5 6.7-2-2-4.6-4.2-5-6.7-.5-3.3 3.5-4.3 5-1.8z\"/><path fill=\"#c79a55\" d=\"M14 5h2v3h-2zM24 22h2v3h-2z\"/>","<path d=\"M9 3h14v22H9zM16 8l3 6-3 6-3-6zM5 7v20h14M27 7v20h-5\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#24548a\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#5b8fc9\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M3 13l13-10 13 10v3H3zM5 18h22v11H5zm9 3v5h4v-5z\" fill-rule=\"evenodd\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><path d=\"M11 10c-5 4-8 9-6 14 2 6 20 6 22 0 2-5-1-10-6-14M10 10h12M12 10L9 4c4 2 10 2 14 0l-3 6\"/><circle cx=\"16\" cy=\"19.5\" r=\"4\"/></g>"],
      einstellungen: ["Einstellungen","<circle cx=\"16\" cy=\"16\" r=\"4.5\"/><path d=\"M14 3h4l.7 3.7 2.8 1.2L24.7 6l2.8 2.8-2 3.2 1.2 2.6L30 15.5v3l-3.6.8-1.1 2.7 2 3.1-2.6 2.6-3.2-2-2.7 1.2L18 30h-4l-.8-3.4-2.8-1.1-3.1 2-2.7-2.7 2-3.2L5.5 19 2 18.2v-4l3.6-.8 1.1-2.7-2-3L7.5 5l3.1 2 2.7-1.2z\"/>","<path d=\"M21 3a8 8 0 00-7.5 11L3 24.5V29h4.5L18 18.5A8 8 0 0028.5 9L24 13l-4-1-1-4z\"/>","<path fill=\"#7f8c99\" d=\"M13.5 2h5l.8 4 3 1.2L25.5 5 29 8.5l-2 3.3 1.2 2.9 3.8.8v5l-4 .8-1.2 2.7 2.2 3.4-3.5 3.2-3.3-2-2.7 1.1-.9 3.3h-5l-.8-3.3-2.8-1.1-3.3 2L3 27l2-3.3L3.8 21 .5 20v-5l3.5-.8L5.2 11l-2-3L6.5 4.5l3.3 2 2.9-1.2z\"/><circle fill=\"#c4ced8\" cx=\"16\" cy=\"17\" r=\"8\"/><circle fill=\"#d9822b\" cx=\"16\" cy=\"17\" r=\"4\"/>","<circle cx=\"16\" cy=\"16\" r=\"5\"/><circle cx=\"16\" cy=\"16\" r=\"11\"/><path d=\"M16 1v7M16 24v7M1 16h7M24 16h7M8 8l4 4M20 20l4 4M8 24l4-4M20 12l4-4\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#24548a\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#5b8fc9\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M9 3h17v5l3 3-3 3h-7v16h-5V14H9L3 9z\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><path d=\"M7 4v24M16 4v24M25 4v24\"/><circle cx=\"7\" cy=\"20\" r=\"3\"/><circle cx=\"16\" cy=\"10\" r=\"3\"/><circle cx=\"25\" cy=\"18\" r=\"3\"/></g>"]
    },
    ansicht: {
      groesser: ["Vergrößern","<circle cx=\"13.5\" cy=\"13.5\" r=\"9.5\"/><path d=\"M20.5 20.5L29 29M13.5 9v9M9 13.5h9\"/>","<path d=\"M13 2a11 11 0 018.8 17.6l8 8-2.2 2.2-8-8A11 11 0 1113 2zm0 3a8 8 0 100 16 8 8 0 000-16zm-1.5 3.5h3v3h3v3h-3v3h-3v-3h-3v-3h3z\" fill-rule=\"evenodd\"/>","<path fill=\"#8a5a33\" d=\"M19.5 22.5l3-3 8 8-3 3z\"/><circle fill=\"#d9a441\" cx=\"13\" cy=\"13\" r=\"11\"/><circle fill=\"#cdeefa\" cx=\"13\" cy=\"13\" r=\"8\"/><path fill=\"#2f7a4d\" d=\"M11.5 8h3v3.5H18v3h-3.5V18h-3v-3.5H8v-3h3.5z\"/>","<circle cx=\"16\" cy=\"16\" r=\"12\"/><path d=\"M16 10v12M10 16h12\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#5b3587\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#9068c0\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M13 3h6v10h10v6H19v10h-6V19H3v-6h10z\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><path d=\"M18 4h10v10M28 4L18 14M14 28H4V18M4 28l10-10\"/></g>"],
      kleiner: ["Verkleinern","<circle cx=\"13.5\" cy=\"13.5\" r=\"9.5\"/><path d=\"M20.5 20.5L29 29M9 13.5h9\"/>","<path d=\"M13 2a11 11 0 018.8 17.6l8 8-2.2 2.2-8-8A11 11 0 1113 2zm0 3a8 8 0 100 16 8 8 0 000-16zM8.5 11.5h9v3h-9z\" fill-rule=\"evenodd\"/>","<path fill=\"#8a5a33\" d=\"M19.5 22.5l3-3 8 8-3 3z\"/><circle fill=\"#d9a441\" cx=\"13\" cy=\"13\" r=\"11\"/><circle fill=\"#cdeefa\" cx=\"13\" cy=\"13\" r=\"8\"/><path fill=\"#b8323f\" d=\"M8 11.5h10v3H8z\"/>","<circle cx=\"16\" cy=\"16\" r=\"12\"/><path d=\"M10 16h12\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#5b3587\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#9068c0\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M3 12.5h26v7H3z\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><path d=\"M28 13H19V4M19 13l9-9M4 19h9v9M13 19l-9 9\"/></g>"],
      mitte: ["Karte zentrieren","<path d=\"M4 11V4h7M21 4h7v7M28 21v7h-7M11 28H4v-7\"/><circle cx=\"16\" cy=\"16\" r=\"3.5\"/>","<path d=\"M16 1l3.5 11.5L31 16l-11.5 3.5L16 31l-3.5-11.5L1 16l11.5-3.5zm0 12.2a2.8 2.8 0 100 5.6 2.8 2.8 0 000-5.6z\" fill-rule=\"evenodd\"/><path d=\"M7 7l5 2.5L9.5 12zM25 7l-5 2.5 2.5 2.5zM7 25l5-2.5L9.5 20zM25 25l-5-2.5 2.5-2.5z\"/>","<circle fill=\"#c79a55\" cx=\"16\" cy=\"16\" r=\"14.5\"/><circle fill=\"#fbf0d4\" cx=\"16\" cy=\"16\" r=\"11.5\"/><path fill=\"#e0414f\" d=\"M16 5.5l3.5 10.5h-7z\"/><path fill=\"#34506b\" d=\"M16 26.5L12.5 16h7z\"/><circle fill=\"#f6c231\" cx=\"16\" cy=\"16\" r=\"1.8\"/>","<circle cx=\"16\" cy=\"16\" r=\"9\"/><circle cx=\"16\" cy=\"16\" r=\"2\"/><path d=\"M16 2v8M16 22v8M2 16h8M22 16h8\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#5b3587\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#9068c0\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M16 2a14 14 0 110 28 14 14 0 010-28zm0 4a10 10 0 100 20 10 10 0 000-20zm0 4a6 6 0 110 12 6 6 0 010-12z\" fill-rule=\"evenodd\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><path d=\"M16 9v19M9 14h14M5 19c1 6 6 9 11 9s10-3 11-9M3 22l2-4 4 3M29 22l-2-4-4 3\"/><circle cx=\"16\" cy=\"6\" r=\"3\"/></g>"],
      seiten: ["Seiten","<path d=\"M4 4h10v10H4zM18 4h10v10H18zM4 18h10v10H4zM18 18h10v10H18z\"/>","<path d=\"M4 29V8h2.5v2.5H9V8h2.5v2.5H14V8l2-5.5L18 8v2.5h2.5V8H23v2.5h2.5V8H28v21h-9v-6a3 3 0 00-6 0v6zM8 15v4h2.5v-4zm13.5 0v4H24v-4z\" fill-rule=\"evenodd\"/>","<path fill=\"#9aa7b5\" d=\"M3 12h7v17H3zM22 12h7v17h-7z\"/><path fill=\"#c4ced8\" d=\"M10 15h12v14H10z\"/><path fill=\"#d9494f\" d=\"M2 12l4.5-8 4.5 8zM21 12l4.5-8 4.5 8zM16 3v3l6 1.5-6 2V15h-1.3V3z\"/><path fill=\"#5a3416\" d=\"M13 29v-5a3 3 0 016 0v5z\"/><path fill=\"#ffd45e\" d=\"M5.5 16h2v4h-2zM24.5 16h2v4h-2z\"/>","<path d=\"M7 28V13a9 9 0 0118 0v15zM11 28V14a5 5 0 0110 0v14M4 28h24\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#5b3587\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#9068c0\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M2 15L16 3l14 12-2 2.5-2-1.5v13h-7v-8h-6v8H6V16l-2 1.5z\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><path d=\"M4 9h17v19H4zM8 9V5h20v18h-7M8 14h9M8 19h9M8 24h5\"/></g>"],
      spieler: ["Spieler","<circle cx=\"11.5\" cy=\"10.5\" r=\"5\"/><path d=\"M3 27c.5-6 4-9 8.5-9s8 3 8.5 9M20 6a5 5 0 010 9M23 18.5c3.5 1.2 5.5 4 6 8.5\"/>","<path d=\"M3 4l9.5 1.5v9c0 5-3 8-6 9.5C3.5 22 1.5 19 1.5 14zM29 4l-9.5 1.5v9c0 5 3 8 6 9.5 3-2 5-5 5-10zM16 9l6.5 2v7c0 5.5-3 9.5-6.5 12-3.5-2.5-6.5-6.5-6.5-12v-7z\" stroke=\"#151f22\" stroke-width=\"1.5\"/>","<circle fill=\"#f3c49a\" cx=\"22\" cy=\"11\" r=\"4.5\"/><path fill=\"#3f9a63\" d=\"M14 27c0-6 3-10 8-10s8.5 4 8.5 10z\"/><circle fill=\"#ffd9b0\" cx=\"11\" cy=\"10\" r=\"5.5\"/><path fill=\"#8b4be0\" d=\"M1.5 29c0-7.5 4-12 9.5-12s9.5 4.5 9.5 12z\"/><path fill=\"#5b2a9c\" d=\"M5 10C5 5 8 3 11 3s6 2 6 7c-2-2.5-4-3-6-3s-4 .5-6 3z\"/>","<circle cx=\"16\" cy=\"8\" r=\"4\"/><circle cx=\"7\" cy=\"22\" r=\"4\"/><circle cx=\"25\" cy=\"22\" r=\"4\"/><path d=\"M14 12l-5 7M18 12l5 7M11 22h10\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#5b3587\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#9068c0\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M10 3a5 5 0 110 10 5 5 0 010-10zm12 0a5 5 0 110 10 5 5 0 010-10zM2 29V21c0-4 3-6 8-6 2.5 0 4.5.5 6 1.5 1.5-1 3.5-1.5 6-1.5 5 0 8 2 8 6v8z\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><path d=\"M8 7h16v6c0 7-3 9-8 10-5-1-8-3-8-10zM16 23v5M11 28h10M8 9H4c0 5 2 7 5 7M24 9h4c0 5-2 7-5 7\"/></g>"],
      mehr: ["Original-Werkzeuge","<circle cx=\"7\" cy=\"16\" r=\"2.3\"/><circle cx=\"16\" cy=\"16\" r=\"2.3\"/><circle cx=\"25\" cy=\"16\" r=\"2.3\"/>","<path d=\"M11 6a5 5 0 0110 0v1.5c4 1.5 6 5 6 9.5v9a3 3 0 01-3 3H8a3 3 0 01-3-3v-9c0-4.5 2-8 6-9.5zm2.5.8c1.6-.3 3.4-.3 5 0V6a2.5 2.5 0 00-5 0zM9 18v7h14v-7h-5v2.5h-4V18zm2-5.5v2h10v-2z\" fill-rule=\"evenodd\"/>","<path fill=\"#a9602c\" d=\"M3 14C3 8 6 5 10 5h12c4 0 7 3 7 9z\"/><path fill=\"#8a4a1f\" d=\"M3 14h26v13H3z\"/><path fill=\"#f6c231\" d=\"M3 13h26v2.5H3zM8 5.2l2.5-.2v22H8zM21.5 5H24v22h-2.5z\"/><path fill=\"#ffe28a\" d=\"M13.5 11.5h5v7h-5z\"/><circle fill=\"#5a3416\" cx=\"16\" cy=\"14.5\" r=\"1.2\"/>","<path d=\"M16 3l11 6.5v13L16 29 5 22.5v-13z\"/><path d=\"M11 13h10M11 19h10\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#5b3587\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#9068c0\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M3 11h26v3H3zM4 16h24v13H4zM11 11V7a3 3 0 013-3h4a3 3 0 013 3v4h-3V7h-4v4zM14 14h4v6h-4z\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><path d=\"M7 9h18v19H7zM10 9V5h12v4M7 16h18M13 14v5h6v-5\"/></g>"],
      wechsel: ["Ansicht wechseln","<path d=\"M4 5h24v18H4zM4 10h24M12 28h8M16 23v5\"/>","<path d=\"M4 3h24v3.5h-2.5V28H28v2h-9V28h1.5c1-9-1.5-15-4.5-17-3 2-5.5 8-4.5 17H13v2H4v-2h2.5V6.5H4z\"/>","<path fill=\"#3b4a5a\" d=\"M2 4h28v20H2z\"/><path fill=\"#6fd3ff\" d=\"M4.5 6.5h23v15h-23z\"/><path fill=\"#ffd45e\" d=\"M4.5 6.5h23V10h-23z\"/><path fill=\"#ef6aa8\" d=\"M4.5 10H10v11.5H4.5z\"/><path fill=\"#8794a3\" d=\"M13 24h6l1.5 5h-9z\"/>","<path d=\"M26 11A11 11 0 006 11M6 21a11 11 0 0020 0M26 4v7h-7M6 28v-7h7\"/>","<circle cx=\"16\" cy=\"16\" r=\"15.5\" fill=\"#5b3587\"/><circle cx=\"16\" cy=\"16\" r=\"13.6\" fill=\"none\" stroke=\"#9068c0\" stroke-width=\"1\"/><g fill=\"#fff1cf\" transform=\"translate(6.2 6.2) scale(.6125)\"><path d=\"M2 10L11 2v5h16v6H11v5zM30 22l-9 8v-5H5v-6h16v-5z\"/></g>","<path fill=\"#ecdcb2\" d=\"M2 3l5-1 6 .8L20 1.5l5 1 5-.5.5 8-1 6 1 7-.8 7.5-7-.5-6 1-7-1-6 .8L1.5 24l1-7L1.2 10z\"/><g fill=\"none\" stroke=\"#4a2c17\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" transform=\"translate(5 5) scale(.69)\"><path d=\"M9 28V8a7 7 0 0114 0v20M5 28h22M9 28l9-3V8L9 6M15 16v2\"/></g>"]
    }
  };
  const PREF = { werkzeuge: 'iconW', ebenen: 'iconE', seitenleiste: 'iconS', ansicht: 'iconA' };
  const glyph = (group, id) => {
    const set = prefs[PREF[group]];
    const n = Math.max(0, SETS.findIndex((x) => x[0] === set));
    const svg = draw(UI_ICONS[group][id][n + 1]);
    svg.setAttribute('class', `set-${SETS[n][0]}`);
    return svg;
  };

  const viewCss = document.createElement('style');
  viewCss.textContent = `
    html.iu-weg :is(#floatingtoolbar,#sidebarcontrol,#vm_zoom_buttons,#zoomclick,#zoomslider),html.iu-weg:not(.iu-spieler) #playerzone{visibility:hidden!important;pointer-events:none!important}
    html.iu-weg:not(.iu-spieler) #playerzone *,html.iu-weg :is(#floatingtoolbar,#vm_zoom_buttons) *{visibility:hidden!important;pointer-events:none!important}
    html.iu-weg:not(.iu-original) #master-toolbar,html.iu-weg:not(.iu-original) #master-toolbar *{visibility:hidden!important;pointer-events:none!important}
    html.iu-neu #master-toolbar :is([id^="vm-"],[id^="vm-"] *){visibility:visible!important;pointer-events:auto!important}
    html.iu-neu.iu-original #master-toolbar{left:62px!important}
    html.iu-leer :is(#rightsidebar,#page-toolbar,#macrobar,#secondary-toolbar,.initiativedialog),html.iu-leer :is(#rightsidebar,#page-toolbar,#macrobar,#secondary-toolbar,.initiativedialog) *{visibility:hidden!important;pointer-events:none!important}
    html.iu-neu #page-toolbar .handle{visibility:hidden!important;pointer-events:none!important}
    html.iu-neu #rightsidebar ul.tabmenu{display:none!important}
    html.iu-neu #rightsidebar{border-left:2px solid #d9b45a!important;box-shadow:-6px 0 24px #0009!important}
    html.iu-neu .ui-dialog{border:1px solid #d9b45a!important;border-radius:10px!important;box-shadow:0 10px 34px #000b!important}
    html.iu-neu .ui-dialog>.ui-dialog-titlebar{background:#151f22!important;border:0!important;border-bottom:1px solid #d9b45a88!important;border-radius:9px 9px 0 0!important}
    html.iu-neu .ui-dialog>.ui-dialog-titlebar .ui-dialog-title{color:#f3e6c4!important}
    html.iu-neu #page-toolbar{border-bottom:2px solid #d9b45a!important}`;
  const deskHost = document.createElement('div');
  deskHost.id = 'iu-ansicht';
  deskHost.style.cssText = 'position:fixed;inset:0;z-index:8990;pointer-events:none;display:none';
  const desk = deskHost.attachShadow({ mode: 'open' });
  const deskCss = document.createElement('style');
  deskCss.textContent = `
    *{box-sizing:border-box}
    .box{position:absolute;display:flex;gap:4px;padding:6px;border-radius:14px;border:1px solid #d9b45a66;background:#151f22;background:color-mix(in srgb,#151f22 calc(var(--solid,.94)*100%),#0000);box-shadow:0 6px 22px #0008;pointer-events:auto}
    .tools{left:10px;top:50%;flex-direction:column;transform:translateY(-50%) scale(var(--fit,1));transform-origin:0 50%}
    .tabs{right:calc(var(--side,0px) + 10px);top:50%;flex-direction:column;transform:translateY(-50%) scale(var(--fit,1));transform-origin:100% 50%;transition:right .2s}
    .layers{left:10px;bottom:10px}
    .look{right:calc(var(--side,0px) + 10px);bottom:10px;transition:right .2s}
    button{position:relative;flex:none;width:38px;height:38px;padding:6px;border:1px solid #0000;border-radius:9px;background:none;color:#fff;cursor:pointer;font:14px sans-serif}
    button svg{display:block;width:24px;height:24px}
    .set-k{fill:none;stroke:#e8edf0;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}.set-a{fill:#fff}
    .set-d{fill:none;stroke:#8fe3ff;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 0 3px #27a8ff)}
    button svg:is(.set-e,.set-f){width:32px;height:32px;margin:-4px}
    button:hover{background:#33454f}button:focus-visible{outline:2px solid #ffd978;outline-offset:1px}
    button[aria-pressed=true]{background:#d9b45a33;border-color:#d9b45a}
    button.new::after{content:"";position:absolute;right:3px;top:3px;width:9px;height:9px;border-radius:50%;background:#ffcf4a;box-shadow:0 0 0 2px #151f22}
    hr{flex:none;width:26px;margin:2px auto;border:0;border-top:1px solid #d9b45a66}
    .menu{position:absolute;right:calc(var(--side,0px) + 10px);bottom:70px;width:260px;padding:8px;border-radius:12px;border:1px solid #d9b45a;background:#151f22;box-shadow:0 8px 30px #000a;pointer-events:auto}
    .menu[hidden],.box[hidden],button[hidden]{display:none}
    .menu button{display:block;width:100%;height:auto;padding:8px 10px;text-align:left}.menu small{display:block;margin-top:2px;color:#a9b8bd;font-size:12px}
    @media (prefers-reduced-motion:reduce){.tabs,.look{transition:none}}`;

  const root20 = () => document.documentElement;
  const gm20 = () => Boolean(model.gm || window.is_gm);
  const isNew = () => prefs.view === 'neu';
  const hasBar = () => prefs.view !== 'karte' && prefs.view !== 'ohne';
  const bare = () => prefs.view === 'leiste' || prefs.view === 'karte';

  // Originalknopf suchen: Beschriftung, Titel oder Name müssen passen, das kleinste passende Element zählt
  const namesOf = (el) => [el.getAttribute('aria-label'), el.getAttribute('title'), el.getAttribute('data-original-title'), el.id, el.textContent]
    .map((t) => String(t || '').replace(/\s+/g, ' ').trim()).filter((t) => t && t.length <= 40);
  const findOld = (scopes, re) => {
    const hits = [];
    document.querySelectorAll(scopes).forEach((scope) => scope.querySelectorAll('button,a,li,[role=button],.toolbar-button-outer,.icon-slot,.label,[aria-label],[title]').forEach((el) => {
      if (!el.closest('[id^="vm-"]') && namesOf(el).some((t) => re.test(t))) hits.push(el);
    }));
    return hits.sort((a, b) => a.querySelectorAll('*').length - b.querySelectorAll('*').length)[0];
  };
  const pressOld = (el) => {
    const outer = el.closest('.toolbar-button-outer,button,[role=button],li,a') || el;
    const at = outer.querySelector('.icon-slot') || outer;
    const o = { bubbles: true, cancelable: true, composed: true, view: window, button: 0 };
    at.dispatchEvent(new PointerEvent('pointerdown', o));
    at.dispatchEvent(new MouseEvent('mousedown', o));
    at.dispatchEvent(new PointerEvent('pointerup', o));
    at.dispatchEvent(new MouseEvent('mouseup', o));
    at.click();
  };
  const sendKey = (code, key, num, ctrl) => {
    ['keydown', 'keyup'].forEach((t) => {
      const e = new KeyboardEvent(t, { code, key, ctrlKey: Boolean(ctrl), bubbles: true, cancelable: true });
      ['keyCode', 'which'].forEach((k) => Object.defineProperty(e, k, { get: () => num }));
      document.body.dispatchEvent(e);
    });
  };
  const showOld = (on, why) => {
    root20().classList.toggle('iu-original', on);
    if (moreBtn) moreBtn.setAttribute('aria-pressed', String(on));
    if (why) tell(why, 7000);
  };

  // [Icon, nur SL, Muster für den Originalknopf, Ersatztaste]
  const TOOLS = [
    ['auswahl', 0, /^(select|auswahl|auswählen)\b/i, ['KeyS', 's', 83, 1]],
    ['schieben', 0, /^(pan|schwenken|verschieben|bewegen)\b/i],
    ['zeichnen', 0, /^(draw|zeichnen|zeichen)/i, ['KeyF', 'f', 70, 1]],
    ['text', 0, /^text\b/i, ['KeyG', 'g', 71, 1]],
    ['messen', 0, /^(measure|messen|messwerkzeug|lineal|ruler)/i],
    ['wuerfel', 0, /^(dice|würfel|roll dice)/i],
    ['zugfolge', 0, /^(turn ?(order|tracker)|zugreihenfolge|zugfolge|initiative)/i],
    ['markierung', 1, /^(place pin|map pin|pin\b|pins\b|markierung|stecknadel)/i],
    ['aufdecken', 1, /^(hide ?\/ ?reveal|hide (and|&) reveal|reveal|fog|mask|nebel|aufdecken|verbergen|ausblenden)/i],
    ['licht', 1, /^(lighting|beleuchtung|licht)/i],
    ['effekte', 1, /^(fx|effects?|effekte?)\b/i]
  ];
  const LAYERS = [
    ['token', /^(tokens?|objects?|objekte)( layer|-?ebene)?$/i, ['KeyO', 'o', 79, 1], ['objects']],
    ['sl', /^(gm|sl|spielleiter|spielleitung)( ?info)?( layer|-?ebene)?$/i, ['KeyK', 'k', 75, 1], ['gmlayer']],
    ['karte', /^(maps?|karte)( ?& ?background)?( layer|n?-?ebene)?$/i, ['KeyM', 'm', 77, 1], ['map']],
    ['vordergrund', /^(foreground|vordergrund)( layer|-?ebene)?$/i, null, ['foreground']],
    ['lichtebene', /^((dynamic )?light(ing)?|(dynamisches )?licht)( layer|-?ebene)?$/i, null, ['walls', 'lighting']]
  ];
  const MISS = 'Diesen Knopf habe ich in Roll20 nicht gefunden. Die Original-Werkzeuge sind jetzt eingeblendet, klicke bitte dort.';
  let tool = 'auswahl';
  const useTool = ([id, , re, key]) => {
    const old = findOld('#master-toolbar,#floatingtoolbar', re);
    if (old) pressOld(old);
    else if (key) sendKey(...key);
    else { showOld(true, MISS); return; }
    if (id !== 'wuerfel' && id !== 'zugfolge') tool = id;
    showDesk();
  };
  const layerNow = () => (LAYERS.find((l) => l[3].includes(window.currentEditingLayer)) || [])[0];
  const useLayer = ([id, re, key]) => {
    const press = () => {
      const old = findOld('.drawer-outer', re) || (id !== 'lichtebene' && findOld('#master-toolbar', re));
      if (old) pressOld(old);
      return Boolean(old);
    };
    const check = () => setTimeout(() => {
      if (window.currentEditingLayer && layerNow() !== id) showOld(true, MISS);
      showDesk();
    }, 350);
    if (press()) { check(); return; }
    if (key) { sendKey(...key); check(); return; }
    // Die Ebenen stecken in einer Schublade: erst öffnen, dann noch einmal suchen
    const drawer = findOld('#master-toolbar', /^(layers?|ebenen?)\b/i);
    if (drawer) pressOld(drawer);
    setTimeout(() => { if (press()) check(); else showOld(true, MISS); }, 250);
  };

  // ---- Seitenleiste ----
  const sideRect = () => { const el = document.getElementById('rightsidebar'); return el && el.getBoundingClientRect(); };
  const sideOpen = () => { const r = sideRect(); return Boolean(r && r.width > 40 && r.left < window.innerWidth - 40); };
  let sideAt = 0;
  const setSide = (open) => {
    const c = document.getElementById('sidebarcontrol');
    if (!c || sideOpen() === open || Date.now() - sideAt < 500) return; // läuft noch
    sideAt = Date.now();
    c.click();
    [150, 400, 700].forEach((ms) => setTimeout(() => { fit(); placeDesk(); }, ms));
  };
  const TABS = { textchat: 'chat', imagedialog: 'bibliothek', artlibrary: 'bibliothek', journal: 'journal', compendium: 'kompendium', jukebox: 'musik', deckstables: 'sammlung', mysettings: 'einstellungen' };
  const tabLinks = () => [...document.querySelectorAll('#rightsidebar ul.tabmenu a[href^="#"], #rightsidebar .ui-tabs-nav a[href^="#"]')]
    .filter((a, i, all) => a.getAttribute('href').length > 1 && all.findIndex((b) => b.getAttribute('href') === a.getAttribute('href')) === i);
  const tabNow = () => {
    const li = document.querySelector('#rightsidebar .ui-tabs-active a[href^="#"], #rightsidebar .ui-state-active a[href^="#"]');
    return li ? li.getAttribute('href').slice(1) : '';
  };
  let unread = false;

  // ---- Zoom, Seiten, Spieler ----
  const mapEl = () => document.getElementById('babylonCanvas') || document.querySelector('#editor-wrapper canvas, canvas');
  const zoom = (dir) => {
    const old = findOld('#vm_zoom_buttons', dir > 0 ? /^(zoom ?in|vergrößern|hineinzoomen|\+)/i : /^(zoom ?out|verkleinern|herauszoomen|[-−–])/i);
    if (old) { pressOld(old); return; }
    const el = mapEl();
    if (el) el.dispatchEvent(new WheelEvent('wheel', { deltaY: -120 * dir, altKey: true, bubbles: true, cancelable: true, clientX: window.innerWidth / 2, clientY: window.innerHeight / 2 }));
  };
  const pages = () => {
    const h = document.querySelector('#page-toolbar .handle');
    const old = h || findOld('#master-toolbar', /^(pages?|page (menu|toolbar|folders?)|seiten?)\b/i);
    if (h) h.click();
    else if (old) pressOld(old);
    else showOld(true, MISS);
  };

  // ---- Aufbau ----
  let moreBtn = null;
  let deskSig = '';
  const keys20 = {};
  const deskBtn = (group, icon, fn, name) => {
    const b = document.createElement('button');
    const text = name || UI_ICONS[group][icon][0];
    b.append(glyph(group, icon));
    b.dataset.tip = text;
    b.setAttribute('aria-label', text);
    b.addEventListener('click', (e) => { if (e.detail) b.blur(); fn(b); }); // sonst löst die Leertaste den Knopf später noch einmal aus
    return b;
  };
  const deskBox = (cls, label, ...kids) => { const el = document.createElement('div'); el.className = `box ${cls}`; el.setAttribute('role', 'toolbar'); el.setAttribute('aria-label', label); el.append(...kids); return el; };
  const viewMenu = document.createElement('div');
  viewMenu.className = 'menu';
  viewMenu.hidden = true;
  viewMenu.append(...Object.keys(VIEWS).map((v) => {
    const b = document.createElement('button');
    const s = document.createElement('small');
    s.textContent = VIEWS[v][1];
    b.append(VIEWS[v][0], s);
    b.dataset.view = v;
    b.addEventListener('click', () => { viewMenu.hidden = true; setView(v); });
    return b;
  }));
  const buildDesk = () => {
    const links = tabLinks();
    const sig = JSON.stringify([gm20(), Object.values(PREF).map((k) => prefs[k]), links.map((a) => a.getAttribute('href'))]);
    if (sig === deskSig) return;
    deskSig = sig;
    Object.keys(keys20).forEach((k) => delete keys20[k]);
    const line = () => document.createElement('hr');
    const mine = TOOLS.filter((t) => gm20() || !t[1]);
    const toolBtns = mine.map((t) => { keys20[`w:${t[0]}`] = deskBtn('werkzeuge', t[0], () => useTool(t)); return keys20[`w:${t[0]}`]; });
    const cut = mine.findIndex((t) => t[1]);
    if (cut > 0) toolBtns.splice(cut, 0, line());
    moreBtn = deskBtn('ansicht', 'mehr', () => showOld(!root20().classList.contains('iu-original')));
    const layerBtns = LAYERS.map((l) => { keys20[`e:${l[0]}`] = deskBtn('ebenen', l[0], () => useLayer(l)); return keys20[`e:${l[0]}`]; });
    const tabBtns = links.map((a) => {
      const id = a.getAttribute('href').slice(1);
      const known = TABS[id];
      const b = deskBtn('seitenleiste', known || 'sammlung', () => {
        if (sideOpen() && tabNow() === id) setSide(false);
        else { a.click(); setSide(true); }
        if (id === 'textchat') unread = false;
        setTimeout(showDesk, 50);
      }, known ? undefined : (a.getAttribute('title') || a.textContent || id).trim().slice(0, 40));
      keys20[`s:${id}`] = b;
      return b;
    });
    const people = deskBtn('ansicht', 'spieler', () => { people.setAttribute('aria-pressed', String(root20().classList.toggle('iu-spieler'))); });
    people.setAttribute('aria-pressed', String(root20().classList.contains('iu-spieler')));
    const layers = deskBox('layers', 'Ebenen', ...layerBtns);
    layers.hidden = !gm20();
    desk.replaceChildren(deskCss, deskBox('tools', 'Werkzeuge', ...toolBtns, line(), moreBtn), layers, deskBox('tabs', 'Seitenleiste', ...tabBtns),
      deskBox('look', 'Ansicht', deskBtn('ansicht', 'kleiner', () => zoom(-1)), deskBtn('ansicht', 'groesser', () => zoom(1)), deskBtn('ansicht', 'mitte', () => sendKey('Home', 'Home', 36)),
        ...(gm20() ? [deskBtn('ansicht', 'seiten', pages)] : []), people, deskBtn('ansicht', 'wechsel', () => { viewMenu.hidden = !viewMenu.hidden; })), viewMenu);
  };
  const placeDesk = () => {
    const r = sideRect();
    deskHost.style.setProperty('--side', `${isNew() && sideOpen() ? Math.max(0, window.innerWidth - r.left) : 0}px`);
    deskHost.style.setProperty('--fit', Math.min(1, (window.innerHeight - 160) / (gm20() ? 560 : 380)));
    deskHost.style.setProperty('--solid', 1 - prefs.clear / 100);
  };
  const showDesk = () => {
    if (!isNew()) return;
    buildDesk();
    const press = (k, on) => { if (keys20[k]) keys20[k].setAttribute('aria-pressed', String(on)); };
    TOOLS.forEach((t) => { if (t[0] !== 'wuerfel' && t[0] !== 'zugfolge') press(`w:${t[0]}`, tool === t[0]); });
    const layer = layerNow();
    LAYERS.forEach((l) => press(`e:${l[0]}`, layer === l[0]));
    const now = sideOpen() ? tabNow() : '';
    Object.keys(keys20).filter((k) => k.startsWith('s:')).forEach((k) => press(k, k === `s:${now}`));
    if (now === 'textchat') unread = false;
    if (keys20['s:textchat']) keys20['s:textchat'].classList.toggle('new', unread);
    viewMenu.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === prefs.view)));
    placeDesk();
  };

  // ---- Schalter: immer zu sehen, blendet unser Interface aus und wieder ein. Ziehen verschiebt ihn. ----
  const eyeHost = document.createElement('div');
  eyeHost.id = 'iu-schalter';
  eyeHost.style.cssText = 'position:fixed;left:0;top:0;z-index:9002';
  const eyeRoot = eyeHost.attachShadow({ mode: 'open' });
  const eyeCss = document.createElement('style');
  eyeCss.textContent = `
    button{display:block;box-sizing:border-box;width:36px;height:36px;padding:6px;border:1px solid #d9b45a66;border-radius:10px;background:#151f22e6;color:#fff;cursor:pointer;touch-action:none;box-shadow:0 3px 12px #0008;transition:opacity .2s}
    button:hover{background:#33454f}button:focus-visible{outline:2px solid #ffd978;outline-offset:2px}
    button.on{background:#d9b45a;border-color:#fff3cf;color:#151f22}button.on:hover{background:#efcf7f}
    button.faint:not(:hover,:focus-visible){opacity:.35}
    svg{display:block;width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}`;
  const eye = document.createElement('button');
  eyeRoot.append(eyeCss, eye);
  const EYE = '<path d="M3 16c4-6 8-9 13-9s9 3 13 9c-4 6-8 9-13 9s-9-3-13-9z"/><circle cx="16" cy="16" r="4"/>';
  const flipShown = () => setView(hasBar() ? 'ohne' : prefs.viewShow);
  const placeEye = () => {
    eyeHost.style.left = `${Math.max(0, Math.min(window.innerWidth - 38, prefs.eyeX))}px`;
    eyeHost.style.top = `${Math.max(0, Math.min(window.innerHeight - 38, prefs.eyeY))}px`;
  };
  const showEye = () => {
    const away = !hasBar();
    eye.className = `${away ? 'on' : ''} ${prefs.view === 'karte' ? 'faint' : ''}`;
    eye.replaceChildren(draw(away ? `${EYE}<path d="M5 27L27 5"/>` : EYE));
    const text = away ? 'Interface einblenden' : 'Interface ausblenden';
    eye.setAttribute('aria-label', text);
    eye.dataset.tip = `${text} (ziehen = verschieben)`;
    placeEye();
  };
  let drag = null;
  let dragged = false;
  eye.addEventListener('pointerdown', (e) => {
    dragged = false;
    if (e.button) return;
    const r = eyeHost.getBoundingClientRect();
    drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, x: e.clientX, y: e.clientY };
    eye.setPointerCapture(e.pointerId);
  });
  eye.addEventListener('pointermove', (e) => {
    if (!drag || (!dragged && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6)) return;
    dragged = true;
    prefs.eyeX = e.clientX - drag.dx;
    prefs.eyeY = e.clientY - drag.dy;
    placeEye();
  });
  ['pointerup', 'pointercancel'].forEach((t) => eye.addEventListener(t, () => {
    if (drag && dragged) {
      prefs.eyeX = Math.round(parseFloat(eyeHost.style.left));
      prefs.eyeY = Math.round(parseFloat(eyeHost.style.top));
      savePrefs();
    }
    drag = null;
  }));
  eye.addEventListener('click', (e) => {
    if (dragged) { dragged = false; return; } // war ein Verschieben
    if (e.detail) eye.blur();
    flipShown();
  });

  let viewShown = '';
  const applyView = () => {
    if (!VIEWS[prefs.view]) prefs.view = 'roll20';
    if (!['roll20', 'leiste', 'neu'].includes(prefs.viewShow)) prefs.viewShow = 'roll20';
    if (hasBar()) prefs.viewShow = prefs.view;
    showEye();
    const c = root20().classList;
    c.toggle('iu-weg', bare() || isNew());
    c.toggle('iu-leer', bare());
    c.toggle('iu-neu', isNew());
    if (!isNew()) { c.remove('iu-original', 'iu-spieler'); viewMenu.hidden = true; deskSig = ''; }
    deskHost.style.display = isNew() ? 'block' : 'none';
    host.style.display = !connected || model.off || !hasBar() ? 'none' : 'block';
    if (viewShown !== prefs.view) {
      const first = !viewShown;
      viewShown = prefs.view;
      sideAt = 0;
      if (bare()) setSide(false);
      else if (!first) setSide(true);
    }
    showDesk();
    fit();
  };
  const setView = (v) => {
    if (v !== 'roll20' && v !== 'ohne') prefs.viewLast = v;
    prefs.view = v;
    applyView();
    savePrefs();
    if (!setPop.hidden) fillSettings();
    if (v === 'ohne') { tell('Interface ausgeblendet. Der Knopf mit dem Auge blendet es wieder ein.', 5000); return; }
    tell(v === 'roll20' ? `Ansicht: ${VIEWS[v][0]}` : `Ansicht: ${VIEWS[v][0]}. Mit ${prefs.viewName} kommt Roll20 sofort zurück.`, 6000);
  };
  const flipView = () => setView(prefs.view === 'roll20' ? prefs.viewLast : 'roll20');
  const viewSettings = () => {
    const pick = choice('Ansicht', Object.keys(VIEWS).map((v) => [v, VIEWS[v][0]]), prefs.view);
    pick.addEventListener('change', () => setView(pick.value));
    const out = [heading('Ansicht'), pick, keyButton('Umschalten', 'viewKey', 'viewName'), heading('Icons im neuen Interface')];
    [['werkzeuge', 'Werkzeuge'], ['ebenen', 'Ebenen'], ['seitenleiste', 'Seitenleiste'], ['ansicht', 'Zoom und Ansicht']].forEach(([g, name]) => {
      const el = choice(name, SETS.map(([v, t]) => [v, `${name}, ${t}`]), prefs[PREF[g]]);
      el.addEventListener('change', () => { prefs[PREF[g]] = el.value; savePrefs(); showDesk(); });
      out.push(el);
    });
    return out;
  };
  // ---------- Beschriftung beim Überfahren: ein gemeinsames Schild für Leiste und neues Interface ----------
  const tip = document.createElement('div');
  tip.id = 'iu-tipp';
  tip.setAttribute('aria-hidden', 'true');
  tip.style.cssText = 'position:fixed;left:0;top:0;z-index:9600;padding:6px 10px;border-radius:6px;border:1px solid #d9b45a88;background:#0c1214;color:#fff;font:13px/1.35 sans-serif;max-width:280px;box-shadow:0 3px 14px #000a;pointer-events:none;display:none';
  let tipFor = null;
  const hideTip = () => { tipFor = null; tip.style.display = 'none'; };
  const showTip = (e) => {
    const el = e.composedPath().find((n) => n.nodeType === 1 && (n.title || n.dataset.tip || (n.tagName === 'BUTTON' && !n.textContent.trim() && n.getAttribute('aria-label'))));
    if (!el || (e.type === 'focusin' && !el.matches(':focus-visible'))) { hideTip(); return; }
    if (el.title) { // sonst zeigt der Browser verspätet noch sein eigenes Schild
      el.dataset.tip = el.title;
      if (!el.getAttribute('aria-label') && !el.textContent.trim()) el.setAttribute('aria-label', el.title);
      el.removeAttribute('title');
    }
    if (el === tipFor && tip.style.display === 'block') return;
    tipFor = el;
    tip.textContent = el.dataset.tip || el.getAttribute('aria-label');
    tip.style.display = 'block';
    const r = el.getBoundingClientRect();
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    let x = r.left + r.width / 2 - w / 2;
    let y = r.bottom + 8;
    if (el.closest('.tools')) { x = r.right + 10; y = r.top + r.height / 2 - h / 2; }
    else if (el.closest('.tabs')) { x = r.left - w - 10; y = r.top + r.height / 2 - h / 2; }
    else if (y + h > window.innerHeight - 6) y = r.top - h - 8;
    tip.style.left = `${Math.max(6, Math.min(window.innerWidth - w - 6, x))}px`;
    tip.style.top = `${Math.max(6, y)}px`;
  };
  const startTips = (area) => {
    area.addEventListener('pointerover', (e) => { if (e.pointerType !== 'touch') showTip(e); });
    area.addEventListener('focusin', showTip);
    ['pointerout', 'pointerdown', 'focusout', 'wheel'].forEach((t) => area.addEventListener(t, hideTip, { passive: true }));
  };
  // Verschwindet der Knopf unter der Maus, verschwindet auch das Schild
  setInterval(() => { if (tipFor && (!tipFor.isConnected || !tipFor.getClientRects().length)) hideTip(); }, 300);
  const startView = () => {
    document.body.append(tip);
    startTips(root);
    startTips(desk);
    document.head.append(viewCss);
    document.body.append(deskHost, eyeHost);
    window.addEventListener('resize', placeEye);
    startTips(eyeRoot);
    ['mousedown', 'pointerdown', 'dblclick', 'keydown', 'keyup', 'keypress'].forEach((t) => eyeHost.addEventListener(t, (e) => e.stopPropagation()));
    ['mousedown', 'pointerdown', 'dblclick', 'keydown', 'keyup', 'keypress'].forEach((t) => deskHost.addEventListener(t, (e) => e.stopPropagation()));
    new MutationObserver((list) => {
      if (isNew() && !unread && !(sideOpen() && tabNow() === 'textchat') && list.some((m) => [...m.addedNodes].some((n) => n.nodeType === 1 && n.matches('.message') && getComputedStyle(n).display !== 'none' && !/INI(LEISTE|PING|SPUR|JRN)1:/.test(n.textContent)))) { unread = true; showDesk(); }
    }).observe(document.getElementById('textchat'), { childList: true, subtree: true });
    applyView();
    setInterval(() => { if (isNew() && !document.hidden) showDesk(); }, 700);
  };

  let waited = 0;
  const start = () => {
    const chat = document.getElementById('textchat');
    if (!chat || !document.getElementById('textchat-input')) {
      waited += 1;
      if (waited === 20) tell(`Interface Update ${VERSION}: Der Roll20-Chat wurde nicht gefunden. Bitte die Seite neu laden (F5).`);
      setTimeout(begin, 1000);
      return;
    }
    applyPrefs();
    document.head.append(noCursor);
    document.body.append(host, ink);
    try { startView(); } catch (e) { console.warn('Interface Update, Ansicht:', e); } // die Leiste läuft auch ohne
    read(chat);
    new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach(read))).observe(chat, { childList: true, subtree: true });
    window.addEventListener('resize', fit);
    setInterval(() => { if (!document.hidden) fit(); }, 1000); // Seitenleiste ein- oder ausgeklappt
    let tries = 0;
    tell(`Interface Update ${VERSION}: verbinde mit der Mod …`);
    const connect = () => {
      if (connected) return;
      if (tries >= 2 && tries <= 8) tell('Interface Update: Die Mod antwortet nicht. Bitte in Roll20 unter Mod-Skripte prüfen, ob InterfaceUpdate.js läuft.');
      tries += 1;
      say(`!leiste verbinden neu ${nonce}`);
      setTimeout(connect, tries < 8 ? 8000 : 60000); // danach selten, aber nie ganz aufgeben: Eine Pause kann länger dauern
    };
    setTimeout(connect, 3000);
    setInterval(() => { if (connected) say(`!leiste verbinden still ${nonce}`); }, 120000);
  };
  // Fehler beim Start sichtbar machen, sonst sieht es so aus, als wäre das Skript gar nicht da
  const begin = () => {
    try { start(); } catch (e) {
      console.error('Interface Update:', e);
      tell(`Interface Update ${VERSION} konnte nicht starten: ${e.message}`);
    }
  };
  console.info(`Interface Update ${VERSION} ist geladen.`);
  tell(`Interface Update ${VERSION} startet …`);
  begin();
})();
