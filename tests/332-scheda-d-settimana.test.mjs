/* tests/332-scheda-d-settimana.test.mjs — 28/12/2026
 * Alice: «mi esce che devo fare settimana tre invece che ho ancora la
 * settimana due da fare scheda D». A/B/C S2 fatte, D S2 no: lunedì 28/12
 * il calendario dice settimana 3, la sequenza dice D S2. Comanda la
 * sequenza, lettera e settimana insieme.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { prossimaScheda } from "../comune/scheda-prossima.js";

const PROG = { id: "p1", nome: "Blocco volume dicembre-febbraio", inizio: "2026-12-14" };
const riga = (codice, giornoISO, settimana, extra) =>
  Object.assign({ codice, giornoISO, settimana, status: "completed", programmaId: "p1" }, extra || {});
const base = { schede: ["A", "B", "C", "D"], programma: PROG, settimane: 8 };

test("332.1 C S2 fatta il 24/12, oggi lunedì 28/12: tocca D S2, non D S3", () => {
  const e = prossimaScheda(Object.assign({}, base, {
    oggi: "2026-12-28",
    sedute: [riga("A", "2026-12-21", 2), riga("B", "2026-12-23", 2), riga("C", "2026-12-24", 2)]
  }));
  assert.equal(e.scheda, "D");
  assert.equal(e.settimana, 2);
});

test("332.2 D S2 fatta: il giro ricomincia da A S3", () => {
  const e = prossimaScheda(Object.assign({}, base, {
    oggi: "2026-12-29", sedute: [riga("C", "2026-12-24", 2), riga("D", "2026-12-28", 2)]
  }));
  assert.equal(e.scheda, "A");
  assert.equal(e.settimana, 3);
});

test("332.3 A S2 fatta: B S2 anche di lunedì", () => {
  const e = prossimaScheda(Object.assign({}, base, {
    oggi: "2026-12-28", sedute: [riga("A", "2026-12-26", 2)]
  }));
  assert.equal(e.scheda, "B");
  assert.equal(e.settimana, 2);
});

test("332.4 ultima senza settimana leggibile: nessuna settimana inventata", () => {
  const e = prossimaScheda(Object.assign({}, base, {
    oggi: "2026-12-28", sedute: [riga("C", "2026-12-24", null)]
  }));
  assert.equal(e.scheda, "D");
  assert.equal(e.settimana, null);
});

test("332.5 cancellate e bozze non spostano lettera né settimana", () => {
  const e = prossimaScheda(Object.assign({}, base, {
    oggi: "2026-12-28",
    sedute: [riga("C", "2026-12-24", 2),
      riga("D", "2026-12-27", 2, { cancellataIl: "2026-12-27T10:00:00" }),
      riga("D", "2026-12-27", 3, { status: "draft" })]
  }));
  assert.equal(e.scheda, "D");
  assert.equal(e.settimana, 2);
});

test("332.6 telefono applica scheda e settimana, scelta manuale e workout iniziato protetti", () => {
  const tel = readFileSync(new URL("../mobile/telefono.js", import.meta.url), "utf8");
  assert.match(tel, /DATI\.allenamento\.settimana = esito\.settimana/);
  assert.match(tel, /!stato\.workoutIniziato && !manuale/);
  const ses = readFileSync(new URL("../mobile/sessione.js", import.meta.url), "utf8");
  assert.match(ses, /export function sceltaManuale/);
  assert.match(ses, /sceltaManuale: sceltaManuale/);
});
