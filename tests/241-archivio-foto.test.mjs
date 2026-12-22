/* tests/241-archivio-foto.test.mjs — passo 111 (21/12/2026)
 *
 * La foto 17 dell'Archivio: una riga per programma con icona, nome e focus,
 * poi periodo, settimane, sedute ed esito. Il periodo e le settimane si
 * ricavano da date vere; l'esito no, perché la data di chiusura non è
 * registrata da nessuna parte — e la riga lo dice invece di scrivere
 * «completato» senza saperlo.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

import { elencoArchivio, renderArchivio } from "../comune/vista-archivio.js";
import { esportaArchivio } from "../comune/esporta-esercizi-b.js";

const documento = () => new JSDOM("<!doctype html><body><table><tbody id=c></tbody></table></body>").window.document;

const PROGRAMMA = (extra) => Object.assign({
  id: "prg-1",
  name: "Blocco ottobre",
  status: "archived",
  startDate: "2026-10-05",
  durationWeeks: 8,
  phase: "Bulk",
  createdAt: "2026-10-01T09:00:00.000Z"
}, extra || {});

/* La forma che esce dal logbook: `pn` è il nome del programma a cui la
 * seduta è stata attribuita (regola di comune/logbook.js). */
const SEDUTE = [
  { d: "06/10/2026", pn: "Blocco ottobre", ex: [] },
  { d: "24/11/2026", pn: "Blocco ottobre", ex: [] }
];

const riga = (opzioni) => elencoArchivio([PROGRAMMA()], opzioni || {})[0];

/* 241.1 — il periodo: inizio dichiarato + ultima seduta del logbook. */
test("241.1 il periodo si ricava da due date vere", () => {
  const r = riga({ sedute: SEDUTE });
  assert.equal(r.inizio, "2026-10-05");
  assert.equal(r.fine, "24/11/2026", "la fine è l'ultima seduta del logbook, nella forma in cui il logbook la porta");
  assert.equal(r.fineDa, "logbook");
  assert.equal(r.settimane, 8, "la durata dichiarata vince");
  assert.equal(r.settimaneDa, "dichiarate");
});

/* 241.2 — senza sedute e con la durata, la fine è una data derivata. */
test("241.2 senza sedute la fine si conta dalla durata, e lo dichiara", () => {
  const r = riga({ sedute: [] });
  assert.equal(r.settimane, 8);
  assert.equal(r.fineDa, "durata", "la fine viene dalla durata, non da una data vera");
  assert.match(r.fine, /^2026-11-\d\d$/, "inizio + 8 settimane: " + r.fine);
});

/* 241.3 — senza durata le settimane si contano dal periodo. */
test("241.3 senza durata dichiarata le settimane si contano dal periodo", () => {
  const r = elencoArchivio([PROGRAMMA({ durationWeeks: undefined })], { sedute: SEDUTE })[0];
  assert.equal(r.settimaneDa, "contate dal periodo");
  assert.ok(r.settimane >= 7 && r.settimane <= 8, "dal 5 ottobre al 24 novembre sono circa 7 settimane: " + r.settimane);
});

/* 241.4 — il programma in corso non ha una fine. */
test("241.4 il programma attivo è «in corso», non una data inventata", () => {
  const r = elencoArchivio([PROGRAMMA({ status: "active" })], { attivoId: "prg-1", sedute: SEDUTE })[0];
  assert.equal(r.attivo, true);
  assert.equal(r.fine, "", "un blocco aperto non ha una data di fine");
  assert.equal(r.esito, "corso");
});

/* 241.5 — la riga: focus, periodo, settimane, sedute, esito che dice di mancare. */
test("241.5 la riga della foto, con l'esito che dichiara di mancare", () => {
  const doc = documento();
  const corpo = doc.getElementById("c");
  renderArchivio(doc, corpo, { righe: elencoArchivio([PROGRAMMA()], { sedute: SEDUTE }) });
  const tr = corpo.querySelector("tr");
  assert.ok(tr, "manca la riga");
  const cella = (c) => {
    const el = tr.querySelector('[data-colonna="' + c + '"]');
    return el ? String(el.textContent || "").trim() : "";
  };
  assert.equal(cella("focus"), "Focus: Bulk");
  assert.equal(cella("inizio"), "05/10/2026");
  assert.equal(cella("ultima"), "24/11/2026");
  assert.equal(cella("settimane"), "8");
  assert.equal(cella("sedute"), "2");
  assert.equal(cella("esito"), "NON REGISTRATOla data di chiusura non è registrata");
  assert.ok(tr.querySelector(".ar-pallino.manca"), "l'esito senza dato ha il pallino spento");
  assert.match(String(tr.textContent), /BLOCCO OTTOBRE/i, "il nome è in maiuscolo come la foto");
});

/* 241.6 — il focus non dichiarato non diventa una parola scelta da noi. */
test("241.6 il focus mancante si dice, non si inventa", () => {
  const doc = documento();
  const corpo = doc.getElementById("c");
  renderArchivio(doc, corpo, { righe: elencoArchivio([PROGRAMMA({ phase: "" })], { sedute: SEDUTE }) });
  const cella = corpo.querySelector('[data-colonna="focus"]');
  assert.equal(String(cella.textContent).trim(), "Focus: non dichiarato");
});

/* 241.7 — l'export dell'archivio: senza schede lette non scarica niente e dice perché. */
test("241.7 esporta archivio: senza programmi letti non finge un file", () => {
  const doc = documento();
  const esito = esportaArchivio(doc, [], {});
  assert.equal(esito.ok, false);
  assert.match(esito.motivo, /nessun programma letto/);
  const esito2 = esportaArchivio(doc, elencoArchivio([PROGRAMMA()], { sedute: SEDUTE }), {});
  assert.equal(esito2.ok, false, "il programma non ha schede lette: niente file");
});

/* 241.8 — dove il logbook non è stato letto, la colonna lo dice. */
test("241.8 senza logbook la colonna sedute dice che manca", () => {
  const doc = documento();
  const corpo = doc.getElementById("c");
  renderArchivio(doc, corpo, { righe: elencoArchivio([PROGRAMMA()], { sedute: null }) });
  const sed = corpo.querySelector('[data-colonna="sedute"]');
  assert.equal(String(sed.textContent).trim(), "non registrato");
  assert.match(String(sed.title), /logbook non è stato letto/);
});
