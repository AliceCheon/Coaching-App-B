/* tests/333 — v2.87 (Alice, 29/12/2026)
 * «Il trascinamento sembra spostare, ma alla fine l'esercizio non si sposta»:
 *  1. il rilascio DENTRO una riga chiede lo spostamento con la posizione
 *     giusta (fra la seconda e la terza riga);
 *  2. il rilascio in un punto morto (sotto l'ultima riga, o sulla riga segno)
 *     vale lo stesso: si finisce in fondo, non si torna zitti dov'era. */
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM, VirtualConsole } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { riepilogoProgramma } from "../comune/programma.js";
import { ricostruisciSchede } from "../comune/schede-v2.js";
import { renderProgramma } from "../comune/vista-programma.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");

const settimana = (n) => ({ week: n, sets: 4, reps: { label: "10-8" }, rest: { seconds: 120 }, type: "normal", note: "", source: "manual" });
const ESE = (nome, id) => ({
  id, name: nome, muscle: "dorsali",
  prescription: { sets: 4, reps: { min: 0, max: 0, sequence: [], label: "" }, rest: { seconds: 120 } },
  progression: { weeks: Array.from({ length: 8 }, (_, i) => settimana(i + 1)) }
});
const schedaDati = (esercizi) => ({
  programId: "prg-333", sheetId: "sh-A", kind: "sheet", versione: 1,
  sheet: { id: "sh-A", code: "A", name: "Dorsali", updatedAt: "2026-12-29T10:00:00.000Z",
    exercises: esercizi.map((e, i) => Object.assign({}, e, { order: i })) }
});
const meta = {
  id: "prg-333", name: "Blocco 333", status: "active", phase: "Bulk",
  startDate: "2026-10-05", durationWeeks: 8, daysPerWeek: 4, rotation: ["A"],
  description: "", message: "", createdAt: "2026-09-30T09:00:00.000Z", updatedAt: "2026-12-28T10:00:00.000Z"
};

function banco() {
  const dati = schedaDati([ESE("Distensioni", "e1"), ESE("Croci", "e2"), ESE("Lento avanti", "e3")]);
  const documenti = [{ id: "doc-A", dati: dati }];
  const muto = new VirtualConsole();
  muto.on("jsdomError", () => {});
  const dom = new JSDOM(pagina, { url: "https://alicecheon.github.io/Coaching-App-B/desktop/", virtualConsole: muto });
  const doc = dom.window.document;
  const contenitore = doc.querySelector("#programma-attivo");
  const richieste = [];
  let chiudi = null;
  const r = riepilogoProgramma(meta, [], { schedeV2: ricostruisciSchede(documenti), indice: 0, totaleProgrammi: 1,
    oggi: new Date(Date.UTC(2026, 11, 29, 11, 0)), quante: 8 });
  r.modifica = { attivo: true, onCambia: (richiesta) => { richieste.push(richiesta); return new Promise((risolvi) => { chiudi = risolvi; }); } };
  contenitore.innerHTML = "";
  renderProgramma(doc, contenitore, { presente: true, numeroSedute: 0 }, r);
  const tabella = () => contenitore.querySelector("table.p8-tab");
  const righe = () => Array.from(tabella().querySelectorAll("tbody tr.p8-r")).filter((tr) => !tr.classList.contains("p8-tec"));
  righe().forEach((tr, i) => { tr.getBoundingClientRect = () => ({ top: i * 50, bottom: i * 50 + 40, height: 40, left: 0, right: 200, width: 200 }); });
  const nomi = () => righe().map((tr) => { const e = tr.querySelector(".p8-ese .p8-t"); return e ? e.textContent.trim() : ""; });
  return { dom, doc, richieste, nomi, righe, tabella, risolvi: (v) => chiudi(v) };
}

function afferra(b) {
  const rr = b.righe();
  const maniglia = rr[0].querySelector(".p8-grip");
  maniglia.dispatchEvent(new b.dom.window.MouseEvent("mousedown", { bubbles: true }));
  const ds = new b.dom.window.Event("dragstart", { bubbles: true, cancelable: true });
  rr[0].dispatchEvent(ds);
  return { rr, ds, corpo: rr[0].parentNode };
}

test("333.1 rilascio dentro una riga: posizione giusta, fra la seconda e la terza", () => {
  const b = banco();
  const { ds, corpo } = afferra(b);
  assert.equal(ds.defaultPrevented, false, "dragstart fermato");
  corpo.dispatchEvent(new b.dom.window.MouseEvent("dragover", { bubbles: true, cancelable: true, clientY: 110 }));
  assert.ok(corpo.querySelector("tr.p8-segno"), "dopo il dragover la riga segno non c'e'");
  corpo.dispatchEvent(new b.dom.window.MouseEvent("drop", { bubbles: true, cancelable: true, clientY: 110 }));
  assert.equal(b.richieste.length, 1, "il rilascio non ha chiesto nessuno spostamento");
  assert.equal(b.richieste[0].campo, "sposta-riga");
  assert.equal(b.richieste[0].a, 1, "posizione di arrivo sbagliata: " + b.richieste[0].a);
  assert.deepEqual(b.nomi(), ["Croci", "Distensioni", "Lento avanti"]);
});

test("333.2 rilascio in un punto morto (sotto l'ultima riga): si finisce in fondo, niente silenzio", () => {
  const b = banco();
  const { corpo } = afferra(b);
  corpo.dispatchEvent(new b.dom.window.MouseEvent("drop", { bubbles: true, cancelable: true, clientY: 999 }));
  assert.equal(b.richieste.length, 1, "il rilascio fuori dalle righe non chiede niente: la riga resta ferma");
  assert.equal(b.richieste[0].a, 2, "doveva andare in fondo, invece: " + b.richieste[0].a);
  assert.deepEqual(b.nomi(), ["Croci", "Lento avanti", "Distensioni"]);
  assert.equal(corpo.querySelector("tr.p8-segno"), null, "la riga segno resta appesa");
});

test("333.3 se il salvataggio rifiuta, la riga torna dov'era", async () => {
  const b = banco();
  const { corpo } = afferra(b);
  corpo.dispatchEvent(new b.dom.window.MouseEvent("drop", { bubbles: true, cancelable: true, clientY: 999 }));
  b.risolvi({ ok: false, motivo: "versione cambiata" });
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual(b.nomi(), ["Distensioni", "Croci", "Lento avanti"], "la riga rifiutata e' rimasta spostata");
});
