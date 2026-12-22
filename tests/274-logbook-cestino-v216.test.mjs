import test from "node:test"; import assert from "node:assert/strict";
import { readFileSync } from "node:fs"; import { JSDOM, VirtualConsole } from "jsdom";
import { logbookTelefonoDa } from "../comune/numeri-telefono.js";
import { cancellaSedutaLogbook, ripristinaSedutaLogbook } from "../mobile/sedute.js";
import { normalizzaSeduta } from "../desktop/sedute-telefono-pc.js";

test("274.1 origine programma da id/alias/fase reali",()=>{
 const programmi=[{id:"p-volume",nome:"Blocco volume dicembre-febbraio",aliasId:["program-02a"]},{id:"p-int",nome:"Intensità ottobre-dicembre"}];
 const lb=logbookTelefonoDa([
  {id:"a-1",dati:{session:{date:"17/12/2026",sessionCode:"C",week:1,status:"completed",programId:"program-02a",phase:"volume",exercises:[{}]}}},
  {id:"a-2",dati:{session:{date:"10/12/2026",sessionCode:"B",week:8,status:"completed",programId:"p-int",phase:"Intensità ottobre-dicembre",exercises:[{}]}}},
  {id:"a-3",dati:{session:{date:"01/11/2026",sessionCode:"A",week:1,status:"completed",phase:"Storico Excel",exercises:[{}]}}}
 ],240,new Date("2026-12-18T12:00:00"),programmi);
 assert.deepEqual(lb.sedute.map(x=>x.programmaNome),["Blocco volume dicembre-febbraio","Intensità ottobre-dicembre","Storico Excel"]);
});
function fakeDb(){const docs=new Map();const rif=(path)=>({path,async get(){return{exists:docs.has(path),data:()=>docs.get(path)}},async set(v,o){docs.set(path,o&&o.merge?{...(docs.get(path)||{}),...v}:v)},async delete(){docs.delete(path)},collection:(n)=>({doc:(id)=>rif(path+"/"+n+"/"+id)})});
 return{docs,collection:(n)=>({doc:(id)=>rif(n+"/"+id)})};}
test("274.2 cestino tombstone importata+telefono, annulla ripristina, PC filtra",async()=>{
 const db=fakeDb();const uid="google-uid";
 db.docs.set(`bdB_atleti/${uid}/sedute/a-1`,{dati:{session:{status:"completed"}}});
 db.docs.set(`seduteTelefono/${uid}/sedute/2026-12-17-C`,{data:"2026-12-17",sessionCode:"C",exercises:[{name:"Hip thrust",sets:[{kg:80,reps:8}]}]});
 const seduta={id:"a-1",giornoISO:"2026-12-17",codice:"C",settimana:1,programmaNome:"Blocco volume dicembre-febbraio"};
 const esito=await cancellaSedutaLogbook({db,uid,seduta});assert.equal(esito.ok,true);
 assert.ok(db.docs.get(`bdB_atleti/${uid}/esclusioni/a-1`));
 assert.ok(db.docs.get(`bdB_atleti/${uid}/sedute/a-1`).dati.session.deletedAt);
 assert.equal(normalizzaSeduta(db.docs.get(`seduteTelefono/${uid}/sedute/2026-12-17-C`),"2026-12-17-C"),null);
 await ripristinaSedutaLogbook({db,uid,seduta});
 assert.equal(db.docs.has(`bdB_atleti/${uid}/esclusioni/a-1`),false);
 assert.equal(db.docs.get(`bdB_atleti/${uid}/sedute/a-1`).dati.session.deletedAt,null);
 assert.ok(normalizzaSeduta(db.docs.get(`seduteTelefono/${uid}/sedute/2026-12-17-C`),"2026-12-17-C"));
});
test("274.3 UI cestino/origine/anteprima oggi/back vuoto",async()=>{
 const html=readFileSync(new URL("../mobile/index.html",import.meta.url),"utf8");
 const codice=readFileSync(new URL("../mobile/telefono.js",import.meta.url),"utf8");
 const dom=new JSDOM(html,{runScripts:"outside-only",url:"http://localhost/mobile/index.html#workout",virtualConsole:new VirtualConsole(),pretendToBeVisual:true});
 dom.window.eval(codice);const T=dom.window.BD_TELEFONO;
 dom.window.BD_SESSIONE={snapshot:()=>({corrente:1,libero:false,esercizi:[{indice:1,nome:"Hip thrust",nota:"",riga:{serie:"3",ripetizioni:"8-10",kg:"80",note:"fermo in alto",distretto:"Glutei"},righe:[{kg:"",rip:"",rpe:"",rir:""}]}]}),schede:()=>["D"],scheda:()=>"D",consigliata:()=>"D"};
 T.DATI.esempio=false;T.DATI.programma={nome:"Blocco volume dicembre-febbraio"};T.DATI.allenamento.scheda="D";T.DATI.allenamento.settimana=1;T.DATI.allenamento.esercizi=1;
 T.applicaNumeri({logbookTelefono:{totale:1,sedute:[{id:"a-1",giorno:"2026-12-17",codice:"C",settimana:1,esercizi:8,programmaNome:"Blocco volume dicembre-febbraio",fonte:"importata"}]}});
 T.vai("logbook",false);
 assert.match(dom.window.document.body.textContent,/Blocco volume dicembre-febbraio/);
 assert.ok(dom.window.document.querySelector("[data-cancella-seduta]"));
 let cancellata=null;dom.window.BD_SEDUTE={cancellaLogbook:async(s)=>{cancellata=s;return{ok:true}},ripristinaLogbook:async()=>({ok:true}),leggi:()=>null,svuotaQuaderno:()=>{}};
 dom.window.document.querySelector("[data-cancella-seduta]").click();
 assert.match(dom.window.document.querySelector("[data-conferma-cancella-seduta]").textContent,/Sicura diva/);
 dom.window.document.querySelector("[data-cancella-seduta-si]").click();
 await new Promise(r=>setTimeout(r,0));assert.equal(cancellata.id,"a-1");assert.equal(T.DATI.sedute.length,0);
 assert.ok(dom.window.document.querySelector("[data-annulla-cancellazione]"));
 dom.window.document.querySelector("[data-annulla-cancellazione]").click();await new Promise(r=>setTimeout(r,0));assert.equal(T.DATI.sedute.length,1);
 T.vai("workout",false);dom.window.document.querySelector("[data-anteprima-oggi]").click();
 const ante=dom.window.document.querySelector("[data-anteprima-oggi-modal]");assert.ok(ante);assert.match(ante.textContent,/ucciderti la giornata/);assert.match(ante.textContent,/Hip thrust/);assert.match(ante.textContent,/3×8-10 · 80 kg/);assert.match(ante.textContent,/fermo in alto/);
 dom.window.BD_INDIETRO();assert.equal(dom.window.document.querySelector("[data-anteprima-oggi-modal]"),null);
 T.vai("live",false);assert.equal(dom.window.BD_INDIETRO(),true);assert.ok(dom.window.document.querySelector("[data-conferma-uscita-live]"));
});
test("274.4 build v217 apkUrl vuoto",()=>{const v=JSON.parse(readFileSync(new URL("../versione-android.json",import.meta.url),"utf8"));assert.equal(v.build,"b2.41-workout-nota-storico-20261222");assert.equal(v.versionCode, 237);assert.equal(v.apkUrl,"https://github.com/AliceCheon/Coaching-App-B/releases/download/v2.37/barbell-diva-2.37-v237.apk");});
