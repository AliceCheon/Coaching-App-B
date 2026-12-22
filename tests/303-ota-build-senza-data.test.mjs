import test from "node:test"; import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildPiuNuova, chiaveBuild, decidiAggiornamento } from "../mobile/aggiornamento.js";
const leggi = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

/* Caso Alice 22/12/2026: telefono fermo a b2.37 (datata), main/Pages a
 * b2.42-passo112-overview-reset (build PC di Sparki, SENZA data in coda).
 * Il vecchio confronto richiedeva la data e rispondeva «già aggiornato»:
 * tastiera vecchia, scheda D e Diva fluttuante restavano sul telefono. */
test("303.1 build senza data più nuova viene riconosciuta", () => {
  assert.equal(buildPiuNuova("b2.42-passo112-overview-reset", "b2.37-notifiche-vere-20261221"), true);
  assert.equal(buildPiuNuova("b2.38-passo107-progressioni", "b2.37-notifiche-vere-20261221"), true);
  /* Niente downgrade: numero minore non passa, datata o no. */
  assert.equal(buildPiuNuova("b2.37-notifiche-vere-20261221", "b2.42-passo112-overview-reset"), false);
  assert.equal(buildPiuNuova("b2.41-passo111-archivio-foto", "b2.53-passo122b-fix-etichette-anagrafica-20261222"), false);
  /* A parità di numero la datata sblocca chi ha la stessa build senza data. */
  assert.equal(buildPiuNuova("b2.53-passo122b-fix-etichette-anagrafica-20261222", "b2.42-passo112-overview-reset"), true);
  assert.deepEqual(chiaveBuild("b2.42-passo112-overview-reset"), [2, 42, 0]);
  assert.equal(chiaveBuild("niente"), null);
});

test("303.2 decisione OTA dal manifest vero contro telefono b2.37", () => {
  const manifest = JSON.parse(leggi("ota-manifest.json"));
  const decisione = decidiAggiornamento(
    { buildCorrente: "b2.37-notifiche-vere-20261221", versionCodeInstallato: 237 }, manifest);
  assert.equal(decisione.azione, "scarica");
  /* La build pubblicata resta datata: è lei che sblocca i telefoni vecchi
   * che girano ancora il confronto rigido. */
  assert.match(manifest.build, /-\d{8}$/);
  const versione = JSON.parse(leggi("versione-android.json"));
  assert.equal(versione.build, manifest.build);
  assert.match(leggi("app-config-b.js"), new RegExp('build: "' + manifest.build + '"'));
});

test("303.3 testo Fitdays senza passi vecchi", () => {
  const telefono = leggi("mobile/telefono.js");
  assert.doesNotMatch(telefono, /installa v2\.28 dal banner/);
  assert.match(telefono, /La composizione non è ancora arrivata/);
});
