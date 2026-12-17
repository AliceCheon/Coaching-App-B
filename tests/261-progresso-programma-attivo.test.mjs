import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM, VirtualConsole } from "jsdom";
import { componiNumeri, settimanePerScheda } from "../comune/numeri-telefono.js";
import { scegliScheda } from "../comune/prescrizione-giorno.js";

const seduta = (programId, dateInput, sessionCode, week, extra = {}) => ({
  dati: { session: { programId, dateInput, sessionCode, week, status: "completed", exercises: [], ...extra } }
});
const opzioni = { programmaId: "volume", inizio: "2026-12-14", settimane: 8, oggi: new Date("2026-12-17T12:00:00") };

test("261.1 storico altri programmi non colora il programma attivo", () => {
  const storico = [];
  for (const codice of ["A", "B", "C", "D"]) for (let w = 1; w <= 8; w++) storico.push(seduta("vecchio", "2026-11-01", codice, w));
  assert.deepEqual({ ...settimanePerScheda(storico, 8, opzioni) }, {});
  const n = componiNumeri({ oggi: opzioni.oggi, scheda: "A", settimana: 1, settimane: 8,
    programma: { nome: "Blocco volume dicembre-febbraio", id: "volume", inizio: "2026-12-14" }, sedute: storico });
  assert.deepEqual({ ...n.allenamento.settimaneFatte }, {});
  assert.equal(n.allenamento.settimaneFattePubblicate, true);
});

test("261.2 solo completate reali del programma, niente bozze/future/prima inizio", () => {
  const lette = settimanePerScheda([
    seduta("volume", "2026-12-14", "A", 1),
    seduta("volume", "2026-12-15", "B", 1, { status: "draft" }),
    seduta("volume", "2026-12-20", "C", 1),
    seduta("volume", "2026-12-13", "D", 1),
    seduta("", "2026-12-16", "B", 1),
    seduta("", "2026-10-01", "C", 8)
  ], 8, opzioni);
  assert.deepEqual({ ...lette }, { A: [1], B: [1] });
});

test("261.3 consigliata dalla seduta reale più recente del programma attivo", () => {
  const schede = ["A", "B", "C", "D"].map((codice) => ({ codice }));
  assert.equal(scegliScheda(schede, [seduta("vecchio", "2026-12-11", "D", 8)], opzioni).scheda.codice, "A");
  assert.equal(scegliScheda(schede, [seduta("volume", "2026-12-14", "A", 1)], opzioni).scheda.codice, "B");
});

test("261.4 vuoto pubblicato: tutto spento tranne oggi rosa e avviso onesto", () => {
  const html = readFileSync(new URL("../mobile/index.html", import.meta.url), "utf8");
  const codice = readFileSync(new URL("../mobile/telefono.js", import.meta.url), "utf8");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "http://localhost/mobile/", virtualConsole: new VirtualConsole(), pretendToBeVisual: true });
  dom.window.eval(codice);
  const T = dom.window.BD_TELEFONO;
  T.applicaNumeri({ allenamento: { scheda: "A", settimana: 1, settimane: 8, settimaneFatte: {}, settimaneFattePubblicate: true } });
  assert.equal(T.DATI.grigliaAvvisoTesto, "nessuna seduta di questo programma registrata ancora");
  for (const r of T.DATI.progresso) {
    assert.equal(r.settimaneFatte.length, 0);
    assert.equal(T.cellaGriglia(1, r, "A", 1), r.codice === "A" ? "n" : "");
    assert.equal(T.cellaGriglia(8, r, "A", 1), "");
  }
  T.vai("workout", false);
  assert.match(dom.window.document.querySelector("[data-griglia-avviso]").textContent, /nessuna seduta di questo programma/);
});
