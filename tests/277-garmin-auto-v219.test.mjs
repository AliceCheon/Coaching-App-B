import test from "node:test"; import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { importaHealthConnect, importaHealthConnectAutomatico, statoImportAutomatico, INTERVALLI_AUTO_MS } from "../mobile/health-connect.js";
const leggi=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

function fintoArchivio(){ const m=new Map(); return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v))}; }
function scena(datiPlugin){
 const campi={"#saluteData":{value:"2026-12-18"},"#salutePassi":{},'[data-dettagli-stato="salute"]':{},'[data-health-auto-stato]':{}};
 const chiamate={plugin:[],salva:0,patch:[]};
 const db={collection:()=>({doc:()=>({collection:()=>({where:()=>({get:async()=>({docs:[{ref:{set:async(p)=>{chiamate.patch.push(p);}}}]})})})})})};
 const win={BD_SYNC:{collega:async()=>({db,uid:"u1"}),salvaDettagli:async()=>{chiamate.salva+=1;}},firebase:{},BD_B:{}};
 const plugin={leggiGiorno:async(a)=>{chiamate.plugin.push(a); if(datiPlugin instanceof Error) throw datiPlugin; return datiPlugin;}};
 return {campi,chiamate,win,plugin,doc:{querySelector:s=>campi[s]||null},archivio:fintoArchivio()};
}
const DATI={passi:9000,oreSonno:7.5,battitoRiposo:58,allenamentoGarmin:{durataMinuti:60,calorieAttive:400,battitoMedio:120,battitoMax:150}};
const T0=new Date("2026-12-18T21:00:00").getTime();

test("277.1 automatico silenzioso, throttle apertura/altro, fine-workout sempre",async()=>{
 const s=scena(DATI);
 const r1=await importaHealthConnectAutomatico({finestra:s.win,documento:s.doc,plugin:s.plugin,archivio:s.archivio,motivo:"apertura",adesso:T0});
 assert.equal(r1.ok,true); assert.equal(s.chiamate.plugin[0].silenzioso,true); assert.equal(s.chiamate.salva,1);
 /* riapertura dopo 1 minuto: niente ripetizione */
 const r2=await importaHealthConnectAutomatico({finestra:s.win,documento:s.doc,plugin:s.plugin,archivio:s.archivio,motivo:"apertura",adesso:T0+60000});
 assert.equal(r2.saltato,true); assert.equal(s.chiamate.plugin.length,1);
 /* Altro dopo 1 minuto: ancora dentro i 2 minuti */
 const r3=await importaHealthConnectAutomatico({finestra:s.win,documento:s.doc,plugin:s.plugin,archivio:s.archivio,motivo:"altro",adesso:T0+60000});
 assert.equal(r3.saltato,true);
 /* fine workout: parte sempre, anche subito dopo */
 const r4=await importaHealthConnectAutomatico({finestra:s.win,documento:s.doc,plugin:s.plugin,archivio:s.archivio,motivo:"fine-workout",adesso:T0+70000});
 assert.equal(r4.ok,true); assert.equal(s.chiamate.plugin.length,2);
 assert.equal(INTERVALLI_AUTO_MS.apertura,15*60*1000); assert.equal(INTERVALLI_AUTO_MS.altro,2*60*1000); assert.equal(INTERVALLI_AUTO_MS["fine-workout"],0);
});

