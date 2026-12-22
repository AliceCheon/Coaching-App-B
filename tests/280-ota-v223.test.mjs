/* tests/279 — OTA v2.23: aggiornamenti web automatici sicuri con rollback.
 * Simulazione completa lato JS (download da Pages finto, SHA-256 veri,
 * parcheggio finto che segue il contratto del plugin nativo OtaDiva) +
 * manifest reale su disco + guardie statiche sul nativo. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  ORIGINE_OTA, URL_MANIFEST, manifestValido, percorsoValido, decidiAggiornamento,
  aggiornamentoDisponibile, scaricaBundle, hashBundleDi, sha256Hex, testoStatoOta,
} from "../mobile/aggiornamento.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const leggi = (p) => readFileSync(join(radice, p), "utf8");

async function manifestFinto(build, contenuti) {
  const file = [];
  for (const [path, testo] of Object.entries(contenuti)) {
    const bytes = new TextEncoder().encode(testo);
    file.push({
      path, url: path === "index.html" ? "ota-intro.html" : path,
      sha256: await sha256Hex(bytes), bytes: bytes.length,
    });
  }
  return { schema: 1, build, versionCodeNativoMinimo: 222, hashBundle: await hashBundleDi(file), file };
}
function contenutiBase(extra = {}) {
  const base = {
    "index.html": "<html>intro</html>", "mobile/index.html": "<html>telefono</html>",
    "app-config-b.js": "window.BD_B={}", "mobile/app.js": "// app", "mobile/sync.js": "// sync",
    "comune/tema.js": "// tema", "comune/logbook.js": "// log", "mobile/telefono.js": "// tel",
    "comune/diva-bot.js": "// diva", "mobile/aggiornamento.js": "// ota",
  };
  return { ...base, ...extra };
}
/* Plugin finto: stesso contratto di OtaDiva/OtaDivaPlugin (in attesa ->
 * attiva non confermata alla riapertura -> conferma o rollback+rifiutata). */
function pluginFinto() {
  const stato = { buildAttiva: null, buildPrecedente: null, buildInAttesa: null,
    buildRifiutata: null, confermata: true, tentativi: 0 };
  const bundles = new Map();
  return {
    stato, bundles,
    async inizia({ build }) { bundles.set(build, new Map()); },
    async scrivi({ build, path, base64 }) {
      bundles.get(build).set(path, Buffer.from(base64, "base64").toString());
    },
    async completa({ build }) { stato.buildInAttesa = build; },
    async annulla({ build }) { bundles.delete(build); },
    riapri() { // preparaAvvio nativo
      if (stato.buildInAttesa) {
        stato.buildPrecedente = stato.buildAttiva;
        stato.buildAttiva = stato.buildInAttesa; stato.buildInAttesa = null;
        stato.confermata = false; stato.tentativi = 1;
      } else if (stato.buildAttiva && !stato.confermata) {
        stato.tentativi++;
        if (stato.tentativi > 2) this.rollback();
      }
    },
    conferma() { stato.confermata = true; stato.tentativi = 0; },
    rollback() {
      stato.buildRifiutata = stato.buildAttiva;
      bundles.delete(stato.buildAttiva);
      stato.buildAttiva = stato.buildPrecedente; stato.buildPrecedente = null;
      stato.confermata = true; stato.tentativi = 0;
    },
  };
}
const fetchDa = (contenuti, guasta = null) => async (url) => {
  assert.ok(url.startsWith(ORIGINE_OTA), "download fuori origine: " + url);
  const rel = url.slice(ORIGINE_OTA.length).split("?")[0];
  const path = rel === "ota-intro.html" ? "index.html" : rel;
  let testo = contenuti[path];
  if (testo === undefined) return { ok: false, status: 404 };
  if (guasta === path) testo = testo + "MANOMESSO";
  const bytes = new TextEncoder().encode(testo);
  return { ok: true, arrayBuffer: async () => bytes.buffer };
};

test("279.1 update felice: scarica, verifica, parcheggia, applica alla riapertura, conferma", async () => {
  const contenuti = contenutiBase({ "mobile/telefono.js": "// tel nuovo" });
  const manifest = await manifestFinto("b2.31-fix-20261220", contenuti);
  const plugin = pluginFinto();
  const decisione = decidiAggiornamento(
    { buildCorrente: "b2.31-sync-identita-20261219", versionCodeInstallato: 222 }, manifest);
  assert.equal(decisione.azione, "scarica");
  const esito = await scaricaBundle({ manifest, fetchFn: fetchDa(contenuti), plugin });
  assert.equal(esito.ok, true);
  assert.equal(plugin.stato.buildInAttesa, "b2.31-fix-20261220");
  assert.equal(plugin.bundles.get("b2.31-fix-20261220").get("mobile/telefono.js"), "// tel nuovo");
  plugin.riapri(); // riapertura: applica, in prova
  assert.equal(plugin.stato.buildAttiva, "b2.31-fix-20261220");
  assert.equal(plugin.stato.confermata, false);
  plugin.conferma(); // schermata renderizzata
  assert.equal(plugin.stato.confermata, true);
  // già aggiornata: non riscarica
  assert.equal(decidiAggiornamento(
    { buildCorrente: "b2.31-fix-20261220", buildAttiva: "b2.31-fix-20261220", versionCodeInstallato: 222 },
    manifest).azione, "gia-aggiornato");
});

