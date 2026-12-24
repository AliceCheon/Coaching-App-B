import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sedutaPropriaPerLogbook, unisciSeduteLogbook, creaSalvataggio } from "../mobile/sedute.js";
import { logbookTelefonoDa } from "../comune/numeri-telefono.js";
import { recuperaGarminSeduteRecenti, scegliSedutaPerGarmin, patchGarminSeduta } from "../mobile/health-connect.js";

const leggi = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const GARMIN_B = { fonte: "Garmin via Health Connect", durataMinuti: 96, calorieAttive: 318, battitoMedio: 101, battitoMax: 146, inizio: "2026-12-23T15:00:00.000Z", fine: "2026-12-23T16:36:00.000Z" };
const esercizi = (n) => Array.from({ length: n }, (_, i) => ({ name: "Esercizio " + (i + 1), sets: [{ kg: 50, reps: 10 }] }));

test("325.1 seduta propria conserva garmin e durata da totalDurationSeconds/garmin", () => {
  const riga = sedutaPropriaPerLogbook({
    data: "2026-12-23", sessionCode: "B", week: 2, status: "completed",
    exercises: esercizi(14), garmin: GARMIN_B, totalDurationSeconds: 96 * 60
  }, "2026-12-23-B");
  assert.equal(riga.esercizi, 14);
  assert.equal(riga.durataMinuti, 96);
  assert.equal(riga.garmin.calorieAttive, 318);
  assert.equal(riga.garmin.battitoMedio, 101);
  assert.equal(riga.garmin.battitoMax, 146);
  /* Solo garmin, durataMinuti azzerata dal vecchio feedback: la durata
   * si legge dal Garmin, non resta un buco. */
  const soloGarmin = sedutaPropriaPerLogbook({
    data: "2026-12-23", sessionCode: "B", week: 2, status: "completed",
    exercises: esercizi(14), garmin: GARMIN_B, durataMinuti: null, totalDurationSeconds: null
  }, "2026-12-23-B");
  assert.equal(soloGarmin.durataMinuti, 96);
  /* Garmin tutto null non conta come Garmin. */
  const vuoto = sedutaPropriaPerLogbook({
    data: "2026-12-23", sessionCode: "B", week: 2, status: "completed",
    exercises: esercizi(2), garmin: { durataMinuti: null, calorieAttive: null }
  }, "x");
  assert.equal(vuoto.garmin, null);
  assert.equal(vuoto.durataMinuti, null);
});

test("325.2 unione Logbook: la propria piu' ricca non perde i chip PC", () => {
  const dalPc = [{ giorno: "2026-12-23", codice: "B", settimana: 2, esercizi: 8, serie: 24, durataMinuti: 96, garmin: GARMIN_B, programmaNome: "Blocco volume" }];
  const proprie = [{ giorno: "2026-12-23", codice: "B", settimana: 2, esercizi: 14, serie: 40, durataMinuti: null, garmin: null, dettaglioEsercizi: [{ nome: "Hip Thrust", serie: [{ kg: 90, reps: 12 }] }] }];
  const unite = unisciSeduteLogbook(dalPc, proprie, []);
  assert.equal(unite.length, 1);
  assert.equal(unite[0].esercizi, 14);
  assert.equal(unite[0].durataMinuti, 96);
  assert.equal(unite[0].garmin.calorieAttive, 318);
  assert.equal(unite[0].garmin.battitoMax, 146);
  /* E al contrario: PC piu' ricco senza chip, propria coi chip. */
  const inverse = unisciSeduteLogbook(
    [{ giorno: "2026-12-21", codice: "A", esercizi: 10, serie: 30, durataMinuti: null, garmin: null }],
    [{ giorno: "2026-12-21", codice: "A", esercizi: 8, serie: 24, durataMinuti: 128, garmin: { durataMinuti: 128, calorieAttive: 343, battitoMedio: 98, battitoMax: 148 } }],
    []
  );
  assert.equal(inverse[0].esercizi, 10);
  assert.equal(inverse[0].durataMinuti, 128);
  assert.equal(inverse[0].garmin.calorieAttive, 343);
  /* Matita: esercizi modificati vincono, chip vecchi restano. */
  const matita = unisciSeduteLogbook(dalPc, [{
    giorno: "2026-12-23", codice: "B", esercizi: 13, serie: 38, durataMinuti: null, garmin: null,
    modificataIl: "2026-12-24T10:00:00.000Z", dettaglioEsercizi: [{ nome: "Hip Thrust", serie: [{ kg: 90, reps: 12 }] }]
  }], []);
  assert.equal(matita[0].esercizi, 13);
  assert.equal(matita[0].garmin.calorieAttive, 318);
  assert.equal(matita[0].durataMinuti, 96);
});