test("277.2 idempotenza: stessi valori non si riscrivono, valori nuovi sì",async()=>{
 const s=scena(DATI);
 await importaHealthConnectAutomatico({finestra:s.win,documento:s.doc,plugin:s.plugin,archivio:s.archivio,motivo:"fine-workout",adesso:T0});
 assert.equal(s.chiamate.salva,1); assert.equal(s.chiamate.patch.length,1);
 const r=await importaHealthConnectAutomatico({finestra:s.win,documento:s.doc,plugin:s.plugin,archivio:s.archivio,motivo:"fine-workout",adesso:T0+60000});
 assert.equal(r.ok,true); assert.equal(r.giaSalvato,true);
 assert.equal(s.chiamate.salva,1,"nessuna riscrittura dettagli");
 assert.equal(s.chiamate.patch.length,1,"nessun ri-aggancio duplicato");
 assert.match(s.campi['[data-dettagli-stato="salute"]'].textContent,/già aggiornato/);
 /* passi cambiati: si aggiorna lo stesso documento del giorno */
 const s2plugin={leggiGiorno:async()=>({...DATI,passi:9500})};
 const r2=await importaHealthConnectAutomatico({finestra:s.win,documento:s.doc,plugin:s2plugin,archivio:s.archivio,motivo:"fine-workout",adesso:T0+120000});
 assert.equal(r2.giaSalvato,false); assert.equal(s.chiamate.salva,2);
});

test("277.3 senza permessi: automatico onesto senza popup, manuale resta fallback",async()=>{
 const s=scena(new Error("Permessi Health Connect non ancora concessi."));
 const r=await importaHealthConnectAutomatico({finestra:s.win,documento:s.doc,plugin:s.plugin,archivio:s.archivio,motivo:"altro",adesso:T0});
 assert.equal(r.ok,false); assert.equal(s.chiamate.plugin[0].silenzioso,true);
 assert.match(r.motivo,/premi una volta «Importa da Health Connect»/);
 assert.match(statoImportAutomatico({archivio:s.archivio}),/Ultimo import automatico/);
 /* manuale: silenzioso false (chiede i permessi) e ignora il throttle */
 const s2=scena(DATI);
 const rm=await importaHealthConnect({finestra:s2.win,documento:s2.doc,plugin:s2.plugin,archivio:s.archivio,adesso:T0+1000});
 assert.equal(rm.ok,true); assert.equal(s2.chiamate.plugin[0].silenzioso,false);
});

test("277.4 web: automatico saltato senza errori inventati",async()=>{
 const r=await importaHealthConnectAutomatico({finestra:{},documento:{querySelector:()=>null},motivo:"apertura",adesso:T0});
 assert.equal(r.ok,false); assert.equal(r.saltato,true); assert.match(r.motivo,/solo nell'app Android/);
});

test("277.5 trigger nei tre momenti + plugin silenzioso + build v2.20",()=>{
 const tel=leggi("mobile/telefono.js");
 assert.match(tel,/provaImportGarminAutomatico\("altro"\)/);
 assert.match(tel,/provaImportGarminAutomatico\("fine-workout", esito\.data\)/);
 assert.match(tel,/data-health-auto-stato/); assert.match(tel,/data-garmin-auto-stato/);
 assert.match(tel,/data-health-connect/,"pulsante manuale resta");
 const hc=leggi("mobile/health-connect.js");
 assert.match(hc,/motivo: "apertura"/); assert.match(hc,/setTimeout/);
 const kt=leggi("android/app/src/main/java/it/barbelldiva/coaching/HealthConnectDivaPlugin.kt");
 assert.match(kt,/getBoolean\("silenzioso"/);
 const v=JSON.parse(leggi("versione-android.json"));
 assert.equal(v.build,"b2.42-workout-nota-storico-20261222"); assert.equal(v.versionCode, 237); assert.equal(v.apkUrl,"https://github.com/AliceCheon/Coaching-App-B/releases/download/v2.37/barbell-diva-2.37-v237.apk");
 assert.match(leggi("android/app/build.gradle"),/versionCode 237/);
 assert.match(leggi("android/app/build.gradle"),/versionName "2\.37"/);
 assert.match(leggi("app-config-b.js"),/b2.42-workout-nota-storico-20261222/);
 /* cover full-screen e Diva Bot intatti */
 assert.match(leggi("mobile/index.html"),/html\.schermo-cover #telefono\{width:100vw!important;height:100dvh!important/);
});