test("279.2 hash errato: tutto scartato, niente in attesa, versione attuale intatta", async () => {
  const contenuti = contenutiBase();
  const manifest = await manifestFinto("b2.31-fix-20261220", contenuti);
  const plugin = pluginFinto();
  const esito = await scaricaBundle({
    manifest, fetchFn: fetchDa(contenuti, "mobile/telefono.js"), plugin });
  assert.equal(esito.ok, false);
  assert.match(esito.motivo, /SHA-256 diverso|byte diversi/);
  assert.equal(plugin.stato.buildInAttesa, null);
  assert.equal(plugin.bundles.has("b2.31-fix-20261220"), false);
});

test("279.3 rollback: avvio mai confermato -> indietro da sola e build rifiutata", async () => {
  const contenuti = contenutiBase();
  const manifest = await manifestFinto("b2.25-rotto-20261220", contenuti);
  const plugin = pluginFinto();
  plugin.stato.buildAttiva = "b2.53-passo122b-fix-etichette-anagrafica-20261222"; plugin.stato.confermata = true;
  await scaricaBundle({ manifest, fetchFn: fetchDa(contenuti), plugin });
  plugin.riapri(); // 1° avvio rotto: non conferma
  plugin.riapri(); // 2° avvio rotto
  assert.equal(plugin.stato.buildAttiva, "b2.25-rotto-20261220");
  plugin.riapri(); // oltre il limite: rollback automatico
  assert.equal(plugin.stato.buildAttiva, "b2.53-passo122b-fix-etichette-anagrafica-20261222");
  assert.equal(plugin.stato.buildRifiutata, "b2.25-rotto-20261220");
  // e non la riscarica in loop
  assert.equal(decidiAggiornamento(
    { buildCorrente: "b2.31-sync-identita-20261219", buildRifiutata: "b2.25-rotto-20261220", versionCodeInstallato: 222 },
    manifest).azione, "rifiutata");
  assert.match(testoStatoOta(plugin.stato, "b2.53-passo122b-fix-etichette-anagrafica-20261222"), /tornata indietro da sola/);
});

test("279.4 sicurezza: solo percorsi bundle noti, niente fughe o codice arbitrario", async () => {
  for (const p of ["../segreto.js", "/etc/passwd", "desktop/app-v31.js", "android/app/build.gradle",
    "mobile/../../x.js", "mobile/evil.apk", "mobile/evil.exe", "ota-manifest.json"]) {
    assert.equal(percorsoValido(p), false, p);
  }
  for (const p of ["index.html", "app-config-b.js", "mobile/index.html", "comune/font/x.woff2"]) {
    assert.equal(percorsoValido(p), true, p);
  }
  const contenuti = contenutiBase({ "desktop/app-v31.js": "// pc" });
  const manifest = await manifestFinto("b2.31-fix-20261220", contenuti);
  assert.equal(manifestValido(manifest).ok, false);
  assert.equal(decidiAggiornamento(
    { buildCorrente: "b2.31-sync-identita-20261219", versionCodeInstallato: 222 }, manifest).azione, "non-valido");
  assert.equal(URL_MANIFEST, "https://alicecheon.github.io/Coaching-App-B/ota-manifest.json");
});

test("279.5 banner APK solo per nativo richiesto maggiore; web non basta", () => {
  const apk = "https://github.com/AliceCheon/Coaching-App-B/releases/download/v2.23/app.apk";
  // solo web nuovo, nativo richiesto uguale: niente banner
  assert.equal(aggiornamentoDisponibile(222,
    { build: "b2.31-fix-20261220", versionCode: 223, versionCodeNativoRichiesto: 222, apkUrl: apk }), false);
  // nativo nuovo richiesto + apk reale: banner
  assert.equal(aggiornamentoDisponibile(222,
    { versionCodeNativoRichiesto: 223, apkUrl: apk }), true);
  // nativo nuovo ma apkUrl vuoto (Release non pronta): niente banner verso 404
  assert.equal(aggiornamentoDisponibile(222,
    { versionCodeNativoRichiesto: 223, apkUrl: "" }), false);
  const v = JSON.parse(leggi("versione-android.json"));
  assert.equal(v.build, "b2.53-passo122b-fix-etichette-anagrafica-20261222");
  assert.equal(v.versionCode, 237);
  assert.equal(v.versionCodeNativoRichiesto, 237);
  assert.equal(v.apkUrl,"https://github.com/AliceCheon/Coaching-App-B/releases/download/v2.37/barbell-diva-2.37-v237.apk");
  assert.equal(aggiornamentoDisponibile(233, v), true); // v2.37 rilasciata: chi è sotto 237 vede il banner verso l'APK reale
  assert.equal(aggiornamentoDisponibile(237, v), false);
});

