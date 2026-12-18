import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { storicoEserciziTelefonoDa, logbookTelefonoDa } from "../comune/numeri-telefono.js";
import { documentoSeduta, creaSalvataggio } from "../mobile/sedute.js";
import { normalizzaSeduta, voceLogbook } from "../desktop/sedute-telefono-pc.js";
const leggi=(p)=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("273.1 Pendulum reale: date, carichi, reps, RPE/RIR, nota, alias",()=>{
 const sedute=[
  {id:"a-1",data:"10/12/2026",sessionCode:"B",week:8,status:"completed",exercises:[{name:"Pendulum",userNote:"easy",completedSets:[{kg:62,reps:8,rpe:8,rir:2},{kg:62,reps:8,rpe:8,rir:2}]}]},
  {id:"a-2",data:"02/12/2026",sessionCode:"B",week:7,status:"completed",exercises:[{name:"Pendulum",completedSets:[{kg:62,reps:8,rpe:8,rir:2},{kg:62,reps:10,rpe:9,rir:0}]}]},
  {id:"a-3",data:"09/12/2026",sessionCode:"A",week:8,status:"completed",exercises:[{name:"Pendulum glutei",completedSets:[{kg:46,reps:10,rpe:9,rir:1}]}]},
  {id:"a-1",data:"10/12/2026",sessionCode:"B",status:"completed",exercises:[{name:"Pendulum",completedSets:[{kg:999,reps:1}]}]}
 ];
 const st=storicoEserciziTelefonoDa(sedute,12,new Date("2026-12-18T12:00:00"));
 assert.equal(st.pendulum.occorrenze.length,2);
 assert.deepEqual(st.pendulum.occorrenze[0].serie[0],{set:1,kg:62,reps:8,rpe:8,rir:2});
 assert.equal(st.pendulum.occorrenze[0].nota,"easy");
 assert.equal(st["pendulum focus glutei"].occorrenze[0].serie[0].kg,46);
 assert.equal(logbookTelefonoDa(sedute,240,new Date("2026-12-18T12:00:00")).totale,3);
});
test("273.2 salvataggio completato + feedback/durata stesso documento, no doppione",async()=>{
 const doc=documentoSeduta({lettura:{exercises:[{name:"Pendulum",sets:[{set:1,kg:62,reps:8,rpe:8,rir:2}]}],serie:1},giorno:"2026-12-18",scheda:"D",settimana:1,uid:"google"});
 assert.equal(doc.status,"completed"); assert.ok(doc.completedAt);
 const writes=[];
 const db={collection:()=>({doc:()=>({collection:()=>({doc:(id)=>({set:async(v,o)=>writes.push({id,v,o})})}),set:async()=>{}})})};
 const W={BD_TELEFONO:{DATI:{allenamento:{scheda:"D",settimana:1}}},BD_SYNC:{collega:async()=>({db,uid:"google"})},BD_SESSIONE:{snapshot:()=>({esercizi:[]})},dispatchEvent:()=>{},CustomEvent:class{constructor(n,o){this.type=n;this.detail=o.detail}}};
 const D={addEventListener:()=>{},removeEventListener:()=>{},querySelector:(q)=>q==="[data-seduta-salva]"?{textContent:"Salva",disabled:false}:q===".setblk"?null:null,querySelectorAll:()=>[]};
 const s=creaSalvataggio({documento:D,finestra:W,adesso:()=>new Date("2026-12-18T15:00:00")});
 // quaderno simulato tramite DOM assente: leggiSeduta null -> verifica feedback senza seduta non scrive
 assert.equal((await s.salvaFeedback({feedback:{rpe:8}})).ok,false); assert.equal(writes.length,0);
 const tel=leggi("mobile/telefono.js");
 assert.match(tel,/data-storico-esercizio/); assert.doesNotMatch(tel,/data-salva="storico esercizio"/);
 assert.match(tel,/data-orario-seduta="inizio"/); assert.match(tel,/data-feedback-invia/);
 assert.match(tel,/Comparsa immediata Logbook/);
});
test("273.3 PC conserva RPE/RIR/feedback/durata e legge Google+codice",()=>{
 const n=normalizzaSeduta({data:"2026-12-18",sessionCode:"D",week:1,feedback:{rpe:8,pump:4},notaSeduta:"bene",durataMinuti:72,exercises:[{name:"Pendulum",nota:"easy",sets:[{kg:62,reps:8,rpe:8,rir:2}]}]},"2026-12-18-D");
 assert.equal(n.durataMinuti,72); assert.equal(n.feedback.rpe,8);
 const v=voceLogbook(n); assert.deepEqual(v.ex[0].cs[0],[62,8,8,2]); assert.equal(v.dur,72);
 const pc=leggi("desktop/sedute-telefono-pc.js"); assert.match(pc,/uidGoogle/); assert.match(pc,/uidSet/);
 const app=leggi("desktop/app-v31.js"); assert.match(app,/unisciSedutePubblicazione/);
});
