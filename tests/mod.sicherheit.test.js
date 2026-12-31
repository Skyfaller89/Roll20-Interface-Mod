// Rechte, Geheimnisse und Grenzen der Mod. Die Kuerzel A1 bis B4 beziehen sich auf REVIEW_CHATGPT.md
const assert = require('assert');
const { world } = require('./welt.js');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const small = { chars: 8, attrs: 3, toks: 8 };
const sel = (...t) => t.map((x) => ({ _type: 'graphic', _id: x.id }));

const setup = (opt = {}) => {
  const w = world({ ...small, ...opt });
  const [G, P, Q, R] = w.pl;
  const inbox = (p) => w.chat.filter((m) => m.startsWith(`/w "${p.a._displayname}" `));
  const model = (m) => JSON.parse(decodeURIComponent(m.match(/INILEISTE1:([0-9a-f]+):/)[1].match(/../g).map((h) => String.fromCharCode(parseInt(h, 16))).join('')));
  const models = (p) => inbox(p).filter((m) => m.includes('INILEISTE1')).map(model);
  const packs = (p) => {
    const box = {};
    inbox(p).forEach((m) => { const q = /INIJRN1:(\d+):(\d+):(\d+):([^:]*):/.exec(m); if (q) (box[q[1]] = box[q[1]] || [])[q[2] - 1] = q[4]; });
    return Object.keys(box).map((k) => ({ no: Number(k), ...JSON.parse(decodeURIComponent(box[k].join(''))) }));
  };
  let no = 0;
  const put = (o, p, id = `t${no += 1}`) => {
    const d = encodeURIComponent(JSON.stringify(o)).match(/.{1,1500}/g);
    d.forEach((x, i) => w.say(`!leiste j teil ${id} ${i + 1} ${d.length} ${x}`, p.id));
    return id;
  };
  const join = (...p) => p.forEach((x) => w.say('!leiste verbinden neu nonce12345', x.id));
  const order = (...t) => w.order(t.map((x, i) => ({ id: x.id, pr: 30 - i })));
  const pub = () => w.chat.filter((m) => !m.startsWith('/w '));
  // T[0] bis T[3] gehoeren Pia, Quin, Rolf und Tom, ab T[4] sind es Gegner
  const foe = (c) => packs(w.pl[0]).map((x) => x.foe).filter((x) => x && x.i === c.id).at(-1);
  const attrs = (c, o) => Object.entries(o).forEach(([name, current]) => mkOrSet(c, name, current));
  const mkOrSet = (c, name, current) => { const at = [...w.objs.values()].find((x) => x.a._type === 'attribute' && x.a._characterid === c.id && x.a.name === name); if (at) { at.a.current = current; w.fire('change:attribute', at); } else w.mk('attribute', { _characterid: c.id, name, current }); };
  const roll = async (t, what, rev, open = '', p = G) => { const n = w.chat.length; w.say(`!leiste npcwurf ${t.id} ${what} ${rev} ${open}`, p.id); await wait(10); return w.chat.slice(n); };
  return { ...w, foe, attrs, roll, G, P, Q, R, inbox, models, last: (p) => models(p).at(-1), packs, put, join, order, pub };
};