test("279.6 bundle che richiede nativo nuovo non si applica: serve APK", async () => {
  const manifest = await manifestFinto("b2.31-fix-20261220", contenutiBase());
  manifest.versionCodeNativoMinimo = 223;
  assert.equal(decidiAggiornamento(
    { buildCorrente: "b2.31-sync-identita-20261219", versionCodeInstallato: 222 }, manifest).azione, "serve-apk");
  // downgrade mai
  const vecchio = await manifestFinto("b2.21-vecchio-20261218", contenutiBase());
  assert.equal(decidiAggiornamento(
    { buildCorrente: "b2.31-sync-identita-20261219", versionCodeInstallato: 222 }, vecchio).azione, "gia-aggiornato");
});

test("279.7 manifest reale: hash di ogni file tornano coi file del repo", async () => {
  const manifest = JSON.parse(leggi("ota-manifest.json"));
  assert.equal(manifestValido(manifest).ok, true, manifestValido(manifest).motivo);
  assert.equal(manifest.build, "b2.53-passo122b-fix-etichette-anagrafica-20261222");
  assert.equal(manifest.versionCodeNativoMinimo, 237);
  assert.ok(manifest.file.length >= 150, "file nel bundle: " + manifest.file.length);
  for (const voce of manifest.file) {
    const contenuto = readFileSync(join(radice, voce.url));
    assert.equal(contenuto.length, voce.bytes, voce.path);
    assert.equal(createHash("sha256").update(contenuto).digest("hex"), voce.sha256, voce.path);
  }
  assert.equal(await hashBundleDi(manifest.file), manifest.hashBundle);
  assert.match(leggi("scripts/genera-manifest-ota.mjs"), /ota-intro\.html/);
  assert.match(leggi("scripts/bump-b.sh"), /genera-manifest-ota/);
});

test("279.8 nativo: applica prima di super, watchdog, rollback, riverifica hash, reset su APK nuovo", () => {
  const main = leggi("android/app/src/main/java/it/barbelldiva/coaching/MainActivity.java");
  assert.ok(main.indexOf("OtaDiva.preparaAvvio(this)") < main.indexOf("super.onCreate"),
    "preparaAvvio deve stare prima di super.onCreate");
  assert.match(main, /registerPlugin\(OtaDivaPlugin\.class\)/);
  assert.match(main, /watchdogOta/);
  assert.match(main, /__BD_AVVIO_OK/);
  assert.match(main, /setServerAssetPath\("public"\)/);
  const ota = leggi("android/app/src/main/java/it/barbelldiva/coaching/OtaDiva.java");
  assert.match(ota, /MAX_AVVII_SENZA_CONFERMA = 2/);
  assert.match(ota, /buildRifiutata/);
  assert.match(ota, /versionCodeVisto/); // APK nuovo azzera i bundle OTA
  assert.match(ota, /CapWebViewSettings/);
  assert.doesNotMatch(ota, /clearHistory|deleteAllData/);
  const plugin = leggi("android/app/src/main/java/it/barbelldiva/coaching/OtaDivaPlugin.java");
  assert.match(plugin, /OtaDiva\.sha256\(f\)\.equals/); // riverifica nativa su disco
  assert.match(plugin, /getCanonicalPath/);
  assert.match(leggi("android/app/build.gradle"), /versionCode 237/);
  assert.match(leggi("android/app/build.gradle"), /versionName "2\.37"/);
  assert.match(leggi("app-config-b.js"), /build: "b2.53-passo122b-fix-etichette-anagrafica-20261222"/);
  assert.match(leggi("app-config-b.js"), /versionCodeAndroid: 237/);
});

test("279.9 stato visibile in Altro + conferma avvio + cover intatta", () => {
  const tel = leggi("mobile/telefono.js");
  assert.match(tel, /BD_OTA \? window\.BD_OTA\.cardHtml\(\)/);
  assert.match(tel, /Aggiornamenti automatici/);
  const agg = leggi("mobile/aggiornamento.js");
  assert.match(agg, /data-ota-stato/);
  assert.match(agg, /data-ota-controlla/);
  assert.match(agg, /data-ota-rollback/);
  assert.match(agg, /confermaAvvio/);
  assert.match(agg, /alicecheon\.github\.io/);
  assert.doesNotMatch(agg, /raw\.githubusercontent/);
  const html = leggi("mobile/index.html");
  assert.match(html, /Proposta A scelta da Alice/);
  assert.match(html, /html\.schermo-cover #telefono\{width:100vw!important;height:100dvh!important/);
  assert.ok(existsSync(join(radice, "ota-intro.html")));
});
