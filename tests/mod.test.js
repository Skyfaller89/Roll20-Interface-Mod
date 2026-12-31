process.chdir(require('path').join(__dirname,'..'));
const fs=require('fs'),vm=require('vm'),assert=require('assert');
async function run(release){
let id=0,objs={},ev={},chat=[],pings=[],dice=[],zz=0,logs=[],writes=0,ivs=[];
const mk=(type,a)=>{const o={id:'-X'+(++id),a:{_type:type,_pageid:a.pageid,...a},get(k){return this.a[k]},set(k,v){writes++;assert(objs[this.id],'set auf geloeschtes Objekt');typeof k==='object'?Object.assign(this.a,k):this.a[k]=v;
 for(const x of ['left','top','width','height'])if(x in this.a)assert(Number.isFinite(this.a[x]),x)},remove(){delete objs[this.id]}};objs[o.id]=o;return o};
const camp=mk('campaign',{turnorder:'',playerpageid:null,_release:release});
const page=mk('page',{width:25,height:25});camp.a.playerpageid=page.id;
const c={state:{},Campaign:()=>camp,log:m=>logs.push(m),sendPing:(...x)=>pings.push(x),randomInteger:n=>dice.length?dice.shift():n,getSheetItem:async(id,name)=>{const ch=objs[id];if(ch.a.beacon)return ch.a.beacon[name];const at=Object.values(objs).find(o=>o.a._type==='attribute'&&o.a._characterid===id&&o.a.name===name);return at?at.a.current:undefined},toBack(o){assert(objs[o.id]);o.z=-(++zz)},setTimeout,clearTimeout,playerIsGM:p=>p==='gm',sendChat:(n,m)=>chat.push(m),
findObjs:q=>Object.values(objs).filter(o=>Object.keys(q).every(k=>o.a[k]===q[k])),getObj:(t,i)=>objs[i]&&objs[i].a._type===t?objs[i]:undefined,
createObj:(t,a)=>{if(t==='graphic'&&!/\/images\/.*\/thumb\./.test(a.imgsrc))return;if(t==='pathv2'&&release!=='jumpgate')return;return mk(t,a)},
on:(e,f)=>(ev[e]=ev[e]||[]).push(f),setInterval:(f,m)=>{const h=setInterval(f,m);ivs.push(h);return h},clearInterval};
const T=(n,src,layer='objects')=>mk('graphic',{pageid:page.id,name:n,imgsrc:src,layer,represents:'',showplayers_name:true,left:700,top:900,width:70,height:70,controlledby:n==='Geheim'||n[0]==='H'?'':'p1'});
const lib=n=>`https://files.d20.io/images/${n}/abc/med.png?123`;
const A=T('Anna',lib(1)),B=T('Hügel Riese','https://files.d20.io/marketplace/1/a/med.png?1'),C=T('Cora',lib(3)),H=T('Geheim',lib(4),'gmlayer');
const base=Object.keys(objs).length, wait=ms=>new Promise(r=>setTimeout(r,ms));
const setO=l=>{camp.a.turnorder=JSON.stringify(l)};
const say=(s,p='gm',sel)=>ev['chat:message'].forEach(f=>f({type:'api',content:s,playerid:p,selected:sel}));
vm.createContext(c);const srcT=fs.readFileSync('src/InterfaceUpdate.js','utf8');assert(srcT.includes('return { redraw: safeDraw, next }'));vm.runInContext(srcT.replace('return { redraw: safeDraw, next }','return { redraw: safeDraw, next, model: readModel }'),c);const M=full=>vm.runInContext(`JSON.stringify(InterfaceUpdate.model(${!!full}).list)`,c),ML=full=>JSON.parse(M(full)),VS=full=>ML(full).map(m=>m.value).join();
ev.ready.forEach(f=>f());c.state.IniLeiste.foeSecret=false;c.state.IniLeiste.fxSee=new Proxy({},{get:()=>true});/* alle Tokens freigegeben */await wait(1100);assert.equal(Object.keys(objs).length,base);
setO([{id:A.id,pr:21},{id:H.id,pr:19},{id:B.id,pr:15},{id:C.id,pr:9},{id:'-1',custom:'Runde',pr:1,formula:'+1'}]);
const all=()=>Object.values(objs).slice(base);const made=()=>all().filter(o=>o.a.layer&&o.a.layer!=='gmlayer');const gmo=()=>all().filter(o=>o.a.layer==='gmlayer'&&!o.a.name);
ev['change:campaign:turnorder'].forEach(f=>f());await wait(700);
assert.equal(made().filter(o=>o.a._type!=='pathv2'&&o.a._type!=='path').length,0,'nichts ausser dem Marker auf der Karte');assert.equal(made().length,1);assert.equal(VS(),'21,15,9,1');assert.equal(VS(1),'21,19,15,9,1');
assert(chat.some(m=>/Interface Update 8\.4 läuft/.test(m)));
const ringO=()=>made().filter(o=>(o.a.points||o.a.path||'').length>400||/images\/77\//.test(o.a.imgsrc||''));
const cx=o=>o.a.x??o.a.left;
assert.equal(ringO().length,1);assert(cx(ringO()[0])===700);
{const mk1=T('M','https://files.d20.io/images/77/abc/max.png?1');say('!leiste marker','gm',[{_type:'graphic',_id:mk1.id}]);assert.equal(ringO().length,2);const g=()=>ringO().find(o=>o.a.subtype);assert(g().a.imgsrc.endsWith('thumb.png?1')&&g().a.width===105);
await wait(300);assert(!g().a.rotation,'Standbild steht');say('!leiste drehen');await wait(300);assert(g().a.rotation>0);A.a.left=840;await wait(300);assert.equal(g().a.left,840);A.a.width=A.a.height=140;await wait(1100);assert.equal(g().a.width,210);
mk1.a.imgsrc='https://files.d20.io/images/77/abc/original.webm?5';say('!leiste marker','gm',[{_type:'graphic',_id:mk1.id}]);await wait(300);assert(g().a.imgsrc.endsWith('thumb.webm?5')&&!g().a.rotation);
const w0=writes;await wait(500);assert.equal(writes,w0,'WebM ohne Dauerlast');A.a.left=700;A.a.width=A.a.height=70;delete objs[mk1.id];say('!leiste marker aus');say('!leiste drehen');assert.equal(ringO().length,1);assert(!ringO()[0].a.subtype);}

say('!leiste effekt');assert.equal(ringO().length,0);say('!leiste effekt');assert.equal(ringO().length,1);
say('!leiste weiter');await wait(700); // versteckter am Zug
assert(ML()[0].active,'letzte sichtbare bleibt');assert.equal(ringO().length,1);assert.equal(cx(ringO()[0]),A.a.left);
say('!leiste weiter');say('!leiste weiter');await wait(150);say('!leiste weiter');await wait(700);
assert.equal(JSON.parse(camp.a.turnorder)[0].pr,2);
say('!leiste weiter');await wait(700);assert(ML()[0].active);assert.equal(ringO().length,1);
say('!leiste weiter','spieler');assert.equal(JSON.parse(camp.a.turnorder)[0].id,A.id);
assert(made().every(o=>o.a.layer===(release==='jumpgate'?'foreground':'objects')));say('!leiste ebene objects');await wait(700);assert.equal(ringO()[0].a.layer,'objects');
say('!leiste effekt');say('!leiste');let w=writes;await wait(1300);assert.equal(writes,w,'im Leerlauf keine Schreibzugriffe');
{const R=()=>c.state.IniLeiste.round,ev2=()=>ev['change:campaign:turnorder'].forEach(f=>f());
setO([]);ev2();setO([{id:A.id,pr:21},{id:H.id,pr:19},{id:B.id,pr:15},{id:C.id,pr:9}]);ev2();assert.equal(R(),1);
for(let i=0;i<3;i++)say('!leiste weiter');assert.equal(R(),1);say('!leiste weiter');assert.equal(R(),2);say('!leiste zurueck');assert.equal(R(),1);say('!leiste weiter');assert.equal(R(),2);
{const o=JSON.parse(camp.a.turnorder);for(let i=0;i<4;i++){o.push(o.shift());setO(o);ev2();}assert.equal(R(),3,'Roll20-Pfeile');o.unshift(o.pop());setO(o);ev2();assert.equal(R(),2);o.push(o.shift());setO(o);ev2();assert.equal(R(),3);}
say('!leiste sortieren');assert.equal(R(),3);say('!leiste ini 25','gm',[{_type:'graphic',_id:C.id}]);assert.equal(R(),3);say('!leiste runde -1');assert.equal(R(),2);say('!leiste runde 7');assert.equal(R(),7);say('!leiste start');assert.equal(R(),1);
setO([{id:A.id,pr:21},{id:C.id,pr:9}]);ev2();say('!leiste weiter');assert.equal(R(),1);say('!leiste weiter');assert.equal(R(),2);say('!leiste zurueck');assert.equal(R(),1);say('!leiste zurueck');assert.equal(R(),1);
// verdeckte Gegner
setO([{id:H.id,pr:19},{id:A.id,pr:21},{id:B.id,pr:15}]);say('!leiste effekt');await wait(700);
assert(gmo().some(o=>(o.a.points||o.a.path||'').length>400),'Marker nur SL');assert.equal(gmo().length,1);assert.equal(ringO().length,1);assert.equal(cx(ringO()[0]),A.a.left);assert(!M().includes('images/4/')&&!VS().includes('19'),'nichts oeffentlich');const ids=gmo().map(o=>o.id).join();await wait(1100);assert.equal(gmo().map(o=>o.id).join(),ids,'kein Flackern');
H.a.layer='objects';await wait(1700);assert.equal(gmo().length,0);assert(VS().includes('19'));assert.equal(ringO().length,1);
const p2=mk('page',{width:25,height:25});H.a._pageid=p2.id;await wait(1700);assert(!VS().includes('19'),'andere Seite');assert(VS(1).includes('19'));H.a._pageid=page.id;H.a.layer='gmlayer';
setO([{id:H.id,pr:19}]);await wait(1100);assert(gmo().length===1&&!made().length);
const g=mk('player',{_online:true,_displayname:'SL'}),q=mk('player',{_online:true,_displayname:'Spieler'});const old=c.playerIsGM;c.playerIsGM=p=>p==='gm'||p===g.id;
const dec=m=>JSON.parse(decodeURIComponent(m.match(/INILEISTE1:([0-9a-f]+):/)[1].match(/../g).map(h=>String.fromCharCode(parseInt(h,16))).join('')));
setO([{id:H.id,pr:19},{id:A.id,pr:21}]);say('!leiste verbinden',g.id);say('!leiste verbinden',q.id);const dg=dec(chat.filter(m=>m.startsWith('/w "SL" INI')).at(-1)),dq=dec(chat.filter(m=>m.startsWith('/w "Spieler" INI')).at(-1));
assert.equal(dg.list.length,2);assert(dg.list.find(m=>m.hidden).active&&dg.round>=1);assert.equal(dq.list.length,1);assert(dq.list[0].active);assert(!JSON.stringify(dq).includes(H.id)&&!JSON.stringify(dq).includes('hidden')&&!JSON.stringify(dq).includes('images/4/'));

c.playerIsGM=old;delete c.state.IniLeiste.clients[g.id];delete c.state.IniLeiste.clients[q.id];delete objs[g.id];delete objs[q.id];say('!leiste effekt');}
{const S0=()=>c.state.IniLeiste,ev2=()=>ev['change:campaign:turnorder'].forEach(f=>f()),sel=(...t)=>t.map(x=>({_type:'graphic',_id:x.id}));const O=()=>JSON.parse(camp.a.turnorder||'[]'),V=()=>O().map(e=>e.pr).join();
const old=c.playerIsGM;const G=mk('player',{_online:true,_displayname:'SL'}),P=mk('player',{_online:true,_displayname:'Pia'}),Q=mk('player',{_online:true,_displayname:'Quin'});c.playerIsGM=p=>p==='gm'||p===G.id;
const to=n=>chat.filter(m=>m.startsWith('/w "'+n+'"')&&!m.includes('INILEISTE1'));const pub=()=>chat.filter(m=>!m.startsWith('/w'));
const ch=(o,ctl)=>mk('character',{controlledby:ctl,avatar:'',...o}),at=(k,n,v)=>mk('attribute',{_characterid:k.id,name:n,current:v});
const hero14=ch({},P.id),hero24=ch({beacon:{initiative_bonus:4}},Q.id),ork14=ch({},''),wolf24=ch({beacon:{}},'');at(hero14,'initiative_bonus','2.14');at(hero14,'initiative_style','{@{d20},@{d20}}kh1');at(ork14,'initiative_bonus','-1');
const tk=(n,k,x)=>{const t=T(n,lib(6));Object.assign(t.a,{represents:k.id,controlledby:'',left:x,bar3_value:20,bar3_max:30});return t;};
const h1=tk('Haku',hero14,300),h2=tk('Kaly',hero24,500),o1=tk('Ork',ork14,800),o2=tk('Ork',ork14,900),w=tk('Wolf',wolf24,1000);setO([]);ev2();
// Aufruf durch den SL: gleiche Gegner teilen sich den Wurf, Spieler werden gefragt
dice.push(10);say('!leiste aufruf','gm',sel(o1,o2,w));await wait(30);assert.equal(V(),'9,9');assert(/Bonus eingeben/.test(chat.filter(m=>/Wolf/.test(m)).at(-1)),'fehlender Bonus wird erfragt');assert.equal(to('Pia').length,1);assert(/Initiative/.test(to('Pia')[0]));
assert(!pub().some(m=>/Ork/.test(m)),'Gegnerwurf nur SL');
dice.push(12);say('!leiste initbonus '+w.id+' 3 normal','gm');await wait(30);assert.equal(O().find(e=>e.id===w.id).pr,15);assert.equal(S0().inits[wolf24.id],3);
dice.push(5,17);say('!leiste initiative normal',P.id);await wait(30);assert.equal(O().find(e=>e.id===h1.id).pr,19,'2014, Vorteil aus dem Bogen');assert(/Haku.*19/.test(pub().at(-1)));
dice.push(16,3);say('!leiste initiative nachteil',Q.id);await wait(30);assert.equal(O().find(e=>e.id===h2.id).pr,7,'2024');
say('!leiste initiative normal',P.id);await wait(30);assert.equal(O().length,5);assert(/schon in der Leiste/.test(to('Pia').at(-1)));say('!leiste initiative normal '+o1.id,P.id);await wait(30);assert.equal(O().find(e=>e.id===o1.id).pr,9,'fremdes Token gesperrt');
say('!leiste start');assert.equal(V(),'19,15,9,9,7');assert.equal(S0().call,false);
// Heiltraenke
dice.push(3,4);say('!leiste trank klein',P.id);assert.equal(h1.a.bar3_value,29);assert(/3 \+ 4 \+ 2 = <b>9 TP/.test(pub().at(-1)));say('!leiste trank gross',P.id);assert.equal(h1.a.bar3_value,30);const np=pub().length;say('!leiste trank gross',P.id);assert.equal(pub().length,np);assert(/volle TP/.test(to('Pia').at(-1)));
say('!leiste trank klein '+h2.id,P.id);assert.equal(h2.a.bar3_value,20,'kein fremder Trank');say('!leiste trank vorzueglich '+o1.id,G.id);assert.equal(o1.a.bar3_value,30);assert.equal(pub().length,np,'Gegnertrank nur SL');say('!leiste trank',P.id);assert(/ueberlegen/.test(to('Pia').at(-1)));
const h3=tk('Tier',hero14,350);say('!leiste trank klein',P.id);assert(/Für welche Figur/.test(to('Pia').at(-1)));delete objs[h3.id];
// Schaden und Konzentration
S0().fxSee={};at(hero14,'npc','0');at(hero24,'appState','sheet');
say('!leiste zustandfuer '+h1.id+' 0 Konzentration','gm');ev2();say('!leiste schaden '+h1.id+' 7','gm');assert.equal(h1.a.bar3_value,23);assert(/SG 10/.test(to('Pia').at(-1)));h1.a.bar3_value=0;h1.a.bar3_value=23-0;h1.a.bar3_value=1;await wait(1100);assert(/22 Schaden.*SG 11/.test(to('Pia').at(-1)));
{const n=to('Pia').length;say('!leiste heilen '+h1.id+' 99','gm');assert.equal(h1.a.bar3_value,30);assert.equal(to('Pia').length,n);}say('!leiste schaden '+h1.id+' 99','gm');assert.equal(h1.a.bar3_value,0);assert(to('Pia').some(m=>/endet/.test(m)));assert(!S0().effects[h1.id]);
say('!leiste schaden '+h2.id+' 5',P.id);assert.equal(h2.a.bar3_value,20,'Spieler darf keinen Schaden machen');
{const n=to('Pia').length;say('!leiste zustandfuer '+w.id+' 0 Konzentration','gm');ev2();say('!leiste schaden '+w.id+' 12','gm');assert(/Wolf.*SG 10/.test(chat.at(-1)));assert(chat.at(-1).startsWith('/w gm'));assert.equal(to('Pia').length,n);}
// Gegnerinfo
const dec=m=>JSON.parse(decodeURIComponent(m.match(/INILEISTE1:([0-9a-f]+):/)[1].match(/../g).map(h=>String.fromCharCode(parseInt(h,16))).join('')));const inb=n=>dec(chat.filter(m=>m.startsWith('/w "'+n+'" INI')).at(-1));
P.a.color='#12ab34';S0().foeSecret=true;S0().fxSee={};say('!leiste verbinden',G.id);say('!leiste verbinden',P.id);assert.equal(inb('Pia').color,'#12ab34');assert.equal(inb('SL').color,undefined);P.a.color='#ff00aa';await wait(1100);assert.equal(inb('Pia').color,'#ff00aa');{const g=inb('SL'),q=inb('Pia');const gw=g.list.find(m=>m.id===w.id);assert.equal(gw.fx[0].n,'Konzentration');assert.equal(gw.who[0].h,'8/30');assert(g.list.some(m=>m.who.length===2));assert(q.list.every(m=>!m.who&&!m.id));assert(!JSON.stringify(q).includes('Konzentration')&&!JSON.stringify(q).includes('8/30'));assert(q.list.filter(m=>m.side==='foe').every(m=>m.hurt===0));assert.equal(q.list.find(m=>m.side==='ally').hurt,3);
const n=chat.filter(m=>m.startsWith('/w "Pia" INI')).length;say('!leiste schaden '+w.id+' 1','gm');assert.equal(chat.filter(m=>m.startsWith('/w "Pia" INI')).length,n,'Spieler merkt nichts');assert.equal(inb('SL').list.find(m=>m.id===w.id).who[0].h,'7/30');}
{const sp=()=>chat.filter(m=>m.includes('INISPUR1'));say('!leiste spur '+page.id+' n0,100,200;40,110,-5;',P.id);assert.equal(sp().length,1);assert(sp()[0].startsWith('/w "SL" INISPUR1:'));assert(sp()[0].includes(':ff00aa:'));say('!leiste spur '+page.id+' 0,1,2;',P.id);assert.equal(sp().length,1,'Bremse');await wait(120);for(const bad of ['<b>;','0,1;','[x](y)','0,1,2;'.repeat(30)]){say('!leiste spur '+page.id+' '+bad,P.id);await wait(5);}assert.equal(sp().length,1);}
{const sp=()=>chat.filter(m=>m.includes('INIPING1'));const k=pings.length;say('!leiste ping '+page.id+' 100,200',P.id);assert.equal(sp().length,1);assert(sp()[0].startsWith('/w "SL" INIPING1:'));assert(sp()[0].includes(':ff00aa:'+page.id+':100,200:'),sp()[0]);
assert(pings.slice(k).every(q=>!q[5].includes(P.id)&&!q[5].includes(G.id)));say('!leiste ping '+page.id+' 1,2',P.id);assert.equal(sp().length,1,'Bremse');await wait(320);for(const b of ['x','1,2,3','<b>'])say('!leiste ping '+page.id+' '+b,P.id);say('!leiste ping -fremd 1,2',P.id);assert.equal(sp().length,1);
const n=pings.length;say('!leiste pingersatz '+P.id.replace(/\W/g,'').slice(-8),G.id);assert.equal(pings.length,n+1);assert.equal(JSON.stringify(pings[n]),JSON.stringify([100,200,page.id,P.id,false,[G.id]]));say('!leiste pingersatz quatsch',G.id);assert.equal(pings.length,n+1);
delete S0().clients[G.id];say('!leiste ping '+page.id+' 5,6',P.id);assert.equal(sp().length,1);assert(pings[pings.length-1][5].includes(G.id)&&!pings[pings.length-1][5].includes(P.id)&&pings[pings.length-1][3]===P.id);S0().clients[G.id]=true;}
{const keep=camp.a.turnorder,S1=S0(),R=()=>S1.round;const hp=(t,v)=>{t.a.bar3_value=v};const fs0=S1.foeSecret;S1.foeSecret=true;S1.effects={};S1.acts={};
[h1,h2,o1,o2,w].forEach(t=>hp(t,30));setO([{id:h1.id,pr:20},{id:o1.id,pr:15},{id:h2.id,pr:10},{id:w.id,pr:5}]);ev2();say('!leiste start');
at(hero14,'constitution_save_bonus','3');at(hero14,'dexterity_save_bonus','1');hero24.a.beacon.dexterity_save_bonus=5;at(ork14,'npc','1');at(ork14,'npc_dex_save','');at(ork14,'dexterity_mod','-1');at(ork14,'dexterity_save_bonus','9');
console.log("neu start");// Konzentration: Knopf, Wurf, Verlust
S1.clients[P.id]=true;S1.clients[G.id]=true;say('!leiste zustandfuer '+h1.id+' 0 Konzentration');ev2();say('!leiste schaden '+h1.id+' 24');let k=inb('Pia').ask;assert.equal(k.length,1);assert.equal(k[0].dc,12);assert.equal(inb('SL').ask,undefined,'Spieler ist da, SL wird nicht gefragt');
say('!leiste konz '+k[0].i+' normal',Q.id);await wait(20);assert.equal(inb('Pia').ask.length,1,'fremder Wurf gesperrt');
dice.push(9);say('!leiste konz '+k[0].i+' normal',P.id);say('!leiste konz '+k[0].i+' normal',P.id);await wait(20);assert(/hält.*9 \+ 3 = <b>12<\/b> gegen SG 12/.test(pub().at(-1)),pub().at(-1));assert.equal(inb('Pia').ask,undefined);assert(S1.effects[h1.id]);
say('!leiste schaden '+h1.id+' 2');k=inb('Pia').ask;dice.push(2,15);say('!leiste konz '+k[0].i+' nachteil',P.id);await wait(20);assert(/verliert/.test(pub().at(-1)));assert(!S1.effects[h1.id]);
say('!leiste zustandfuer '+w.id+' 0 Konzentration');ev2();{const n=pub().length;say('!leiste schaden '+w.id+' 4');k=inb('SL').ask;assert.equal(k.length,1);assert.equal(inb('Pia').ask,undefined);say('!leiste konz '+k[0].i+' geschafft',P.id);assert.equal(inb('SL').ask.length,1);say('!leiste konz '+k[0].i+' verloren');await wait(20);assert(!S1.effects[w.id]);assert.equal(pub().length,n);}
// Todesrettung: h1 ist am Zug, faellt um, wuerfelt erst im naechsten Zug
hp(h1,5);ev2();say('!leiste schaden '+h1.id+' 9');assert(/bei 0 TP/.test(pub().at(-1)));assert.equal(inb('Pia').ask,undefined);assert.equal(JSON.stringify(inb('Pia').list.find(m=>m.ds).ds),'{"s":0,"f":0}');say('!leiste tod '+h1.id+' wurf',P.id);assert.equal(S1.ds[h1.id].s+S1.ds[h1.id].f,0);
const runde=()=>{for(let i=0;i<4;i++){say('!leiste weiter');ev2();}};runde();k=inb('Pia').ask;assert.equal(k[0].k,'tod');dice.push(10);say('!leiste tod '+h1.id+' wurf',P.id);assert.equal(S1.ds[h1.id].s,1);assert.equal(inb('Pia').ask,undefined);say('!leiste tod '+h1.id+' wurf',P.id);assert.equal(S1.ds[h1.id].s,1,'nur einmal pro Zug');
say('!leiste schaden '+h1.id+' 3');assert.equal(S1.ds[h1.id].f,1);runde();dice.push(1);say('!leiste tod '+h1.id+' wurf',P.id);assert.equal(S1.ds[h1.id].x,'tot');assert(/tot/.test(pub().at(-1)));runde();assert.equal(inb('Pia').ask,undefined);
say('!leiste tod '+h1.id+' f1',P.id);assert.equal(S1.ds[h1.id].f,3);say('!leiste tod '+h1.id+' f1');assert.equal(S1.ds[h1.id].x,'');dice.push(20);say('!leiste tod '+h1.id+' wurf',P.id);assert.equal(h1.a.bar3_value,1);assert(!S1.ds[h1.id]);
hp(h1,0);ev2();say('!leiste schaden '+h1.id+' 30');assert.equal(S1.ds[h1.id].x,'tot','massiver Schaden');hp(h1,30);ev2();assert(!S1.ds[h1.id],'geheilt');hp(o1,0);ev2();assert(!S1.ds[o1.id]);hp(o1,30);ev2();
// ohne Browser-Skript: Knopf im Chat
delete S1.clients[Q.id];hp(h2,0);ev2();{const n=to('Quin').length;say('!leiste weiter');ev2();say('!leiste weiter');ev2();ev2();assert.equal(to('Quin').slice(n).filter(m=>/tod .* wurf/.test(m)).length,1);}hp(h2,30);say('!leiste zurueck');ev2();say('!leiste zurueck');ev2();
// Aktionen
assert.equal(inb('Pia').acts.i,h1.id);assert.equal(inb('Pia').acts.on,true);say('!leiste akt '+h1.id+' a',P.id);say('!leiste akt '+h1.id+' r',P.id);assert.equal(inb('Pia').acts.u,'ar');assert.equal(inb('SL').acts.u,'ar');say('!leiste akt '+h2.id+' a',P.id);assert(!S1.acts[h2.id]);
say('!leiste weiter');ev2();assert.equal(inb('Pia').acts.on,false);assert.equal(inb('Pia').acts.u,'ar','bis zum eigenen Zug');assert.equal(inb('SL').acts.i,o1.id);{const n=chat.filter(m=>m.startsWith('/w "Pia" INI')).length;say('!leiste akt '+o1.id+' a');assert.equal(chat.filter(m=>m.startsWith('/w "Pia" INI')).length,n,'Gegneraktion bleibt unbemerkt');assert.equal(inb('SL').acts.u,'a');}
for(let i=0;i<3;i++){say('!leiste weiter');ev2();}assert(!S1.acts[h1.id],'frei');say('!leiste zurueck');ev2();assert.equal(S1.acts[h1.id],'ar','Zurueck stellt wieder her');say('!leiste weiter');ev2();
// Flaechenschaden: 2014-Held +1, 2024-Held +5, Ork -1 (NSC-Bogen), Wolf ohne Bogenwert
[h1,h2,o1,w].forEach(t=>hp(t,30));ev2();S1.effects={[h1.id]:[{n:'Konzentration',l:0}]};ev2();dice.push(10,11, 13,10,16,20);{const n=pub().length;say('!leiste flaeche 2W12+1 dex 15 halb','gm',sel(h1,h2,o1,w));await wait(60);
assert.equal([h1,h2,o1,w].map(t=>t.a.bar3_value).join(),'8,19,19,19','22 voll / 11 halb');assert.equal(pub().length,n);assert(/14.*misslungen.*22 Schaden/.test(to('Pia').filter(m=>/Rettungswurf GES/.test(m)).at(-1)));assert(/Bonus nicht/.test(chat.filter(m=>/Flächenschaden/.test(m)).at(-1)));}
const no=Number(/flaechefix (\d+)/.exec(chat.filter(m=>/Flächenschaden/.test(m)).at(-1))[1]);assert.equal(inb('Pia').ask[0].dc,11);say('!leiste flaechefix '+no+' 0 0.5');assert.equal(h1.a.bar3_value,19);assert.equal(inb('Pia').ask.length,1);assert.equal(inb('Pia').ask[0].dc,10);
say('!leiste flaechefix '+no+' 2 2');assert.equal(o1.a.bar3_value,0);say('!leiste flaechefix '+no+' alle 0');assert.equal([h1,h2,o1,w].map(t=>t.a.bar3_value).join(),'30,30,30,30');assert.equal(inb('Pia').ask,undefined);assert(S1.effects[h1.id]);
{const n=chat.length;for(const x of ['abc dex 15 halb','8W6 dex 99 halb','0W6 dex 15 halb','8W0 dex 15 halb','999W6 dex 15'])say('!leiste flaeche '+x,'gm',sel(h1));say('!leiste flaeche 28 kein 0','x',sel(h1));await wait(20);assert.equal(h1.a.bar3_value,30);assert.equal(chat.length,n+5);}
say('!leiste flaeche 28 kein 0','gm',sel(h2));await wait(20);assert.equal(h2.a.bar3_value,2);hp(h2,20);
// Sicherheit: Schluessel, Namensgleichheit, Standardwerte
{S1.keys[G.id]='gggggggggggggggg';const nm=G.a._displayname,pn=P.a._displayname;say('!leiste verbinden neu abcdefgh1234',P.id);const k=S1.keys[P.id];assert(/^[a-z0-9]{16}$/.test(k));assert(chat.some(m=>m==='/w "Pia" INIKEY1:abcdefgh1234:'+k+':'));assert(chat.filter(m=>m.startsWith('/w "Pia" INILEISTE1')).at(-1).endsWith(':K'+k+':'));
const n=chat.length;say('!leiste verbinden still <b>x',P.id);assert(!chat.slice(n).some(m=>m.includes('INIKEY1')));P.a._displayname='s"L ';say('!leiste verbinden',G.id);assert(chat.filter(m=>m.includes(S1.keys[G.id])).at(-1).startsWith('/w gm INILEISTE1'));P.a._displayname=pn;say('!leiste verbinden',G.id);assert(chat.filter(m=>m.includes(S1.keys[G.id])).at(-1).startsWith('/w "SL" '));assert.notEqual(S1.keys[G.id],k);G.a._displayname=nm;}
console.log("bis Beute");
{let q=0;const put=(o,pid)=>{q++;ev['chat:message'].forEach(f=>f({type:'api',content:`!leiste j teil b${q} 1 1 ${encodeURIComponent(JSON.stringify({loot:o})).replace(/[!'()*~]/g,x=>'%'+x.charCodeAt(0).toString(16).toUpperCase())}`,playerid:pid}));};hero14.a.name='Haku';
const box=n=>JSON.parse(decodeURIComponent(chat.filter(m=>m.startsWith('/w "'+n+'" INIJRN1')&&m.includes('%22loot%22')).at(-1).match(/INIJRN1:\d+:1:1:([\w%.-]+):/)[1])).loot;say('!leiste j lade',P.id);say('!leiste j lade',G.id);assert(box('Pia').names.includes('Haku'));
put({op:'geld',c:{gm:101,sm:7}},G.id);put({op:'geld',c:{gm:-500}},P.id);assert.equal(S1.loot.coins.gm,101);put({op:'teilen',n:4},P.id);assert.equal(JSON.stringify([S1.loot.coins.gm,S1.loot.coins.sm]),'[1,3]');assert(/25 GM, 1 SM/.test(pub().at(-1)));
const rev=inb('Pia').jrev;put({op:'neu',n:'Klinge <b>x</b>',c:1,v:1},G.id);ev2();assert.equal(box('Pia').items.length,0);assert(!JSON.stringify(box('Pia')).includes('Klinge'));assert.equal(inb('Pia').jrev,rev,'Verdecktes meldet sich nicht');assert.equal(box('SL').items.length,1);const id1=box('SL').items[0].i;for(let n=0;n<6;n++){put({op:'gib',i:n,to:'Haku'},P.id);put({op:'zeigen',i:n},P.id);}assert.equal(S1.loot.items[0].to,'');assert(S1.loot.items[0].v);put({op:'zeigen',i:id1},G.id);assert.equal(box('Pia').items.length,1);
put({op:'neu',n:'Heiltrank',c:5},P.id);const h=box('Pia').items[1];put({op:'gib',i:h.i,to:'Haku',c:2},P.id);assert.equal(box('Pia').items.filter(x=>x.n==='Heiltrank').map(x=>x.c+x.to).join(),'3,2Haku');put({op:'gib',i:h.i,to:'Haku',c:1},P.id);assert.equal(box('Pia').items.filter(x=>x.n==='Heiltrank').map(x=>x.c+x.to).join(),'2,3Haku');put({op:'weg',i:h.i},P.id);assert.equal(box('Pia').items.length,2);
await wait(1600);const hb=Object.values(objs).find(o=>o.a._type==='handout'&&o.a.name==='Gruppenbeute');assert(/3 × Heiltrank/.test(hb.a.notes));assert(!hb.a.notes.includes('Klinge <b>'));}
console.log("bis Kalender");
// Hinweis bei fehlendem Browser-Skript
{const D=vm.runInContext('Date',c),real=D.now.bind(D),cl={...S1.clients};let off=0;D.now=()=>real()+off;const on=Object.values(objs).filter(o=>o.a._type==='player'&&o.a._online);on.forEach(p=>S1.clients[p.id]=true);ev2();const h=()=>chat.filter(m=>/Browser-Skript nicht aktiv|läuft das Browser-Skript/.test(m)).length;const h0=h();delete S1.clients[P.id];ev2();assert.equal(h(),h0);off=46000;ev2();ev2();assert.equal(h(),h0+2);assert(chat.at(-1).startsWith('/w gm <b>Pia'));S1.clients[P.id]=true;ev2();off=99000;ev2();assert.equal(h(),h0+2);D.now=real;S1.clients=cl;}
// Einstellungen
{const cfg=()=>{const all=chat.filter(m=>m.startsWith('/w "SL" INIJRN1')).map(m=>/INIJRN1:(\d+):(\d+):(\d+):([\w%.-]+):/.exec(m));const no=all.at(-1)[1];return JSON.parse(decodeURIComponent(all.filter(m=>m[1]===no).map(m=>m[4]).join(''))).cfg;};say('!leiste cfg',G.id);const l=cfg();assert(l.length===18&&l.every(x=>x.v!==undefined&&x.x.length>20&&x.n));const alt=Object.fromEntries(l.map(x=>[x.k,x.v]));
const n=chat.length;say('!leiste cfg',P.id);say('!leiste stelle hurt aus',P.id);say('!leiste einstellungen',P.id);say('!leiste standard ja',P.id);assert.equal(chat.length,n);assert.equal(S1.hurt,alt.hurt);
for(const x of l){const w=x.o===undefined||x.o===null?(x.v?'aus':'an'):Array.isArray(x.o[0])?String(x.o.find(o=>o[0]!==x.v)[0]):x.k==='turnTime'?'90':'2';say(`!leiste stelle ${x.k} ${w} cfg`,G.id);const v=cfg().find(q=>q.k===x.k).v;assert.notDeepEqual(v,x.v,x.k);assert.equal(typeof v,typeof x.v,x.k);say(`!leiste stelle ${x.k} ${typeof x.v==='boolean'?(x.v?'an':'aus'):x.v} cfg`,G.id);assert.equal(S1[x.k],x.v,x.k);}
for(const w of ['turnTime 3','turnTime 9999','markerSize 9','hpBar 4','layer walls','hurt vielleicht','journal an','__proto__ an','clients an']){const b=JSON.stringify(alt);say('!leiste stelle '+w);assert.equal(JSON.stringify(Object.fromEntries(l.map(x=>[x.k,S1[x.k]]))),b,w);assert(typeof S1.journal==='object');}
{const keepS=JSON.stringify([S1.journal,S1.loot,S1.cal,S1.markers,S1.gallery,S1.roles,S1.portraits,camp.a.turnorder]);for(const w of ['hurt aus','layer objects','turnTime 90','skip aus','markerSize 3','source avatar','on aus'])say('!leiste stelle '+w);say('!leiste standard');assert.equal(S1.hurt,false);say('!leiste standard ja cfg',G.id);
assert.equal(JSON.stringify([S1.hurt,S1.turnTime,S1.skip,S1.markerSize,S1.source,S1.on,S1.hpBar]),'[true,0,true,1.5,"token",true,3]');assert.equal(S1.layer,release==='jumpgate'?'foreground':'objects');assert.equal(JSON.stringify([S1.journal,S1.loot,S1.cal,S1.markers,S1.gallery,S1.roles,S1.portraits,camp.a.turnorder]),keepS,'Inhalte bleiben');for(const x of l)S1[x.k]=x.v;ev2();}
S1.effects={[h1.id]:[{n:'Konzentration',l:0}]};hp(h1,30);ev2();h1.a.bar1_value=12;h1.a.bar1_max=12;say('!leiste stelle hpBar 1');ev2();assert.equal(inb('Pia').ask,undefined,'Balkenwechsel ist kein Schaden');say('!leiste stelle hpBar 3');ev2();assert.equal(inb('Pia').ask,undefined);S1.effects={};}
assert.equal(inb('Pia').cal,undefined);say('!leiste kal datum 30 1 1491');let kd=inb('Pia').cal;assert.equal(kd.t,'30. Hammer');say('!leiste kal tag 1');assert.equal(inb('Pia').cal.t,'Mittwinter');say('!leiste kal tag 1');assert.equal(inb('Pia').cal.t,'1. Alturiak');say('!leiste kal datum 30 12 1491');say('!leiste kal tag 1');kd=inb('Pia').cal;assert.equal(kd.t+kd.y,'1. Hammer1492');say('!leiste kal datum 0 7 1492');say('!leiste kal tag 1');assert.equal(inb('Pia').cal.t,'Schildtreffen');say('!leiste kal tag 1');assert.equal(inb('Pia').cal.t,'1. Eleasias');
{const a=JSON.stringify(inb('Pia').cal);say('!leiste kal tag 1');say('!leiste kal tag -1');assert.equal(JSON.stringify(inb('Pia').cal),a,'Wetter bleibt');}say('!leiste kal datum 0 1 1491');for(let i=0;i<365;i++)say('!leiste kal tag 1');assert.equal(inb('Pia').cal.t+inb('Pia').cal.y,'Mittwinter1492');
say('!leiste kal reise 50 24 Nachtstein am Fluss');say('!leiste kal reisetag');say('!leiste kal reisetag');kd=inb('Pia').cal.trip;assert.equal(JSON.stringify([kd.to,kd.done,kd.left,kd.days]),'["Nachtstein am Fluss",48,1,2]');say('!leiste kal tag -1');assert.equal(inb('Pia').cal.trip.done,24);say('!leiste kal tag 5',P.id);assert.equal(inb('Pia').cal.trip.done,24);assert(!inb('Pia').cal.hints&&inb('SL').cal.hints);say('!leiste datum',P.id);assert(/Alturiak 1492 TZ/.test(to('Pia').at(-1)),to('Pia').at(-1));say('!leiste kal');say('!leiste kal datum 0 2 1492');assert(/gibt es nicht/.test(chat.at(-1)));for(const x of ['eis','sueden'])say('!leiste kal region '+x);say('!leiste kal aus');assert.equal(inb('Pia').cal,undefined);
S1.effects={};S1.acts={};S1.foeSecret=fs0;delete S1.clients[P.id];delete S1.clients[G.id];S1.loot={n:0,r:0,on:0,coins:{},items:[],log:[]};S1.journal.rev=0;S1.journal.pub=0;delete S1.loot.g;camp.a.turnorder=keep;ev2();say('!leiste verbinden',G.id);say('!leiste verbinden',P.id);}
{const JL=()=>S0().journal.list;const enc=o=>encodeURIComponent(JSON.stringify(o)).replace(/[!'()*~]/g,x=>'%'+x.charCodeAt(0).toString(16).toUpperCase());let no=0;
const put=(o,pid,s2)=>{const d=enc(o).match(/.{1,60}/g);no++;d.forEach((x,i)=>ev['chat:message'].forEach(f=>f({type:'api',content:`!leiste j teil m${no} ${i+1} ${d.length} ${x}`,playerid:pid,selected:s2})));};
const box={},acks={};const pull=n=>{const out=[];for(const m of chat){const q=m.match(new RegExp('^/w "'+n+'" INIJRN1:(\\d+):(\\d+):(\\d+):([^:]*):'));if(!q||m.seen)continue;const key=n+q[1];(box[key]=box[key]||[])[q[2]-1]=q[4];if(box[key].filter(Boolean).length==q[3]&&!box[key].done){box[key].done=1;const o=JSON.parse(decodeURIComponent(box[key].join('')));if(o.ok||o.no)(acks[n]=acks[n]||[]).push(o);else out.push(o);}}return out;};
S0().clients[Q.id]=true;await wait(2100);say('!leiste j lade',G.id);say('!leiste j lade',P.id);say('!leiste j lade',Q.id);pull('SL');pull('Pia');pull('Quin');
put({k:'gr',h:'Der Wirt',x:"Er *lügt*! **Beweis**: {rot|Blut} [Link](https://a.de/x)\n- eins\n- (zwei) <script>x</script>",d:'2026-12-30'},P.id);assert.equal(JL().length,1);let e=JL()[0];assert.equal(e.a,'Pia');assert.equal(e.m,'');assert.equal(e.d,'2026-12-30');
put({k:'sl',x:'Geheimer Plan',d:'2026-12-31',page:page.id},G.id);assert.equal(JL()[1].k,'sl');assert.equal(JL()[1].d,'2026-12-30','nach Mitternacht gleiche Sitzung');put({k:'sl',x:'Schummel',d:'2026-12-30'},P.id);assert.equal(JL()[2].k,'gr','Spieler kommt nicht ins SL-Journal');
{const a=pull('Pia'),b=pull('SL');assert(!JSON.stringify(a).includes('Geheimer'));assert(JSON.stringify(b).includes('Geheimer')&&JSON.stringify(b).includes('Wirt'));}
{const n=chat.length;say('!leiste j lade',Q.id);assert.equal(chat.length,n,'Abruf gebremst');}await wait(2100);say('!leiste j lade',Q.id);const full=pull('Quin').at(-1);assert.equal(full.all,1);assert.equal(full.set.length,2);assert.equal(full.set[0].own,false);
await wait(1600);const H_=n=>Object.values(objs).find(o=>o.a._type==='handout'&&o.a.name===n);const g=H_('Kampagnen-Journal'),sl=H_('SL-Journal');assert.equal(g.a.inplayerjournals,'all');assert.equal(sl.a.inplayerjournals,'');assert(/<b>Beweis<\/b>/.test(g.a.notes)&&/<li>eins/.test(g.a.notes)&&/href="https:\/\/a\.de\/x"/.test(g.a.notes)&&!/<script/.test(g.a.notes));assert(!g.a.notes.includes('Geheimer')&&!sl.a.notes&&sl.a.gmnotes.includes('Geheimer'));
// Sperre
say('!leiste j sperre 1',Q.id);assert(pull('Quin').some(x=>x.edit===1));assert.equal(pull('Pia').at(-1).set[0].lock,'Quin');say('!leiste j sperre 1',P.id);assert(pull('Pia').some(x=>x.busy===1));put({i:1,h:'X',x:'ueberschrieben'},P.id);assert.equal(JL()[0].h,'Der Wirt');put({i:1,h:'Der Wirt',x:'Neu von Quin'},Q.id);assert.equal(JL()[0].b,'Quin');assert.equal(pull('Pia').at(-1).set[0].lock,undefined);
assert.equal(JL()[1].o,undefined);assert.equal(JL().map(x=>x.o||'-').join(),'1,-,2','Spielernummern ohne Luecke');for(const n of [3,4,99]){put({i:n,h:'',x:'gehackt'},P.id);say('!leiste j weg '+n,P.id);}assert.equal(JL()[1].x,'Geheimer Plan');assert.equal(JL().length,3);assert(!JSON.stringify(JL()).includes('gehackt'));
// Quest und Teilen
put({k:'gr',h:'Riesen finden',x:'Los',d:'2026-12-30',q:'offen',from:2},G.id);{const q=JL().at(-1);assert.equal(q.q,'offen');assert(q.gm&&JL()[1].s);const a=pull('Pia');assert(a.some(x=>x.set[0].h==='Riesen finden'&&x.set[0].gm));assert(!JSON.stringify(a).includes('Geheimer')&&!a.some(x=>x.set&&x.set[0].k==='sl'));say('!leiste j quest '+q.o+' erledigt',P.id);assert.equal(q.q,'erledigt');assert.equal(JL()[1].q,'');say('!leiste j weg '+q.o,P.id);assert(JL().includes(q),'Spieler loescht keine SL-Infos');put({i:q.o,h:'Quatsch',x:'y'},P.id);assert.equal(q.h,'Riesen finden');await wait(1700);const html=H_('Kampagnen-Journal').a.notes;assert(/<h2>Quests<\/h2><h3>Riesen finden<\/h3><p><em>Quest, erledigt. Von der Spielleitung/.test(html),html);}
// Markierungen
const pins=()=>Object.values(objs).filter(o=>o.a._type==='pin');say(`!leiste j pin 1 ${page.id} 700 99999`,P.id);assert.equal(pins().length,1);let pn=pins()[0].a;assert.equal(pn.visibleTo,'all');assert.equal(pn.y,1750);assert.equal(pn.link,g.id);assert.equal(pn.bgColor,'#ff00aa');assert.equal(pn.title,'Der Wirt');put({i:1,h:'Der Wirt lebt',x:'Text'},P.id);assert.equal(pins()[0].a.title,'Der Wirt lebt');
put({k:'sl',x:'Falle',d:'2026-12-30',pin:{page:page.id,x:10,y:20}},G.id);assert.equal(pins().length,2);assert.equal(pins()[1].a.visibleTo,'');put({k:'gr',x:'Hier',d:'2026-12-30',pin:'token'},P.id,sel(h1));assert.equal(pins()[2].a.x,h1.a.left);put({k:'gr',x:'ohne',d:'2026-12-30',pin:'token'},P.id);assert(/ohne Markierung/.test(to('Pia').filter(m=>!m.includes('INI')).at(-1)));
say('!leiste j zeige 1',P.id);assert.equal(pings.at(-1)[5],P.id);say('!leiste spielerpins','gm');put({k:'gr',x:'nein',d:'2026-12-30',pin:{page:page.id,x:1,y:1}},P.id);assert.equal(pins().length,3);say('!leiste spielerpins','gm');
say('!leiste j weg 1',Q.id);assert(JL().some(x=>x.i===1));say('!leiste j weg 1',P.id);assert(!JL().some(x=>x.i===1));assert.equal(pins().length,2);assert.equal(pull('Quin').filter(x=>x.del===1).length,1);
say('!interface notiz Schnell gemerkt',P.id);assert.equal(JL().at(-1).x,'Schnell gemerkt');assert(inb('Pia').jrev>0&&inb('Pia').jrev<=inb('SL').jrev);await wait(1700);
Object.values(objs).filter(o=>['pin','handout'].includes(o.a._type)).forEach(o=>delete objs[o.id]);S0().journal={n:0,rev:0,on:0,pub:0,list:[],books:{}};delete S0().clients[Q.id];}
// verdeckter Zug bleibt unbemerkt
w.a.layer='gmlayer';ev2();say('!leiste timer 60');say('!leiste start');assert.equal(O()[0].id,h1.id);{const n=chat.filter(m=>m.startsWith('/w "Pia"')).length,p0=pings.length;S0().camera=true;say('!leiste weiter');assert.equal(O()[0].id,w.id);const later=chat.filter(m=>m.startsWith('/w "Pia"')).slice(n).filter(m=>m.includes('INI')).map(dec);assert(later.every(d=>d.list.find(m=>m.active).side==='ally'&&d.time.left<=60000));assert.equal(pings.length,p0);S0().camera=false;}say('!leiste timer 0');
// zeigen, Knoepfe, leeren, immer
say('!leiste zeige '+w.id,G.id);assert.equal(pings.at(-1)[5],G.id);
for(const m of ['','verwalten','markermenue','extras','liste','einstellungen','einstellungen Anzeige','einstellungen kampf','einstellungen Spieler','einstellungen Marker']){say('!leiste '+m);const t=chat.at(-1);for(const x of t.matchAll(/\]\((!leiste[^)]*)\)/g))assert.equal((x[1].match(/\{/g)||[]).length,(x[1].match(/\}/g)||[]).length,m+': '+x[1]);assert(!/undefined|null/.test(t),m);}
say('!leiste leeren nein');assert(O().length);say('!leiste leeren ja');assert.equal(O().length,0);assert.equal(made().filter(o=>!o.a.name).length,0);assert.deepEqual(inb('Pia').list,[]);S0().foeSecret=false;S0().fxSee=new Proxy({},{get:()=>true});
c.playerIsGM=old;S0().clients={};Object.values(objs).filter(o=>o.a._type==='macro').concat(G,P,Q,h1,h2,o1,o2,w,hero14,hero24,ork14,wolf24).forEach(o=>delete objs[o.id]);Object.values(objs).filter(o=>o.a._type==='attribute').forEach(o=>delete objs[o.id]);S0().effects={};ev2();await wait(1100);}
{const S0=()=>c.state.IniLeiste,ev2=()=>ev['change:campaign:turnorder'].forEach(f=>f()),sel=(...t)=>t.map(x=>({_type:'graphic',_id:x.id}));
const F=T('Ork',lib(5));F.a.controlledby='';F.a.left=1000;setO([{id:A.id,pr:21},{id:F.id,pr:15}]);ev2();if(!S0().effect)say('!leiste effekt');const eff=S0().effect;
const mkr=()=>made().filter(o=>!o.a.name&&(/images\/(90|91|92)\//.test(o.a.imgsrc||'')||(o.a.points||o.a.path||'').length>400));const n=()=>{assert.equal(mkr().length,1,'genau ein Marker');return (mkr()[0].a.imgsrc||'').match(/images\/(\d+)/)?.[1]||mkr()[0].a.stroke;};
assert.equal(n(),'#a8dcff');say('!leiste weiter');assert.equal(n(),'#ff2a2a');
const bl=T('b','https://files.d20.io/images/90/a/max.webm?1'),ro=T('r','https://files.d20.io/images/91/a/max.png?1'),al=T('al','https://files.d20.io/images/92/a/max.png?1');
say('!leiste marker spieler','gm',sel(bl));assert.equal(n(),'#ff2a2a');say('!leiste marker npc','gm',sel(ro));assert.equal(n(),'91');assert.equal(mkr()[0].a.left,1000);
for(let i=0;i<3;i++){say('!leiste weiter');assert.equal(n(),'90');assert.equal(mkr()[0].a.left,A.a.left);say('!leiste weiter');assert.equal(n(),'91');}say('!leiste zurueck');assert.equal(n(),'90');
{const o=JSON.parse(camp.a.turnorder);o.push(o.shift());setO(o);ev2();assert.equal(n(),'91','Roll20-Pfeil');}
say('!leiste marker npc 1.34','gm',sel(ro));assert(Math.abs(mkr()[0].a.width-70*1.5*1.34)<.01,'Lichtmarker groesser');say('!leiste weiter');assert.equal(mkr()[0].a.width,105);say('!leiste weiter');assert(mkr()[0].a.width>140);say('!leiste marker npc 1','gm',sel(ro));assert.equal(mkr()[0].a.width,105);
say('!leiste rolle spieler','gm',sel(F));assert.equal(n(),'90');say('!leiste rolle auto','gm',sel(F));assert.equal(n(),'91');
F.a.controlledby='p1';await wait(1100);assert.equal(n(),'90','Wechsel zu Spieler');F.a.controlledby='';await wait(1100);assert.equal(n(),'91');
const ch=mk('character',{controlledby:'p1',avatar:''}),at=mk('attribute',{_characterid:ch.id,name:'npc',current:'1'});F.a.represents=ch.id;await wait(1100);assert.equal(n(),'91','NPC-Bogen trotz Spielersteuerung');at.a.current='0';ev['change:attribute:current'].forEach(f=>f(at));await wait(1200);assert.equal(n(),'90');F.a.represents='';await wait(1100);
say('!leiste marker speichern 1.34','gm',sel(al));assert.equal(S0().factors[Object.keys(S0().factors).find(k=>k.includes('/92/'))],1.34);assert.equal(n(),'91','Speichern aendert Rollen nicht');const no=S0().gallery.findIndex(x=>/\/92\//.test(x.src))+1;say('!leiste marker '+no+' spieler');say('!leiste weiter');assert.equal(n(),'92');say('!leiste marker '+no+' alle');say('!leiste weiter');assert.equal(n(),'92');say('!leiste markerliste');assert(/✓|&#10003; Alle/.test(chat.at(-1)));say('!leiste marker aus');
if(eff)say('!leiste effekt');[F,bl,ro,al,ch,at].forEach(o=>delete objs[o.id]);setO([]);ev2();}
{const S0=()=>c.state.IniLeiste,ev2=()=>ev['change:campaign:turnorder'].forEach(f=>f()),sel=(...t)=>t.map(x=>({_type:'graphic',_id:x.id}));
const O=()=>JSON.parse(camp.a.turnorder),top=()=>O()[0].id,fx=t=>(S0().effects[t.id]||[]).map(f=>f.n+f.l).join();
const W=[1,2,3].map(i=>T('Horde',lib(9)));W.forEach(w=>Object.assign(w.a,{bar3_value:11,bar3_max:11}));Object.assign(A.a,{bar3_value:0,bar3_max:30});
const P=mk('player',{_online:true,_displayname:'Pia'});C.a.controlledby=P.id;const told=()=>chat.filter(m=>m.startsWith('/w "Pia" <b>Cora')).length;
setO([]);ev2();setO([{id:A.id,pr:21},{id:W[0].id,pr:15},{id:W[1].id,pr:15},{id:W[2].id,pr:15},{id:C.id,pr:9}]);ev2();say('!leiste start');
// Zustaende
say('!leiste zustand Vergiftet 2','gm',sel(A,W[0]));say('!leiste zustand Auf der Flucht 0','gm',sel(A));say('!leiste zustand Blind 1','spieler',sel(A));assert.equal(fx(A),'Vergiftet2,Auf der Flucht0');
say('!leiste weiter');assert.equal(fx(A),'Vergiftet1,Auf der Flucht0');assert.equal(fx(W[0]),'Vergiftet2');say('!leiste zurueck');assert.equal(fx(A),'Vergiftet2,Auf der Flucht0');
for(let i=0;i<6;i++)say('!leiste weiter');assert.equal(top(),W[0].id);assert.equal(fx(A),'Auf der Flucht0');assert(chat.some(m=>/Anna.*Vergiftet ist vorbei/.test(m)));say('!leiste zurueck');assert.equal(fx(A),'Vergiftet1,Auf der Flucht0');assert.equal(S0().round,2);
// Gruppe
const hd=()=>ML().find(m=>m.raw.includes('images/9/'));assert.equal(ML().filter(m=>m.raw.includes('images/9/')).length,1);assert.equal(hd().count,3);assert.equal(ML().find(m=>m.raw.includes('images/1/')).fx.map(f=>f.n+f.l).join(),'Vergiftet1,Auf der Flucht0');

say('!leiste weiter');say('!leiste weiter');assert.equal(hd().nth+'/'+hd().count,'2/3');
const hi=()=>hd().hurt;assert.equal(hi(),0);W[1].a.bar3_value=5;assert.equal(hi(),1);{const x=ML().find(m=>m.raw.includes('images/1/'));assert(x.hurt===3&&!x.down,'Spielerfigur bei 0 nicht grau');}
// Besiegte: auch mit Roll20-Pfeilen, vorwaerts und rueckwaerts; Spieler mit 0 TP nicht
W[2].a.bar3_value=0;await wait(1100);assert.equal(hd().nth+'/'+hd().count,'2/2');{const n=told();const o=O();o.push(o.shift());setO(o);ev2();assert.equal(top(),C.id);say('!leiste zurueck');assert.equal(top(),W[1].id);assert.equal(told(),n);}
say('!leiste weiter');say('!leiste weiter');assert.equal(top(),A.id,'0 TP Spieler bleibt');assert.equal(S0().round,3);
{const n=told();say('!leiste weiter');say('!leiste weiter');assert.equal(top(),W[1].id);assert.equal(told(),n+1,'Ansage');}
W.forEach(w=>w.a.bar3_value=0);await wait(1100);assert.equal(hd().down,true);say('!leiste weiter');say('!leiste weiter');say('!leiste weiter');assert.equal(top(),C.id);assert.equal(S0().round,4);say('!leiste zurueck');say('!leiste zurueck');assert.equal(S0().round,3);assert.equal(top(),C.id);
setO([{id:W[0].id,pr:3},{id:W[1].id,pr:2}]);ev2();say('!leiste weiter');assert.equal(top(),W[1].id,'alle besiegt: keine Schleife');
say('!leiste besiegte');setO([{id:A.id,pr:21},{id:W[0].id,pr:15}]);ev2();say('!leiste weiter');assert.equal(top(),W[0].id);say('!leiste besiegte');
// Gruppe bearbeiten
W.forEach(w=>w.a.bar3_value=11);setO([{id:A.id,pr:21},...W.map(w=>({id:w.id,pr:15}))]);ev2();const ids=W.map(w=>w.id).join();say('!leiste wert '+ids+' +2');assert.equal(O().map(e=>e.pr).join(),'21,17,17,17');say('!leiste weg '+ids);assert.equal(O().length,1);
// Verstaerkung
setO([{id:A.id,pr:21},{id:C.id,pr:9},{id:H.id,pr:19}]);ev2();say('!leiste start');say('!leiste verstaerkung 1','gm',sel(H));assert(!S0().reinf[H.id]);say('!leiste verstaerkung 2','gm',sel(H,A));assert.equal(Object.keys(S0().reinf).join(),H.id);assert.equal(ML(1).find(m=>m.hidden).reinf,2);
say('!leiste weiter');say('!leiste weiter');assert.equal(H.a.layer,'gmlayer');say('!leiste weiter');assert.equal(S0().round,2);assert.equal(H.a.layer,'objects');assert(/Verstärkung ist da/.test(chat.filter(m=>/Verst/.test(m)).at(-1)));H.a.layer='gmlayer';
// Timer
say('!leiste timer 90');say('!leiste verbinden',P.id);const dec=m=>JSON.parse(decodeURIComponent(m.match(/INILEISTE1:([0-9a-f]+):/)[1].match(/../g).map(h=>String.fromCharCode(parseInt(h,16))).join('')));const inb=()=>dec(chat.filter(m=>m.startsWith('/w "Pia" INI')).at(-1));
S0().turnAt-=100000;S0().turnAtPub-=100000;Object.values(S0().pages).forEach(x=>{x.at-=100000});say('!leiste verbinden',P.id);assert.equal(inb().time.left,0);say('!leiste start');say('!leiste zustand Blind 2','gm',sel(H));let d=inb();assert(d.time.left<=90000&&d.wounds===true);assert(!JSON.stringify(d).includes('Blind')&&!JSON.stringify(d).includes(H.id)&&!JSON.stringify(d).includes('Geheim')&&!JSON.stringify(d).includes('kind'));assert.equal(d.you,'next','verdeckter Gegner wird uebergangen');
say('!leiste weiter');say('!leiste weiter');assert.equal(inb().you,'now');
say('!leiste timer 0');assert.equal(inb().time,undefined);
say('!leiste extras');say('!leiste zustaende');assert(chat.at(-1).includes('Blind'));say('!leiste zustandweg alle');say('!leiste');const mm=chat.at(-1);assert(![...mm.matchAll(/\]\((!leiste[^)]*)\)/g)].some(x=>(x[1].match(/\{/g)||[]).length!==(x[1].match(/\}/g)||[]).length),'Klammern im Menue');
delete S0().clients[P.id];delete objs[P.id];W.forEach(w=>delete objs[w.id]);C.a.controlledby='p1';delete A.a.bar3_value;}
{const O=()=>JSON.parse(camp.a.turnorder);const V=()=>O().map(e=>e.pr).join();const sel=(...t)=>t.map(x=>({_type:'graphic',_id:x.id}));
setO([{id:C.id,pr:9},{id:A.id,pr:21},{id:'-1',custom:'Runde',pr:1,formula:'+1'},{id:B.id,pr:15}]);say('!leiste sortieren');assert.equal(V(),'21,15,9,1');
say('!leiste weiter');say('!leiste weiter');say('!leiste weiter');assert.equal(V(),'2,21,15,9');say('!leiste weiter');say('!leiste zurueck');assert.equal(V(),'2,21,15,9');say('!leiste zurück');assert.equal(V(),'9,1,21,15');say('!leiste zurueck');assert.equal(V(),'15,9,1,21');
say('!leiste ini 30','gm',sel(C));assert.equal(V(),'15,1,30,21');say('!leiste ini +2','gm',sel(A,B));assert.equal(V(),'17,1,30,23');say('!leiste ini 12','gm',sel(H));assert.equal(V(),'17,12,1,30,23');
say('!leiste ini abc','gm',sel(A));assert.equal(V(),'17,12,1,30,23');say('!leiste ini 5','spieler',sel(A));assert.equal(V(),'17,12,1,30,23');
say("!leiste eintrag 20 Hort (Aktion) 100%");assert.equal(V(),'17,12,1,30,23,20');say('!leiste liste');const m=chat.at(-1);const k=m.match(/!leiste wert (c:Hort\S+)/)[1];assert(!/[()]/.test(k));say('!leiste wert '+k+' 25');assert.equal(V(),'17,12,1,30,25,23');say('!leiste weg '+k);say('!leiste weg '+H.id);assert.equal(V(),'17,1,30,23');
assert.equal(VS(),'30,23,17,1','fest sortiert');

pings.length=0;say('!leiste kamera');A.a.left=1400;A.a.top=1200;say('!leiste zurueck');assert.equal(pings.length,1);assert.equal(pings[0][0],1400);say('!leiste kamera');A.a.left=700;A.a.top=900;
const g1=T('Gold','https://files.d20.io/images/81/a/max.webm?1'),g2=T('Eis','https://files.d20.io/images/82/a/max.png?1');say('!leiste marker','gm',sel(g1,g2));say('!leiste marker '+(c.state.IniLeiste.gallery.findIndex(x=>x.src.includes('/82/'))+1));assert(c.state.IniLeiste.marker.includes('/82/'));assert(chat.at(-1).includes('Gold'));delete objs[g1.id];delete objs[g2.id];say('!leiste marker aus');say('!leiste effekt');}
setO(Array.from({length:40},(_,i)=>({id:'-1',custom:'x'+i,pr:i})));assert.equal(ML().length,40);
say('!leiste effekt');setO([{id:A.id,pr:1}]);
{const P=mk('player',{_online:true,_displayname:'Max "M"'});const S0=c.state.IniLeiste;const inbox=()=>chat.filter(m=>m.startsWith('/w "Max M" INILEISTE1:'));
const dec=m=>JSON.parse(decodeURIComponent(m.match(/INILEISTE1:([0-9a-f]+):/)[1].match(/../g).map(h=>String.fromCharCode(parseInt(h,16))).join('')));
setO([{id:A.id,pr:21},{id:H.id,pr:19},{id:B.id,pr:15},{id:C.id,pr:9},{id:'-1',custom:'Runde',pr:1}]);await wait(1100);assert.equal(inbox().length,0);
say('!leiste verbinden',P.id);assert.equal(inbox().length,1);let d=dec(inbox()[0]);assert.equal(d.list.length,4);assert(!JSON.stringify(d).includes('19'+'"')&&!JSON.stringify(d).includes('images/4'));assert.equal(d.next,false);assert(d.list.every(m=>m.id===''),'IDs nur fuer SL');if(!d.list.some(m=>m.src.includes('marketplace')||m.src.includes('images/3')))throw Error('raw');

say('!leiste verbinden still',P.id);await wait(1100);assert.equal(inbox().length,1);
say('!leiste weiter');say('!leiste weiter');await wait(1100);assert.equal(inbox().length,2,'verdeckter Zug loest keine Nachricht aus');
const w1=ringO().map(o=>o.id).join();await wait(1100);assert.equal(ringO().map(o=>o.id).join(),w1,'Ring bleibt');
P.a._online=false;ev['change:player:_online'].forEach(f=>f(P));assert.equal(Object.keys(S0.clients).length,0);delete objs[P.id];setO([{id:A.id,pr:1}]);}
await wait(1200);assert.equal(ringO().length,1);say('!leiste aus');assert.equal(made().length,0);say('!leiste an');setO([]);await wait(1100);assert.equal(made().length,0);
assert.equal(logs.filter(l=>!/bereit/.test(l)).length,0,logs.join());
ivs.forEach(clearInterval);console.log(release,'ok');}
(async()=>{await run('jumpgate');await run('legacy')})().catch(e=>{console.error(e);process.exit(1)});
