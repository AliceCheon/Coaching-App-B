import test from "node:test"; import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dettagliDaHealthConnect, importaHealthConnect } from "../mobile/health-connect.js";
import { logbookTelefonoDa } from "../comune/numeri-telefono.js";
const leggi=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("276.1 valori e mancanti dichiarati",()=>{
 const r=dettagliDaHealthConnect({passi:8500,allenamentoGarmin:{durataMinuti:62,calorieAttive:410,battitoMedio:118,battitoMax:152}},"2026-12-18");
 assert.equal(r.dettagli.passi,8500); assert.equal(r.garmin.durataMinuti,62); assert.equal(r.garmin.calorieAttive,410);
 assert.deepEqual(r.mancanti,["sonno","battito a riposo","peso Fitdays","composizione corporea Fitdays"]);
 const vu=dettagliDaHealthConnect({},"2026-12-18"); assert.match(vu.errore,/passi/); assert.match(vu.errore,/sincronizza/);
});
test("276.2 import riempie campi e aggancia seduta",async()=>{
 const campi={"#saluteData":{value:"2026-12-18"},"#salutePassi":{}, "#saluteSonnoOre":{}, "#saluteBattito":{}, "#salutePeso":{}, '[data-dettagli-stato="salute"]':{}};
 let patch=null;
 const db={collection:()=>({doc:()=>({collection:()=>({where:()=>({get:async()=>({docs:[{ref:{set:async(p)=>{patch=p;}}}]})})})})})};
 const win={BD_SYNC:{collega:async()=>({db,uid:"u1"}),salvaDettagli:async()=>{}},firebase:{},BD_B:{}};
 const doc={querySelector:s=>campi[s]||null};
 const r=await importaHealthConnect({finestra:win,documento:doc,plugin:{leggiGiorno:async()=>({passi:9000,oreSonno:7.5,battitoRiposo:58,allenamentoGarmin:{durataMinuti:60,calorieAttive:400,battitoMedio:120,battitoMax:150}})}});
 assert.equal(r.ok,true); assert.equal(campi["#salutePassi"].value,"9000"); assert.equal(campi["#saluteSonnoOre"].value,"7,5");
 assert.match(campi['[data-dettagli-stato="salute"]'].textContent,/9000 passi/);
 assert.match(campi['[data-dettagli-stato="salute"]'].textContent,/allenamento Garmin 60 min/);
 assert.equal(patch.garmin.calorieAttive,400); assert.equal(patch.durataMinuti,60);
});
test("276.3 logbook garmin e permessi nativi",()=>{
 const lb=logbookTelefonoDa([{id:"2026-12-18-D",data:"2026-12-18",sessionCode:"D",week:1,status:"completed",completedAt:"2026-12-18T18:00:00Z",exercises:[{name:"Squat",sets:[{kg:60,reps:8}]}],garmin:{durataMinuti:60,calorieAttive:400,battitoMedio:120,battitoMax:150}}],240,new Date("2026-12-18T21:00:00"));
 assert.equal(lb.sedute[0].garmin.calorieAttive,400); assert.equal(lb.sedute[0].durataMinuti,60);
 const kt=leggi("android/app/src/main/java/it/barbelldiva/coaching/HealthConnectDivaPlugin.kt");
 assert.match(kt,/ExerciseSessionRecord/); assert.match(kt,/ActiveCaloriesBurnedRecord/); assert.match(kt,/HeartRateRecord\.BPM_MAX/);
 const mf=leggi("android/app/src/main/AndroidManifest.xml");
 assert.match(mf,/READ_EXERCISE/); assert.match(mf,/READ_ACTIVE_CALORIES_BURNED/); assert.match(mf,/READ_HEART_RATE/);
 assert.match(leggi("mobile/telefono.js"),/kcal/);
});
