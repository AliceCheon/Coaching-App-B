import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sedutaPropriaPerLogbook } from "../mobile/sedute.js";
import { storicoEserciziTelefonoDa } from "../comune/numeri-telefono.js";
const leggi=(f)=>readFileSync(new URL("../"+f,import.meta.url),"utf8");

test("320.1 dettaglio proprio: 32x10 e trazioni restano",()=>{
 const r=sedutaPropriaPerLogbook({data:"2026-12-24",sessionCode:"C",week:2,status:"completed",exercises:[
  {name:"Distensione manubri su inclinata",sets:[{kg:32,reps:10,fatto:true}]},
  {name:"Trazioni alla sbarra presa supina",sets:[{reps:"x",fatto:true}]}
 ]});
 assert.equal(r.dettaglioEsercizi[0].serie[0].kg,32);
 assert.equal(r.dettaglioEsercizi[0].serie[0].reps,10);
 assert.equal(r.dettaglioEsercizi[1].serie[0].repsTesto,"x");
});

test("320.2 storico PC: trazioni senza kg non spariscono",()=>{
 const s=storicoEserciziTelefonoDa([{id:"c1",data:"2026-12-17",sessionCode:"C",week:1,status:"completed",exercises:[
  {name:"Trazioni alla sbarra presa supina",sets:[{reps:"x",fatto:true},{reps:6}]}
 ]}],5,new Date("2026-12-24T12:00:00"));
 const voce=s["trazioni alla sbarra presa supina"];
 assert.ok(voce); assert.equal(voce.occorrenze[0].settimana,1);
 assert.equal(voce.occorrenze[0].serie.length,2);
});

test("320.3 bozza immediata, copia, ricostruzione, niente scritte",()=>{
 const tel=leggi("mobile/telefono.js");
 assert.match(tel,/CHIAVE_BOZZA_LIVE_COPIA/);
 assert.match(tel,/Subito, senza attesa/);
 assert.doesNotMatch(tel,/timerBozzaLive = setTimeout\(\(\) => \{ timerBozzaLive = null; salvaBozzaLive\(\); \}, 120\)/);
 assert.match(tel,/dettaglioEsercizi/);
 assert.match(tel,/Nessuna occorrenza\./);
 assert.doesNotMatch(tel,/Nessuna occorrenza pubblicata dal PC|Appena il PC sincronizza/);
});

test("320.4 cover->aperto nativo tutto schermo, fondo scuro",()=>{
 const java=leggi("android/app/src/main/java/it/barbelldiva/coaching/MainActivity.java");
 assert.match(java,/onConfigurationChanged/);
 assert.match(java,/MATCH_PARENT/);
 assert.match(java,/setBackgroundDrawable\(new ColorDrawable\(Color\.rgb\(7, 8, 23\)\)\)/);
 assert.match(leggi("android/app/src/main/res/values/styles.xml"),/#070817/);
 assert.match(leggi("mobile/index.html"),/html,body\{width:100%;height:100%;margin:0;overflow:hidden;background:#070817\}/);
});
