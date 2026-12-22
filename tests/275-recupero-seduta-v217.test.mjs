import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { documentoSeduta, salvaSeduta, recuperaSedutaPiuCompleta } from "../mobile/sedute.js";
import { normalizzaSeduta, unisciConZonaB } from "../desktop/sedute-telefono-pc.js";
import { logbookTelefonoDa } from "../comune/numeri-telefono.js";

const lettura=(n)=>({exercises:Array.from({length:n},(_,i)=>({name:"E"+(i+1),nota:i===0?"nota vera":undefined,sets:[{set:1,kg:50+i,reps:8,rpe:8,rir:2}]})),serie:n});
function fakeDb(doc){
  const store={doc};
  return {store,collection:()=>({doc:()=>({collection:()=>({doc:()=>({
    get:async()=>({exists:!!store.doc,data:()=>store.doc}),
    set:async(v,o)=>{store.doc=o&&o.merge?Object.assign({},store.doc,v):v;}
  })})})})};
}
test("275.1 documento nuovo azzera deletedAt e porta programma",()=>{
  const d=documentoSeduta({lettura:lettura(8),giorno:"2026-12-18",scheda:"D",settimana:1,programmaNome:"Blocco volume dicembre-febbraio"});
  assert.equal(d.deletedAt,null);assert.equal(d.programmaNome,"Blocco volume dicembre-febbraio");assert.equal(d.exercises.length,8);
});
test("275.2 prova cancellata poi vera completa: PC la riconosce viva",()=>{
  const doc={data:"2026-12-18",sessionCode:"D",week:1,status:"completed",deletedAt:"2026-12-18T14:20:00.000Z",completedAt:"2026-12-18T18:00:00.000Z",programmaNome:"Blocco volume dicembre-febbraio",exercises:lettura(8).exercises};
  const n=normalizzaSeduta(doc,"2026-12-18-D");
  assert.equal(n.exercises.length,8);assert.equal(n.programmaNome,"Blocco volume dicembre-febbraio");
  const lb=logbookTelefonoDa([doc],240,new Date("2026-12-18T19:00:00"));
  assert.equal(lb.totale,1);assert.equal(lb.sedute[0].esercizi,8);
});
test("275.3 salvataggio archivia precedente e recupero sceglie completa senza cancellare",async()=>{
  const db=fakeDb({data:"2026-12-18",sessionCode:"D",week:1,status:"cancelled",deletedAt:"2026-12-18T14:20:00.000Z",completedAt:"2026-12-18T14:10:00.000Z",exercises:lettura(4).exercises});
  await salvaSeduta({db,uid:"u",lettura:lettura(8),giorno:"2026-12-18",scheda:"D",settimana:1,programmaNome:"Blocco volume dicembre-febbraio"});
  assert.equal(db.store.doc.exercises.length,8);
  assert.equal(db.store.doc.deletedAt,null);
  assert.equal(db.store.doc.versionePrecedente.exercises.length,4);
  const r=await recuperaSedutaPiuCompleta({db,uid:"u",giorno:"2026-12-18",scheda:"D"});
  assert.equal(r.ok,true);assert.equal(db.store.doc.exercises.length,8);
});
test("275.4 dedupe stesso giorno+scheda resta la più completa",()=>{
  const prova={data:"2026-12-18",sessionCode:"D",week:1,status:"completed",completedAt:"2026-12-18T14:10:00.000Z",exercises:lettura(4).exercises};
  const vera={data:"2026-12-18",sessionCode:"D",week:1,status:"completed",completedAt:"2026-12-18T18:00:00.000Z",programmaNome:"Blocco volume dicembre-febbraio",exercises:lettura(8).exercises};
  const lb=logbookTelefonoDa([prova,vera],240,new Date("2026-12-18T19:00:00"));
  assert.equal(lb.totale,1);assert.equal(lb.sedute[0].esercizi,8);assert.match(lb.sedute[0].programmaNome,/Blocco volume/);
  const unione=unisciConZonaB([{id:"b",d:"18/12/2026",sc:"D",ex:lettura(4).exercises.map(e=>({n:e.name,cs:[[50,8]]}))}],[vera]);
  assert.equal(unione.sedute.length,1);assert.equal(unione.sedute[0].ex.length,8);
});
test("275.5 bozza automatica cover/unfold e build v218",()=>{
  const tel=readFileSync(new URL("../mobile/telefono.js",import.meta.url),"utf8");
  assert.match(tel,/autosalvaBozzaLive/);assert.match(tel,/pagehide/);assert.match(tel,/visibilitychange/);assert.match(tel,/Bozza ritrovata/);
  const v=JSON.parse(readFileSync(new URL("../versione-android.json",import.meta.url),"utf8"));
  assert.equal(v.build,"b2.41-workout-nota-storico-20261222");assert.equal(v.versionCode, 237);assert.equal(v.apkUrl,"https://github.com/AliceCheon/Coaching-App-B/releases/download/v2.37/barbell-diva-2.37-v237.apk");
});
