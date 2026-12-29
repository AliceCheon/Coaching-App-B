/* tests/337 — v2.91 (Alice, 29/12/2026)
 * «Mi dice che dall'immagine non vede i dati, ma è un'immagine Fitdays boh.»
 * Chiude il caso: ML Kit restituisce il testo a BLOCCHI, nel report Fitdays
 * etichette e numeri stanno in due colonne e possono arrivare separati (prima
 * tutte le etichette, poi tutti i numeri). Qui si tiene fermo che:
 *  - le righe con le coordinate vengono riunite nella riga visiva giusta;
 *  - anche senza coordinate, il testo "a due colonne" si accoppia in ordine;
 *  - quando non si legge, il messaggio dice cosa ha letto;
 *  - il plugin Android manda x/y e l'import li usa.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { righeVisive, leggiFitdaysDaRighe, leggiFitdays } from "../comune/fitdays-immagine.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const leggi = (rel) => readFileSync(join(radice, rel), "utf8");

/* Esattamente come lo restituisce ML Kit sullo screenshot Fitdays: le
 * etichette sono un blocco (colonna sinistra), i numeri un altro blocco
 * (colonna destra), con la LORO y: stessa riga visiva. */
const RIGHE_MLKIT = [
  { testo: "Fitdays", x: 40, y: 60, alto: 30 },
  { testo: "Dati misurati", x: 40, y: 110, alto: 34 },
  { testo: "Alice 24/12/2026 15:24", x: 40, y: 160, alto: 24 },
  { testo: "Spalla", x: 120, y: 260, alto: 26 },
  { testo: "Petto", x: 120, y: 310, alto: 26 },
  { testo: "Vita", x: 120, y: 360, alto: 26 },
  { testo: "Fianchi", x: 120, y: 410, alto: 26 },
  { testo: "L Braccio", x: 120, y: 460, alto: 26 },
  { testo: "R Braccio", x: 120, y: 510, alto: 26 },
  { testo: "L Coscia", x: 120, y: 560, alto: 26 },
  { testo: "R Coscia", x: 120, y: 610, alto: 26 },
  { testo: "L Polpaccio", x: 120, y: 660, alto: 26 },
  { testo: "R Polpaccio", x: 120, y: 710, alto: 26 },
  { testo: "50.3 cm", x: 640, y: 262, alto: 26 },
  { testo: "85.8 cm", x: 640, y: 312, alto: 26 },
  { testo: "74.2 cm", x: 640, y: 362, alto: 26 },
  { testo: "104.1 cm", x: 640, y: 412, alto: 26 },
  { testo: "50.3 cm", x: 640, y: 462, alto: 26 },
  { testo: "32.4 cm", x: 640, y: 512, alto: 26 },
  { testo: "56.9 cm", x: 640, y: 562, alto: 26 },
  { testo: "60.3 cm", x: 640, y: 612, alto: 26 },
  { testo: "36.6 cm", x: 640, y: 662, alto: 26 },
  { testo: "37.3 cm", x: 640, y: 712, alto: 26 },
  { testo: "WHR", x: 120, y: 760, alto: 24 },
  { testo: "0.71", x: 640, y: 760, alto: 24 },
  { testo: "Punteggio della ci", x: 120, y: 810, alto: 24 },
  { testo: "14", x: 640, y: 810, alto: 24 }
];

test("337.1 righe ML Kit con coordinate: la riga visiva unisce etichetta e numero", () => {
  const visive = righeVisive(RIGHE_MLKIT);
  assert.ok(Array.isArray(visive) && visive.length > 0, "doveva ricostruire le righe visive");
  assert.ok(visive.includes("Spalla 50.3 cm"), "manca la riga Spalla: " + JSON.stringify(visive.slice(0, 8)));
  assert.ok(visive.includes("R Braccio 32.4 cm"), "manca R Braccio");
  assert.ok(visive.includes("Alice 24/12/2026 15:24"));
  assert.deepEqual(visive.slice(0, 1), ["Fitdays"]);
});

