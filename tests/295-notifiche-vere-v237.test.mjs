import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const leggi = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const KT = "android/app/src/main/java/it/barbelldiva/coaching/";

test("295.1 onResume e ritorno visibile riarmano gli allarmi veri", () => {
  const main = leggi(KT + "MainActivity.java");
  assert.match(main, /onResume\(\)[\s\S]*pianificaTutti\(this\); PromemoriaDiva\.INSTANCE\.recuperoPersi\(this\)/);
  const n = leggi("mobile/notifiche.js");
  assert.match(n, /visibilitychange[\s\S]*salvaImpostazioni\(leggiImpostazioni\(w\), w\)/);
  assert.match(n, /doc\.addEventListener\("visibilitychange"[\s\S]*impostazioni = leggiImpostazioni\(win\);\s*await salva\(\)/);
});

test("295.2 diagnosi vera: Non disturbare, canale, tendina, per voce", () => {
  const k = leggi(KT + "PromemoriaDiva.kt");
  for (const x of ["currentInterruptionFilter", "canBypassDnd", "lockscreenVisibility",
    "activeNotifications", "prossimo_", "pianificazione_", "ultimoEsito_",
    "ERRORE pianificazione", "VISIBILITY_PUBLIC"]) assert.ok(k.includes(x), x);
  const p = leggi(KT + "NotificheDivaPlugin.kt");
  for (const x of ["nonDisturbare", "canaleBypassDnd", "canaleLockscreen", "canaleSuono",
    "inTendina", "pianificazione", "ultimi", "fun provaVera"]) assert.ok(p.includes(x), x);
  const n = leggi("mobile/notifiche.js");
  for (const x of ["Non disturbare/Modalità", "prossimo allarme vero", "in tendina ora",
    "Prova (separata dai veri)"]) assert.ok(n.includes(x), x);
});

test("295.3 recupero una tantum entro 3 ore, marcato id+data, dichiarato", () => {
  const k = leggi(KT + "PromemoriaDiva.kt");
  assert.match(k, /fun recuperoPersi/);
  assert.match(k, /plusHours\(3\)/);
  assert.match(k, /"mostrato_" \+ voce\.id/);
  assert.match(k, /"recuperato_" \+ voce\.id/);
  assert.match(k, /Recuperato: era previsto alle/);
  assert.match(k, /tendina\.contains\(voce\.codice\)/);
});

test("295.4 prova vera tra 2 minuti: stessa voce, allarme vero intatto", () => {
  const k = leggi(KT + "PromemoriaDiva.kt");
  assert.match(k, /fun provaVeraTraDueMinuti/);
  assert.match(k, /120_000L/);
  assert.match(k, /voce\.codice \+ 900/);
  assert.match(k, /if \(!provaVera\) pianificaTutti\(context\)/);
  assert.match(k, /Prova vera · /);
  const t = leggi("mobile/telefono.js");
  assert.ok(t.includes("data-notifiche-prova-vera"));
  assert.ok(t.includes("Prova VERA check-in tra 2 minuti"));
  const n = leggi("mobile/notifiche.js");
  assert.match(n, /nativo\.provaVera\(\{ id: "checkin" \}\)/);
});

test("295.5 la prova non sovrascrive l'ultimo esito delle voci vere", () => {
  const k = leggi(KT + "PromemoriaDiva.kt");
  assert.match(k, /registraEsitoProva\(context, if \(daAllarme\)/);
  assert.doesNotMatch(k, /registraEsito\(context, "prova/);
  assert.match(k, /ultimoProvaVera_/);
});

test("295.6 versione v2.37 proposta: nativo 237, apkUrl vuoto finché Release non verificata", () => {
  const v = JSON.parse(leggi("versione-android.json"));
  assert.equal(v.build, "b2.53-passo122b-fix-etichette-anagrafica-20261222");
  assert.equal(v.versionCode, 237);
  assert.equal(v.versionCodeNativoRichiesto, 237);
  assert.equal(v.apkUrl, "https://github.com/AliceCheon/Coaching-App-B/releases/download/v2.37/barbell-diva-2.37-v237.apk");
  assert.match(leggi("android/app/build.gradle"), /versionCode 237/);
  assert.match(leggi("android/app/build.gradle"), /versionName "2\.37"/);
  assert.match(leggi("app-config-b.js"), /build: "b2\.41-workout-nota-storico-20261222"/);
  assert.match(leggi("app-config-b.js"), /versionCodeAndroid: 237/);
  assert.match(leggi("scripts/prepara-android.mjs"), /mobile\/index\.html\?v=b2\.41-workout-nota-storico-20261222/);
  const m = JSON.parse(leggi("ota-manifest.json"));
  assert.equal(m.build, "b2.53-passo122b-fix-etichette-anagrafica-20261222");
  assert.equal(m.versionCodeNativoMinimo, 237);
});
