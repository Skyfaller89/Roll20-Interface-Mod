// Misst Leerlauf und prueft Schwachstellen. Aufruf: node tests/mod.audit.js [Mod-Datei]
const fs=require('fs'),vm=require('vm');const F=process.argv[2]||require('path').join(__dirname,'../src/InterfaceUpdate.js');
const unh=[];process.on('unhandledRejection',e=>unh.push(String(e.message||e)));
function world({chars=60,attrs=400,toks=200,sheet}={}){
 let id=0;const objs=new Map(),by={},ev={},chat=[],logs=[],cnt={get:0,find:0,findAttr:0,parse:0},ivs=[];
 const mk=(type,a)=>{const o={id:'-X'+(++id),a:{_type:type,_pageid:a.pageid,...a},get(k){return this.a[k]},set(k,v){typeof k==='object'?Object.assign(this.a,k):this.a[k]=v},remove(){objs.delete(this.id);by[type].delete(this)}};objs.set(o.id,o);(by[type]=by[type]||new Set()).add(o);return o};
 const camp=mk('campaign',{turnorder:'',_release:'jumpgate'}),page=mk('page',{width:40,height:40,name:'Karte'});camp.a.playerpageid=page.id;
 const pl=['SL','Pia','Quin','Rolf','Tom'].map(n=>mk('player',{_online:true,_displayname:n,color:'#1e90ff'}));
 const c={state:{},console,Campaign:()=>camp,log:m=>logs.push(String(m)),sendPing(){},randomInteger:n=>Math.ceil(n/2),toBack(){},setTimeout,clearTimeout,clearInterval,setInterval:(f,m)=>{ivs.push({f,m});return ivs.length},playerIsGM:p=>p===pl[0].id,sendChat:(n,m)=>chat.push(m),
 getSheetItem:sheet||(async()=>'2'),getObj:(t,i)=>{cnt.get++;const o=objs.get(i);return o&&o.a._type===t?o:undefined},
 findObjs:q=>{cnt.find++;if(q._type==='attribute')cnt.findAttr++;const ks=Object.keys(q);return [...(by[q._type]||[])].filter(o=>ks.every(k=>o.a[k]===q[k]))},
 createObj:(t,a)=>{if(t==='pin')return mk(t,a);return mk(t,a)},on:(e,f)=>(ev[e]=ev[e]||[]).push(f)};
 const ch=[];for(let i=0;i<chars;i++){const x=mk('character',{name:'C'+i,controlledby:i<4?pl[i+1].id:'',avatar:''});ch.push(x);for(let j=0;j<attrs;j++)mk('attribute',{_characterid:x.id,name:j===attrs-1?'npc':'a'+j,current:i<4?'0':'1'})}
 const T=[];for(let i=0;i<toks;i++)T.push(mk('graphic',{pageid:page.id,name:'T'+i,imgsrc:`https://files.d20.io/images/${i}/a/med.png?1`,layer:'objects',represents:ch[i%chars].id,controlledby:'',left:i*10,top:300,width:70,height:70,bar3_value:30,bar3_max:30,showplayers_name:true}));
 vm.createContext(c);vm.runInContext(fs.readFileSync(F,'utf8'),c);ev.ready.forEach(f=>f());
 const fire=(e,...x)=>(ev[e]||[]).forEach(f=>f(...x));const say=(s,p=pl[0].id,sel)=>fire('chat:message',{type:'api',content:s,playerid:p,selected:sel});
 const tick=()=>ivs.filter(x=>x.m===1000).forEach(x=>x.f());const order=l=>{camp.a.turnorder=JSON.stringify(l);fire('change:campaign:turnorder')};
 return {c,camp,page,pl,T,ch,chat,logs,cnt,say,tick,order,mk,objs,fire,S:()=>c.state.IniLeiste};
}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 {const w=world();w.T[7].a.layer='gmlayer';w.pl.forEach(p=>w.say('!leiste verbinden',p.id));w.order([7,...Array(20).keys()].filter((x,i,a)=>a.indexOf(x)===i).map((i,n)=>({id:w.T[i].id,pr:30-n})));for(let i=0;i<30;i++)w.tick();Object.keys(w.cnt).forEach(k=>w.cnt[k]=0);const n=w.chat.length,t=process.hrtime.bigint();for(let i=0;i<200;i++)w.tick();const ms=Number(process.hrtime.bigint()-t)/1e6/200;
 console.log(`Leerlauf je Sekunde: ${ms.toFixed(2)} ms, getObj ${w.cnt.get/200}, findObjs ${w.cnt.find/200} (Attribute ${w.cnt.findAttr/200}), Nachrichten ${w.chat.length-n}`);}
 {const w=world({chars:6,attrs:3,toks:8});w.say('!leiste verbinden');w.pl[1].a._displayname='sl';w.chat.length=0;w.T[7].a.layer='gmlayer';w.T[7].a.name='Geheimdrache';w.order([{id:w.T[7].id,pr:9},{id:w.T[0].id,pr:5}]);const dec=m=>{const h=/INILEISTE1:([0-9a-f]+)/.exec(m);return h?Buffer.from(h[1],'hex').toString():''};
 console.log('Gleicher Name wie SL: geheime Daten per Name verschickt?',w.chat.some(m=>/^\/w "SL"/i.test(m)&&decodeURIComponent(dec(m)).includes('Geheimdrache')));}
 {const w=world({chars:6,attrs:3,toks:8});w.order([{id:w.T[0].id,pr:9},{id:w.T[1].id,pr:5}]);w.say('!leiste verbinden');w.S().effects[w.T[0].id]='kaputt';w.logs.length=0;w.chat.length=0;w.T[1].a.name='Neu';w.order([{id:w.T[1].id,pr:9},{id:w.T[0].id,pr:5}]);for(let i=0;i<5;i++)w.tick();
 console.log('Ein kaputter Zustand: Leiste wird trotzdem aktualisiert?',w.chat.some(m=>m.includes('INILEISTE1')),'| Fehlerzeilen in 5 s:',w.logs.length);}
 {const w=world({chars:6,attrs:3,toks:8,sheet:()=>new Promise(()=>{})});let done=false;w.say('!leiste flaeche 8 dex 10 halb',undefined,[{_type:'graphic',_id:w.T[0].id}]);await wait(9000);console.log('Bogen antwortet nie: Flächenschaden wird fertig?',w.T[0].a.bar3_value!==30);}
 {const w=world({chars:6,attrs:3,toks:8});w.order([{id:w.T[0].id,pr:9}]);w.S().effects[w.T[0].id]=[{n:'Konzentration',l:0}];w.tick();w.say('!leiste schaden '+w.T[0].id+' 5');const n=/konz (\d+)/.exec(w.chat.join())[1];w.c.sendChat=()=>{throw new Error('Roll20 weg')};vm.runInContext('0',w.c);try{w.say('!leiste konz '+n+' normal')}catch(e){}await wait(30);console.log('Unbehandelte Fehler (können den Sandkasten abstürzen lassen):',unh.length);}
 {const w=world({chars:6,attrs:3,toks:8});w.say('!leiste notiz Alt',w.pl[1].id);const J=w.S().journal.list[0];const put=(o,p)=>w.say('!leiste j teil z'+Math.floor(Math.random()*1e6)+' 1 1 '+encodeURIComponent(JSON.stringify(o)),p);const b=J.u||J.t;put({i:J.i,h:'',x:'Quins lange Fassung',base:b},w.pl[2].id);await wait(5);put({i:J.i,h:'',x:'Pias alte Fassung',base:b},w.pl[1].id);const all=JSON.stringify(w.S().journal.list);console.log('Zwei bearbeiten denselben Eintrag: beide Fassungen erhalten?',all.includes('Quins')&&all.includes('Pias'));}
 {const w=world({chars:6,attrs:3,toks:8});for(let i=0;i<3000;i++)w.say('!leiste notiz '+'x'.repeat(3000),w.pl[1].id);console.log('Journal nach 3000 Notizen eines Spielers:',w.S().journal.list.length,'Einträge,',(JSON.stringify(w.S()).length/1e6).toFixed(1),'MB im Spielspeicher');}
 process.exit(0);
})();
