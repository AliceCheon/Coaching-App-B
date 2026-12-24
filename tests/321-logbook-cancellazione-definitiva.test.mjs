import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  cancellaSedutaLogbook, ripristinaSedutaLogbook, leggiEsclusioniSedute,
  filtraSeduteCancellate, sedutaCancellata, unisciSeduteLogbook,
  sedutaPropriaPerLogbook, leggiSeduteProprie
} from "../mobile/sedute.js";
import { applicaEsclusioni } from "../comune/esclusioni.js";
import { storicoEserciziTelefonoDa, logbookTelefonoDa } from "../comune/numeri-telefono.js";

const leggi = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");

/* Firestore finto minimo: collection/doc/collection/doc, set/get/delete. */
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
    async get() {
      const docs = [];
      dati.forEach((v, k) => {
        if (k.startsWith(percorso + "/") && k.slice(percorso.length + 1).indexOf("/") < 0) {
          docs.push({ id: k.split("/").pop(), data: () => v });
        }
      });
      return { docs };
    }
  });
  return { dati, collection: (nome) => coll(nome) };
}

const C_PROVA = { id: "2026-12-24-C", giornoISO: "2026-12-24", codice: "C", settimana: 2, programmaNome: "Programma" };
const RIGA_PC_C = { id: "id-pc-diverso", giorno: "2026-12-24", codice: "C", settimana: 2, esercizi: 5, fonte: "app", completataIl: "2026-12-24T00:30:00.000Z" };
const RIGA_PC_B = { id: "id-pc-b", giorno: "2026-12-23", codice: "B", settimana: 2, esercizi: 6, fonte: "app", completataIl: "2026-12-23T18:00:00.000Z" };

test("321.1 cancella C -> sync/ripubblicazione PC/riapertura: resta cancellata, B intatta", async () => {
  const db = dbFinto();
  await db.collection("seduteTelefono").doc("u1").collection("sedute").doc("2026-12-24-C").set({
    data: "2026-12-24", sessionCode: "C", week: 2, status: "completed",
    completedAt: "2026-12-24T00:30:00.000Z",
    exercises: [{ name: "Trazioni alla sbarra presa supina", sets: [{ kg: null, reps: 7, fatto: true }] }]
  });
  const esito = await cancellaSedutaLogbook({ db, uid: "u1", seduta: C_PROVA });
  assert.equal(esito.ok, true);

  const esclusioni = await leggiEsclusioniSedute({ db, uid: "u1" });
  assert.equal(esclusioni.length, 1);
  assert.equal(esclusioni[0].data, "2026-12-24");
  assert.equal(esclusioni[0].scheda, "C");

  /* Ripubblicazione PC con id diverso: la riga C non torna, B resta. */
  const dopoSync = unisciSeduteLogbook([RIGA_PC_C, RIGA_PC_B], [], esclusioni);
  assert.deepEqual(dopoSync.map((r) => r.codice), ["B"]);

  /* Riapertura: le proprie rilette dal cloud non la riportano. */
  const proprie = await leggiSeduteProprie({ db, uid: "u1" });
  assert.equal(proprie.length, 0);

  /* Lato PC: applicaEsclusioni trova la seduta per giorno+scheda anche
   * con id diverso da quello dell'esclusione. */
  const latoPc = applicaEsclusioni([
    { id: "id-pc-diverso", dateInput: "2026-12-24", sessionCode: "C", source: "telefono", completedAt: "2026-12-24T00:30:00.000Z" },
    { id: "id-pc-b", dateInput: "2026-12-23", sessionCode: "B", source: "telefono" }
  ], esclusioni.map((e) => ({ id: e.id, dati: e })));
  assert.deepEqual(latoPc.sedute.map((s) => s.id), ["id-pc-b"]);
});

test("321.2 annulla cancellazione: tombstone via, seduta torna", async () => {
  const db = dbFinto();
  await db.collection("seduteTelefono").doc("u1").collection("sedute").doc("2026-12-24-C").set({
    data: "2026-12-24", sessionCode: "C", week: 2, status: "completed",
    completedAt: "2026-12-24T00:30:00.000Z",
    exercises: [{ name: "Squat", sets: [{ kg: 60, reps: 5 }] }]
  });
  await cancellaSedutaLogbook({ db, uid: "u1", seduta: C_PROVA });
  assert.equal((await leggiSeduteProprie({ db, uid: "u1" })).length, 0);
  const esito = await ripristinaSedutaLogbook({ db, uid: "u1", seduta: C_PROVA });
  assert.equal(esito.ok, true);
  assert.deepEqual(await leggiEsclusioniSedute({ db, uid: "u1" }), []);
  const proprie = await leggiSeduteProprie({ db, uid: "u1" });
  assert.equal(proprie.length, 1);
  assert.equal(proprie[0].codice, "C");
  const unite = unisciSeduteLogbook([RIGA_PC_C, RIGA_PC_B], proprie, []);
  assert.deepEqual(unite.map((r) => r.codice).sort(), ["B", "C"]);
});

