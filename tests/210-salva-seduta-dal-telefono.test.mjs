/* tests/210-salva-seduta-dal-telefono.test.mjs — passo 73.
 *
 * Il tasto «Salva allenamento» del telefono scriveva niente (`salvaFinto`).
 * Ora scrive `seduteTelefono/{uid}/sedute/{AAAA-MM-GG-scheda}` con merge, e
 * avvisa la griglia del passo 72 solo con esito ok. Qui si chiamano le funzioni
 * vere del modulo, si guarda la pagina vera in jsdom e si usa un cloud finto:
 * nessuna scrittura, nessun accesso.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM, VirtualConsole } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import {
  percorsoSeduta,
  idSeduta,
  numero,
  leggiSeduta,
  documentoSeduta,
  creaSalvataggio
} from "../mobile/sedute.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const ADESSO = () => new Date("2026-12-01T18:30:00");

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

/* Passo 77: il mockup con i due blocchi non c'è più. Il banco della prova se li
 * disegna da sé, con i nomi vecchi: qui si prova il salvataggio, non la Live. */
function disegnaBlocchi(dom) {
  const piazza = dom.window.document.querySelector("[data-live-scheda]");
  if (!piazza) return;
  const righe = [1, 2, 3].map((n) => '<div class="sr"><span>S' + n + '</span>' +
    '<input type="text" class="in" data-ls="kg" placeholder="kg">' +
    '<span>×</span>' +
    '<input type="text" class="in" data-ls="rip" placeholder="reps"></div>').join("");
  piazza.innerHTML = '<div class="card"><b>Segna quello che fai</b>' +
    '<div class="setblk" data-blocco="top_set"><h4>Top Set</h4><small>prova</small>' + righe + '</div>' +
    '<div class="setblk b" data-blocco="back_off"><h4>Back Off</h4><small>prova</small>' + righe + '</div></div>';
}

/* Scrive kg e rip nella serie n del blocco (0 = Top Set, 1 = Back Off) e fa
 * partire l'evento come farebbe la tastiera. */
function scrivi(dom, blocco, n, kg, rip) {
  const bl = dom.window.document.querySelectorAll(".setblk")[blocco];
  assert.ok(bl, "blocco " + blocco + " non disegnato");
  const riga = bl.querySelectorAll(".sr")[n - 1];
  if (kg !== undefined) {
    const k = riga.querySelector('[data-ls="kg"]');
    k.value = kg;
    k.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  }
  if (rip !== undefined) {
    const r = riga.querySelector('[data-ls="rip"]');
    r.value = rip;
    r.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  }
}

/* Un cloud finto: registra i percorsi e fonde come farebbe set(..., {merge:true}). */
function cloud() {
  const scritti = new Map();
  const chiamate = [];
  const db = {
    collection: (c) => ({
      doc: (uid) => ({
        collection: (s) => ({
          doc: (id) => ({
            set: async (riga, opz) => {
              chiamate.push({ percorso: c + "/" + uid + "/" + s + "/" + id, collezione: c, riga, opz });
              scritti.set(id, Object.assign({}, scritti.get(id) || {}, riga));
            }
          })
        })
      })
    })
  };
  return { db, scritti, chiamate };
}

function salvatore(dom, c, collega) {
  dom.window.BD_SYNC = { collega: collega || (async () => ({ db: c.db, uid: "uid-prova-1234" })) };
  return creaSalvataggio({
    documento: dom.window.document,
    finestra: dom.window,
    sdk: { firestore: { FieldValue: { serverTimestamp: () => "TS" } } },
    config: { firebase: {} },
    adesso: ADESSO
  });
}

test("210.1 con la Live compilata il documento ha data, scheda, settimana ed esercizi con kg e rip", () => {
  const dom = pagina();
  const C = salvatore(dom, cloud());
  dom.window.BD_TELEFONO.vai("live", false);
  disegnaBlocchi(dom);
  scrivi(dom, 0, 1, "62,5", "10");
  scrivi(dom, 1, 1, "55", "12");

  const letto = leggiSeduta(dom.window.document, C.quaderno);
  assert.equal(letto.exercises.length, 2);
  assert.deepEqual(letto.exercises[0].sets[0], { set: 1, kg: 62.5, reps: 10 });
  assert.equal(letto.exercises[0].block, "top_set");
  assert.equal(letto.exercises[1].block, "back_off");
  assert.equal(letto.serie, 2);

  const doc = documentoSeduta({ lettura: letto, giorno: "2026-12-01", ora: "18:30", scheda: "C", settimana: 2, uid: "u" });
  assert.equal(doc.data, "2026-12-01");
  assert.equal(doc.sessionCode, "C");
  assert.equal(doc.week, 2);
  assert.equal(doc.fonte, "telefono");
  assert.equal(doc.ora, "18:30");
  assert.equal(numero("62,5"), 62.5, "la virgola è un decimale, non testo");
  assert.equal(numero(""), null);
});

test("210.2 con la Live vuota non si scrive niente e il tasto lo dice", async () => {
  const dom = pagina();
  const c = cloud();
  const C = salvatore(dom, c);
  dom.window.BD_TELEFONO.vai("salva", false);

  const esito = await C.salva();
  assert.equal(esito.ok, false);
  assert.equal(esito.motivo, "niente da salvare");
  assert.equal(c.chiamate.length, 0, "nessuna scrittura con la Live vuota");
  assert.match(dom.window.document.querySelector("[data-seduta-stato]").textContent, /niente da salvare/);
});