test("325.3 dedupe PC: copia senza garmin non vince, chip ereditati", () => {
  const adesso = new Date("2026-12-24T15:00:00");
  const riccaSenzaChip = { id: "2026-12-23-B", data: "2026-12-23", sessionCode: "B", week: 2, source: "telefono", status: "completed", completedAt: "2026-12-23T16:40:00.000Z", exercises: esercizi(14) };
  const conChip = { id: "copia-b", data: "2026-12-23", sessionCode: "B", week: 2, status: "completed", completedAt: "2026-12-23T16:40:00.000Z", exercises: esercizi(8), durataMinuti: 96, garmin: GARMIN_B };
  for (const elenco of [[riccaSenzaChip, conChip], [conChip, riccaSenzaChip]]) {
    const lb = logbookTelefonoDa(elenco, 240, adesso, []);
    assert.equal(lb.sedute.length, 1);
    assert.equal(lb.sedute[0].esercizi, 14);
    assert.equal(lb.sedute[0].durataMinuti, 96);
    assert.equal(lb.sedute[0].garmin.calorieAttive, 318);
    assert.equal(lb.sedute[0].garmin.battitoMedio, 101);
  }
  /* Matita sul PC: la modificata resta unica e eredita i chip vecchi. */
  const modificata = Object.assign({}, riccaSenzaChip, { exercises: esercizi(13), modificataIl: "2026-12-24T10:00:00.000Z" });
  const lb2 = logbookTelefonoDa([conChip, modificata], 240, adesso, []);
  assert.equal(lb2.sedute.length, 1);
  assert.equal(lb2.sedute[0].esercizi, 13);
  assert.equal(lb2.sedute[0].garmin.calorieAttive, 318);
  assert.equal(lb2.sedute[0].durataMinuti, 96);
});

test("325.4 feedback senza durata non azzera durata/orari salvati", async () => {
  const patches = [];
  const db = { collection: () => ({ doc: () => ({ collection: () => ({ doc: () => ({ set: async (p) => { patches.push(p); } }) }) }) }) };
  const api = creaSalvataggio({ finestra: { BD_SYNC: { collega: async () => ({ db, uid: "u1" }) } }, documento: null });
  const esito = await api.salvaFeedback({ id: "2026-12-23-B", feedback: { energia: 7 }, nota: "", inizio: null, fine: null, durataMinuti: null });
  assert.equal(esito.ok, true);
  assert.equal(patches.length, 1);
  assert.ok(!("durataMinuti" in patches[0]), "niente durataMinuti null nella patch");
  assert.ok(!("totalDurationSeconds" in patches[0]));
  assert.ok(!("inizio" in patches[0]) && !("fine" in patches[0]));
  const conDurata = await api.salvaFeedback({ id: "2026-12-23-B", feedback: {}, durataMinuti: 96 });
  assert.equal(conDurata.durataMinuti, 96);
  assert.equal(patches[1].totalDurationSeconds, 96 * 60);
});

function scenaRecupero() {
  const archivioMap = new Map();
  const archivio = { getItem: (k) => archivioMap.has(k) ? archivioMap.get(k) : null, setItem: (k, v) => archivioMap.set(k, String(v)) };
  const docs = [
    { id: "2026-12-23-B", dati: { data: "2026-12-23", sessionCode: "B", status: "completed", completedAt: "2026-12-23T16:40:00.000Z", exercises: esercizi(14) } },
    { id: "2026-12-21-A", dati: { data: "2026-12-21", sessionCode: "A", status: "completed", completedAt: "2026-12-21T18:00:00.000Z", exercises: esercizi(8), durataMinuti: 128, garmin: { durataMinuti: 128, calorieAttive: 343, battitoMedio: 98, battitoMax: 148 } } },
    { id: "2026-12-18-D", dati: { data: "2026-12-18", sessionCode: "D", status: "completed", completedAt: "2026-12-18T18:00:00.000Z", exercises: esercizi(8), durataMinuti: 131 } },
    { id: "2026-12-05-C", dati: { data: "2026-12-05", sessionCode: "C", status: "completed", exercises: esercizi(8) } }
  ];
  const patches = [];
  docs.forEach((d) => { d.ref = { set: async (p) => { patches.push({ id: d.id, patch: p }); Object.assign(d.dati, p); } }; });
  const db = { collection: () => ({ doc: () => ({ collection: () => ({
    orderBy() { return this; }, limit() { return this; },
    get: async () => ({ docs: docs.map((d) => ({ id: d.id, ref: d.ref, data: () => d.dati })) })
  }) }) }) };
  const letture = [];
  const perGiorno = {
    "2026-12-23": { allenamentoGarmin: GARMIN_B },
    "2026-12-18": { allenamentoGarmin: { durataMinuti: 131, calorieAttive: 360, battitoMedio: 102, battitoMax: 150 } }
  };
  const plugin = { leggiGiorno: async (a) => { letture.push(a); return perGiorno[a.giorno] || {}; } };
  const win = { BD_SYNC: { collega: async () => ({ db, uid: "u1" }) }, firebase: {}, BD_B: {} };
  return { archivio, docs, patches, letture, plugin, win };
}

