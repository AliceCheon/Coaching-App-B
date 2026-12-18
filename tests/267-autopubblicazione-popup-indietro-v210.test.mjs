import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { creaPubblicatore } from "../desktop/pubblica-auto.js";
import { settimanePerScheda } from "../comune/numeri-telefono.js";
import { provaPopup, chiudiPopup } from "../mobile/messaggio-atleta.js";
const leggi=(p)=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
function timerFinti(){let id=0;const q=new Map();return{pianifica:(fn,ms)=>{const h=++id;q.set(h,{fn,ms});return h},annulla:(h)=>q.delete(h),scatta:(ms)=>{const v=[...q.entries()].filter(([,x])=>ms==null||x.ms===ms);v.forEach(([h,x])=>{q.delete(h);x.fn()});return v.length}}}
const seduteABC=["A","B","C"].map((c,i)=>({id:"a-"+i,dati:{session:{sessionCode:c,week:1,date:["14/12/2026","15/12/2026","17/12/2026"][i],status:"completed",source:"A-import",programId:"vecchio"}}}));
const sfABC=()=>settimanePerScheda(seduteABC,8,{programmaId:"progB",inizio:"2026-12-14",settimane:8,oggi:"2026-12-18"});
test("267.1 colori reali A/B/C S1 viola, D rosa",()=>{assert.deepEqual({...sfABC()},{A:[1],B:[1],C:[1]});});
test("267.2 auth prima dati: watchdog pubblica ABC/D senza manuale",async()=>{
 const t=timerFinti();let dati=null,uid="";const scritture=[];
 const pub=creaPubblicatore({controlloPeriodico:30000,pianifica:t.pianifica,annulla:t.annulla,codice:()=>"",sessione:()=>uid?{stato:"utente",uid}:{stato:"attesa"},dati:()=>dati,pronto:(d)=>d&&d.programma&&Array.isArray(d.sedute)?{ok:true}:{ok:false,motivo:"aspetto"},pubblica:async(o)=>{const contenuto={scheda:"D",settimana:1,numeri:{allenamento:{settimaneFatte:sfABC()}}};if(!o.soloNumeri)scritture.push(contenuto);return{ok:true,numeri:contenuto.numeri,contenuto}}});
 await pub.chiedi("avvio");assert.equal(scritture.length,0);
 uid="google";dati={programma:{id:"progB"},sedute:seduteABC};t.scatta(30000);
 await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r));
 assert.equal(scritture.length,1);assert.equal(scritture[0].scheda,"D");assert.deepEqual({...scritture[0].numeri.allenamento.settimaneFatte},{A:[1],B:[1],C:[1]});pub.spegni();
});
test("267.3 impronta destinazione",async()=>{
 const t=timerFinti();let uid="u1";const s=[];
 const pub=creaPubblicatore({controlloPeriodico:0,pianifica:t.pianifica,annulla:t.annulla,codice:()=>"",sessione:()=>({stato:"utente",uid}),dati:()=>({programma:{},sedute:[]}),pronto:()=>({ok:true}),pubblica:async(o)=>{const c={scheda:"D",numeri:{}};if(!o.soloNumeri)s.push(o.uid);return{ok:true,numeri:{},contenuto:c}}});
 await pub.chiedi("uno");uid="u2";pub.chiedi("cambio");t.scatta(2500);await new Promise(r=>setImmediate(r));assert.deepEqual(s,["u1","u2"]);pub.spegni();
});
test("267.4 popup solo Avvia, indietro chiude",()=>{
 const dom=new JSDOM(`<!DOCTYPE html><body><div id="strati"></div></body>`,{url:"https://example.test/mobile/#workout"});const win=dom.window;const viste=[];
 win.BD_TELEFONO={DATI:{messaggioAtleta:"Tecnica.",programma:{id:"p"},allenamento:{scheda:"D",settimana:1}},vista:()=>"workout",vai:x=>viste.push(x),botDiva:x=>`<svg data-bot="${x}"></svg>`};
 const mem={d:{},getItem(k){return this.d[k]||null},setItem(k,v){this.d[k]=v}};
 assert.equal(provaPopup({finestra:win,documento:win.document,memoria:mem}),false);
 assert.equal(provaPopup({daAvvia:true,finestra:win,documento:win.document,memoria:mem,adesso:new Date("2026-12-18T10:00:00")}),true);
 assert.equal(chiudiPopup(win.document),true);
 assert.equal(provaPopup({daAvvia:true,finestra:win,documento:win.document,memoria:mem,adesso:new Date("2026-12-18T10:00:00")}),false);
 const tel=leggi("mobile/telefono.js");assert.match(tel,/data-avvia-workout="1">▶ Avvia workout/);assert.doesNotMatch(tel,/provaMessaggioAtleta\(\)/);
 assert.match(tel,/\["live", "recupero", "salva"\][\s\S]{0,120}mostraConfermaUscitaLive\("workout"\)/);assert.match(tel,/vista === "logbook"[\s\S]{0,40}vai\("workout"\)/);
});
test("267.5 back nativo",()=>{const m=leggi("android/app/src/main/java/it/barbelldiva/coaching/MainActivity.java");assert.match(m,/OnBackPressedCallback/);assert.match(m,/window\.BD_INDIETRO/);assert.match(m,/moveTaskToBack\(true\)/);});
test("267.6 guard PC e verifica cloud",()=>{const i=leggi("desktop/index.html");assert.match(i,/controllo-versione-pc/);assert.match(i,/cache: "no-store"/);assert.match(i,/location\.replace/);const p=leggi("desktop/prescrivi-telefono.js");assert.match(p,/source: "server"/);assert.match(p,/verifica cloud non allineata/);assert.match(p,/aspetto programma e sedute dal cloud/);});
