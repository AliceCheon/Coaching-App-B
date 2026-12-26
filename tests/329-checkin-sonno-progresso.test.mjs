/* tests/329-checkin-sonno-progresso.test.mjs
 *
 * Tre diagnosi certe (26/12/2026):
 * 1) la riga check-in chiusa era bella solo sulla cover: le sue regole
 *    base stavano dentro la media query quasi quadrata (controllo
 *    strutturale nel test 328);
 * 2) «Sonno scarso registrato: 8,83 h»: la qualità vuota diventava 0
 *    (Number(null)/Number("") valgono 0) e 0 cadeva in «scarso»;
 * 3) la scheda C di S2 fatta sul telefono non colorava il progresso
 *    finché il PC non ripubblicava settimaneFatte.
 * Boot vero in jsdom, dati di prova, nessuna rete.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM, VirtualConsole } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { numero, componiNumeri } from "../comune/numeri-telefono.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(radice, "mobile", "index.html"), "utf8");
const codice = readFileSync(join(radice, "mobile", "telefono.js"), "utf8");

function pagina() {
  const dom = new JSDOM(html, {
    runScripts: "outside-only",
    url: "http://localhost/mobile/index.html",
    virtualConsole: new VirtualConsole(),
    pretendToBeVisual: true
  });
  dom.window.eval(codice);
  return dom;
}

test("329.1 numero: vuoto non è zero, zero vero resta zero", () => {
  assert.equal(numero(null), null);
  assert.equal(numero(undefined), null);
  assert.equal(numero(""), null);
  assert.equal(numero(0), 0, "lo zero scritto resta zero");
  assert.equal(numero("0"), 0);
  assert.equal(numero(8.83), 8.83);
  assert.equal(numero("abc"), null);
  /* La qualità vuota che torna dal PC non diventa 0. */
  const n = componiNumeri({
    oggi: new Date("2026-12-26T09:00:00"),
    schermate: { sonno: { data: "2026-12-26", oreSonno: 8.83, qualita: "" } }
  });
  assert.equal(n.salute.oreSonno, 8.83);
  assert.equal(n.salute.qualitaSonno, null, "qualità vuota = nessuna qualità, non 0");
});

test("329.2 Diva: 8,83 h senza qualità vera non è «sonno scarso»", () => {
  const dom = pagina();
  const api = dom.window.BD_TELEFONO;
  const testo = () => dom.window.document.querySelector("[data-dashboard-sonno]").textContent;
  ["", null, undefined, 0, 6, 8.83, 2.5].forEach((qualita) => {
    api.DATI.salute = { oreSonno: 8.83, qualitaSonno: qualita, sonnoData: "2026-12-26" };
    api.vai("casa", false);
    assert.equal(testo(), "Ultimo sonno registrato: 8,83 h",
      "qualità " + JSON.stringify(qualita) + " non giudica il sonno");
  });
  /* Le qualità vere 1-5 giudicano ancora. */
  api.DATI.salute = { oreSonno: 8.83, qualitaSonno: 2, sonnoData: "2026-12-26" };
  api.vai("casa", false);
  assert.match(testo(), /^Sonno scarso registrato: 8,83 h/);
  api.DATI.salute = { oreSonno: 8.83, qualitaSonno: 5, sonnoData: "2026-12-26" };
  api.vai("casa", false);
  assert.match(testo(), /^Sonno buono registrato: 8,83 h/);
});

test("329.3 qualità vecchia non etichetta le ore di un altro giorno", () => {
  const dom = pagina();
  const api = dom.window.BD_TELEFONO;
  api.DATI.salute = { oreSonno: 6.5, qualitaSonno: 2, sonnoData: "2026-12-25" };
  /* Import Garmin del giorno dopo, senza qualità: quella di ieri cade. */
  api.applicaDettaglioSalvato("salute",
    { ok: true, giorno: "2026-12-26", dettagli: { oreSonno: 8.83 } });
  assert.equal(api.DATI.salute.oreSonno, 8.83);
  assert.equal(api.DATI.salute.qualitaSonno, null);
  assert.equal(api.DATI.salute.sonnoData, "2026-12-26");
  /* Stesso giorno: la qualità scelta resta. */
  api.DATI.salute.qualitaSonno = 4;
  api.applicaDettaglioSalvato("salute",
    { ok: true, giorno: "2026-12-26", dettagli: { oreSonno: 8.9 } });
  assert.equal(api.DATI.salute.qualitaSonno, 4);
  /* Salvataggio a mano di un altro giorno senza faccina: cade anche lì,
   * con la faccina nuova invece vince quella. */
  api.applicaDettaglioSalvato("sonno",
    { ok: true, giorno: "2026-12-27", dettagli: { oreSonno: 7.5 } });
  assert.equal(api.DATI.salute.qualitaSonno, null);
  api.applicaDettaglioSalvato("sonno",
    { ok: true, giorno: "2026-12-28", dettagli: { oreSonno: 7.5, sonno: 5 } });
  assert.equal(api.DATI.salute.qualitaSonno, 5);
});

