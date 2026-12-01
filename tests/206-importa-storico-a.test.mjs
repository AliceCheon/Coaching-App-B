/* Passo 68 — l'import dello storico di Barbell Diva A dentro B.
 *
 * La regola che queste prove difendono: si scrive SOLO in
 * `bdB_atleti/{uid}/sedute`, SOLO con id che cominciano per `a-`, e SOLO dopo
 * una conferma. Il modulo comune non conosce Firestore: la scrittura arriva
 * come funzione, così qui si contano le chiamate senza rete.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import {
  PREFISSO_IMPORT,
  dataInISO,
  dataItaliana,
  dataSedutaA,
  schedaSedutaA,
  normalizzaSedutaA,
  normalizzaElenco,
  chiaveDoppione,
  provaAVuoto,
  sessioniDelFile,
  chiavePresenza,
  pacchettoSedute,
  idImportati,
  importaSedute,
  annullaImport
} from "../comune/importa-storico-a.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");

function esercizio(nome, data) {
  const e = {
    name: nome,
    kg: 60,
    maxKg: 70,
    value: "60 / 60 kg",
    setValues: [60, 60, 60],
    completedSets: [{ kg: 60, reps: 8 }, { kg: 60, reps: 8 }, { kg: 60, reps: null }],
    notes: ""
  };
  if (data) e.date = data;
  return e;
}

/* Una seduta della forma nuova. */
function nuova(id, date, code, nomi) {
  return {
    id: id,
    date: date,
    dateInput: dataInISO(date),
    phase: "Fase 1",
    week: "Settimana 3",
    programId: "p1",
    sheetId: "s-" + code,
    sessionCode: code,
    sessionName: "Logbook " + code,
    status: "completed",
    completedAt: date + " 19:40",
    total: 392.08,
    weight: 62.5,
    exercises: (nomi || ["Squat", "Panca", "Rematore"]).map((n) => esercizio(n))
  };
}

/* Una seduta della forma vecchia: niente data in cima, la data sta dentro ogni
 * esercizio, id numerico, reps null. */
function vecchia(id, dateEsercizi, code, nomi) {
  return {
    id: id,
    sessionCode: code,
    sessionName: "Storico " + code,
    phase: "Storico Excel",
    week: "Settimana 1",
    status: "completed",
    total: 3600,
    weight: "",
    exercises: (nomi || ["Hack squat", "Leg curl"]).map((n) => {
      const e = esercizio(n, dateEsercizi);
      e.completedSets = [{ kg: 65, reps: null }, { kg: 65, reps: null }];
      return e;
    })
  };
}

test("206.1 la forma nuova di A diventa un documento di B", () => {
  const doc = normalizzaSedutaA(nuova("alice-2026-11-30-A-1", "30/11/2026", "A"), {
    importedAt: "2026-12-01T09:00:00.000Z"
  });
  assert.ok(doc, "seduta nuova non normalizzata");
  assert.equal(doc.id, "a-2026-11-30-A");
  assert.ok(doc.id.startsWith(PREFISSO_IMPORT));
  assert.equal(doc.date, "30/11/2026");
  assert.equal(doc.sessionCode, "A");
  assert.equal(doc.sessionName, "Logbook A");
  assert.equal(doc.phase, "Fase 1");
  assert.equal(doc.week, "Settimana 3");
  assert.equal(doc.programId, "p1");
  assert.equal(doc.status, "completed");
  assert.equal(doc.source, "A-import");
  assert.equal(doc.totalDurationSeconds, 392.08);
  assert.equal(doc.weight, 62.5);
  assert.equal(doc.importedAt, "2026-12-01T09:00:00.000Z");
  assert.equal(doc.exercises.length, 3);
  assert.equal(doc.exercises[0].name, "Squat");
  assert.equal(doc.exercises[0].kg, 60);
  assert.deepEqual(doc.exercises[0].setValues, [60, 60, 60]);
  assert.deepEqual(doc.exercises[0].completedSets[2], { kg: 60, reps: null });
});

test("206.2 la forma vecchia prende la data dal primo esercizio", () => {
  const s = vecchia("900001", "16/05/2026", "C");
  assert.equal(dataSedutaA(s), "2026-05-16");
  assert.equal(schedaSedutaA(s), "C");
  const doc = normalizzaSedutaA(s, { importedAt: "2026-12-01T09:00:00.000Z" });
  assert.ok(doc);
  assert.equal(doc.id, "a-2026-05-16-C");
  assert.equal(doc.date, "16/05/2026");
  assert.equal(doc.phase, "Storico Excel");
  assert.equal(doc.exercises.length, 2);
  /* reps:null resta null: non si inventano ripetizioni. */
  assert.deepEqual(doc.exercises[0].completedSets[0], { kg: 65, reps: null });
  /* Il peso vuoto resta null, non zero. */
  assert.equal(doc.weight, null);
});

