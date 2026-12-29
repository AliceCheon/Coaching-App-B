/* tests/336 — v2.90 (Alice, 29/12/2026)
 * «Il metro Fitdays mi genera un file immagine con le circonferenze: voglio
 * che l'app prenda quel file e trascriva le misure dentro Misure
 * circonferenze, con la data che c'e' scritta dentro.»
 * Qui si tiene fermo: il lettore puro legge il report «Dati misurati» (letto
 * diretto dallo screenshot del 24/12/2026), non inventa numeri, fa la media
 * L/R dove l'app ha un campo solo, non confonde WHR/punteggio; e l'app ha il
 * tasto, l'input immagine, il modulo OCR e il plugin Android registrato.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { leggiFitdays, voceDaEtichetta, dataDi, oraDi, testoFitdays } from "../comune/fitdays-immagine.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const leggi = (rel) => readFileSync(join(radice, rel), "utf8");

/* Il testo come lo restituisce l'OCR dello screenshot Fitdays allegato. */
const OCR_RIGHE = [
  "Fitdays",
  "Dati misurati",
  "Alice 24/12/2026 15:24",
  "Spalla",
  "50.3 cm",
  "Petto",
  "85.8 cm",
  "Vita",
  "74.2 cm",
  "Fianchi",
  "104.1 cm",
  "L Braccio",
  "50.3 cm",
  "R Braccio",
  "32.4 cm",
  "L Coscia",
  "56.9 cm",
  "R Coscia",
  "60.3 cm",
  "L Polpaccio",
  "36.6 cm",
  "R Polpaccio",
  "37.3 cm",
  "WHR",
  "0.71",
  "Punteggio della ci",
  "14",
  "Conosci completamente il tuo corpo"
].join("\n");

const OCR_UNA_RIGA = "Alice 24/12/2026 15:24\nSpalla 50.3 cm\nPetto 85,8 cm\nVita 74.2 cm\nFianchi 104.1 cm\nL Braccio 50.3 cm\nR Braccio 32.4 cm\nL Coscia 56.9 cm\nR Coscia 60.3 cm\nL Polpaccio 36.6 cm\nR Polpaccio 37.3 cm\nWHR 0.71";

test("336.1 report Fitdays a righe: data, ora e misure giuste", () => {
  const e = leggiFitdays(OCR_RIGHE);
  assert.equal(e.ok, true, e.motivo);
  assert.equal(e.data, "2026-12-24");
  assert.equal(e.ora, "15:24");
  assert.equal(e.misure.spalle, 50.3);
  assert.equal(e.misure.torace, 85.8);
  assert.equal(e.misure.vita, 74.2);
  assert.equal(e.misure.fianchi, 104.1);
  assert.ok(Math.abs(e.misure.braccio_rilassato - 41.35) < 0.02, "braccio = media L/R: " + e.misure.braccio_rilassato);
  assert.equal(e.misure.polpaccio_sx, 36.6);
  assert.equal(e.misure.polpaccio_dx, 37.3);
  assert.ok(Math.abs(e.misure.polpaccio - 36.95) < 0.02, "polpaccio = media L/R: " + e.misure.polpaccio);
  assert.equal(e.voci.braccio_sx, 50.3);
  assert.equal(e.voci.braccio_dx, 32.4);
  assert.equal(e.voci.coscia_sx, 56.9);
  assert.equal(e.voci.coscia_dx, 60.3);
  assert.deepEqual(Object.keys(e.misure).sort(), ["braccio_rilassato", "fianchi", "polpaccio", "polpaccio_dx", "polpaccio_sx", "spalle", "torace", "vita"].sort());
  assert.equal("whr" in e.voci, false, "WHR non e' una circonferenza");
  const m = testoFitdays(e);
  assert.match(m, /24\/12\/2026/);
  assert.match(m, /media di L 36,6 e R 37,3/);
});

test("336.2 stesso report su una riga e con la virgola italiana", () => {
  const e = leggiFitdays(OCR_UNA_RIGA);
  assert.equal(e.ok, true, e.motivo);
  assert.equal(e.data, "2026-12-24");
  assert.equal(e.misure.torace, 85.8);
  assert.equal(e.misure.fianchi, 104.1);
  assert.ok(Math.abs(e.misure.polpaccio - 36.95) < 0.02);
});

