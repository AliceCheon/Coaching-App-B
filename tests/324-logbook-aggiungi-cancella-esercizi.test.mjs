import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { creaSalvataggio, unisciSeduteLogbook } from "../mobile/sedute.js";
import { logbookTelefonoDa, storicoEserciziTelefonoDa } from "../comune/numeri-telefono.js";

const leggi = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const telefono = leggi("mobile/telefono.js");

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

test("324.1 matita: cestino per esercizio, aggiungi esercizio e serie", () => {
  assert.match(telefono, /data-mod-cancella-esercizio/);
  assert.match(telefono, /data-mod-aggiungi-esercizio/);
  assert.match(telefono, /\+ Aggiungi esercizio/);
  assert.match(telefono, /data-mod-nome/);
  assert.match(telefono, /data-mod-aggiungi-serie/);
  assert.match(telefono, /Lascia almeno un esercizio/);
});

test("324.2 aggiungi + cancella esercizi: salvati nella stessa seduta", async () => {
  const db = dbFinto();
  const finestra = { BD_SYNC: { collega: async () => ({ db, uid: "u1" }) } };
  const api = creaSalvataggio({ finestra, documento: null, adesso: () => new Date("2026-12-24T13:30:00.000Z") });
  /* Seduta A S2 di Alice: Calf machine cancellato, Hip Thrust resta,
   * Trazioni aggiunte senza kg. */
  const esito = await api.modificaLogbook(
    { giornoISO: "2026-12-21", codice: "A", settimana: 2, programmaNome: "Programma", completataIl: "2026-12-21T18:00:00.000Z" },
    [{ nome: "Hip Thrust", serie: [{ kg: 90, reps: 12, rpe: 9, rir: 1 }] },
     { nome: "Trazioni alla sbarra presa supina", serie: [{ kg: null, reps: 7, fatto: true }] }]
  );
  assert.equal(esito.ok, true);
  const salvata = [...db.dati.entries()].find(([k]) => k.endsWith("/2026-12-21-A"))[1];
  assert.deepEqual(salvata.exercises.map((e) => e.name), ["Hip Thrust", "Trazioni alla sbarra presa supina"]);
  assert.equal(salvata.exercises[1].sets[0].kg, null);
  assert.equal(salvata.completedAt, "2026-12-21T18:00:00.000Z");
  assert.equal(salvata.modificataIl, "2026-12-24T13:30:00.000Z");
  assert.equal(salvata.serie, 2);
});

test("324.3 esercizio cancellato non ricompare dalla copia PC piu' ricca", () => {
  const dalPc = [{ giorno: "2026-12-21", codice: "A", esercizi: 3, serie: 10, durataMinuti: 70, dettaglioEsercizi: [{ nome: "Calf machine", serie: [{ kg: 80, reps: 10 }] }] }];
  const proprie = [{ giorno: "2026-12-21", codice: "A", esercizi: 2, serie: 2, modificataIl: "2026-12-24T13:30:00.000Z", dettaglioEsercizi: [{ nome: "Hip Thrust", serie: [{ kg: 90, reps: 12 }] }, { nome: "Trazioni alla sbarra presa supina", serie: [{ kg: null, reps: 7 }] }] }];
  const unite = unisciSeduteLogbook(dalPc, proprie, []);
  assert.equal(unite.length, 1);
  assert.equal(unite[0].esercizi, 2);
  assert.equal(unite[0].durataMinuti, 70);
  assert.ok(!unite[0].dettaglioEsercizi.some((e) => e.nome === "Calf machine"));
});

test("324.4 PC ripubblica: una riga modificata, storico senza esercizio tolto", () => {
  const vecchia = { id: "a-import-1", data: "2026-12-21", sessionCode: "A", week: 2, source: "a-import", completedAt: "2026-12-21T18:00:00.000Z",
    exercises: [{ name: "Calf machine", sets: [{ kg: 80, reps: 10 }] }, { name: "Hip Thrust", sets: [{ kg: 90, reps: 12 }] }] };
  const modificata = { id: "2026-12-21-A", data: "2026-12-21", sessionCode: "A", week: 2, source: "telefono", status: "completed",
    completedAt: "2026-12-21T18:00:00.000Z", modificataIl: "2026-12-24T13:30:00.000Z",
    exercises: [{ name: "Hip Thrust", sets: [{ kg: 90, reps: 12 }] }, { name: "Trazioni alla sbarra presa supina", sets: [{ kg: null, reps: 7 }] }] };
  const adesso = new Date("2026-12-24T14:00:00.000Z");
  const lb = logbookTelefonoDa([vecchia, modificata], 240, adesso, []);
  assert.equal(lb.sedute.length, 1);
  assert.equal(lb.sedute[0].esercizi, 2);
  const storico = storicoEserciziTelefonoDa([vecchia, modificata], 12, adesso);
  const nomi = Object.values(storico).map((v) => v.nome);
  assert.ok(!nomi.includes("Calf machine"), nomi.join(","));
  assert.ok(nomi.includes("Hip Thrust"));
  assert.ok(nomi.some((n) => n.includes("Trazioni")));
});