test("206.3 una seduta senza data (o senza scheda) si scarta e si conta", () => {
  assert.equal(normalizzaSedutaA({ id: "x", sessionCode: "A", exercises: [] }), null);
  assert.equal(normalizzaSedutaA({ id: "y", date: "30/11/2026", exercises: [] }), null);
  assert.equal(normalizzaSedutaA(null), null);
  const prova = provaAVuoto([
    nuova("n1", "30/11/2026", "A"),
    { id: "rotto-1", sessionCode: "A", exercises: [esercizio("Squat")] },
    { id: "rotto-2", date: "29/11/2026", exercises: [esercizio("Panca")] }
  ], [], {});
  assert.equal(prova.totaleFile, 3);
  assert.equal(prova.nonImportabili, 2);
  assert.equal(prova.importabili, 1);
  assert.equal(prova.motiviScarto.length, 2);
});

test("206.4 i 24 doppioni interni diventano 24 sedute (la prima resta)", () => {
  const file = [];
  for (let i = 1; i <= 24; i += 1) {
    const giorno = String(i).padStart(2, "0") + "/05/2026";
    /* la copia con l'id numerico di A e quella "alice-…": stesso giorno, stessa
     * scheda, stessi esercizi */
    file.push(vecchia(String(900000 + i), giorno, "A", ["Squat", "Panca"]));
    file.push(nuova("alice-2026-05-" + String(i).padStart(2, "0") + "-A-1", giorno, "A", ["Squat", "Panca"]));
  }
  const prova = provaAVuoto(file, [], {});
  assert.equal(prova.totaleFile, 48);
  assert.equal(prova.scartiDoppioni, 24);
  assert.equal(prova.nonImportabili, 0);
  assert.equal(prova.importabili, 24);
  assert.equal(prova.daImportare.length, 24);
  /* resta la PRIMA del file */
  assert.equal(prova.daImportare[0].id, "a-2026-05-01-A");
  const id = prova.daImportare.map((d) => d.id);
  assert.equal(id.length, new Set(id).size, "due doppioni sono finiti sullo stesso id");
});

test("206.5 il confronto con B salta le sedute già presenti (data + scheda)", () => {
  const file = [
    nuova("n1", "30/11/2026", "A"),
    nuova("n2", "28/11/2026", "B"),
    nuova("n3", "26/11/2026", "C")
  ];
  const inB = [
    { id: "a-2026-11-30-A", dati: { date: "30/11/2026", sessionCode: "A" } },
    { id: "seduta-nata-in-b", dati: { date: "01/11/2026", sessionCode: "D" } }
  ];
  const prova = provaAVuoto(file, inB, {});
  assert.equal(prova.importabili, 2);
  assert.equal(prova.giaPresenti, 1);
  assert.deepEqual(prova.daImportare.map((d) => d.id), ["a-2026-11-28-B", "a-2026-11-26-C"]);
  assert.equal(prova.primaData, "26/11/2026");
  assert.equal(prova.ultimaData, "28/11/2026");
});

test("206.6 senza conferma non si scrive nessuna seduta", async () => {
  const scritte = [];
  const daImportare = [normalizzaSedutaA(nuova("n1", "30/11/2026", "A"), { importedAt: "2026-12-01T09:00:00.000Z" })];
  const senza = await importaSedute({
    daImportare: daImportare,
    scrivi: (id, doc) => { scritte.push(id); return Promise.resolve(); }
  });
  assert.equal(senza.ok, false);
  assert.equal(senza.scritte, 0);
  assert.equal(scritte.length, 0, "ha scritto senza conferma");

  const con = await importaSedute({
    daImportare: daImportare,
    conferma: true,
    scrivi: (id, doc) => { scritte.push(id + ":" + doc.sessionCode); return Promise.resolve(); }
  });
  assert.equal(con.ok, true);
  assert.equal(con.scritte, 1);
  assert.deepEqual(scritte, ["a-2026-11-30-A:A"]);
});

