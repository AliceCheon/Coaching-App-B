/* tests/305-ripresa-seduta.test.mjs — v2.55 (22/12/2026)
 *
 * Alice: «se sto col telefono chiuso e uso l'app da schermo esterno samsung, se
 * apro il telefono e voglio continuare il mio workout a schermo intero, mi
 * annulla il workout perché si ricarica la pagina». La bozza c'era già: mancava
 * il rientro automatico nella Live dopo la ricarica.
 *
 * Le regole (in mobile/bozza-live.js, montate su window.BD_BOZZA_LIVE):
 *  - si riprende solo una bozza di OGGI;
 *  - solo se la seduta era aperta (`inCorso`): chi è uscito apposta non se la
 *    ritrova aperta da sola;
 *  - solo se dentro c'è qualcosa (serie o note).
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { bozzaValidaPerRipresa, contoBozza, etichettaBozza } from "../mobile/bozza-live.js";

const OGGI = "2026-12-22";
const bozza = (extra) => Object.assign({
  giorno: OGGI, scheda: "B", settimana: 2, inCorso: true,
  snapshot: { esercizi: [{ serie: [1, 2, 3], nota: "spalle basse" }, { serie: [1], nota: "" }] }
}, extra || {});

/* 305.1 — la seduta di oggi, aperta, con roba dentro: si riprende. */
test("305.1 bozza di oggi a seduta aperta: si riprende", () => {
  const e = bozzaValidaPerRipresa(bozza(), OGGI);
  assert.equal(e.ok, true);
  assert.equal(e.conto.serie, 4);
  assert.equal(e.conto.note, 1);
});

/* 305.2 — la seduta di ieri non è quella di oggi. */
test("305.2 bozza di un altro giorno: non si tocca", () => {
  const e = bozzaValidaPerRipresa(bozza({ giorno: "2026-12-21" }), OGGI);
  assert.equal(e.ok, false);
  assert.match(e.motivo, /altro giorno/);
});

/* 305.3 — chi è uscito apposta non se la ritrova aperta. */
test("305.3 bozza lasciata con «salva bozza ed esci»: non riparte da sola", () => {
  assert.equal(bozzaValidaPerRipresa(bozza({ inCorso: false }), OGGI).ok, false);
  assert.equal(bozzaValidaPerRipresa(bozza({ inCorso: undefined }), OGGI).ok, false);
});

/* 305.4 — una bozza vuota non merita di riaprire la Live. */
test("305.4 bozza senza serie né note: niente ripresa", () => {
  const e = bozzaValidaPerRipresa({ giorno: OGGI, inCorso: true, snapshot: { esercizi: [{ serie: [], nota: "" }] } }, OGGI);
  assert.equal(e.ok, false);
  assert.match(e.motivo, /vuota/);
  assert.equal(bozzaValidaPerRipresa(null, OGGI).ok, false);
});

/* 305.5 — la frase dice cosa si ritrova, con la scheda e la settimana. */
test("305.5 l'etichetta dice serie, note, scheda e settimana", () => {
  assert.equal(etichettaBozza(bozza()), "4 serie e 1 nota \u00b7 scheda B \u00b7 S2");
  assert.equal(etichettaBozza({ giorno: OGGI, inCorso: true, snapshot: { esercizi: [] } }), "seduta iniziata");
  assert.deepEqual(contoBozza(null), { serie: 0, note: 0, esercizi: 0 });
});

/* 305.6 — la pagina usa davvero la ripresa, e la bozza sa se era in corso. */
test("305.6 telefono.js riprende all'avvio e segna inCorso", () => {
  const tel = readFileSync(new URL("../mobile/telefono.js", import.meta.url), "utf8");
  assert.match(tel, /function riprendiBozzaAllAvvio/);
  assert.match(tel, /setTimeout\(\(\) => riprendiBozzaAllAvvio\(false\), 600\)/, "la ripresa parte all'avvio");
  assert.match(tel, /inCorso: iniziato/, "la bozza dice se la seduta era aperta");
  assert.match(tel, /b\.inCorso = false/, "uscire apposta spegne la ripresa automatica");
  const sync = readFileSync(new URL("../mobile/sync.js", import.meta.url), "utf8");
  assert.match(sync, /window\.BD_BOZZA_LIVE = BOZZA_LIVE/, "il modulo arriva alla pagina");
});
