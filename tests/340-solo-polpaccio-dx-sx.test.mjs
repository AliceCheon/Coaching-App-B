/* tests/340 — v2.94 (Alice, 29/12/2026)
 * «Togli polpaccio singolo, lascia solo dx e sx.»
 * Qui si tiene fermo che il campo «polpaccio» non c'e' piu' da nessuna parte
 * (schermata, CSV, Fitdays) e che DX e SX restano, con la media solo nel
 * messaggio di riepilogo.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { MISURE } from "../mobile/storico-misure.js";
import { CIRCONFERENZE, colonna } from "../mobile/import-storico.js";
import { leggiFitdays, testoFitdays } from "../comune/fitdays-immagine.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const leggi = (rel) => readFileSync(join(radice, rel), "utf8");

test("340.1 lista misure: polpaccio singolo via, restano DX e SX", () => {
  const chiavi = MISURE.map((r) => r[0]);
  assert.equal(chiavi.includes("polpaccio"), false, "il polpaccio singolo e' ancora in lista");
  assert.ok(chiavi.includes("polpaccio_dx") && chiavi.includes("polpaccio_sx"));
  assert.equal(chiavi.length, 12);
  const t = leggi("mobile/telefono.js");
  const card = t.slice(t.indexOf("const circonferenze = () =>"), t.indexOf("const pliche = () =>"));
  assert.equal(card.includes('["polpaccio", '), false, "il campo singolo e' ancora in pagina");
  assert.match(card, /\["polpaccio_dx", "🦵 Polpaccio DX"\]/);
  assert.match(card, /\["polpaccio_sx", "🦵 Polpaccio SX"\]/);
});

test("340.2 CSV: «polpaccio» dei file vecchi si salta (non e' una plica), DX e SX entrano", () => {
  const chiavi = CIRCONFERENZE.map((r) => r[0]);
  assert.equal(chiavi.includes("polpaccio"), false);
  assert.equal(colonna("polpaccio"), null);
  assert.equal(colonna("polpacci"), null);
  assert.deepEqual(colonna("polpaccio_dx"), { tipo: "circonferenze", chiave: "polpaccio_dx" });
  assert.deepEqual(colonna("polpaccio_sx"), { tipo: "circonferenze", chiave: "polpaccio_sx" });
});

test("340.3 Fitdays: riempie solo DX e SX, la media resta nel messaggio", () => {
  const e = leggiFitdays("L Polpaccio 36.6 cm\nR Polpaccio 37.3 cm");
  assert.equal(e.ok, true, e.motivo);
  assert.equal("polpaccio" in e.misure, false, "la chiave singola non deve nascere");
  assert.equal(e.misure.polpaccio_sx, 36.6);
  assert.equal(e.misure.polpaccio_dx, 37.3);
  assert.deepEqual(Object.keys(e.misure).sort(), ["polpaccio_dx", "polpaccio_sx"]);
  assert.match(testoFitdays(e), /Polpaccio = media di L 36,6 e R 37,3/);
});