test("337.2 il caso di Alice: etichette e numeri in blocchi separati, ma con x/y si legge tutto", () => {
  const e = leggiFitdaysDaRighe(RIGHE_MLKIT, "Spalla Petto Vita Fianchi 50.3 cm 85.8 cm");
  assert.equal(e.ok, true, e.motivo);
  assert.equal(e.data, "2026-12-24");
  assert.equal(e.ora, "15:24");
  assert.equal(e.misure.spalle, 50.3);
  assert.equal(e.misure.torace, 85.8);
  assert.equal(e.misure.vita, 74.2);
  assert.equal(e.misure.fianchi, 104.1);
  assert.ok(Math.abs(e.misure.braccio_rilassato - 41.35) < 0.02, "braccio media L/R: " + e.misure.braccio_rilassato);
  assert.ok(Math.abs(e.misure.coscia - 58.6) < 0.02, "coscia media L/R: " + e.misure.coscia);
  assert.ok(Math.abs(e.misure.polpaccio - 36.95) < 0.02, "polpaccio media L/R: " + e.misure.polpaccio);
  assert.equal("whr" in e.voci, false, "WHR resta fuori");
});

test("337.3 senza coordinate: il testo a due colonne si accoppia in ordine", () => {
  const dueColonne = [
    "Fitdays", "Dati misurati", "Alice 24/12/2026 15:24",
    "Spalla", "Petto", "Vita", "Fianchi",
    "L Braccio", "R Braccio", "L Coscia", "R Coscia", "L Polpaccio", "R Polpaccio",
    "50.3 cm", "85.8 cm", "74.2 cm", "104.1 cm",
    "50.3 cm", "32.4 cm", "56.9 cm", "60.3 cm", "36.6 cm", "37.3 cm",
    "WHR", "0.71"
  ].join("\n");
  const e = leggiFitdays(dueColonne);
  assert.equal(e.ok, true, e.motivo);
  assert.equal(e.data, "2026-12-24");
  assert.equal(e.misure.spalle, 50.3);
  assert.equal(e.misure.vita, 74.2);
  assert.equal(e.misure.fianchi, 104.1);
  assert.ok(Math.abs(e.misure.polpaccio - 36.95) < 0.02);
  const visiveNo = leggiFitdaysDaRighe([{ testo: "Spalla" }, { testo: "50.3 cm" }], dueColonne);
  assert.equal(visiveNo.ok, true, "senza coordinate deve ripiegare sul testo");
});

test("337.4 quando non si legge, il messaggio dice cosa ha letto", () => {
  const e = leggiFitdays("Fitdays\nDati misurati\nuna foto qualsiasi senza misure");
  assert.equal(e.ok, false);
  assert.match(e.motivo, /non ho trovato circonferenze/);
  assert.match(e.motivo, /Ho letto questo: «Fitdays Dati misurati una foto qualsiasi senza misure»/);
  const muto = leggiFitdays("");
  assert.equal(muto.ok, false);
  assert.equal(muto.motivo.indexOf("Ho letto"), -1, "testo vuoto: nessun estratto");
});

test("337.5 app: il plugin manda x/y e l'import usa le righe", () => {
  const kt = leggi("android/app/src/main/java/it/barbelldiva/coaching/TestoDivaPlugin.kt");
  assert.match(kt, /val box = linea\.boundingBox/);
  assert.match(kt, /o\.put\("x", box\.left\)/);
  assert.match(kt, /o\.put\("y", \(box\.top \+ box\.bottom\) \/ 2\)/);
  assert.match(kt, /righe\.put\(o\)/);
  const o = leggi("mobile/testo-immagine.js");
  assert.match(o, /const righe = Array\.isArray\(esito && esito\.righe\) \? esito\.righe : null;/);
  assert.match(o, /return \{ ok: true, testo: testo, righe: righe \};/);
  const s = leggi("mobile/storico-misure.js");
  assert.match(s, /import \{ leggiFitdays, leggiFitdaysDaRighe, testoFitdays \} from "\.\.\/comune\/fitdays-immagine\.js"/);
  assert.match(s, /const esito = leggiFitdaysDaRighe\(letto\.righe, letto\.testo\);/);
  const f = leggi("comune/fitdays-immagine.js");
  assert.match(f, /export function righeVisive\(righe\)/);
  assert.match(f, /export function leggiFitdaysDaRighe\(righe, testo\)/);
});
