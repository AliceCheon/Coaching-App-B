/* tests/335 — v2.89 (Alice, 29/12/2026)
 * «Se provo a mettere dei colori l'esercizio me lo fa mettere, pero' poi dopo
 * un po' il sito li leva: fa dei micro riavvii e mi toglie il colore.»
 * Causa: la tabella del Programma si ridisegna dalle schede NORMALIZZATE
 * (comune/schede-v2.js). La copia normalizzata degli esercizi non portava il
 * campo `colore`: al primo ridisegno la fascia tornava grigia. Qui si tiene
 * fermo che il colore viaggia con l'esercizio normalizzato e arriva alla riga.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { esercizioNormalizzato, CAMPI_ESERCIZIO } from "../comune/schede-v2.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const leggi = (rel) => readFileSync(join(radice, rel), "utf8");

test("335.1 l'esercizio normalizzato porta con se' il colore valido", () => {
  assert.ok(CAMPI_ESERCIZIO.colore, "manca il campo colore in CAMPI_ESERCIZIO");
  const rosa = esercizioNormalizzato({ id: "e1", name: "Hip thrust", muscle: "glutei", colore: "rosa" }, 0);
  assert.equal(rosa.colore, "rosa", "la copia normalizzata perde il colore");
  assert.equal(rosa.nome, "Hip thrust");
  const maiuscolo = esercizioNormalizzato({ id: "e2", name: "Squat", colore: "VIOLA" }, 1);
  assert.equal(maiuscolo.colore, "viola", "il colore va letto come id valido");
  const sconosciuto = esercizioNormalizzato({ id: "e3", name: "Panca", colore: "fucsia" }, 2);
  assert.equal(sconosciuto.colore, "", "un colore fuori tavolozza non passa");
  const nessuno = esercizioNormalizzato({ id: "e4", name: "Rematore" }, 3);
  assert.equal(nessuno.colore, "", "senza colore la riga resta neutra");
});

test("335.2 la riga disegnata usa il colore dell'esercizio normalizzato", () => {
  const v = leggi("comune/vista-programma.js");
  assert.match(v, /const elenco = scheda\.esercizi \|\| \[\];/, "la tabella non legge piu' scheda.esercizi");
  assert.match(v, /coloreRigaValido\(e && e\.colore\)/, "la riga non applica il colore dell'esercizio");
  assert.match(v, /tr\.setAttribute\("data-colore", coloreDiRiga\)/, "manca data-colore sulla riga");
  const s = leggi("comune/schede-v2.js");
  assert.match(s, /colore: coloreRigaValido\(primoCampo\(e, CAMPI_ESERCIZIO\.colore\)\)/, "la normalizzazione non copia il colore");
});