function numeriProgramma(settimaneFatte) {
  return {
    allenamento: {
      scheda: "C", settimana: 2, settimane: 8,
      settimaneFatte, settimaneFattePubblicate: true,
      programma: { nome: "Blocco prova", id: "programma-prova", inizio: "2026-12-14" }
    },
    logbookTelefono: { sedute: [], totale: 0, troncato: false }
  };
}
const propria = (giorno, codiceScheda, settimana, extra) => Object.assign(
  { giorno, codice: codiceScheda, settimana, programmaId: "programma-prova", dettaglioEsercizi: [] },
  extra || {});

test("329.4 progresso: la C S2 propria colora subito la griglia", () => {
  const dom = pagina();
  const api = dom.window.BD_TELEFONO;
  api.DATI.seduteProprieGrezze = [
    propria("2026-12-24", "C", 2),
    propria("2026-12-24", "C", 2), /* doppione: conta una volta */
    propria("2026-12-23", "B", 2, { programmaId: null }), /* senza id ma dentro il periodo */
    propria("2026-12-24", "D", 2, { programmaId: "altro-programma" }), /* programma diverso: fuori */
    propria("2026-12-10", "A", 2), /* prima dell'inizio: fuori */
    propria("2026-12-24", "D", 9), /* fuori S1-S8: fuori */
    propria("2026-12-24", "D", 0)
  ];
  /* Il PC ha pubblicato solo S1: la C S2 propria deve aggiungersi. */
  api.applicaNumeri(numeriProgramma({ A: [1], B: [1], C: [1], D: [1] }));
  const riga = (c) => api.DATI.progresso.filter((r) => r.codice === c)[0];
  assert.deepEqual(Array.from(riga("C").settimaneFatte), [1, 2], "C S2 unita, dedupe e ordine");
  assert.deepEqual(Array.from(riga("B").settimaneFatte), [1, 2]);
  assert.deepEqual(Array.from(riga("A").settimaneFatte), [1], "prima dell'inizio non colora");
  assert.deepEqual(Array.from(riga("D").settimaneFatte), [1], "altro programma / fuori scala non colorano");
  assert.equal(api.cellaGriglia(2, riga("C"), "C", 2), "d", "C S2 fatta = viola, non rosa da fare");
  /* E si vede nella griglia disegnata. */
  api.vai("workout", false);
  const righe = Array.from(dom.window.document.querySelectorAll(".pg"));
  const rigaC = righe.filter((r) => r.querySelector("b").textContent === "C")[0];
  assert.equal(rigaC.querySelector('[data-settimana="2"]').className.trim(), "d");
  /* Ripubblicazione PC che include già C S2: nessun doppione. */
  api.applicaNumeri(numeriProgramma({ A: [1], B: [1, 2], C: [1, 2], D: [1] }));
  assert.deepEqual(Array.from(riga("C").settimaneFatte), [1, 2]);
});

test("329.5 progresso: senza programma e senza inizio lo storico non colora", () => {
  const dom = pagina();
  const api = dom.window.BD_TELEFONO;
  api.DATI.programma = null;
  api.DATI.seduteProprieGrezze = [propria("2026-12-24", "C", 2, { programmaId: null })];
  api.applicaNumeri({
    allenamento: { scheda: "C", settimana: 2, settimane: 8, settimaneFatte: { C: [1] }, settimaneFattePubblicate: true },
    logbookTelefono: { sedute: [], totale: 0, troncato: false }
  });
  const c = api.DATI.progresso.filter((r) => r.codice === "C")[0];
  assert.deepEqual(Array.from(c.settimaneFatte), [1],
    "nessuna identità di programma: la propria non si attribuisce al blocco");
});
