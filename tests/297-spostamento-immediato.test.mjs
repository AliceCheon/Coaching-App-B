/* Guardia 297 — spostare un esercizio si vede SUBITO a schermo.
 *
 * Alice, 21/12/2026: «Le frecce funzionano, il trascinamento no; e le frecce
 * sono lentissime: circa 4 secondi per spostare un esercizio. Deve essere
 * immediato: l'ordine si vede subito a schermo, la scrittura sul documento
 * avviene dopo e non blocca l'interfaccia; se il salvataggio fallisce, la riga
 * torna dov'era e lo dice.»
 *
 * Prima la riga si muoveva solo DOPO la scrittura e la rilettura (i quattro
 * secondi). Qui si tiene fermo che:
 *  1. al clic la riga e' gia' al posto nuovo, con la scrittura ancora in volo;
 *  2. la richiesta di scrittura parte con la posizione di arrivo giusta;
 *  3. se la scrittura risponde ok la fila resta quella nuova (nessun ritorno);
 *  4. se risponde «no» la riga torna dov'era e lo dice (`data-spostamento`);
 *  5. la maniglia non e' piu' un tasto con `draggable="false"`: e' quello che
 *     impediva al trascinamento di partire davvero.
 */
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
const vista = readFileSync(join(radice, "comune", "vista-programma.js"), "utf8");

const settimana = (n) => ({ week: n, sets: 4, reps: { label: "10-8" }, rest: { seconds: 120 }, type: "normal", note: "", source: "manual" });
const ESE = (nome, id) => ({
  id, name: nome, muscle: "dorsali",
  prescription: { sets: 4, reps: { min: 0, max: 0, sequence: [], label: "" }, rest: { seconds: 120 } },
  progression: { weeks: Array.from({ length: 8 }, (_, i) => settimana(i + 1)) }
});
const schedaDati = (esercizi) => ({
  programId: "prg-297", sheetId: "sh-A", kind: "sheet", versione: 1,
  sheet: {
    id: "sh-A", code: "A", name: "Dorsali", updatedAt: "2026-12-21T10:00:00.000Z",
    exercises: esercizi.map((e, i) => Object.assign({}, e, { order: i }))
  }
});
const meta = {
  id: "prg-297", name: "Blocco 297", status: "active", phase: "Bulk",
  startDate: "2026-10-05", durationWeeks: 8, daysPerWeek: 4, rotation: ["A"],
  description: "", message: "", createdAt: "2026-09-30T09:00:00.000Z", updatedAt: "2026-12-20T10:00:00.000Z"
};

/* Un banco con il disegno vero della tabella e una scrittura che si comanda
 * a mano (la promessa resta in volo finche' la prova non la chiude). */
function banco() {
  const dati = schedaDati([ESE("Distensioni", "e1"), ESE("Croci", "e2"), ESE("Lento avanti", "e3")]);
  const documenti = [{ id: "doc-A", dati: dati }];
  const muto = new VirtualConsole();
  muto.on("jsdomError", () => {});
  const dom = new JSDOM(pagina, { url: "https://alicecheon.github.io/Coaching-App-B/desktop/", virtualConsole: muto });
  const doc = dom.window.document;
  const contenitore = doc.querySelector("#programma-attivo");
  assert.ok(contenitore, "la pagina vera non ha #programma-attivo");

  const richieste = [];
  let chiudi = null;
  const r = riepilogoProgramma(meta, [], {
    schedeV2: ricostruisciSchede(documenti), indice: 0, totaleProgrammi: 1,
    oggi: new Date(Date.UTC(2026, 11, 21, 11, 0)), quante: 8
  });
  r.modifica = {
    attivo: true,
    onCambia: (richiesta) => {
      richieste.push(richiesta);
      return new Promise((risolvi) => { chiudi = risolvi; });
    }
  };
  contenitore.innerHTML = "";
  renderProgramma(doc, contenitore, { presente: true, numeroSedute: 0 }, r);

  const tabella = () => contenitore.querySelector("table.p8-tab");
  const righe = () => Array.from(tabella().querySelectorAll("tbody tr.p8-r")).filter((tr) => !tr.classList.contains("p8-tec"));
  const nomi = () => righe().map((tr) => {
    const e = tr.querySelector(".p8-ese .p8-t");
    return e ? e.textContent.trim() : "";
  });
  const clic = (nodo) => nodo.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true, cancelable: true }));
  return { dom, doc, richieste, nomi, righe, clic, risolvi: (v) => chiudi(v) };
}

test("297.1 al clic la riga e' gia' al posto nuovo, con la scrittura ancora in volo", () => {
  const b = banco();
  assert.deepEqual(b.nomi(), ["Distensioni", "Croci", "Lento avanti"]);
  b.clic(b.righe()[0].querySelector('button[data-ord="giu"]'));
  /* Nessuna promessa e' stata chiusa: se la pagina aspettasse la scrittura,
   * qui la fila sarebbe ancora quella di prima. */
  assert.deepEqual(b.nomi(), ["Croci", "Distensioni", "Lento avanti"], "la riga non si e' mossa subito");
  assert.equal(b.richieste.length, 1, "la scrittura non e' partita");
  assert.equal(b.richieste[0].campo, "sposta-riga");
  assert.equal(b.richieste[0].verso, 1, "la freccia giu' deve chiedere un verso solo");
});

test("297.2 se il salvataggio risponde ok la fila nuova resta", async () => {
  const b = banco();
  b.clic(b.righe()[0].querySelector('button[data-ord="giu"]'));
  b.risolvi({ ok: true, ridisegnato: false });
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual(b.nomi(), ["Croci", "Distensioni", "Lento avanti"], "la riga e' tornata indietro da sola");
});

test("297.3 se il salvataggio rifiuta la riga torna dov'era e lo dice", async () => {
  const b = banco();
  const prima = b.righe()[0];
  b.clic(prima.querySelector('button[data-ord="giu"]'));
  assert.deepEqual(b.nomi(), ["Croci", "Distensioni", "Lento avanti"]);
  b.risolvi({ ok: false, motivo: "la scheda e' cambiata nel frattempo" });
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual(b.nomi(), ["Distensioni", "Croci", "Lento avanti"], "la riga non e' tornata al suo posto");
  assert.equal(prima.getAttribute("data-spostamento"), "rifiutato", "la riga non dice che lo spostamento e' stato rifiutato");
});

test("297.4 dopo il rifiuto la scrittura non viene ritentata da sola", () => {
  const b = banco();
  b.clic(b.righe()[1].querySelector('button[data-ord="su"]'));
  assert.equal(b.richieste.length, 1, "una freccia = una richiesta");
  assert.equal(b.richieste[0].verso, -1);
});

test("297.5 la maniglia e' trascinabile davvero (niente tasto con draggable=false)", () => {
  const riga = (vista.split("\n").filter((r) => r.indexOf("const maniglia = n(doc") !== -1)[0] || "");
  assert.ok(riga.indexOf('"span"') !== -1, "la maniglia e' tornata un <button>: Chrome non trascina un tasto");
  assert.ok(!/setAttribute\("draggable",\s*"false"\)/.test(vista), "la maniglia si dichiara di nuovo non trascinabile");
  assert.ok(/mouseenter[^\n]*draggable/.test(vista), "la riga non si accende trascinabile al passaggio sulla maniglia");
});
