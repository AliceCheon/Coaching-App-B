import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM, VirtualConsole } from "jsdom";
import { pubblicaSettimana, verificaDocumentoCloud, canonicoSettimaneFatte } from "../desktop/prescrivi-telefono.js";
const GOOGLE="google-uid-lungo-1234567890", CODICE="vecchio-uid-lungo-0987654321";
const dati={scheda:"D",settimana:1,settimane:8,esercizi:[{nome:"E"}],schede:{D:{esercizi:[{nome:"E"}]}},programma:{nome:"Blocco volume dicembre-febbraio",id:"prg-b",aliasId:[],inizio:"2026-12-14",fase:"Bulk"},sedute:[
 {id:"a-2026-12-14-A",date:"14/12/2026",sessionCode:"A",week:"1",phase:"volume",programId:"program-a",status:"completed",source:"A-import"},
 {id:"a-2026-12-15-B",date:"15/12/2026",sessionCode:"B",week:"1",phase:"volume",programId:"program-a",status:"completed",source:"A-import"},
 {id:"a-2026-12-17-C",date:"17/12/2026",sessionCode:"C",week:"1",phase:"volume",programId:"program-a",status:"completed",source:"A-import"}]};
function mergeProfondo(a,b){const o={...(a||{})};for(const[k,v]of Object.entries(b||{})){o[k]=v&&typeof v==="object"&&!Array.isArray(v)&&o[k]&&typeof o[k]==="object"&&!Array.isArray(o[k])?mergeProfondo(o[k],v):v;}return o;}
test("270.1 screenshot: merge stale purga con sovrascrittura completa, verifica ok",async()=>{
 const stale={scheda:"D",numeri:{allenamento:{settimaneFatte:{A:[1,2,3],B:[1,2],C:[1],D:[1],E:[1,2],a:[1]}}}};
 const docs=new Map([[GOOGLE,structuredClone(stale)],[CODICE,structuredClone(stale)]]);
 const db={collection:()=>({doc:id=>({async set(doc,opt){docs.set(id,opt&&opt.merge?mergeProfondo(docs.get(id),structuredClone(doc)):structuredClone(doc));},async get(){return{exists:docs.has(id),data:()=>docs.get(id)};}})})};
 const app={name:"B",firestore:()=>db,auth:()=>({currentUser:{uid:GOOGLE}})};
 const sdk={apps:[app],app:()=>app,firestore:{FieldValue:{serverTimestamp:()=>new Date()}}};
 const esito=await pubblicaSettimana({sdk,db,codice:CODICE,uid:GOOGLE,dati,build:"b2.53-passo122b-fix-etichette-anagrafica-20261222",adesso:new Date("2026-12-18T13:42:00Z")});
 assert.equal(esito.ok,true,esito.motivo);
 assert.deepEqual(esito.esitiDestinazioni.map(x=>[x.tipo,x.ok]),[["google",true],["codice",true]]);
 assert.deepEqual(docs.get(GOOGLE).numeri.allenamento.settimaneFatte,{A:[1],B:[1],C:[1]});
});
test("270.2 canonico tipi reali Firestore misti",()=>{
 assert.deepEqual(canonicoSettimaneFatte({c:{"0":"1"},A:"1",b:[1,"1"],D:[],E:[1,2],a:[1]}),{A:[1],B:[1],C:[1]});
 assert.equal(verificaDocumentoCloud({scheda:"D",numeri:{allenamento:{settimaneFatte:{c:{0:1},a:"1",B:[1]}}}},{scheda:"D",numeri:{allenamento:{settimaneFatte:{A:[1],B:[1],C:[1]}}}}).ok,true);
});
test("270.3 telefono stato coerente con stale/tipi misti A/B/C",()=>{
 const html=readFileSync(new URL("../mobile/index.html",import.meta.url),"utf8");
 const codice=readFileSync(new URL("../mobile/telefono.js",import.meta.url),"utf8");
 const dom=new JSDOM(html,{runScripts:"outside-only",url:"http://localhost/mobile/index.html",virtualConsole:new VirtualConsole(),pretendToBeVisual:true});
 dom.window.eval(codice);const T=dom.window.BD_TELEFONO;
 T.applicaNumeri({allenamento:{scheda:"D",settimana:1,settimane:8,settimaneFattePubblicate:true,settimaneFatte:{A:"1",b:[1,"1"],c:{"0":1},E:[1,2,3],a:[1]}}});
 assert.equal(T.DATI.grigliaAvviso,false);
 assert.equal(T.DATI.progressoSincronizzato,true);
 assert.equal(JSON.stringify(T.DATI.progresso.map(r=>[...r.settimaneFatte])),"[[1],[1],[1],[]]");
});
test("270.4 build v214",()=>{const v=JSON.parse(readFileSync(new URL("../versione-android.json",import.meta.url),"utf8"));assert.equal(v.versionCode, 237);assert.equal(v.apkUrl,"https://github.com/AliceCheon/Coaching-App-B/releases/download/v2.37/barbell-diva-2.37-v237.apk");});
