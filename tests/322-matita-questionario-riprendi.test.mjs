import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { creaSalvataggio } from "../mobile/sedute.js";

const leggi = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const telefono = leggi("mobile/telefono.js");
const index = leggi("mobile/index.html");
const mainActivity = leggi("android/app/src/main/java/it/barbelldiva/coaching/MainActivity.java");

function dbFinto() {
  const dati = new Map();
  const doc = (percorso) => ({
    async set(v, opz) {
      const prima = opz && opz.merge ? (dati.get(percorso) || {}) : {};
      dati.set(percorso, Object.assign({}, prima, v));
    },
    async get() {
      const v = dati.get(percorso);
      return { exists: v !== undefined, id: percorso.split("/").pop(), data: () => v };
    },
    async delete() { dati.delete(percorso); },
    collection: (nome) => coll(percorso + "/" + nome)
  });
  const coll = (percorso) => ({
    doc: (id) => doc(percorso + "/" + id),
    orderBy() { return this; },
    limit() { return this; },
    async get() { return { docs: [] }; }
  });
  return { dati, collection: (nome) => coll(nome) };
}

test("322.1 matita Logbook accanto al cestino, modifica risalvata stessa seduta", async () => {
  assert.match(telefono, /data-modifica-seduta/);
  assert.match(telefono, /mostraModificaSeduta/);
  assert.ok(telefono.indexOf("data-modifica-seduta") < telefono.indexOf("data-cancella-seduta"));
  const db = dbFinto();
  const finestra = { BD_SYNC: { collega: async () => ({ db, uid: "u1" }) } };
  const api = creaSalvataggio({ finestra, documento: null });
  const esito = await api.modificaLogbook(
    { giornoISO: "2026-12-24", codice: "C", settimana: 2, programmaNome: "Programma", completataIl: "2026-12-24T00:30:00.000Z" },
    [{ nome: "Trazioni alla sbarra presa supina", nota: "max", serie: [{ kg: null, reps: 7, fatto: true }] },
     { nome: "Distensioni manubri", serie: [{ kg: 32, reps: 10, rpe: 8 }] }]
  );
  assert.equal(esito.ok, true);
  const salvata = [...db.dati.entries()].find(([k]) => k.endsWith("/2026-12-24-C"))[1];
  assert.equal(salvata.completedAt, "2026-12-24T00:30:00.000Z");
  assert.equal(salvata.exercises[0].sets[0].kg, null);
  assert.equal(salvata.exercises[0].sets[0].reps, 7);
  assert.equal(salvata.exercises[1].sets[0].kg, 32);
});

test("322.2 questionario finale intero sulla cover", () => {
  assert.match(telefono, /mo mo-feedback/);
  assert.match(index, /html\.schermo-cover \.modal-feedback/);
  assert.match(index, /\.mo\{align-items:flex-start!important;overflow-y:auto!important/);
  assert.match(index, /\.modal-feedback \.feedback-azioni\{flex:0 0 auto;position:sticky;bottom:0/);
});

test("322.3 bozza automatica: Riprendi allenamento, questionario pendente", async () => {
  assert.match(telefono, /Riprendi allenamento/);
  assert.match(telefono, /salvaFeedbackPendente\(esito\)/);
  assert.doesNotMatch(telefono, /esito\.ok\) \{ cancellaBozzaLive\(\); provaImportGarminAutomatico/);
  assert.match(telefono, /if \(feedbackPendente\(\)\) return false;/);
  /* Feedback dopo chiusura/riapertura: id esplicito, non stato in memoria. */
  const db = dbFinto();
  const finestra = { BD_SYNC: { collega: async () => ({ db, uid: "u1" }) } };
  const api = creaSalvataggio({ finestra, documento: null });
  const esito = await api.salvaFeedback({ id: "2026-12-24-C", feedback: { energia: 4 }, nota: null });
  assert.equal(esito.ok, true);
});

test("322.4 apertura Flip: raffica nativa schermo intero", () => {
  assert.match(mainActivity, /schermoInteroARaffica/);
  assert.match(mainActivity, /80, 250, 600, 1200/);
  assert.match(mainActivity, /getWindow\(\)\.setLayout\(ViewGroup\.LayoutParams\.MATCH_PARENT/);
});
