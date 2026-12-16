/* tests/260 — fondazione APK Android + Health Connect + cover screen Z Flip7. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { dettagliDaHealthConnect, importaHealthConnect, pluginHealthConnect } from "../mobile/health-connect.js";
import { aggiornamentoDisponibile } from "../mobile/aggiornamento.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const leggi = (p) => readFileSync(join(radice, p), "utf8");

test("260.1 Health Connect diventa gli stessi dettagli check-in, con fonte", () => {
  const letto = dettagliDaHealthConnect(
    { passi: 8500, oreSonno: 7.456, battitoRiposo: 58.4, pesoKg: 63.54 }, "2026-12-17");
  assert.equal(letto.dettagli.passi, 8500);
  assert.equal(letto.dettagli.oreSonno, 7.46);
  assert.equal(letto.dettagli.battitoRiposo, 58);
  assert.deepEqual(letto.dettagli.peso, { data: "2026-12-17", kg: 63.5, nota: "da Health Connect/Garmin" });
  assert.equal(letto.dettagli.salute.fonte, "Health Connect (Garmin)");
  assert.match(dettagliDaHealthConnect({}, "2026-12-17").errore, /non ha dati/);
});

test("260.2 sul web fallback onesto, nessun plugin finto", async () => {
  assert.equal(pluginHealthConnect({ Capacitor: { isNativePlatform: () => false, Plugins: {} } }), null);
  const esito = await importaHealthConnect({ finestra: {}, documento: { querySelector: () => null } });
  assert.equal(esito.ok, false);
  assert.match(esito.motivo, /solo nell'app Android/);
});

test("260.3 Capacitor impacchetta mobile esistente, package e nome giusti", () => {
  const cfg = JSON.parse(leggi("capacitor.config.json"));
  assert.equal(cfg.appId, "it.barbelldiva.coaching");
  assert.equal(cfg.appName, "Barbell Diva");
  assert.equal(cfg.webDir, "www-android");
  const pkg = JSON.parse(leggi("package.json"));
  assert.ok(pkg.dependencies["@capacitor/core"]);
  assert.ok(pkg.dependencies["@capacitor/android"]);
  assert.match(pkg.scripts["android:debug"], /assembleDebug/);
  assert.match(leggi("scripts/prepara-android.mjs"), /mobile/);
  assert.match(leggi("scripts/prepara-android.mjs"), /comune/);
});

test("260.4 manifest: permessi minimi lettura, rationale, resizeable senza aspect lock", () => {
  const m = leggi("android/app/src/main/AndroidManifest.xml");
  for (const p of ["READ_STEPS", "READ_SLEEP", "READ_RESTING_HEART_RATE", "READ_WEIGHT"]) {
    assert.match(m, new RegExp("android\\.permission\\.health\\." + p));
  }
  assert.doesNotMatch(m, /android\.permission\.health\.WRITE_/);
  assert.match(m, /PermissionsRationaleActivity/);
  assert.match(m, /VIEW_PERMISSION_USAGE/);
  assert.match(m, /resizeableActivity="true"/);
  assert.doesNotMatch(m, /android:maxAspectRatio|android:minAspectRatio|android:screenOrientation/);
  assert.match(leggi("android/app/build.gradle"), /connect-client:1\.1\.0/);
  assert.ok(existsSync(join(radice, "android/app/src/main/java/it/barbelldiva/coaching/HealthConnectDivaPlugin.kt")));
});

test("260.5 Z Flip7 cover screen quasi quadrato riempie tutto, niente banda nera", () => {
  const html = leggi("mobile/index.html");
  assert.match(html, /viewport-fit=cover/);
  assert.match(html, /@media \(min-aspect-ratio:4\/5\) and \(max-aspect-ratio:6\/5\)/);
  assert.match(html, /948x1048/);
  assert.match(html, /#telefono\{width:100%;height:100%;max-width:none;margin:0;border-radius:0\}/);
  assert.match(html, /safe-area-inset-bottom/);
  assert.match(html, /height:100%;min-height:0/);
});

test("260.6 avvio APK va al file mobile/index.html, non alla cartella", () => {
  const script = leggi("scripts/prepara-android.mjs");
  assert.match(script, /content="1; url=\.\/mobile\/index\.html\?v=b2\.00-aggiornamento-20261217"/);
  assert.match(script, /location\.replace\("\.\/mobile\/index\.html\?v=b2\.00-aggiornamento-20261217"\)/);
  assert.match(script, /Cache-Control" content="no-cache/);
  assert.doesNotMatch(script, /url=\.\/mobile\/"|location\.replace\("\.\/mobile\/"\)/);
});

test("260.7 banner solo se versionCode pubblicato maggiore e link APK valido", () => {
  const url = "https://github.com/AliceCheon/Coaching-App-B/releases/download/v2.01/app-debug.apk";
  assert.equal(aggiornamentoDisponibile(200, { versionCode: 201, apkUrl: url }), true);
  assert.equal(aggiornamentoDisponibile(200, { versionCode: 200, apkUrl: url }), false);
  assert.equal(aggiornamentoDisponibile(200, { versionCode: 199, apkUrl: url }), false);
  assert.equal(aggiornamentoDisponibile(200, { versionCode: 201, apkUrl: "" }), false);
  assert.equal(aggiornamentoDisponibile(200, { versionCode: 201 }), false);
  assert.equal(aggiornamentoDisponibile(undefined, { versionCode: 201, apkUrl: url }), false);
  const v = JSON.parse(leggi("versione-android.json"));
  assert.equal(v.versionCode, 200);
  assert.equal(v.build, "b2.00-aggiornamento-20261217");
  assert.equal(v.apkUrl, "");
  assert.equal(aggiornamentoDisponibile(200, v), false);
  assert.match(leggi("mobile/aggiornamento.js"), /BD_B\?\.versionCodeAndroid/);
});

test("260.8 intro APK BD rosa-viola come splash premium, senza bloccare avvio", () => {
  const script = leggi("scripts/prepara-android.mjs");
  assert.match(script, /class="monogram" aria-hidden="true">BD</);
  assert.match(script, /linear-gradient\(135deg,#ff4fa3,#a855f7\)/);
  assert.match(script, /BARBELL DIVA/);
  assert.match(script, /Lift\. Slay\. Repeat\./);
  assert.match(script, /setTimeout\(function\(\)\{location\.replace\("\.\/mobile\/index\.html\?v=b2\.00-aggiornamento-20261217"\)\},650\)/);
  const splash = leggi("android/app/src/main/res/drawable/splash.xml");
  assert.match(splash, /splash_bd_sfondo/);
  assert.match(splash, /splash_bd_lettere/);
  assert.match(leggi("android/app/src/main/res/drawable/splash_bd_sfondo.xml"), /#FF4FA3[\s\S]*#A855F7/);
  assert.match(leggi("android/app/src/main/res/drawable/splash_bd_lettere.xml"), /#FFF7FC/);
});

test("260.9 versione Android nuova a ogni APK e cache WebView svuotata al cambio versione", () => {
  const gradle = leggi("android/app/build.gradle");
  assert.match(gradle, /versionCode 200/);
  assert.match(gradle, /versionName "2\.00"/);
  assert.match(leggi("app-config-b.js"), /build: "b2\.00-aggiornamento-20261217"/);
  const main = leggi("android/app/src/main/java/it/barbelldiva/coaching/MainActivity.java");
  assert.match(main, /clearCache\(true\)/);
  assert.match(main, /versionCodeVista/);
  assert.doesNotMatch(main, /clearHistory|deleteAllData|WebStorage/);
});
