/* tests/209-griglia-settimane-fatte.test.mjs — passo 72.
 *
 * La griglia A–D × S1–S8 si riempiva con `i <= numero di sedute`, quindi con
 * sette settimane di lavoro restava quasi nera. Ora si riempie per le settimane
 * davvero fatte, lette dalle sedute (campo week), e la settimana saltata resta
 * vuota. Qui si chiamano le funzioni vere e si guarda la pagina vera in jsdom.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM, VirtualConsole } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { componiNumeri, settimanePerScheda } from "../comune/numeri-telefono.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const ADESSO = new Date("2026-12-01T09:00:00");

/* Seduta annidata come in zona B, con la settimana nel campo week. */
function seduta(giorno, codice, week, extra) {
  const sessione = Object.assign({ date: giorno, sessionCode: codice, exercises: [], status: "completed", programId: "programma-prova" }, extra || {});
  if (week !== undefined) sessione.week = week;
  return { id: "s-" + giorno + "-" + codice, dati: { session: sessione } };
}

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

/* Le classi delle celle di una scheda, dalla pagina disegnata. */
function celle(dom, scheda) {
  dom.window.BD_TELEFONO.vai("workout", false);
  const righe = Array.from(dom.window.document.querySelectorAll(".pg"));
  const riga = righe.filter((r) => r.querySelector("b") && r.querySelector("b").textContent === scheda)[0];
  assert.ok(riga, "la scheda " + scheda + " non è nella griglia");
  return Array.from(riga.querySelectorAll("i")).map((i) => i.className.trim());
}

function numeriCon(settimaneFatte, settimana) {
  return {
    allenamento: { scheda: "A", settimana: settimana, settimane: 8, settimaneFatte: settimaneFatte },
    peso: null, passi: null, macro: null, alimentazione: null, ciclo: null
  };
}

test("209.1 settimanePerScheda legge il campo week e ignora le sedute senza", () => {
  const letto = settimanePerScheda([
    seduta("2026-11-02", "A", 1),
    seduta("2026-11-09", "A", 2),
    seduta("2026-11-10", "A", 2),
    seduta("2026-11-16", "A", undefined),
    seduta("2026-11-17", "B", 3),
    seduta("2026-11-18", "B", 12)
  ], 8, { programmaId: "programma-prova", inizio: "2026-11-01", settimane: 8, oggi: ADESSO });
  assert.deepEqual(letto.A, [1, 2], "la seduta senza settimana non aggiunge niente, il doppione conta una volta");
  assert.deepEqual(letto.B, [3, 8], "la settimana 12 si ferma a 8");
});

test("209.2 ripiego su plannedWeek/actualWeek, e componiNumeri lo pubblica in allenamento", () => {
  const n = componiNumeri({
    oggi: ADESSO,
    programma: { nome: "Prova", id: "programma-prova", inizio: "2026-11-01" },
    settimana: 5, settimane: 8,
    sedute: [
      seduta("2026-11-20", "A", undefined, { plannedWeek: 4 }),
      seduta("2026-11-24", "A", undefined, { actualWeek: 5 }),
      seduta("2026-11-25", "C", 2)
    ]
  });
  assert.deepEqual(n.allenamento.settimaneFatte.A, [4, 5]);
  assert.deepEqual(n.allenamento.settimaneFatte.C, [2]);
});

test("209.3 con A=[1,2,3] e settimana 4: A1-A3 piene, A4 in corso", () => {
  const dom = pagina();
  const T = dom.window.BD_TELEFONO;
  T.applicaNumeri(numeriCon({ A: [1, 2, 3] }, 4));
  const riga = T.DATI.progresso.filter((r) => r.codice === "A")[0];
  const c = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => T.cellaGriglia(i, riga, "A", 4));
  assert.deepEqual(c.slice(0, 3), ["d", "d", "d"], "le tre settimane fatte sono piene");
  assert.equal(c[3], "n", "la quarta è quella in corso, non una fatta");
  assert.equal(c[4], "", "la quinta non è né fatta né in corso");
});

test("209.4 la settimana saltata resta vuota, e la scheda senza voci è tutta spenta", () => {
  const dom = pagina();
  const T = dom.window.BD_TELEFONO;
  T.applicaNumeri(numeriCon({ A: [1, 2, 4], B: [] }, 5));
  const a = T.DATI.progresso.filter((r) => r.codice === "A")[0];
  const ca = [1, 2, 3, 4, 5].map((i) => T.cellaGriglia(i, a, "A", 5));
  assert.equal(ca[2], "", "la settimana 3 saltata resta vuota");
  assert.equal(ca[3], "d", "la 4 è fatta");
  assert.equal(ca[4], "n", "la 5 è in corso");
  const b = T.DATI.progresso.filter((r) => r.codice === "B")[0];
  const cb = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => T.cellaGriglia(i, b, "A", 5));
  assert.deepEqual(cb.filter((x) => x !== ""), [], "nessuna settimana fatta: nessuna cella accesa");
});

