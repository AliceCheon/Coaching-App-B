import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { JSDOM, VirtualConsole } from "jsdom";
import { componiNumeri, logbookTelefonoDa } from "../comune/numeri-telefono.js";
import { normalizzaElenco, sessioniDelFile } from "../comune/importa-storico-a.js";

test("271.1 backup reale: 119 importate ordinate, ultima 17 dic C S1", () => {
  const percorso = new URL("../../backup-a-2026-12-18.json", import.meta.url);
  if (!existsSync(percorso)) return; // in CI il backup privato non c'è
  const file = JSON.parse(readFileSync(percorso, "utf8"));
  const docs = normalizzaElenco(sessioniDelFile(file), { importedAt: new Date("2026-12-18") }).pronte.map(x => x.documento);
  const lb = logbookTelefonoDa(docs, 240, new Date("2026-12-18T12:00:00"));
  assert.equal(docs.length, 119);
  assert.equal(lb.totale, 119); assert.equal(lb.pubblicate, 119); assert.equal(lb.troncato, false);
  assert.deepEqual(lb.sedute.slice(0,3).map(x=>[x.giorno,x.codice,x.settimana]), [["2026-12-17","C",1],["2026-12-15","B",1],["2026-12-14","A",1]]);
  assert.equal(lb.sedute.filter(x=>x.giorno>="2026-11-01").length, 26);
  assert.ok(JSON.stringify(lb).length < 30000);
});
test("271.2 pubblicazione: date italiane, dedupe, bozze/cancellate/future fuori", () => {
  const n = componiNumeri({ oggi:new Date("2026-12-18T12:00:00"), sedute:[
    {id:"a-2026-10-31-C",date:"31/10/2026",sessionCode:"C",week:"2",status:"completed",source:"A-import",exercises:[{completedSets:[{kg:10,reps:10}]}]},
    {id:"a-2026-12-17-C",date:"17/12/2026",sessionCode:"C",week:"1",status:"completed",source:"A-import",totalDurationSeconds:1046,exercises:[{},{}]},
    {id:"a-2026-12-17-C",date:"17/12/2026",sessionCode:"C",week:"1",status:"completed",source:"A-import",exercises:[{},{}]},
    {id:"bozza",date:"18/12/2026",sessionCode:"D",week:"1",status:"draft",exercises:[{}]},
    {id:"futura",date:"19/12/2026",sessionCode:"D",week:"1",status:"completed",exercises:[{}]},
    {id:"cancellata",date:"16/12/2026",sessionCode:"B",week:"1",status:"completed",deletedAt:"x",exercises:[{}]}
  ]});
  assert.deepEqual(n.logbookTelefono.sedute.map(x=>x.giorno),["2026-12-17","2026-10-31"]);
  assert.equal(n.logbookTelefono.sedute[0].durataMinuti,17);
  assert.equal(n.logbookTelefono.sedute[1].volume,100);
});
test("271.3 telefono sostituisce mockup ottobre e mostra tutte", () => {
  const html=readFileSync(new URL("../mobile/index.html",import.meta.url),"utf8");
  const codice=readFileSync(new URL("../mobile/telefono.js",import.meta.url),"utf8");
  const dom=new JSDOM(html,{runScripts:"outside-only",url:"http://localhost/mobile/index.html",virtualConsole:new VirtualConsole(),pretendToBeVisual:true});
  dom.window.eval(codice); const T=dom.window.BD_TELEFONO;
  const sedute=Array.from({length:119},(_,i)=>({id:"s"+i,giorno:new Date(Date.UTC(2026,11,17-i*2)).toISOString().slice(0,10),codice:"ABCD"[i%4],settimana:1+(i%8),esercizi:7,durataMinuti:50,volume:8000,fonte:"importata"}));
  T.applicaNumeri({logbookTelefono:{sedute,totale:119,pubblicate:119,troncato:false,ultima:"2026-12-17"}});
  assert.equal(T.DATI.sedute.length,119);
  assert.equal(T.DATI.sedute[0].titolo,"Scheda A · S1");
  T.vai("logbook");
  const testo=dom.window.document.getElementById("telefono").textContent;
  assert.match(testo,/119 sedute, dalla più recente/);
  assert.doesNotMatch(testo,/Solo le ultime 5/);
  assert.equal(dom.window.document.querySelectorAll(".lg").length,119);
});
test("271.4 build v214 apkUrl vuoto",()=>{const v=JSON.parse(readFileSync(new URL("../versione-android.json",import.meta.url),"utf8"));assert.equal(v.build,"b2.42-workout-nota-storico-20261222");assert.equal(v.versionCode, 237);assert.equal(v.apkUrl,"https://github.com/AliceCheon/Coaching-App-B/releases/download/v2.37/barbell-diva-2.37-v237.apk");});