test("325.5 recupero 14 giorni: B e D si completano, A intatta, fuori finestra no", async () => {
  const s = scenaRecupero();
  const t0 = new Date("2026-12-24T15:00:00").getTime();
  const r = await recuperaGarminSeduteRecenti({ finestra: s.win, plugin: s.plugin, archivio: s.archivio, motivo: "logbook", adesso: t0, oggi: "2026-12-24" });
  assert.equal(r.ok, true);
  assert.equal(r.agganciate, 2);
  assert.deepEqual(r.giorni.sort(), ["2026-12-18", "2026-12-23"]);
  const b = s.docs[0].dati;
  assert.equal(b.garmin.calorieAttive, 318);
  assert.equal(b.durataMinuti, 96);
  assert.equal(b.totalDurationSeconds, 96 * 60);
  assert.equal(s.docs[2].dati.garmin.calorieAttive, 360);
  assert.ok(!s.letture.some((l) => l.giorno === "2026-12-21"), "A completa: nessuna lettura");
  assert.ok(!s.letture.some((l) => l.giorno === "2026-12-05"), "fuori dai 14 giorni: nessuna lettura");
  assert.ok(s.letture.every((l) => l.silenzioso === true));
  /* Idempotente: dopo 31 minuti si ricontrolla ma non si riscrive. */
  const r2 = await recuperaGarminSeduteRecenti({ finestra: s.win, plugin: s.plugin, archivio: s.archivio, motivo: "logbook", adesso: t0 + 31 * 60 * 1000, oggi: "2026-12-24" });
  assert.equal(r2.ok, true);
  assert.equal(r2.agganciate, 0);
  assert.equal(s.patches.length, 2);
});

test("325.6 giorno senza allenamento Garmin: niente numeri inventati, niente riscritture", async () => {
  const s = scenaRecupero();
  s.plugin = { leggiGiorno: async () => ({ passi: 8000 }) };
  const t0 = new Date("2026-12-24T15:00:00").getTime();
  const r = await recuperaGarminSeduteRecenti({ finestra: s.win, plugin: s.plugin, archivio: s.archivio, motivo: "apertura", adesso: t0, oggi: "2026-12-24" });
  assert.equal(r.ok, true);
  assert.equal(r.agganciate, 0);
  assert.equal(s.patches.length, 0);
  assert.equal(s.docs[0].dati.garmin, undefined);
  /* Stesso giorno non si riprova prima di 30 minuti. */
  let letture = 0;
  s.plugin = { leggiGiorno: async () => { letture += 1; return {}; } };
  await recuperaGarminSeduteRecenti({ finestra: s.win, plugin: s.plugin, archivio: s.archivio, motivo: "altro", adesso: t0 + 10 * 60 * 1000, oggi: "2026-12-24" });
  assert.equal(letture, 0);
});

test("325.7 una sola seduta per giorno: match per orari", () => {
  const mattina = { id: "m", dati: { data: "2026-12-23", inizio: "2026-12-23T08:00:00.000Z", fine: "2026-12-23T09:00:00.000Z", completedAt: "2026-12-23T09:05:00.000Z" } };
  const pomeriggio = { id: "p", dati: { data: "2026-12-23", inizio: "2026-12-23T15:10:00.000Z", fine: "2026-12-23T16:40:00.000Z", completedAt: "2026-12-23T16:45:00.000Z" } };
  assert.equal(scegliSedutaPerGarmin([mattina, pomeriggio], GARMIN_B).id, "p");
  assert.equal(scegliSedutaPerGarmin([pomeriggio, mattina], GARMIN_B).id, "p");
  /* Patch idempotente e senza null sopra la durata esistente. */
  assert.equal(patchGarminSeduta({ garmin: GARMIN_B, durataMinuti: 96 }, GARMIN_B), null);
  const senzaDurata = patchGarminSeduta({ durataMinuti: 131 }, { calorieAttive: 360, battitoMedio: 102 });
  assert.ok(!("durataMinuti" in senzaDurata));
  assert.equal(senzaDurata.garmin.calorieAttive, 360);
});

test("325.8 trigger apertura/Logbook/Altro collegati, nessuna scritta nuova", () => {
  const tel = leggi("mobile/telefono.js");
  assert.match(tel, /provaImportGarminAutomatico\("logbook"\)/);
  assert.match(tel, /provaImportGarminAutomatico\("altro"\)/);
  assert.match(tel, /bd-garmin-sedute-recuperate/);
  const hc = leggi("mobile/health-connect.js");
  assert.match(hc, /motivo: "apertura"/);
  assert.match(hc, /recuperaGarminSeduteRecenti/);
  assert.match(hc, /GIORNI_RECUPERO_GARMIN = 14/);
});
