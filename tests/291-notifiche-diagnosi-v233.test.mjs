import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const leggi=(p)=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("291.1 cinque promemoria orari Alice",()=>{
 const n=leggi("mobile/notifiche.js");
 for(const x of ['id: "checkin"','ora: "11:00"','id: "dopoPranzo"','ora: "14:30"','id: "questionario"','ora: "12:00"','id: "peso"','id: "misure"']) assert.ok(n.includes(x),x);
});
test("291.2 diagnosi nativa completa",()=>{
 const k=leggi("android/app/src/main/java/it/barbelldiva/coaching/PromemoriaDiva.kt");
 for(const x of ["areNotificationsEnabled","importanzaCanale","isIgnoringBatteryOptimizations","canScheduleExactAlarms","setExactAndAllowWhileIdle","provaOra","provaTraUnMinuto","ultimoEsito"]) assert.ok(k.includes(x),x);
 const p=leggi("android/app/src/main/java/it/barbelldiva/coaching/NotificheDivaPlugin.kt");
 for(const x of ["fun provaOra","fun provaTraUnMinuto","ACTION_APP_NOTIFICATION_SETTINGS","ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS","canaleImportanza","batteriaLibera"]) assert.ok(p.includes(x),x);
});
test("291.3 schermata prova e diagnosi visibili",()=>{
 const t=leggi("mobile/telefono.js"), n=leggi("mobile/notifiche.js");
 for(const x of ["data-notifiche-prova","data-notifiche-prova-minuto","data-notifiche-diagnosi","Prova notifica ora"]) assert.ok(t.includes(x),x);
 for(const x of ["canale «Promemoria della Diva»","batteria Samsung","Prova inviata"]) assert.ok(n.includes(x),x);
});
test("291.4 versione nativa 233 apkUrl Release v2.33",()=>{
 const v=JSON.parse(leggi("versione-android.json"));
 assert.equal(v.build,"b2.42-workout-nota-storico-20261222"); assert.equal(v.versionCode,237); assert.equal(v.apkUrl,"https://github.com/AliceCheon/Coaching-App-B/releases/download/v2.37/barbell-diva-2.37-v237.apk");
 assert.match(leggi("android/app/build.gradle"),/versionCode 237/);
});