test("210.3 due salvataggi lo stesso giorno non duplicano (merge, stesso id)", async () => {
  const dom = pagina();
  const c = cloud();
  const C = salvatore(dom, c);

  dom.window.BD_TELEFONO.vai("live", false);
  disegnaBlocchi(dom);
  scrivi(dom, 0, 1, "60", "10");
  const primo = await C.salva();
  assert.equal(primo.ok, true);

  dom.window.BD_TELEFONO.vai("live", false);
  disegnaBlocchi(dom);
  scrivi(dom, 0, 1, "65", "8");
  const secondo = await C.salva();
  assert.equal(secondo.ok, true);

  assert.equal(c.chiamate.length, 2);
  assert.equal(c.scritti.size, 1, "un solo documento, non due");
  assert.ok(c.chiamate.every((x) => x.opz && x.opz.merge === true), "sempre merge: true");
  assert.equal(c.chiamate[0].percorso, c.chiamate[1].percorso);
  assert.equal(c.scritti.get("2026-12-01-C").exercises[0].sets[0].kg, 65, "l'ultima serie vince");
});

test("210.4 il salvataggio fallito dice il motivo e non muove la griglia", async () => {
  const dom = pagina();
  const c = cloud();
  const C = salvatore(dom, c, async () => { throw new Error("permesso negato dalle regole"); });
  dom.window.BD_TELEFONO.vai("live", false);
  disegnaBlocchi(dom);
  scrivi(dom, 0, 1, "60", "10");
  dom.window.BD_TELEFONO.vai("salva", false); /* la Live si ridisegna: i numeri restano nel quaderno */

  const prima = JSON.stringify(dom.window.BD_TELEFONO.DATI.progresso);
  const esito = await C.salva();
  assert.equal(esito.ok, false);
  assert.match(esito.motivo, /permesso negato dalle regole/);
  assert.equal(c.chiamate.length, 0);
  assert.match(dom.window.document.querySelector("[data-seduta-stato]").textContent, /Non salvata: permesso negato/);
  assert.equal(JSON.stringify(dom.window.BD_TELEFONO.DATI.progresso), prima, "la griglia non si muove");
});

test("210.5 l'evento bd-seduta-salvata parte solo con esito ok e la griglia prende la settimana", async () => {
  const dom = pagina();
  const c = cloud();
  const C = salvatore(dom, c);
  const ricevuti = [];
  dom.window.addEventListener("bd-seduta-salvata", (e) => ricevuti.push(e.detail));

  dom.window.BD_TELEFONO.vai("live", false);
  disegnaBlocchi(dom);
  scrivi(dom, 0, 1, "60", "10");
  await C.salva();
  assert.equal(ricevuti.length, 1, "un evento con il salvataggio riuscito");
  assert.equal(ricevuti[0].ok, true);
  assert.equal(ricevuti[0].codice, "C");
  assert.equal(ricevuti[0].settimana, 2);

  const rigaC = dom.window.BD_TELEFONO.DATI.progresso.filter((r) => r.codice === "C")[0];
  assert.ok(rigaC.settimaneFatte.indexOf(2) >= 0 || rigaC.settimaneFatte.indexOf("2") >= 0, "la settimana 2 entra nella griglia");

  dom.window.BD_SYNC = { collega: async () => ({ db: c.db, uid: "uid-prova-1234" }) };
  const guasto = creaSalvataggio({
    documento: dom.window.document,
    finestra: dom.window,
    sdk: {},
    config: {},
    adesso: ADESSO
  });
  guasto.stato.esito = null;
  dom.window.BD_SYNC = { collega: async () => { throw new Error("rete assente"); } };
  await guasto.salva();
  assert.equal(ricevuti.length, 1, "il fallimento non aggiunge eventi");
});

test("210.6 il percorso è esattamente seduteTelefono/{uid}/sedute/{giorno-scheda}", async () => {
  assert.deepEqual(percorsoSeduta("abc123", "2026-12-01", "C"), ["seduteTelefono", "abc123", "sedute", "2026-12-01-C"]);
  assert.equal(idSeduta("2026-12-01", "C"), "2026-12-01-C");
  assert.throws(() => idSeduta("01/12/2026", "C"), /giorno non valido/);
  assert.throws(() => idSeduta("2026-12-01", ""), /scheda non leggibile/);

  const dom = pagina();
  const c = cloud();
  const C = salvatore(dom, c);
  dom.window.BD_TELEFONO.vai("live", false);
  disegnaBlocchi(dom);
  scrivi(dom, 0, 1, "60", "10");
  await C.salva();
  assert.equal(c.chiamate[0].percorso, "seduteTelefono/uid-prova-1234/sedute/2026-12-01-C");
  assert.equal(c.chiamate[0].collezione, "seduteTelefono", "si scrive solo nella collezione delle sedute");
});

test("210.7 passando alla schermata «Salva» le serie scritte nella Live restano e si salvano", async () => {
  const dom = pagina();
  const c = cloud();
  const C = salvatore(dom, c);
  dom.window.BD_TELEFONO.vai("live", false);
  disegnaBlocchi(dom);
  scrivi(dom, 0, 1, "70", "6");
  scrivi(dom, 1, 1, "60", "8");
  dom.window.BD_TELEFONO.vai("salva", false);
  assert.equal(dom.window.document.querySelectorAll(".setblk").length, 0, "la Live non è più in pagina");
  /* il campo «Quando» si riempie con l'ora vera: qui si vuole il giorno della prova */
  const quando = dom.window.document.querySelector("#allQuando");
  if (quando) quando.value = "";

  const esito = await C.salva();
  assert.equal(esito.ok, true);
  const riga = c.scritti.get("2026-12-01-C");
  assert.equal(riga.exercises.length, 2, "i due blocchi vengono dal quaderno");
  assert.deepEqual(riga.exercises[0].sets[0], { set: 1, kg: 70, reps: 6 });
  assert.deepEqual(riga.exercises[1].sets[0], { set: 1, kg: 60, reps: 8 });
});