test("206.7 ogni id scritto comincia per a-, in ordine, e si ferma al guasto", async () => {
  const file = [
    nuova("n1", "30/11/2026", "A"),
    nuova("n2", "28/11/2026", "B"),
    nuova("n3", "26/11/2026", "C")
  ];
  const prova = provaAVuoto(file, [], { importedAt: "2026-12-01T09:00:00.000Z" });
  assert.ok(prova.daImportare.every((d) => /^a-\d{4}-\d{2}-\d{2}-[A-Z0-9]+$/.test(d.id)), "id fuori formato: " + prova.daImportare.map((d) => d.id).join(", "));

  const prova2 = provaAVuoto([nuova("n4", "30/11/2026", "A", ["Squat"]), nuova("n5", "30/11/2026", "A", ["Panca"])], [], {});
  assert.equal(prova2.importabili, 2);
  assert.deepEqual(prova2.daImportare.map((d) => d.id), ["a-2026-11-30-A", "a-2026-11-30-A-2"]);
  assert.equal(prova2.collisioniId, 1);

  const scritte = [];
  const esito = await importaSedute({
    daImportare: prova.daImportare,
    conferma: true,
    scrivi: (id) => {
      scritte.push(id);
      if (scritte.length === 2) return Promise.reject(new Error("rete giù"));
      return Promise.resolve();
    }
  });
  assert.equal(esito.ok, false);
  assert.equal(esito.scritte, 1);
  assert.equal(esito.fallita, "a-2026-11-28-B");
  assert.equal(scritte.length, 2, "ha continuato dopo il guasto");
});

test("206.8 annulla tocca solo le sedute a- e conta prima e dopo", async () => {
  const sedute = [
    { id: "a-2026-11-30-A", dati: {} },
    { id: "seduta-vera-di-b", dati: {} },
    { id: "a-2026-11-28-B", dati: {} },
    { id: "900001", dati: {} }
  ];
  assert.deepEqual(idImportati(sedute), ["a-2026-11-30-A", "a-2026-11-28-B"]);

  const toccate = [];
  const senza = await annullaImport({
    sedute: sedute,
    elimina: (id) => { toccate.push(id); return Promise.resolve(); }
  });
  assert.equal(senza.ok, false);
  assert.equal(senza.eliminate, 0);
  assert.equal(toccate.length, 0, "ha cancellato senza conferma");

  const con = await annullaImport({
    sedute: sedute,
    conferma: true,
    elimina: (id) => { toccate.push(id); return Promise.resolve(); }
  });
  assert.equal(con.ok, true);
  assert.equal(con.trovate, 2);
  assert.equal(con.eliminate, 2);
  assert.deepEqual(toccate, ["a-2026-11-30-A", "a-2026-11-28-B"]);
});

test("206.9 il file si legge in tutte le forme, e il backup di B è di B", () => {
  assert.equal(sessioniDelFile({ payload: { training: { sessions: [1, 2] } } }).length, 2);
  assert.equal(sessioniDelFile({ sessions: [1] }).length, 1);
  assert.equal(sessioniDelFile([1, 2, 3]).length, 3);
  assert.equal(sessioniDelFile(null).length, 0);
  assert.equal(chiavePresenza({ dati: { date: "30/11/2026", sessionCode: "A" } }), "2026-11-30|A");
  assert.equal(chiavePresenza({ id: "x", dati: {} }), "");

  const pacchetto = pacchettoSedute([{ id: "a-1", dati: { date: "30/11/2026" } }], new Date("2026-12-01T10:00:00Z"));
  assert.ok(pacchetto.nomeFile.startsWith("Sedute Barbell Diva B"));
  assert.ok(pacchetto.nomeFile.endsWith("2026-12-01.json"));
  assert.equal(pacchetto.totale, 1);
  const dentro = JSON.parse(pacchetto.contenuto);
  assert.equal(dentro.sedute[0].id, "a-1");
  assert.ok(/Non viene dal file di A/.test(dentro.nota));
});