const tests = {
  'A2: verdeckter Zug loest bei Spielern keine Nachricht aus': () => {
    const w = setup(); const foe = w.T[5]; foe.a.layer = 'gmlayer';
    w.join(w.G, w.P, w.Q); w.order(w.T[0], foe, w.T[1]); w.say('!leiste start');
    const n = w.inbox(w.P).length; const g = w.models(w.G).length;
    w.say('!leiste weiter'); w.tick();
    assert.equal(JSON.parse(w.camp.a.turnorder)[0].id, foe.id);
    assert.equal(w.inbox(w.P).length, n); assert(w.models(w.G).length > g);
    // Pia darf den verdeckten Zug nicht weiterschalten, die SL bekommt Bescheid
    w.say('!leiste weiter', w.P.id); w.say('!leiste weiter', w.P.id);
    assert.equal(JSON.parse(w.camp.a.turnorder)[0].id, foe.id); assert.equal(w.inbox(w.P).length, n);
    assert.equal(w.chat.filter((m) => /möchte weiterschalten/.test(m)).length, 1);
  },
  'T8: verdeckter Gegner am Rundenanfang faellt nicht auf': () => {
    const w = setup(); const foe = w.T[5]; foe.a.layer = 'gmlayer'; w.join(w.G, w.P, w.Q); w.order(foe, w.T[0], w.T[1]); w.say('!leiste start');
    assert.equal(w.last(w.P).round, 1); for (let i = 0; i < 2; i += 1) w.say('!leiste weiter');
    const n = w.inbox(w.P).length; const c = w.pub().length; w.say('!leiste weiter');
    assert.equal(JSON.parse(w.camp.a.turnorder)[0].id, foe.id); assert.equal(w.last(w.G).round, 2); assert.equal(w.last(w.P).round, 1); assert.equal(w.inbox(w.P).length, n); assert.equal(w.pub().length, c);
    w.say('!leiste weiter'); assert.equal(w.last(w.P).round, 2); assert.equal(w.last(w.P).you, 'now');
    w.say('!leiste zurueck'); w.say('!leiste zurueck'); assert.equal(w.last(w.P).round, 1); assert.equal(w.last(w.Q).you, 'now');
    // Neuer Kampf, der mit einem Verdeckten beginnt: keine Rundenzahl vom letzten Kampf
    w.say('!leiste runde 6'); assert.equal(w.last(w.P).round, 6); w.order(foe, w.T[0], w.T[1]); w.say('!leiste start'); assert.equal(w.last(w.P).round, 1);
  },
  'T8: sind alle sichtbar, geht es bei allen normal weiter': () => {
    const w = setup(); w.join(w.G, w.P, w.Q); const o = [w.T[0], w.T[5], w.T[1]]; w.order(...o); w.say('!leiste start');
    for (let i = 0; i < 7; i += 1) {
      const g = w.last(w.G); const p = w.last(w.P);
      assert.equal(p.list.findIndex((m) => m.active), i % 3); assert.equal(g.list.findIndex((m) => m.active), i % 3); assert.equal(p.round, 1 + Math.floor(i / 3)); assert.equal(g.round, p.round);
      assert.equal(p.next, i % 3 === 0); w.say('!leiste weiter', [w.P, w.G, w.Q][i % 3].id);
    }
    // Wird der Verdeckte aufgedeckt, waehrend er dran ist, sehen es alle sofort
    const foe = w.T[4]; foe.a.layer = 'gmlayer'; w.order(foe, w.T[0]); w.say('!leiste start'); assert.equal(w.last(w.P).list.length, 1);
    foe.a.layer = 'objects'; w.tick(); assert.equal(w.last(w.P).list.length, 2); assert.equal(w.last(w.P).list.findIndex((m) => m.active), 0); assert.equal(w.last(w.P).next, false);
  },
  'T11: Gegnerbogen 2014': async () => {
    const w = setup(); w.join(w.G, w.P); const chr = w.ch[5]; chr.a.name = 'Oger <b>x</b>'; chr.a.controlledby = '';
    const A = (o) => Object.entries(o).forEach(([name, current]) => w.mk('attribute', { _characterid: chr.id, name, current }));
    A({ npc_type: 'large giant, chaotic evil', npc_ac: '11', npc_actype: 'hide armor', npc_hpformula: '7d10+21', npc_speed: '40 ft.', strength: '19', dexterity: 8, constitution: '16', intelligence: '5', wisdom: '7', charisma: '7', npc_wis_save: '1', npc_perception: '2', npc_stealth: '', npc_senses: 'darkvision 60 ft.', npc_languages: 'Common, Giant', npc_challenge: '2',
      'repeating_npcaction_-Kb_2_name': 'Javelin', 'repeating_npcaction_-Kb_2_attack_flag': 'on', 'repeating_npcaction_-Kb_2_attack_tohit': '6', 'repeating_npcaction_-Kb_2_attack_damage': '2d6+4', 'repeating_npcaction_-Kb_2_attack_damagetype': 'piercing', 'repeating_npcaction_-Kb_2_attack_range': '30/120 ft.',
      'repeating_npcaction_-Ka-1_name': 'Greatclub', 'repeating_npcaction_-Ka-1_attack_flag': 'on', 'repeating_npcaction_-Ka-1_attack_tohit': '6', 'repeating_npcaction_-Ka-1_attack_damage': '2d8+4', 'repeating_npcaction_-Ka-1_attack_damagetype': 'bludgeoning', 'repeating_npcaction_-Ka-1_attack_damage2': '0',
      'repeating_npcaction_-Kc_name': 'Brüllen', 'repeating_npcaction_-Kc_description': '<p>Alle&nbsp;hören es.</p>', _reporder_repeating_npcaction: '-Ka-1,-Kb_2,-Kc', 'repeating_npcaction-l_-L_name': 'Schritt', 'repeating_npctrait_-T_name': 'Zäh', 'repeating_npctrait_-T_description': 'Text', 'repeating_spell-cantrip_-S_spellname': 'Licht', 'repeating_spell-2_-S_spellname': 'Netz' });
    w.mk('attribute', { _characterid: chr.id, name: 'hp', current: '59', max: '59' }); const t = w.T[5]; w.order(w.T[0], t);
    const who = w.last(w.G).list.flatMap((m) => m.who); assert.equal(who.find((x) => x.i === t.id).c, chr.id); assert.equal(who.find((x) => x.i === w.T[0].id).c, undefined, 'Spielerfigur ist kein NSC'); assert(!JSON.stringify(w.models(w.P)).includes(chr.id));
    w.say(`!leiste bogen ${chr.id} -falsch`, w.G.id); await wait(10); const f = w.packs(w.G).map((x) => x.foe).find((x) => x && x.i === chr.id); assert(w.packs(w.G).some((x) => x.foe && x.foe.none));
    assert.deepEqual([f.v, f.ac, f.acx, f.hp, f.hpf, f.cr, f.n], ['2014', '11', 'hide armor', '59', '7d10+21', '2', 'Oger x']); assert.deepEqual(f.ab[0], [19, 4, 4]); assert.deepEqual(f.ab[1], [8, -1, -1]); assert.deepEqual(f.ab[4], [7, -2, 1]); assert.deepEqual(f.sk, [['Wahrnehmung', 2]]);
    assert.deepEqual(f.sec.map((s) => s.t), ['Merkmale', 'Zauber', 'Aktionen', 'Legendäre Aktionen']); assert.deepEqual(f.sec[2].a.map((a) => a.n), ['Greatclub', 'Javelin', 'Brüllen'], 'Reihenfolge des Bogens'); assert.equal(f.sec[2].a[0].hit, 6); assert.equal(f.sec[2].a[0].dmg.length, 1); assert.equal(f.sec[2].a[2].x, 'Alle hören es.'); assert.deepEqual(f.sec[1].a.map((a) => a.n), ['Zaubertricks', 'Grad 2']);
    // Wuerfe: verdeckt nur an die SL, offen nur bei sichtbarem Token und ohne verborgenen Namen
    const roll = async (x, p = w.G) => { const n = w.chat.length; const [what, open = ''] = x.split(' '); w.say(`!leiste npcwurf ${t.id} ${what} ${f.rev} ${open}`, p.id); await wait(5); return w.chat.slice(n).filter((m) => !/INI/.test(m)); };
    const r = await roll('x2.0'); assert.equal(r.length, 1); assert(r[0].startsWith('/w gm ')); assert(/Greatclub/.test(r[0]) && /10 \+ 6 = <b>16/.test(r[0]) && /bludgeoning/.test(r[0]), r[0]);
    assert(/Rettungswurf WEI/.test((await roll('s4'))[0])); assert(/Wahrnehmung/.test((await roll('f0'))[0])); for (const x of ['x9.0', 'x2.9', 'f7', 'a9', 'q1', 'x2.2']) assert.equal((await roll(x)).length, 0, x);
    t.a.showplayers_name = false; const o = await roll('x2.0 offen'); assert(!o[0].startsWith('/w') && o[0].includes('Gegner:')); t.a.layer = 'gmlayer'; assert((await roll('x2.0 offen'))[0].startsWith('/w gm'));
    assert.equal((await roll('x2.0', w.P)).length, 0); const n = w.chat.length; w.say(`!leiste bogen ${chr.id}`, w.P.id); w.say(`!leiste bogenlink ${chr.id}`, w.P.id); await wait(10); assert.equal(w.chat.length, n, 'Spieler bekommen keinen Bogen');
  },
  'T11: kritischer Treffer verdoppelt die Wuerfel': async () => {
    const w = setup(); w.join(w.G); const chr = w.ch[5]; chr.a.controlledby = ''; Object.entries({ 'repeating_npcaction_-A_name': 'Biss', 'repeating_npcaction_-A_attack_flag': 'on', 'repeating_npcaction_-A_attack_tohit': '4', 'repeating_npcaction_-A_attack_damage': '2d6+3' }).forEach(([name, current]) => w.mk('attribute', { _characterid: chr.id, name, current }));
    w.c.randomInteger = (n) => n; w.say(`!leiste bogen ${chr.id}`, w.G.id); await wait(5); w.say(`!leiste npcwurf ${w.T[5].id} x0.0 ${w.foe(chr).rev}`, w.G.id); await wait(10); assert(/Kritisch/.test(w.chat.at(-1)) && /<b>27<\/b>/.test(w.chat.at(-1)), w.chat.at(-1));
  },
  'T11: Gegnerbogen 2024': async () => {
    for (const form of [(x) => x, JSON.stringify]) for (const live of [false, true]) {
      const w = setup({ sheet: async (id, n) => (live && n === 'repeating_attack_ATK1_atkbonus' ? '11' : live && n === 'ac' ? 17 : undefined) }); w.join(w.G); const chr = w.ch[5]; chr.a.controlledby = '';
      const I = {}; const add = (type, o, id = `k${Object.keys(I).length}`) => { I[id] = { type, _enabled: true, ...o }; return id; }; const vf = (n) => ({ flatValue: n });
      Object.entries({ Strength: 18, Dexterity: 12, Constitution: 14, Intelligence: 10, Wisdom: 13, Charisma: 8 }).forEach(([ability, n]) => add('Ability Score', { ability, calculation: 'Set Base', valueFormula: vf(n) })); add('Ability Score', { ability: 'Strength', calculation: 'Modify', valueFormula: vf(2) });
      add('Armor Class', { calculation: 'Set Base', valueFormula: vf(15) }); add('Hit Points', { hitpointType: 'Maximum', calculation: 'Set Value', valueFormula: vf(85) }); add('Speed', { calculation: 'Set Base', speed: 'Walk', name: 'Walk', valueFormula: vf(30) }); add('Speed', { calculation: 'Set Base', speed: 'Fly', valueFormula: vf(60) }); add('Sense', { calculation: 'Set Base', name: 'Darkvision', valueFormula: vf(120) });
      add('Proficiency', { category: 'Saving Throw', proficiency: 'Wisdom', proficiencyLevel: 'Proficient' }); add('Proficiency', { category: 'Skill', proficiency: 'Stealth', proficiencyLevel: 'Expertise' }); add('Defense', { defense: 'Resistance', damage: 'Cold' }); add('Defense', { defense: 'Immunity', condition: 'Charmed' }); add('Language', { name: 'Giant' }); add('Language', { name: 'Aus', _enabled: false });
      const a = add('Attack', { name: 'Klaue', shortID: 'ATK1', actionType: 'Action', arrayPosition: 2, attack: { type: 'Melee', bonus: 1, proficiencyLevel: 'Proficient' }, range: '10 ft.' }); add('Damage', { parentID: a, _diceCount: 2, diceSize: 'd8', _bonus: 0, ability: 'auto', damageType: 'Slashing' }); add('Damage', { parentID: a, _diceCount: 1, diceSize: 'd6', _bonus: 0, ability: 'none', damageType: 'Cold' });
      add('Attack', { name: 'Odem', actionType: 'Action', arrayPosition: 3, attack: { type: 'Attack Save' }, save: { saveAbility: 'Dexterity', saveFlat: 14, onFail: 'Voller Schaden' } }); add('Action', { name: 'Mehrfachangriff', actionType: 'Action', arrayPosition: 1, description: 'Zwei <b>Klauen</b>.' }); add('Action', { name: 'Parade', actionType: 'Reaction', description: 'x' }); add('Features', { name: 'Eisig', description: 'y' });
      w.mk('attribute', { _characterid: chr.id, name: 'store', current: form({ integrants: { integrants: I }, character: { creatureType: 'Giant' }, about: { characteristics: { size: 'Large', alignment: 'neutral' } }, npc: { challengeRating: '5', rollHP: '10d10+30' } }) });
      w.say(`!leiste bogen ${chr.id}`, w.G.id); await wait(20); const f = w.packs(w.G).map((x) => x.foe).find(Boolean);
      assert.deepEqual([f.v, f.ty, f.ac, f.hp, f.sp, f.se, f.re, f.ci, f.la], ['2024', 'Large, Giant, neutral', live ? '17' : '15', '85', '30 ft., Fly 60 ft.', 'Darkvision 120 ft.', 'Cold', 'Charmed', 'Giant']);
      assert.deepEqual(f.ab[0], [20, 5, 5]); assert.deepEqual(f.ab[4], [13, 1, 4], 'Uebungsbonus +3 bei HG 5'); assert.deepEqual(f.sk, [['Heimlichkeit', 7]]); assert.deepEqual(f.sec.map((s) => s.t), ['Merkmale', 'Aktionen', 'Reaktionen']);
      const act = f.sec[1].a; assert.deepEqual(act.map((x) => x.n), ['Mehrfachangriff', 'Klaue', 'Odem']); assert.equal(act[1].hit, live ? 11 : 9); assert.deepEqual(act[1].dmg, [{ d: '2d8+5', t: 'Slashing' }, { d: '1d6', t: 'Cold' }]); assert.equal(act[2].hit, undefined); assert(/SG 14/.test(act[2].x) && /Voller/.test(act[2].x)); assert.equal(act[0].x, 'Zwei Klauen.');
    }
  },
  'T10: Zustaende erscheinen als Symbol am Token': () => {
    const w = setup(); w.join(w.G, w.P); const [a, b] = w.T; const foe = w.T[5]; const sm = (t) => t.a.statusmarkers || ''; const z = (t, x) => w.say(`!leiste zustand ${x}`, undefined, sel(t));
    a.a.statusmarkers = 'red,dead,skull@2'; w.order(a, b, foe); w.say('!leiste start');
    z(a, 'Vergiftet 2'); assert.equal(sm(a), 'red,dead,skull@2,chemical-bolt@2'); assert.equal(w.last(w.P).list[0].fx[0].n, 'Vergiftet'); assert.equal(sm(b), '');
    z(a, 'Konzentration 0'); z(a, 'Mein Fluch 12'); assert.equal(sm(a), 'red,dead,skull@2,chemical-bolt@2,stopwatch,purple');
    // Dauer laeuft mit, auch rueckwaerts, am Ende verschwindet nur das eigene Symbol
    w.say('!leiste weiter'); assert(sm(a).includes('chemical-bolt@1')); w.say('!leiste zurueck'); assert(sm(a).includes('chemical-bolt@2')); for (let i = 0; i < 6; i += 1) w.say('!leiste weiter');
    assert(!sm(a).includes('chemical-bolt')); assert(sm(a).startsWith('red,dead,skull@2,')); w.say('!leiste zustandweg alle'); assert.equal(sm(a), 'red,dead,skull@2'); assert.deepEqual(w.S().marks, {});
    // Eigenes Symbol der SL mit demselben Bild bleibt auch danach stehen, ein von Hand entferntes kommt nicht zurueck
    b.a.statusmarkers = 'sleepy'; z(b, 'Bewusstlos 0'); assert.equal(sm(b), 'sleepy'); w.say('!leiste zustandweg alle'); assert.equal(sm(b), 'sleepy');
    z(a, 'Blind 3'); a.a.statusmarkers = 'red'; w.tick(); w.tick(); assert.equal(sm(a), 'red'); w.say('!leiste zustandweg alle'); assert.equal(sm(a), 'red');
  },
  'T10: Symbole verraten keine Zustaende von Gegnern und lassen sich abschalten': () => {
    const w = setup(); w.join(w.G, w.P); const [a] = w.T; const foe = w.T[5]; foe.a.controlledby = ''; const sm = (t) => t.a.statusmarkers || ''; w.order(a, foe);
    w.say('!leiste zustand Gelähmt 1', undefined, sel(a, foe)); assert.equal(sm(foe), ''); assert.equal(sm(a), 'padlock@1');
    w.say('!leiste gegnerinfo'); assert.equal(sm(foe), 'padlock@1'); w.say('!leiste gegnerinfo'); assert.equal(sm(foe), '');
    w.say('!leiste stelle tokenFx aus'); assert.equal(sm(a), ''); w.say('!leiste stelle tokenFx an'); assert.equal(sm(a), 'padlock@1'); w.say('!leiste aus'); assert.equal(sm(a), ''); w.say('!leiste an'); assert.equal(sm(a), 'padlock@1');
    let n = 0; const set = a.set; a.set = function f(...x) { n += 1; return set.apply(this, x); }; for (let i = 0; i < 5; i += 1) w.tick(); assert.equal(n, 0, 'keine Schreibzugriffe im Leerlauf');
  },
  'T10: eigene Symbolsets und fehlendes Standardset': () => {
    const run = (markers, ...fx) => { const w = setup({ vorher: ({ camp }) => { camp.a.token_markers = markers; } }); fx.forEach((x) => w.say(`!leiste zustand ${x}`, undefined, sel(w.T[0]))); return w.T[0].a.statusmarkers; };
    const own = JSON.stringify([{ id: 5, name: 'Poisoned', tag: 'Poisoned::5' }, { id: 6, name: 'gelähmt', tag: 'gelaehmt::6' }, { id: 7, name: 'Mein Fluch', tag: 'Fluch::7' }]);
    assert.equal(run(own, 'Vergiftet 3', 'Gelähmt 0', 'Mein Fluch 2', 'Blind 1'), 'Poisoned::5@3,gelaehmt::6,Fluch::7@2,purple@1');
    assert.equal(run('kaputt', 'Vergiftet 3'), 'chemical-bolt@3'); assert.equal(run('null', 'Liegend 0'), 'back-pain');
    assert.equal(run(undefined, ...Array.from({ length: 9 }, (x, i) => `Eigen${'abcdefghi'[i]} 1`)).split(',').length, 6, 'mehr Punkte als Farben: Rest nur in der Leiste');
  },
  'A3: Pointer und Ping nur an Spieler auf derselben Seite': async () => {
    const w = setup(); const prep = w.mk('page', { width: 20, height: 20, name: 'Geheime Karte' });
    w.join(w.G, w.P, w.Q); const seen = (p) => w.inbox(p).filter((m) => /INISPUR1|INIPING1/.test(m)).length;
    w.say(`!leiste spur ${prep.id} n0,1,2;`, w.G.id); w.say(`!leiste ping ${prep.id} 5,5`, w.G.id);
    assert.equal(seen(w.P) + seen(w.Q), 0); assert(!w.pings.some((x) => x[2] === prep.id && x[5].length));
    w.say(`!leiste pingersatz ${w.G.id.replace(/\W/g, '').slice(-8)}`, w.P.id); assert(!w.pings.some((x) => x[5].includes(w.P.id)));
    w.say(`!leiste ping ${prep.id} 5,5`, w.P.id); assert.equal(seen(w.G), 0, 'fremde Seite nicht adressierbar');
    await wait(320);
    w.say(`!leiste spur ${w.page.id} n0,1,2;`, w.G.id); w.say(`!leiste ping ${w.page.id} 5,5`, w.G.id); assert.equal(seen(w.P), 2);
  },
  'A4: keine Token-Kennungen und keine vollen Namen an Spieler, Nummern ohne Luecke': () => {
    const w = setup(); w.T[4].a.layer = 'gmlayer'; w.join(w.G, w.P);
    w.order(w.T[0], w.T[4], w.T[5]); w.camp.a.turnorder = JSON.stringify([...JSON.parse(w.camp.a.turnorder), { id: '-1', custom: 'Geheimritual im Keller', pr: 3 }]); w.tick();
    const t = JSON.stringify(w.last(w.P).list);
    w.T.slice(1).forEach((x) => assert(!t.includes(`"${x.id}`), x.id)); assert(!t.includes('im Keller'));
    assert.deepEqual(w.last(w.P).list.map((m) => m.key).sort(), ['p1', 'p2', 'p3']);
    assert(w.last(w.G).list.every((m) => m.id));
    const keys = w.last(w.P).list.map((m) => m.key).join(); w.say('!leiste weiter'); w.say('!leiste zurueck'); assert.equal(w.last(w.P).list.map((m) => m.key).join(), keys, 'Schluessel bleiben gleich');
  },
  'A5: geheime Eintraege hinterlassen keine Luecken': () => {
    const w = setup(); w.join(w.G, w.P); w.say('!leiste j lade', w.P.id); w.say('!leiste j lade', w.G.id);
    w.put({ k: 'gr', x: 'eins' }, w.P); const rev = w.last(w.P).jrev;
    for (let i = 0; i < 5; i += 1) { w.put({ k: 'sl', x: `geheim ${i}` }, w.G); w.put({ loot: { op: 'neu', n: `Schatz ${i}`, v: 1 } }, w.G); }
    w.tick(); assert.equal(w.last(w.P).jrev, rev);
    w.put({ k: 'gr', x: 'zwei' }, w.P); w.put({ loot: { op: 'neu', n: 'Seil' } }, w.P); w.tick();
    const all = w.packs(w.P);
    assert.deepEqual(all.filter((x) => x.set).flatMap((x) => x.set).map((e) => e.i), [1, 2]);
    assert.equal(all.filter((x) => x.loot).at(-1).loot.items[0].i, 1); assert.equal(w.last(w.P).jrev, rev + 2);
    assert.deepEqual(all.map((x) => x.no), all.map((x, i) => i + 1), 'Paketnummern je Empfaenger'); assert(!JSON.stringify(all).includes('geheim') && !JSON.stringify(all).includes('Schatz'));
    // Die SL arbeitet weiter mit den alten Nummern
    const sl = w.S().journal.list.find((e) => e.k === 'sl'); w.put({ i: sl.i, h: 'neu', x: 'geheim' }, w.G); assert.equal(sl.h, 'neu');
  },
  'A5: vorhandene Spielstaende behalten Inhalt und Nummern': () => {
    const list = [{ i: 1, k: 'gr', d: '2026-12-29', t: 1, a: 'Pia', p: 'x', h: 'Alt', x: 'eins', r: 4 }, { i: 2, k: 'sl', d: '2026-12-29', t: 2, a: 'SL', p: 'y', h: '', x: 'geheim', r: 9 }, { i: 3, k: 'gr', d: '2026-12-29', t: 3, a: 'Pia', p: 'x', h: '', x: 'drei', r: 7 }];
    const state = { IniLeiste: { ver: 13, round: 3, journal: { n: 3, rev: 9, list, books: {} }, loot: { n: 2, r: 6, g: 9, coins: { gm: 5 }, items: [{ i: 1, n: 'Ring', c: 1, x: '', to: '', v: true }, { i: 2, n: 'Seil', c: 1, x: '', to: '' }], log: [] } } };
    const w = setup({ state }); const s = w.S();
    assert.deepEqual(s.journal.list.map((e) => [e.i, e.o, e.x]), [[1, 1, 'eins'], [2, undefined, 'geheim'], [3, 2, 'drei']]);
    assert.deepEqual(s.loot.items.map((e) => [e.i, e.o]), [[1, undefined], [2, 1]]); assert.equal(s.loot.coins.gm, 5);
    w.join(w.P); assert.equal(w.last(w.P).jrev, 7, 'Neu-Hinweis springt nicht zurueck');
    w.put({ k: 'gr', x: 'vier' }, w.P); assert.equal(s.journal.list.at(-1).i, 4); assert.equal(s.journal.list.at(-1).o, 3);
  },
  'A6: Rechte an verdeckten, fremden und gemeinsamen Figuren': async () => {
    const w = setup(); w.join(w.G, w.P, w.Q); w.order(w.T[0], w.T[1], w.T[5]);
    w.say(`!leiste akt ${w.T[0].id} a`, w.Q.id); assert.equal(w.S().acts[w.T[0].id], undefined); w.say(`!leiste akt ${w.T[0].id} a`, w.P.id); assert.equal(w.S().acts[w.T[0].id], 'a');
    w.T[0].a.layer = 'gmlayer'; w.say(`!leiste akt ${w.T[0].id} b`, w.P.id); assert.equal(w.S().acts[w.T[0].id], 'a');
    w.T[0].a.bar3_value = 0; w.tick(); w.say(`!leiste tod ${w.T[0].id} wurf`, w.P.id); assert.equal(w.S().ds[w.T[0].id].s + w.S().ds[w.T[0].id].f, 0); assert.equal(w.last(w.P).ask, undefined);
    // "alle Spieler": bedienen ja, persoenliche Hinweise nein
    w.T[0].a.layer = 'objects'; w.T[0].a.bar3_value = 30; w.ch[5].a.controlledby = 'all'; w.order(w.T[5], w.T[1]); w.tick();
    assert.equal(w.last(w.P).you, ''); assert.equal(w.last(w.P).acts, undefined); assert.equal(w.last(w.P).next, true); w.say('!leiste weiter', w.Q.id); assert.equal(JSON.parse(w.camp.a.turnorder)[0].id, w.T[1].id);
    assert.equal(w.last(w.Q).you, 'now'); w.say('!leiste weiter', w.P.id); assert.equal(JSON.parse(w.camp.a.turnorder)[0].id, w.T[1].id, 'fremder Zug');
  },
  'A6: Rechtewechsel waehrend des Bogenlesens': async () => {
    let go; const w = setup({ sheet: () => new Promise((r) => { go = r; }) }); w.join(w.G, w.P);
    w.S().effects[w.T[0].id] = [{ n: 'Konzentration', l: 0 }]; w.tick(); w.say(`!leiste schaden ${w.T[0].id} 5`); const no = w.last(w.P).ask[0].i;
    w.say(`!leiste konz ${no} normal`, w.P.id); w.ch[0].a.controlledby = w.Q.id; go('1'); await wait(10);
    assert.equal(w.S().effects[w.T[0].id].length, 1); assert(!w.pub().some((m) => /Konzentration/.test(m)));
    w.say(`!leiste initiative normal ${w.T[1].id}`, w.Q.id); w.ch[1].a.controlledby = w.P.id; go('1'); await wait(10); assert.equal(w.camp.a.turnorder, '');
  },
  'A7: Paketgrenzen und Abrufbremse': async () => {
    const w = setup(); w.join(w.P); const n = () => w.S().journal.list.length; const raw = (t) => w.say(`!leiste j teil ${t}`, w.P.id); const e = encodeURIComponent('{"k":"gr","x":"a"}');
    [`a 1.5 2 ${e}`, `a 0 1 ${e}`, `a 2 1 ${e}`, `a 1 41 ${e}`, `a 1 1 ${'x'.repeat(1501)}`, `${'a'.repeat(13)} 1 1 ${e}`].forEach(raw); assert.equal(n(), 0);
    raw(`b 1 2 ${e.slice(0, 5)}`); raw(`b 2 3 ${e.slice(5)}`); raw(`b 2 2 ${e.slice(5)}`); assert.equal(n(), 0, 'widerspruechliche Stueckzahl');
    raw('c 1 1 %7Bkaputt'); assert(w.packs(w.P).some((x) => x.no === 'c')); ['null', '[]', '5'].forEach((x, i) => raw(`d${i} 1 1 ${encodeURIComponent(x)}`)); assert.equal(n(), 0);
    w.put({ k: 'gr', x: 'ä'.repeat(6000) }, w.P); assert.equal(w.S().journal.list[0].x.length, 6000, 'langer Eintrag geht');
    w.say('!leiste j lade', w.P.id); const c = w.chat.length; w.say('!leiste j lade', w.P.id); assert.equal(w.chat.length, c); await wait(2050); w.say('!leiste j lade', w.P.id); assert(w.chat.length > c);
  },
  'A8: Obergrenzen von Journal und Beute': () => {
    const w = setup(); w.join(w.P); const J = w.S().journal; w.put({ k: 'gr', x: 'kurz' }, w.P);
    for (let i = 0; i < 333; i += 1) J.list.push({ i: 100 + i, o: 100 + i, k: 'gr', d: '2026-12-31', t: 1, p: 'z', x: 'x'.repeat(6000), r: 1 });
    const id = w.put({ i: 1, h: '', x: 'y'.repeat(6000) }, w.P); assert.equal(J.list[0].x, 'kurz'); assert(w.packs(w.P).some((x) => x.no === id));
    for (let i = 0; i < 400; i += 1) w.S().loot.items.push({ i: i + 1, o: i + 1, n: `S${i}`, c: 5, x: '', to: '' });
    w.put({ loot: { op: 'gib', i: 1, to: 'Haku', c: 2 } }, w.P); assert.equal(w.S().loot.items.length, 400); assert.equal(w.S().loot.items[0].c, 5, 'kein Verlust');
    w.put({ loot: { op: 'gib', i: 1, to: 'Haku' } }, w.P); assert.equal(w.S().loot.items.length, 400); assert(w.S().loot.items.some((x) => x.to === 'Haku' && x.c === 5));
  },
  'A9: Speichern wird bestaetigt oder abgelehnt': () => {
    const w = setup(); w.join(w.P, w.Q); const ok = w.put({ k: 'gr', x: 'gut' }, w.P); const leer = w.put({ k: 'gr', x: ' ' }, w.P);
    w.say('!leiste j sperre 1', w.Q.id); const zu = w.put({ i: 1, x: 'nein' }, w.P); const weg = w.put({ i: 77, x: 'nein' }, w.P);
    const a = w.packs(w.P); assert(a.some((x) => x.ok === ok)); [leer, zu, weg].forEach((id) => assert(a.some((x) => x.no === id), id)); assert.equal(w.S().journal.list.length, 1);
  },
  'A10: Flaechenschaden zuruecknehmen bringt Konzentration und Todesrettung zurueck': async () => {
    const w = setup(); w.join(w.P); const [a, b, c] = w.T; const fx = (t) => (w.S().effects[t.id] || []).map((f) => f.n + f.l).join(); const no = () => /flaechefix (\d+)/.exec(w.chat.filter((m) => /Flächenschaden/.test(m)).at(-1))[1];
    w.S().effects[a.id] = [{ n: 'Konzentration', l: 7 }]; c.a.bar3_value = 0; w.order(a, b, c); w.tick();
    w.say('!leiste flaeche 40 kein 0', undefined, sel(a, b, c)); await wait(20); assert.equal(fx(a), ''); assert.equal(a.a.bar3_value, 0); assert.equal(w.S().ds[c.id].f, 3); assert(w.S().ds[a.id]);
    w.say(`!leiste flaechefix ${no()} alle 0`); assert.deepEqual([a, b, c].map((t) => t.a.bar3_value), [30, 30, 0]); assert.equal(fx(a), 'Konzentration7'); assert.equal(w.S().ds[c.id].f, 0); assert.equal(w.S().ds[a.id], undefined); assert.equal(w.last(w.P).ask, undefined);
    // halber Schaden: Konzentration ist wieder da, braucht aber einen neuen Wurf
    w.say(`!leiste flaechefix ${no()} 0 0.5`); assert.equal(a.a.bar3_value, 10); assert.equal(fx(a), 'Konzentration7'); assert.equal(w.last(w.P).ask[0].dc, 10);
    // inzwischen weiter gewuerfelt: nichts ueberschreiben
    w.say(`!leiste flaechefix ${no()} 2 1`); assert.equal(w.S().ds[c.id].f, 3); w.say(`!leiste tod ${c.id} f1`); w.say(`!leiste flaechefix ${no()} 2 0`); assert.equal(w.S().ds[c.id].f, 1); assert(w.chat.some((m) => /selbst an/.test(m)));
  },
  'A10: verlorener Konzentrationswurf wird mit zurueckgenommen': async () => {
    const w = setup(); const a = w.T[0]; w.S().effects[a.id] = [{ n: 'Konzentration', l: 0 }]; w.tick(); w.say('!leiste flaeche 10 kein 0', undefined, sel(a)); await wait(20);
    const i = /konz (\d+)/.exec(w.chat.join())[1]; w.say(`!leiste konz ${i} verloren`); await wait(5); assert.equal(w.S().effects[a.id], undefined);
    w.say(`!leiste flaechefix ${/flaechefix (\d+)/.exec(w.chat.join())[1]} alle 0`); assert.equal(w.S().effects[a.id][0].n, 'Konzentration'); assert.equal(a.a.bar3_value, 30);
  },
  'A11: Doppelklick wuerfelt nur einmal': async () => {
    const open = []; const w = setup({ sheet: () => new Promise((r) => open.push(r)) }); w.join(w.P);
    for (let i = 0; i < 3; i += 1) w.say(`!leiste initiative normal ${w.T[0].id}`, w.P.id);
    for (let i = 0; i < 6; i += 1) { open.splice(0).forEach((r) => r('2')); await wait(2); }
    assert.equal(JSON.parse(w.camp.a.turnorder).length, 1); assert.equal(w.pub().filter((m) => /Initiative/.test(m)).length, 1);
    w.say(`!leiste initiative normal ${w.T[0].id}`, w.G.id); await wait(2); assert(open.length, 'spaeter wieder moeglich');
  },
  'A11: Horde bleibt eine Meldung': async () => {
    const w = setup(); w.join(w.G); [4, 5, 6].forEach((i) => { w.ch[i].a.controlledby = ''; }); const n = w.chat.filter((m) => /Initiative <b>/.test(m)).length;
    w.say('!leiste initiative normal', w.G.id, sel(w.T[4], w.T[5], w.T[6])); await wait(20); assert.equal(w.chat.filter((m) => /Initiative <b>/.test(m)).length, n + 1);
  },
  'B1: Namensgleichheit': () => {
    const w = setup(); w.ch[4].a.name = 'SL'; w.join(w.G, w.P); assert(!w.chat.some((m) => m.startsWith('/w "SL"'))); assert(w.chat.some((m) => m.startsWith('/w gm INILEISTE1')));
    w.ch[4].a.name = 'x'; w.fire('change:character:name', w.ch[4]); w.say('!leiste verbinden', w.G.id); assert(w.chat.at(-1).startsWith('/w "SL"')); w.ch[4].a.name = 'sl'; w.fire('change:character:name', w.ch[4]); w.say('!leiste verbinden', w.G.id); assert(w.chat.at(-1).startsWith('/w gm'), 'Umbenennen wirkt sofort');
    // Spieler heisst wie seine Figur: laeuft ohne Warnung
    w.ch[0].a.name = 'Pia'; w.fire('change:character:name', w.ch[0]); w.say('!leiste verbinden', w.P.id); assert(!w.chat.some((m) => /trägt noch jemand/.test(m)));
  },
  'B2: Gegner auf einer Seite ohne Spieler bleiben geheim': () => {
    const w = setup(); const prep = w.mk('page', { width: 20, height: 20 }); w.join(w.G, w.P); w.T[4].a._pageid = w.T[5].a._pageid = prep.id; w.order(w.T[4], w.T[5]);
    assert.equal(w.last(w.P).list.length, 0); assert.equal(w.last(w.G).list.length, 2); assert(w.last(w.G).list.every((m) => m.hidden));
    for (const l of ['walls', 'gmlayer', 'weather']) { w.T[0].a.layer = l; w.order(w.T[0]); assert.equal(w.last(w.P).list.length, 0, l); }
    for (const l of ['objects', 'map', 'foreground']) { w.T[0].a.layer = l; w.order(w.T[0]); assert.equal(w.last(w.P).list.length, 1, l); }
  },
  'B2: getrennte Gruppen': () => {
    for (const form of [(x) => x, JSON.stringify]) {
      const w = setup(); const zwei = w.mk('page', { width: 20, height: 20 }); w.join(w.G, w.P, w.Q); w.T[1].a._pageid = zwei.id; w.T[5].a._pageid = zwei.id; w.camp.a.playerspecificpages = form({ [w.Q.id]: zwei.id });
      w.order(w.T[0], w.T[4], w.T[1], w.T[5]); w.say('!leiste start');
      assert.equal(w.last(w.P).list.length, 2); assert.equal(w.last(w.Q).list.length, 2); assert(w.last(w.G).list.every((m) => !m.hidden), 'fuer die SL ist nichts davon verdeckt');
      assert.equal(w.last(w.P).you, 'now'); w.say('!leiste weiter'); w.say('!leiste weiter'); assert.equal(w.last(w.Q).you, 'now'); assert.notEqual(w.last(w.P).you, 'now', 'Pia ist nicht dran, nur weil Quin es ist');
      w.T[1].a.bar3_value = 0; w.tick(); assert(w.inbox(w.Q).some((m) => /bei 0 TP/.test(m)), 'eigene Gruppe erfaehrt es'); assert(!w.inbox(w.P).some((m) => /bei 0 TP/.test(m)) && !w.pub().some((m) => /bei 0 TP/.test(m)), 'andere Gruppe nicht');
      w.camp.a.playerspecificpages = false; w.T[1].a.bar3_value = 30; w.tick(); assert.equal(w.last(w.Q).list.length, 2); assert.equal(w.last(w.Q).list.length, w.last(w.P).list.length);
    }
  },
  'B3: Markierungen der SL': () => {
    const rights = ['visibleTo', 'tooltipVisibleTo', 'tooltipTitleVisibleTo', 'notesVisibleTo', 'nameplateVisibleTo'];
    let old; const w = setup({ state: { IniLeiste: { journal: { n: 1, rev: 1, books: {}, list: [{ i: 1, k: 'sl', d: '2026-12-29', t: 1, p: 'y', h: 'Falle', x: 'geheim', r: 1 }] } } }, vorher: ({ mk, state }) => { old = mk('pin', { notesVisibleTo: 'all', tooltipVisibleTo: 'all', visibleTo: '' }); state.IniLeiste.journal.list[0].pin = { id: old.id }; } });
    rights.forEach((k) => assert.equal(old.a[k], '', `alt ${k}`)); w.join(w.G, w.P);
    const pin = (k, p) => { w.put({ k, x: 'x', pin: { page: w.page.id, x: 5, y: 5 } }, p); return [...w.objs.values()].filter((o) => o.a._type === 'pin').at(-1).a; };
    const s = pin('sl', w.G); const g = pin('gr', w.P); rights.forEach((k) => { assert.equal(s[k], ''); assert.equal(g[k], 'all'); });
    const prep = w.mk('page', { width: 20, height: 20 }); const n = w.objs.size; w.put({ k: 'gr', x: 'fremd', pin: { page: prep.id, x: 5, y: 5 } }, w.P); assert.equal(w.objs.size, n);
  },
  'B4: Bogen 2024 ueber getSheetItem, Bogen 2014 auch ueber Attribute': async () => {
    const run = async (sheet) => { const w = setup({ sheet }); w.mk('attribute', { _characterid: w.ch[0].id, name: 'initiative_bonus', current: '4' }); w.say(`!leiste initiative normal ${w.T[0].id}`, w.P.id); await wait(20); return /\+ (\d+)\)/.exec(w.pub().filter((m) => /Initiative <b>/.test(m)).join())?.[1]; };
    assert.equal(await run(async () => '7'), '7'); assert.equal(await run(async () => undefined), '4'); assert.equal(await run(async () => { throw new Error('kein Feld'); }), '4'); assert.equal(await run(async (id, n) => (n === 'initiative_bonus' ? 0 : '')), '0', '0 ist ein gueltiger Bonus');
  },
  'F1: getrennte Gruppen merken nichts von den Zuegen der anderen': () => {
    const w = setup(); const zwei = w.mk('page', { width: 20, height: 20 }); w.T[1].a._pageid = w.T[5].a._pageid = zwei.id; w.camp.a.playerspecificpages = { [w.Q.id]: zwei.id };
    w.join(w.G, w.P, w.Q); w.S().turnTime = 60; w.S().camera = true;
    // Quin faengt an, dann Pia, dann ein Gegner bei Quin. Pia ist auf ihrer Seite allein mit T4.
    w.order(w.T[1], w.T[0], w.T[4], w.T[5]); w.say('!leiste start');
    const go = () => { w.say('!leiste weiter'); w.tick(); };
    const all = (p) => w.inbox(p).length; const pings = (page) => w.pings.filter((x) => x[2] === page).length;
    go(); go(); assert.equal(w.last(w.P).list.findIndex((m) => m.active), 1, 'T4 ist dran');
    const state = JSON.stringify({ ...w.last(w.P), t: 0, time: 0 }); let n = all(w.P); const c = pings(w.page.id);
    go(); go(); assert.equal(w.last(w.G).round, 2); assert.equal(all(w.P), n, 'keine Nachricht an Pia'); assert.equal(w.last(w.P).round, 1); assert.equal(JSON.stringify({ ...w.last(w.P), t: 0, time: 0 }), state); assert.equal(pings(w.page.id), c, 'keine Kamerafahrt');
    const q = w.last(w.Q); assert.equal(q.round, 2); assert.equal(q.you, 'now');
    go(); assert.equal(w.last(w.P).round, 2); assert.equal(w.last(w.P).you, 'now'); n = all(w.Q); go(); assert.equal(all(w.Q), n, 'Quin merkt nichts von Pia und T4');
    // rueckwaerts genauso
    n = all(w.Q); w.say('!leiste zurueck'); assert.equal(all(w.Q), n); w.say('!leiste zurueck'); assert.equal(w.last(w.Q).you, 'now'); n = all(w.P); w.say('!leiste zurueck'); assert.equal(all(w.P), n, 'T5 gehoert zur anderen Seite');
  },
  'F1: Marker auf der Karte je Seite, Todesrettung ohne Seitenblick': () => {
    const w = setup(); const zwei = w.mk('page', { width: 20, height: 20 }); w.T[1].a._pageid = zwei.id; w.camp.a.playerspecificpages = { [w.Q.id]: zwei.id }; w.T[0].a.bar3_value = 0;
    w.join(w.G, w.P, w.Q); w.order(w.T[0], w.T[1]); w.say('!leiste start'); w.say('!leiste weiter'); w.say('!leiste weiter'); assert(w.last(w.P).ask, 'Wurf steht an');
    const marks = () => [...w.objs.values()].filter((o) => ['path', 'pathv2'].includes(o.a._type)).map((o) => o.a._pageid || o.a.pageid).sort().join();
    const n = w.inbox(w.P).length; const m = marks(); w.say('!leiste weiter'); assert.equal(w.inbox(w.P).length, n); assert(w.last(w.P).ask); assert.equal(marks(), m); assert(m.includes(w.page.id) && m.includes(zwei.id), m);
    w.say(`!leiste tod ${w.T[0].id} wurf`, w.P.id); assert.equal(w.last(w.P).ask, undefined); w.say('!leiste weiter'); assert(w.last(w.P).ask, 'naechster eigener Zug');
  },
  'F1: Aufdecken, Seitenwechsel, Runde von Hand und Rundenzaehler': () => {
    const w = setup(); const foe = w.T[5]; foe.a.layer = 'gmlayer'; w.join(w.G, w.P); w.order(foe, w.T[0], w.T[4]); w.say('!leiste start'); for (let i = 0; i < 3; i += 1) w.say('!leiste weiter');
    assert.equal(w.last(w.G).round, 2); assert.equal(w.last(w.P).round, 1); w.say('!leiste runde 6'); assert.equal(w.last(w.G).round, 6); assert.equal(w.last(w.P).round, 5, 'verraet nicht, dass die neue Runde schon laeuft');
    foe.a.layer = 'objects'; w.tick(); assert.equal(w.last(w.P).round, 6); assert.equal(w.last(w.P).list.findIndex((m) => m.active), 0);
    // Pia geht mitten im Zug auf eine andere Seite und bekommt deren Stand
    const zwei = w.mk('page', { width: 20, height: 20 }); w.T[0].a._pageid = zwei.id; w.camp.a.playerspecificpages = { [w.P.id]: zwei.id }; w.tick(); assert.equal(w.last(w.P).list.length, 1); assert.deepEqual(Object.keys(w.S().pages).sort(), [w.page.id, zwei.id].sort());
    w.camp.a.playerspecificpages = false; w.T[0].a._pageid = w.page.id; w.tick(); assert.deepEqual(Object.keys(w.S().pages), [w.page.id]); assert.equal(w.last(w.P).list.length, 3);
    // Eigene Eintraege der Zugreihenfolge sind fuer alle sichtbar, auch wenn sie hochzaehlen
    foe.a.layer = 'gmlayer'; w.camp.a.turnorder = JSON.stringify([{ id: w.T[0].id, pr: 20 }, { id: foe.id, pr: 10 }, { id: '-1', custom: 'Runde', pr: 1, formula: '1' }]); w.tick(); const n = w.inbox(w.P).length; w.say('!leiste weiter'); assert.equal(w.inbox(w.P).length, n); w.say('!leiste weiter'); assert.equal(w.last(w.P).list.find((m) => m.active).value, '2');
  },
  'F1: ablaufende Zustaende verraten keinen verdeckten Zug': () => {
    const w = setup(); const foe = w.T[5]; foe.a.layer = 'gmlayer'; const a = w.T[0]; w.join(w.G, w.P); w.order(a, foe, w.T[1]); w.say('!leiste start');
    w.say('!leiste zustand Vergiftet 2', undefined, sel(a)); w.say('!leiste zustand Blind 1', undefined, sel(a)); const n = w.inbox(w.P).length; const sm = a.a.statusmarkers;
    w.say('!leiste weiter'); assert.equal(w.inbox(w.P).length, n); assert.equal(a.a.statusmarkers, sm, 'Symbol bleibt bis zum naechsten sichtbaren Zug'); assert.deepEqual(w.last(w.G).list[0].fx, [{ n: 'Vergiftet', l: 1 }]);
    w.say('!leiste zurueck'); assert.equal(w.inbox(w.P).length, n); assert.equal(w.S().effects[a.id].length, 2); w.say('!leiste weiter'); w.say('!leiste weiter'); assert.deepEqual(w.last(w.P).list[0].fx, [{ n: 'Vergiftet', l: 1 }]); assert.equal(a.a.statusmarkers, 'chemical-bolt@1');
  },
  'F2: offene Gegnerwuerfe nur an Spieler auf der Seite': async () => {
    const w = setup(); const zwei = w.mk('page', { width: 20, height: 20 }); const t = w.T[5]; t.a._pageid = zwei.id; w.ch[5].a.controlledby = ''; w.camp.a.playerspecificpages = { [w.Q.id]: zwei.id }; w.join(w.G, w.P, w.Q); w.attrs(w.ch[5], { strength: 14 });
    w.say(`!leiste bogen ${w.ch[5].id}`, w.G.id); await wait(5); const { rev } = w.foe(w.ch[5]); const texts = (l) => l.filter((m) => /Probe/.test(m));
    let l = texts(await w.roll(t, 'a0', rev, 'offen')); assert.deepEqual(l.map((m) => m.split(' ').slice(0, 2).join(' ')).sort(), ['/w "Quin"', '/w gm']);
    w.camp.a.playerspecificpages = false; w.camp.a.playerpageid = zwei.id; l = texts(await w.roll(t, 'a0', rev, 'offen')); assert.equal(l.length, 1); assert(!l[0].startsWith('/w')); l = texts(await w.roll(t, 'a0', rev)); assert(l.length === 1 && l[0].startsWith('/w gm'));
  },
  'F3: von Hand geaenderte Symbole bleiben': () => {
    const w = setup(); const a = w.T[0]; const z = (x) => w.say(`!leiste zustand ${x}`, undefined, sel(a)); const off = () => w.say('!leiste zustandweg alle');
    z('Vergiftet 2'); a.a.statusmarkers = 'chemical-bolt@9,red'; off(); assert.equal(a.a.statusmarkers, 'chemical-bolt@9,red');
    a.a.statusmarkers = ''; z('Blind 2'); a.a.statusmarkers = 'bleeding-eye@2,bleeding-eye@2'; off(); assert.equal(a.a.statusmarkers, 'bleeding-eye@2', 'nur das eigene, einmal');
  },
  'F4: gleicher Name haelt die Zustellung an, danach kommt alles neu': () => {
    const w = setup(); w.join(w.G, w.P, w.Q); w.order(w.T[0], w.T[1]); w.say('!leiste j lade', w.P.id); const to = (n) => w.chat.filter((m) => m.startsWith(`/w "${n}"`)).length; const pia = to('Pia');
    w.Q.a._displayname = 'pia '; w.say('!leiste weiter'); w.put({ k: 'gr', x: 'waehrend der Pause' }, w.G); w.tick(); w.say('!leiste verbinden neu nonceneu123', w.P.id);
    assert.equal(to('Pia'), pia); assert.equal(to('pia '), 0); assert.equal(w.chat.filter((m) => /trägt noch jemand/.test(m)).length, 2, 'je Spieler einmal'); assert(w.pub().some((m) => /nicht eindeutig/.test(m)));
    w.Q.a._displayname = 'Quin'; w.tick(); const l = w.chat.filter((m) => m.startsWith('/w "Pia"')).slice(pia); assert(/INIKEY1:nonceneu123/.test(l[0]), 'erst der Schluessel'); assert(/INILEISTE1/.test(l[1])); assert.equal(w.last(w.P).list.length, 2); assert(w.packs(w.P).at(-1).all); assert(w.last(w.Q).list.length === 2);
    // offline zaehlt nicht, "gm" und leere Namen nie zustellen, Figur mit fremdem Mitspieler haelt an
    w.Q.a._displayname = 'Pia'; w.Q.a._online = false; w.say('!leiste weiter'); const n = to('Pia'); assert(n > pia + 2); w.P.a._displayname = 'GM'; w.say('!leiste weiter'); assert(!w.chat.some((m) => m.startsWith('/w "GM"')));
    w.P.a._displayname = 'Pia'; w.ch[0].a.name = 'Pia'; w.ch[0].a.controlledby = 'all'; w.fire('change:character:name', w.ch[0]); w.say('!leiste weiter'); assert.equal(to('Pia'), n); w.ch[0].a.controlledby = w.P.id; w.tick(); assert(to('Pia') > n);
  },
  'F6: Zauber aus der eigenen Liste der NSC': async () => {
    const w = setup(); w.join(w.G); w.attrs(w.ch[5], { 'repeating_spell-1_-A_spellname': 'Schild', 'repeating_spell-npc_-B_spellname': 'Feuerball', 'repeating_spell-npc_-C_spellname': 'Schild', 'repeating_spell-npc_-D_spellname': ' ' });
    w.say(`!leiste bogen ${w.ch[5].id}`, w.G.id); await wait(5); assert.deepEqual(w.foe(w.ch[5]).sec[0].a, [{ n: 'Grad 1', x: 'Schild' }, { n: 'Weitere Zauber', x: 'Feuerball' }]);
  },
  'F7: fehlende Werte werden nicht erfunden': async () => {
    const w = setup(); w.join(w.G); const [t, c] = [w.T[5], w.ch[5]]; const read = async () => { w.say(`!leiste bogen neu ${c.id}`, w.G.id); await wait(10); return w.foe(c); };
    assert((await read()).none, 'leerer Bogen'); w.attrs(c, { strength: 14, npc_dex_save: '0', wisdom: '', 'repeating_npcaction_-A_name': 'Biss', 'repeating_npcaction_-A_attack_flag': 'on', 'repeating_npcaction_-A_attack_tohit': '', 'repeating_npcaction_-A_attack_damage': '1d6' });
    const f = await read(); assert.deepEqual(f.ab, [[14, 2, 2], [null, null, 0], ...Array(4).fill([null, null, null])]); assert(f.sec[0].a[0].hq && f.sec[0].a[0].hit === undefined);
    for (const x of ['a1', 's4', 'x0.0']) assert.equal((await w.roll(t, x, f.rev)).length, 0, x); assert.equal((await w.roll(t, 's1', f.rev)).length, 1, '0 ist ein Wert');
    // 2024: Zauberangriff ohne bekanntes Attribut, fehlender Herausforderungsgrad
    const I = { a: { type: 'Ability Score', ability: 'Strength', calculation: 'Set Base', valueFormula: { flatValue: 18 } }, b: { type: 'Attack', name: 'Strahl', attack: { type: 'Spell Attack', proficiencyLevel: 'Proficient' } }, c: { type: 'Damage', parentID: 'b', _diceCount: 2, diceSize: 'd8', ability: 'auto' }, d: { type: 'Attack', name: 'Hieb', attack: { type: 'Melee', proficiencyLevel: 'Proficient' } }, e: { type: 'Attack', name: 'Stoß', attack: { type: 'Melee' } } };
    w.c.getSheetItem = async () => undefined; w.attrs(c, { store: { integrants: { integrants: I } } }); const g = await read(); assert.equal(g.v, '2024'); assert.deepEqual(g.ab[1], [null, null, null]); const [s1, s2, s3] = g.sec[0].a; assert(s1.hq && s1.dmg[0].d === '2d8+?'); assert(s2.hq, 'Uebungsbonus unbekannt'); assert.equal(s3.hit, 4);
    w.attrs(c, { store: '{kaputt' }); assert((await read()).none, 'unlesbarer Bogen 2024 wird nicht als 2014 gedeutet');
  },
  'F11: Zustaende von NSC erst nach Freigabe am Token': () => {
    const w = setup(); w.join(w.G, w.P, w.Q); const [a, , , , x, y] = w.T; const sm = (t) => t.a.statusmarkers || ''; w.ch[4].a.controlledby = w.P.id; w.ch[5].a.controlledby = ''; w.order(a, x, y); w.say('!leiste start');
    const fx = (p) => w.last(p).list.map((m) => m.fx.map((f) => f.n).join()).join('|'); w.say('!leiste zustand Blind 2', undefined, sel(a, x, y));
    // x ist ein NSC, den Pia steuert: trotzdem verborgen, auch fuer Pia
    assert.equal(fx(w.G), 'Blind|Blind|Blind'); for (const p of [w.P, w.Q]) assert.equal(fx(p), 'Blind||'); assert.equal(sm(a), 'bleeding-eye@2'); assert.equal(sm(x) + sm(y), ''); assert(!JSON.stringify(w.last(w.P)).includes('"v"'));
    assert.deepEqual(w.last(w.G).list.map((m) => m.who[0].v), [undefined, 0, 0]);
    w.say(`!leiste sicht alle ${x.id}`, w.P.id); assert.equal(fx(w.P), 'Blind||', 'nur die SL gibt frei');
    w.say(`!leiste sicht alle ${x.id}`); assert.equal(fx(w.P), 'Blind|Blind|'); assert.equal(sm(x), 'bleeding-eye@2'); assert.equal(sm(y), ''); w.say('!leiste sicht alle', undefined, sel(a, y)); assert.equal(fx(w.Q), 'Blind|Blind|Blind'); assert.equal(w.S().fxSee[a.id], undefined);
    w.say(`!leiste sicht sl ${x.id}`); assert.equal(fx(w.P), 'Blind||Blind'); assert.equal(sm(x), ''); w.say('!leiste gegnerinfo'); assert.equal(fx(w.P), 'Blind||Blind', 'Wahl am Token geht vor');
    // Legt die SL den NSC als Spielerfigur fest, gilt er als Verbuendeter
    w.S().roles[x.a.represents] = 'spieler'; w.tick(); assert.equal(fx(w.P), 'Blind|Blind|Blind');
  },
  'F9: die Figur am Zug ist gekennzeichnet': () => {
    const w = setup(); w.join(w.G, w.P); const [x, y] = [w.T[5], w.T[6]]; [w.ch[5], w.ch[6]].forEach((c) => { c.a.controlledby = ''; }); y.a.represents = x.a.represents; y.a.name = x.a.name; y.a.imgsrc = x.a.imgsrc;
    w.camp.a.turnorder = JSON.stringify([{ id: x.id, pr: 9 }, { id: y.id, pr: 9 }, { id: w.T[0].id, pr: 3 }]); w.say('!leiste start'); w.say('!leiste weiter'); const who = w.last(w.G).list.flatMap((m) => m.who); assert.deepEqual(who.filter((m) => m.a).map((m) => m.i), [y.id]); assert(!JSON.stringify(w.last(w.P)).includes('"who"'));
  },
  'F10: geaenderter Bogen wuerfelt keinen falschen Angriff': async () => {
    const w = setup(); w.join(w.G); const [t, c] = [w.T[5], w.ch[5]]; const act = (id, n, hit) => w.attrs(c, { [`repeating_npcaction_${id}_name`]: n, [`repeating_npcaction_${id}_attack_flag`]: 'on', [`repeating_npcaction_${id}_attack_tohit`]: hit });
    act('-A', 'Biss', '4'); act('-B', 'Klaue', '6'); w.say(`!leiste bogen ${c.id}`, w.G.id); await wait(5); const old = w.foe(c).rev; assert(/Biss/.test((await w.roll(t, 'x0.0', old))[0]));
    w.attrs(c, { _reporder_repeating_npcaction: '-B,-A' }); w.fire('add:attribute', [...w.objs.values()].at(-1)); let l = await w.roll(t, 'x0.0', old); assert(!l.some((m) => /Angriff:/.test(m)) && l.some((m) => /noch einmal würfeln/.test(m))); assert.notEqual(w.foe(c).rev, old); assert.equal(w.foe(c).sec[0].a[0].n, 'Klaue');
    assert(/Klaue/.test((await w.roll(t, 'x0.0', w.foe(c).rev))[0])); act('-B', 'Klaue', '11'); l = await w.roll(t, 'x0.0', w.foe(c).rev); assert(!l.some((m) => /Angriff:/.test(m))); assert(/\+ 11 =/.test((await w.roll(t, 'x0.0', w.foe(c).rev))[0]));
    assert(/Browser-Skript aktualisieren/.test((await w.roll(t, 'x0.0', ''))[0] + w.chat.join()), 'altes Browser-Skript');
  },
  'F13, V2: Rechte nach dem Lesen, gemeinsame und begrenzte Abfragen': async () => {
    const open = []; const w = setup({ chars: 14, toks: 14, sheet: () => new Promise((r) => open.push(r)) }); w.join(w.G); const store = () => ({ integrants: { integrants: { a: { type: 'Armor Class', calculation: 'Set Base', valueFormula: { flatValue: 12 } } } } }); w.ch.slice(4).forEach((c) => w.attrs(c, { store: store() })); const ids = w.ch.slice(4).map((c) => c.id).join(' ');
    w.say(`!leiste bogen ${ids}`, w.G.id); w.say(`!leiste bogen ${ids}`, w.G.id); await wait(5); assert.equal(open.length, 4, 'hoechstens vier gleichzeitig');
    const done = async () => { for (let i = 0; i < 12; i += 1) { open.splice(0).forEach((r) => r('12')); await wait(3); } }; const all = open.length; assert(all); await done(); w.ch.slice(4).forEach((c) => assert.equal(w.foe(c).ac, '12'));
    const c = w.ch[5]; const { rev } = w.foe(c); w.fire('change:attribute', { get: () => c.id }); const n = w.chat.length; w.say(`!leiste bogen ${c.id}`, w.G.id); w.say(`!leiste npcwurf ${w.T[5].id} a0 ${rev}`, w.G.id); await wait(3); assert.equal(open.length, 1, 'eine Abfrage fuer beide'); const gm = w.c.playerIsGM; w.c.playerIsGM = () => false; await done(); assert.equal(w.chat.length, n, 'nichts nach Rollenverlust'); w.c.playerIsGM = gm;
    // Token zeigt inzwischen auf einen anderen Bogen
    w.fire('change:attribute', { get: () => c.id }); w.say(`!leiste npcwurf ${w.T[5].id} a0 ${rev}`, w.G.id); await wait(3); w.T[5].a.represents = w.ch[6].id; await done(); assert.equal(w.chat.length, n);
  }
};

(async () => {
  const bad = [];
  for (const release of ['jumpgate', 'legacy']) for (const [name, fn] of Object.entries(tests)) {
    small.release = release;
    try { await fn(); } catch (e) { bad.push(name); console.error(`FEHLER (${release}) ${name}\n${String(e.stack).split('\n').slice(0, 14).join('\n')}`); }
  }
  console.log(bad.length ? `${bad.length} von ${Object.keys(tests).length * 2} nicht bestanden` : `sicherheit ok, ${Object.keys(tests).length} Pruefungen je Tischart`);
  process.exit(bad.length ? 1 : 0);
})();
