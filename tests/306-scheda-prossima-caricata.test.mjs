/* tests/306-scheda-prossima-caricata.test.mjs — v2.56 (22/12/2026)
 *
 * Alice: «mi dice che devo fare scheda D e invece dovrei fare la B oggi».
 * La regola c'era dalla v2.41 (`comune/scheda-prossima.js`) e telefono.js la
 * cercava su `window.BD_SCHEDA_PROSSIMA`, ma NESSUNO gliela metteva: la
 * funzione usciva subito con null e restava la scheda pubblicata dal PC.
 *
 * Prove: la regola guarda l'ultima fatta; il modulo arriva alla pagina.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { prossimaScheda } from "../comune/scheda-prossima.js";

const seduta = (codice, giornoISO, extra) => Object.assign({ codice, giornoISO, status: "completed", settimana: 1 }, extra || {});
const base = { schede: ["A", "B", "C", "D"], programma: { id: "p1", nome: "Blocco", inizio: "2026-12-01" }, oggi: "2026-12-22" };

/* 306.1 — dopo la A tocca alla B, anche se è lunedì. */
test("306.1 ultima fatta la A: tocca alla B", () => {
  const e = prossimaScheda(Object.assign({}, base, { sedute: [seduta("A", "2026-12-21")] }));
  assert.equal(e.scheda, "B");
  assert.equal(e.ultima.codice, "A");
});

/* 306.2 — dopo la D si riparte dalla A. */
test("306.2 ultima fatta la D: si riparte dalla A", () => {
  assert.equal(prossimaScheda(Object.assign({}, base, { sedute: [seduta("D", "2026-12-20")] })).scheda, "A");
});

/* 306.3 — le sedute di un altro programma non contano. */
test("306.3 una seduta di un altro blocco non decide la scheda", () => {
  const e = prossimaScheda(Object.assign({}, base, {
    sedute: [seduta("A", "2026-11-20", { programmaId: "p0" }), seduta("C", "2026-12-21", { programmaId: "p1" })]
  }));
  assert.equal(e.ultima.codice, "C");
  assert.equal(e.scheda, "D");
});

/* 306.4 — bozze e cancellate non contano. */
test("306.4 bozze e sedute cancellate restano fuori", () => {
  const e = prossimaScheda(Object.assign({}, base, {
    sedute: [seduta("A", "2026-12-20"), seduta("B", "2026-12-21", { status: "draft" }), seduta("C", "2026-12-21", { deletedAt: "x" })]
  }));
  assert.equal(e.ultima.codice, "A");
  assert.equal(e.scheda, "B");
});

/* 306.5 — il modulo arriva davvero alla pagina: senza questo, tutto tace. */
test("306.5 sync.js monta il modulo su window.BD_SCHEDA_PROSSIMA", () => {
  const sync = readFileSync(new URL("../mobile/sync.js", import.meta.url), "utf8");
  assert.match(sync, /import \* as SCHEDA_PROSSIMA from "\.\.\/comune\/scheda-prossima\.js/);
  assert.match(sync, /window\.BD_SCHEDA_PROSSIMA = SCHEDA_PROSSIMA/, "senza questo il telefono resta sulla scheda del PC");
});