test("206.10 la card c'è, i testi sono veri, e il modulo pagina non scrive da solo", () => {
  const html = readFileSync(join(radice, "desktop", "index.html"), "utf8");
  assert.ok(html.includes("Storico da Barbell Diva A"), "manca la card");
  ["st-a-file", "st-a-prova", "st-a-daimp", "st-a-importa", "st-a-esporta", "st-a-annulla", "st-a-account"].forEach((id) => {
    assert.ok(html.includes('id="' + id + '"'), "manca " + id);
  });
  assert.ok(html.includes('type="file"'), "manca il campo file");
  assert.ok(html.includes("importa-storico-a.js"), "la pagina non carica il modulo");
  /* Il resto della pagina ha dei !important del v31 (fuori dal mio perimetro):
     qui si controlla che la card nuova, da sola, non ne aggiunga nessuno. */
  const inizio = html.indexOf('id="st-a-file"');
  const card = html.slice(html.lastIndexOf('<div class="st-card">', inizio), html.indexOf('id="st-a-annulla"') + 400);
  assert.ok(!/!important/.test(card), "forzatura !important nella card nuova");

  const pagina = readFileSync(join(radice, "desktop", "importa-storico-a.js"), "utf8");
  [".set(", ".delete(", ".add(", "serverTimestamp(", "onSnapshot("].forEach((verbo) => {
    assert.ok(!pagina.includes(verbo), "la pagina contiene " + verbo);
  });
  assert.ok(/copiaSeduta/.test(pagina), "la pagina non passa da scritture-b");
  assert.ok(/eliminaSeduta/.test(pagina), "la pagina non passa da scritture-b per l'annulla");

  const comune = readFileSync(join(radice, "comune", "importa-storico-a.js"), "utf8");
  assert.ok(!/new Map|new Set/.test(comune), "guardia 02: niente Map/Set in comune/");
  assert.ok(!/firebase|firestore/i.test(comune), "il modulo comune non deve conoscere Firestore");
});

test("206.11 i gemelli legacy con nomi diversi cadono, le due sedute vere no", () => {
  const base = { dateInput: "2026-05-16", sessionCode: "A", status: "completed" };
  const ricca = Object.assign({}, base, {
    id: "900001", total: 392.08, weight: "63",
    exercises: [{ name: "Calf", completedSets: [{ kg: 65, reps: null }] }, { name: "Leg curl", completedSets: [{ kg: 55, reps: null }] }]
  });
  const povera = Object.assign({}, base, {
    id: "alice-2026-05-16-A-1",
    exercises: [{ name: "calf ", completedSets: [{ kg: 65, reps: null }] }, { name: "Leg_curl", completedSets: [{ kg: 55, reps: null }] }]
  });
  const esito = normalizzaElenco([ricca, povera]);
  assert.equal(esito.pronte.length, 1, "la stessa seduta non entra due volte");
  assert.equal(esito.pronte[0].documento.totalDurationSeconds, 392.08, "resta la versione con i numeri");

  const altra = { dateInput: "2026-07-22", sessionCode: "B", id: "1784741186007", total: 475,
    exercises: [{ name: "Panca", completedSets: [] }] };
  const prima = { dateInput: "2026-07-22", sessionCode: "B", id: "1784741084786", total: 4317,
    exercises: [{ name: "Panca", completedSets: [] }, { name: "Squat", completedSets: [] }, { name: "Remo", completedSets: [] }] };
  const due = normalizzaElenco([prima, altra]);
  assert.equal(due.pronte.length, 2, "due sedute vere lo stesso giorno restano due");
  assert.deepEqual(due.pronte.map((v) => v.documento.id).sort(), ["a-2026-07-22-B", "a-2026-07-22-B-2"]);
});

test("206.12 il confronto con B riconosce le sedute scritte in forme diverse", () => {
  const formaB = { date: "30/11/2026", sessionCode: "A" };
  const formaVecchia = { d: "2026-11-30", sc: "a" };
  const formaConOrario = { createdAt: "2026-11-30T17:29:32.876Z", code: "A" };
  assert.equal(chiavePresenza(formaB), "2026-11-30|A");
  assert.equal(chiavePresenza({ id: "x", dati: formaVecchia }), "2026-11-30|A");
  assert.equal(chiavePresenza(formaConOrario), "2026-11-30|A");
  assert.equal(chiavePresenza({ date: "30/11/2026" }), "", "senza scheda la chiave non esiste");
});

test("206.13 il confronto con B regge le date Timestamp di Firestore", () => {
  const ora = new Date(2026, 10, 30, 17, 29, 0);
  assert.equal(chiavePresenza({ date: { toDate: () => ora }, sessionCode: "A" }), "2026-11-30|A");
  assert.equal(chiavePresenza({ dati: { createdAt: { seconds: Math.floor(ora.getTime() / 1000) }, sc: "a" } }), "2026-11-30|A");
  assert.equal(chiavePresenza({ dati: { date: ora, sessionCode: "c" } }), "2026-11-30|C");
  assert.equal(chiavePresenza({ dati: { date: { seconds: ora.getTime() / 1000 }, sessionCode: "B" } }), "2026-11-30|B");
});

test("206.14 la seduta di B è dentro dati.session: il confronto la trova", () => {
  const documentoB = { id: "1783617829691", dati: { revision: 1, session: { date: "09/07/2026", dateInput: "2026-07-09", sessionCode: "A6" } } };
  assert.equal(chiavePresenza(documentoB), "2026-07-09|A6");
});
