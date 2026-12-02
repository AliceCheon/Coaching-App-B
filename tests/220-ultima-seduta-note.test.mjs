/* tests/220-ultima-seduta-note.test.mjs — passo 82 (gruppo 5, seconda voce).
 *
 * Durante l'allenamento si devono vedere le note e quello che è stato fatto la
 * volta prima: kg × ripetizioni serie per serie, quante serie, la nota di
 * allora. Se non c'è niente, la riga non compare — mai un numero inventato.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { ultimaSeduta, testoUltima } from "../mobile/live-scheda.js";

const sedute = [
  { data: "2026-11-29", exercises: [{ name: "Panca piana", sets: [{ kg: 80, reps: 8 }, { kg: 80, reps: 7 }, { kg: 75, reps: 6 }], nota: "gomito ok" }] },
  { data: "2026-11-20", exercises: [{ name: "Panca piana", sets: [{ kg: 77.5, reps: 8 }] }] }
];

test("220.01 kg e ripetizioni di ogni serie della volta prima", () => {
  const u = ultimaSeduta(sedute, "Panca piana");
  assert.equal(u.giorno, "2026-11-29");
  assert.deepEqual(u.serie, [{ kg: 80, rip: 8 }, { kg: 80, rip: 7 }, { kg: 75, rip: 6 }]);
  assert.equal(u.note, "gomito ok");
});

test("220.02 la riga dice quante serie e cosa, in italiano", () => {
  const t = testoUltima(ultimaSeduta(sedute, "panca piana"));
  assert.match(t, /3 serie/);
  assert.match(t, /80 kg × 8/);
  assert.match(t, /75 kg × 6/);
  assert.match(t, /nota: «gomito ok»/);
});

test("220.03 senza sedute, o con un esercizio mai fatto, non si scrive niente", () => {
  assert.equal(testoUltima(null), "");
  assert.equal(ultimaSeduta(sedute, "Squat"), null);
  assert.equal(testoUltima(ultimaSeduta([{ data: "2026-11-01", exercises: [{ name: "Squat", sets: [] }] }], "Squat")), "");
});

test("220.04 una serie a corpo libero mostra le ripetizioni anche senza kg", () => {
  const u = ultimaSeduta([{ data: "2026-11-30", exercises: [{ name: "Trazioni", sets: [{ reps: 8 }, { reps: 6 }] }] }], "Trazioni");
  const t = testoUltima(u);
  assert.match(t, /8 rip/);
  assert.match(t, /6 rip/);
  assert.doesNotMatch(t, /undefined|NaN/);
});

test("220.05 la nota della scheda e quella della seduta stanno tutte e due", () => {
  const u = ultimaSeduta(sedute, "Panca piana");
  assert.match(testoUltima(u), /nota: «gomito ok»/, "la nota di allora");
});