test("336.3 etichette, date e ora: solo cio' che si legge davvero", () => {
  assert.deepEqual(voceDaEtichetta("Spalla"), { chiave: "spalle" });
  assert.deepEqual(voceDaEtichetta("Petto"), { chiave: "torace" });
  assert.deepEqual(voceDaEtichetta("L Coscia"), { chiave: "coscia_sx" });
  assert.deepEqual(voceDaEtichetta("R Polpaccio"), { chiave: "polpaccio_dx" });
  assert.deepEqual(voceDaEtichetta("Radice coscia DX"), { chiave: "radice_coscia_dx" });
  assert.equal(voceDaEtichetta("WHR"), null);
  assert.equal(voceDaEtichetta("Punteggio della ci"), null);
  assert.equal(dataDi("Alice 24/12/2026 15:24"), "2026-12-24");
  assert.equal(dataDi("Alice 31/02/2026 10:00"), null, "31 febbraio non esiste");
  assert.equal(dataDi("nessuna data qui"), null);
  assert.equal(oraDi("Alice 24/12/2026 15:24"), "15:24");
  assert.equal(oraDi("Alice 24/12/2026 99:99"), null);
});

test("336.4 senza numeri o senza data: non inventa niente", () => {
  const vuoto = leggiFitdays("Fitdays\nDati misurati\nAlice\nnessun numero");
  assert.equal(vuoto.ok, false);
  assert.equal(Object.keys(vuoto.misure).length, 0);
  assert.match(String(vuoto.motivo), /non ho trovato circonferenze/);
  const senzaData = leggiFitdays("Spalla\n50.3 cm\nVita\n74 cm");
  assert.equal(senzaData.ok, true);
  assert.equal(senzaData.data, null, "senza data non si inventa oggi");
  assert.equal(senzaData.misure.spalle, 50.3);
  assert.equal(senzaData.misure.vita, 74);
  assert.match(testoFitdays(senzaData), /data non trovata/);
});

test("336.5 app: tasto foto, input immagine, lettore puro e plugin Android", () => {
  const t = leggi("mobile/telefono.js");
  assert.match(t, /data-import-fitdays>📷 Importa da foto Fitdays/);
  assert.match(t, /<input type="file" accept="image\/\*" data-fitdays-input hidden>/);
  assert.match(t, /data-fitdays-stato role="status"/);
  assert.match(t, /function importaFitdaysDaFoto\(file\)/);
  assert.match(t, /S\.importaCirconferenzeDaImmagine\(\{ file: file, documento: document, finestra: window \}\)/);
  const s = leggi("mobile/storico-misure.js");
  assert.match(s, /export async function importaCirconferenzeDaImmagine\(opz\)/);
  assert.match(s, /campoData\.value = esito\.data/);
  assert.match(s, /nodo\.value = String\(esito\.misure\[chiave\]\)\.replace\("\."/, "le misure vanno nei campi data-cm con la virgola");
  assert.match(s, /importaCirconferenzeDaImmagine,\n    testoFitdays,/, "BD_STORICO deve esporre l'import da foto");
  const o = leggi("mobile/testo-immagine.js");
  assert.match(o, /cap\.Plugins\.TestoDiva/);
  assert.match(o, /plugin\.riconosci\(\{ immagine: immagine \}\)/);
  assert.match(o, /funziona solo nell'app Android/, "fuori dall'APK lo deve dire");
  const kt = "android/app/src/main/java/it/barbelldiva/coaching/TestoDivaPlugin.kt";
  assert.equal(existsSync(join(radice, kt)), true, "manca il plugin nativo TestoDivaPlugin.kt");
  assert.match(leggi(kt), /@CapacitorPlugin\(name = "TestoDiva"\)/);
  assert.match(leggi(kt), /TextRecognition\.getClient/);
  assert.match(leggi("android/app/src/main/java/it/barbelldiva/coaching/MainActivity.java"), /registerPlugin\(TestoDivaPlugin\.class\)/);
  assert.match(leggi("android/app/build.gradle"), /com\.google\.mlkit:text-recognition:16\.0\.1/);
  assert.match(leggi("app-config-b.js"), /b2\.9\d-/);
});