test("209.5 dopo una seduta salvata la settimana in corso entra subito; se fallisce no", () => {
  const dom = pagina();
  const T = dom.window.BD_TELEFONO;
  T.applicaNumeri(numeriCon({ A: [1, 2, 3] }, 4));
  assert.equal(T.segnaSedutaSalvata({ ok: false, codice: "A", settimana: 4 }), false, "salvataggio fallito: niente");
  assert.equal(T.DATI.progresso.filter((r) => r.codice === "A")[0].settimaneFatte.join(","), "1,2,3");
  assert.equal(T.segnaSedutaSalvata({ ok: true, codice: "A", settimana: 4 }), true);
  assert.equal(T.DATI.progresso.filter((r) => r.codice === "A")[0].settimaneFatte.join(","), "1,2,3,4");
});

test("209.6 senza settimaneFatte niente conteggi d'esempio e la riga d'avviso esiste", () => {
  const dom = pagina();
  const T = dom.window.BD_TELEFONO;
  T.applicaNumeri({ allenamento: { scheda: "C", settimana: 2, settimane: 8 } });
  assert.equal(T.DATI.grigliaAvviso, true);
  /* Numeri veri senza settimane fatte: nessuna cella inventata dai conteggi
   * d'esempio; resta acceso solo il rosa della scheda da fare oggi. */
  const d = T.DATI.progresso.filter((r) => r.codice === "D")[0];
  assert.equal(d.settimaneFatte.length, 0);
  assert.equal(T.cellaGriglia(1, d, "C", 2), "");
  assert.equal(T.cellaGriglia(2, d, "C", 2), "");
  const c = T.DATI.progresso.filter((r) => r.codice === "C")[0];
  assert.match(T.cellaGriglia(2, c, "C", 2), /n/, "la settimana 2 porta il bordo: è quella in corso");
  /* La riga esiste nella pagina del Workout ed è legata al flag (una sola volta). */
  const sorgente = readFileSync(join(radice, "mobile", "telefono.js"), "utf8");
  const righe = sorgente.split("\n").filter((r) => r.indexOf("data-griglia-avviso") >= 0);
  assert.equal(righe.length, 1, "la riga d'avviso deve stare in un punto solo");
  assert.match(righe[0], /griglia non aggiornata: ripubblica dal PC/);
  assert.match(righe[0], /DATI\.grigliaAvviso/);
});

test("209.7 con settimaneFatte l'avviso si spegne", () => {
  const dom = pagina();
  const T = dom.window.BD_TELEFONO;
  T.applicaNumeri(numeriCon({ A: [1] }, 2));
  assert.equal(T.DATI.grigliaAvviso, false);
  assert.equal(T.DATI.progresso.filter((r) => r.codice === "A")[0].settimaneFatte.join(","), "1");
  const b = T.DATI.progresso.filter((r) => r.codice === "B")[0];
  assert.equal(b.settimaneFatte.length, 0, "la scheda senza voci non eredita la storia di un'altra");
});

test("209.8 fatta viola, oggi rosa, future spente, con legenda", () => {
  const dom = pagina();
  const T = dom.window.BD_TELEFONO;
  T.applicaNumeri(numeriCon({ A: [1] }, 1));
  const a = T.DATI.progresso.filter((r) => r.codice === "A")[0];
  const b = T.DATI.progresso.filter((r) => r.codice === "B")[0];
  assert.equal(T.cellaGriglia(1, a, "B", 1), "d", "A S1 fatta resta viola");
  assert.equal(T.cellaGriglia(1, b, "B", 1), "n", "B S1 da fare oggi è rosa acceso");
  assert.equal(T.cellaGriglia(2, b, "B", 1), "", "le future restano spente");
  T.vai("workout", false);
  const legenda = dom.window.document.querySelector(".pg-legenda");
  assert.ok(legenda, "la legenda del progresso esiste");
  assert.match(legenda.textContent, /Fatta/);
  assert.match(legenda.textContent, /Da fare oggi/);
  assert.match(legenda.textContent, /Ancora da fare/);
});
