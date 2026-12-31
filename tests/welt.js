// Kleine nachgebaute Roll20-Welt fuer Audit und Sicherheitstests: eine Spielleitung (SL) und vier Spieler
const fs=require('fs'),vm=require('vm');const F=process.env.MOD||require('path').join(__dirname,'../src/InterfaceUpdate.js');
function world({chars=60,attrs=400,toks=200,sheet,release='jumpgate',state={},vorher,kennung=n=>'-X'+n,skripte=[F]}={}){
 let id=0;const objs=new Map(),by={},ev={},chat=[],logs=[],pings=[],cnt={get:0,find:0,findAttr:0,parse:0},ivs=[];
 const mk=(type,a)=>{const o={id:kennung(++id),a:{_type:type,_pageid:a.pageid,...a},get(k){return this.a[k]},set(k,v){typeof k==='object'?Object.assign(this.a,k):this.a[k]=v},remove(){objs.delete(this.id);by[type].delete(this)}};objs.set(o.id,o);(by[type]=by[type]||new Set()).add(o);return o};
 const camp=mk('campaign',{turnorder:'',_release:release}),page=mk('page',{width:40,height:40,name:'Karte'});camp.a.playerpageid=page.id;
 const pl=['SL','Pia','Quin','Rolf','Tom'].map(n=>mk('player',{_online:true,_displayname:n,color:'#1e90ff'}));
 const c={state,console,Campaign:()=>camp,log:m=>logs.push(String(m)),sendPing:(...x)=>pings.push(x),randomInteger:n=>Math.ceil(n/2),toBack(){},setTimeout,clearTimeout,clearInterval,setInterval:(f,m)=>{ivs.push({f,m});return ivs.length},playerIsGM:p=>p===pl[0].id,sendChat:(n,m)=>chat.push(m),
 getSheetItem:sheet||(async()=>'2'),getObj:(t,i)=>{cnt.get++;const o=objs.get(i);return o&&o.a._type===t?o:undefined},
 findObjs:q=>{cnt.find++;if(q._type==='attribute')cnt.findAttr++;const ks=Object.keys(q);return [...(by[q._type]||[])].filter(o=>ks.every(k=>o.a[k]===q[k]))},
 createObj:(t,a)=>t==='pathv2'&&release!=='jumpgate'?undefined:mk(t,a),on:(e,f)=>(ev[e]=ev[e]||[]).push(f)};
 const ch=[];for(let i=0;i<chars;i++){const x=mk('character',{name:'C'+i,controlledby:i<4?pl[i+1].id:'',avatar:''});ch.push(x);for(let j=0;j<attrs;j++)mk('attribute',{_characterid:x.id,name:j===attrs-1?'npc':'a'+j,current:i<4?'0':'1'})}
 const T=[];for(let i=0;i<toks;i++)T.push(mk('graphic',{pageid:page.id,name:'T'+i,imgsrc:`https://files.d20.io/images/${i}/a/med.png?1`,layer:'objects',represents:ch[i%chars].id,controlledby:'',left:i*10,top:300,width:70,height:70,bar3_value:30,bar3_max:30,showplayers_name:true}));
 if(vorher)vorher({mk,page,pl,T,ch,state,camp});vm.createContext(c);skripte.forEach(f=>vm.runInContext(fs.readFileSync(f,'utf8'),c));(ev.ready||[]).forEach(f=>f());
 const fire=(e,...x)=>(ev[e]||[]).forEach(f=>f(...x));const say=(s,p=pl[0].id,sel)=>fire('chat:message',{type:'api',content:s,playerid:p,selected:sel});
 const tick=()=>ivs.filter(x=>x.m===1000).forEach(x=>x.f());const order=l=>{camp.a.turnorder=JSON.stringify(l);fire('change:campaign:turnorder')};
 return {c,camp,pings,page,pl,T,ch,chat,logs,cnt,say,tick,order,mk,objs,fire,S:()=>c.state.IniLeiste};
}
module.exports={world};