test("321.3 seduta rifatta e risalvata dopo la cancellazione resta visibile", () => {
  const esclusioni = [{ id: "2026-12-24-C", data: "2026-12-24", scheda: "C", quando: "2026-12-24T01:00:00.000Z" }];
  const rifatta = Object.assign({}, RIGA_PC_C, { completataIl: "2026-12-24T18:00:00.000Z" });
  assert.equal(sedutaCancellata(RIGA_PC_C, esclusioni), true);
  assert.equal(sedutaCancellata(rifatta, esclusioni), false);
  /* Importate: solo per id, l'altra importata stesso giorno+scheda resta. */
  const importata = { id: "a-123", giorno: "2026-12-24", codice: "C", fonte: "importata" };
  assert.equal(sedutaCancellata(importata, esclusioni), false);
  assert.deepEqual(filtraSeduteCancellate([RIGA_PC_C, RIGA_PC_B], esclusioni).map((r) => r.codice), ["B"]);
});

test("321.4 storico trazioni: 7 rep senza kg compaiono, kg resta null", () => {
  const s = storicoEserciziTelefonoDa([{
    id: "c1", data: "2026-12-24", sessionCode: "C", week: 2, status: "completed",
    exercises: [{ name: "Trazioni alla sbarra presa supina", sets: [{ kg: null, reps: 7, fatto: true }] }]
  }], 5, new Date("2026-12-24T12:00:00"));
  const voce = Object.values(s)[0];
  assert.ok(voce);
  assert.equal(voce.occorrenze[0].serie[0].reps, 7);
  assert.equal(voce.occorrenze[0].serie[0].kg, null);

  const propria = sedutaPropriaPerLogbook({
    data: "2026-12-24", sessionCode: "C", week: 2, status: "completed",
    exercises: [{ name: "Trazioni alla sbarra presa supina", nota: "presa supina", sets: [{ kg: null, reps: 7, fatto: true }] }]
  });
  assert.equal(propria.dettaglioEsercizi[0].serie[0].reps, 7);
  assert.equal(propria.dettaglioEsercizi[0].serie[0].kg, null);
  assert.equal(propria.dettaglioEsercizi[0].nota, "presa supina");
});

test("321.5 telefono: tombstone locale, purge fonti, bozza, dettaglio Logbook", () => {
  const tel = leggi("mobile/telefono.js");
  assert.match(tel, /bd-b\.v1\.seduteCancellate/);
  assert.match(tel, /aggiungiEsclusioneLocale/);
  assert.match(tel, /DATI\.seduteProprieGrezze=senzaCancellate/);
  assert.match(tel, /DATI\.ultimiNumeri\.logbookTelefono\.sedute=senzaCancellate/);
  assert.match(tel, /rigaCancellata\(\{ giorno: b\.giorno, codice: b\.scheda, completataIl: b\.salvataIl \}\)/);
  assert.match(tel, /data-dettaglio-seduta=/);
  assert.match(tel, /function mostraDettaglioSeduta/);
  assert.match(tel, /data-dettaglio-seduta-modal/);
  /* elenco proprie vuoto si applica (prima la cancellata restava nelle grezze) */
  assert.doesNotMatch(tel, /if \(!proprie\.length\) return false;/);
  /* niente nuove scritte esplicative nel dettaglio */
  assert.doesNotMatch(tel, /Tocca una seduta per|premi per vedere il dettaglio/i);
});

test("321.6 logbook PC: riga cancellata con deletedAt non si ripubblica", () => {
  const lb = logbookTelefonoDa([
    { id: "x1", data: "2026-12-24", sessionCode: "C", week: 2, status: "cancelled", deletedAt: "2026-12-24T01:00:00.000Z", completedAt: "2026-12-24T00:30:00.000Z", exercises: [{ name: "Squat", sets: [{ kg: 60, reps: 5 }] }] },
    { id: "x2", data: "2026-12-23", sessionCode: "B", week: 2, status: "completed", completedAt: "2026-12-23T18:00:00.000Z", exercises: [{ name: "Panca", sets: [{ kg: 40, reps: 8 }] }] }
  ], 10, new Date("2026-12-24T12:00:00"), []);
  assert.deepEqual(lb.sedute.map((r) => r.codice), ["B"]);
});
