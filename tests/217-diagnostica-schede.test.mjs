/* tests/217-diagnostica-schede.test.mjs — passo 79.
 *
 * La card «Dati dal telefono» ha un riquadro «Diagnostica schede» che dice,
 * dai dati veri e già in pagina, perché il telefono può non vedere le schede.
 * Sei prove, tutte su dati finti in memoria: nessun cloud, nessuna scrittura.
 *
 *   1. le schede lette con il numero di esercizi della settimana (A: 12 · B: 10);
 *   2. le schede archiviate con le stesse cifre;
 *   3. i codici che finirebbero nel documento (schedePerPubblicazione), e una
 *      scheda senza righe per la settimana che resta fuori;
 *   4. l'ultima pubblicazione: ora e campi scritti;
 *   5. il testo della diagnostica è copiabile e non contiene percorsi assoluti;
 *   6. senza dati in pagina il pannello c'è lo stesso e non inventa niente.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

import {
  copiaTesto,
  dimenticaPubblicazione,
  leggiSchede,
  montaDiagnostica,
  ricordaPubblicazione,
  testoDiagnostica
} from "../desktop/diagnostica-schede.js";

/* --- attrezzi ---------------------------------------------------------- */

function pagina() {
  return new JSDOM(
    '<div class="st-card"><h3>Dati dal telefono</h3>' +
      '<p class="st-nota" id="st-prescrivi-nota">Aspetto la scheda…</p></div>',
    { url: "https://pc.local/" }
  );
}

function esercizi(n) {
  const elenco = [];
  for (let i = 1; i <= n; i++) elenco.push({ nome: "Esercizio " + i, distretto: "petto", serie: "3", ripetizioni: "8" });
  return elenco;
}

function fonte() {
  return {
    programma: { nome: "Massa d'inverno", id: "prog-massa-1" },
    fonteSchede: "documenti v2 · program-v2-sheet- / -exercise- · legame: perProgramma",
    schedeMotivo: null,
    settimana: 3,
    schede: [
      { codice: "A", nome: "Spinta", esercizi: esercizi(12) },
      { codice: "B", nome: "Tirata", esercizi: esercizi(10) },
      { codice: "D", nome: "Richiamo", esercizi: [] }
    ],
    archiviate: [{ codice: "C", nome: "Gambe vecchia", esercizi: esercizi(9) }]
  };
}

function apri(dati) {
  dimenticaPubblicazione();
  const dom = pagina();
  dom.window.BD_SCHEDE = dati === undefined ? fonte() : dati;
  const pannello = montaDiagnostica({ documento: dom.window.document, finestra: dom.window });
  return { dom: dom, doc: dom.window.document, pannello: pannello };
}

const valore = (doc, chiave) => doc.querySelector('[data-diag="' + chiave + '"]').textContent;

/* --- 1. le schede lette ------------------------------------------------ */

test("217.1 il riquadro elenca i codici delle schede con gli esercizi della settimana", () => {
  const c = apri();
  assert.ok(c.pannello, "il pannello deve esistere nella card");
  assert.equal(valore(c.doc, "programma"), "Massa d'inverno");
  assert.equal(valore(c.doc, "id"), "prog-massa-1");
  assert.equal(valore(c.doc, "lette"), "A: 12 · B: 10 · D: 0");
  assert.match(valore(c.doc, "fonte"), /documenti v2/);
});

/* --- 2. le archiviate -------------------------------------------------- */

test("217.2 elenca le schede archiviate con gli esercizi, se ci sono", () => {
  const c = apri();
  assert.equal(valore(c.doc, "archiviate"), "C: 9");
  const senzaArchiviate = fonte();
  senzaArchiviate.archiviate = [];
  const d = apri(senzaArchiviate);
  assert.equal(valore(d.doc, "archiviate"), "—");
});

/* --- 3. cosa finirebbe nel documento ----------------------------------- */

test("217.3 mostra i codici che finirebbero nel documento, senza quelli senza righe", () => {
  const c = apri();
  /* D è letta ma non ha esercizi nella settimana: schedePerPubblicazione la salta. */
  assert.equal(valore(c.doc, "pubblicabili"), "A, B");
});

/* --- 4. l'ultima pubblicazione ----------------------------------------- */

test("217.4 mostra l'ora e i campi scritti all'ultima pubblicazione", () => {
  const c = apri();
  assert.equal(valore(c.doc, "ultima"), "nessuna in questa sessione");
  ricordaPubblicazione({
    scheda: "A",
    settimana: 3,
    esercizi: esercizi(12),
    schede: { A: { esercizi: esercizi(12) }, B: { esercizi: esercizi(10) } },
    numeri: { peso: { ultimo: { kg: 60 } } },
    uid: "uid-di-prova-1234",
    aggiornato: new Date(2026, 11, 2, 15, 2)
  }, new Date(2026, 11, 2, 15, 2));
  c.pannello.aggiorna();
  const riga = valore(c.doc, "ultima");
  assert.match(riga, /^15:02 · campi scritti: /);
  assert.match(riga, /scheda/);
  assert.match(riga, /settimana/);
  assert.match(riga, /schede/);
  assert.match(riga, /numeri/);
});

/* --- 5. il testo copiabile --------------------------------------------- */

test("217.5 il testo della diagnostica si copia e non contiene percorsi assoluti", async () => {
  const c = apri();
  const testo = c.doc.querySelector("#st-diagnostica-testo").value;
  assert.match(testo, /Diagnostica schede/);
  assert.match(testo, /Schede lette \(esercizi nella settimana 3\): A: 12 · B: 10 · D: 0/);
  assert.match(testo, /Nel documento finirebbero: A, B/);
  assert.doesNotMatch(testo, /(^|[\s("'])\/(home|Users|tmp|var|opt)\//);
  assert.doesNotMatch(testo, /[A-Za-z]:\\\\/);
  assert.doesNotMatch(testo, /file:\/\//);

  let copiato = "";
  Object.defineProperty(c.dom.window.navigator, "clipboard", {
    value: { writeText: async (t) => { copiato = t; } },
    configurable: true
  });
  const esito = await copiaTesto(testo, c.dom.window);
  assert.equal(esito, "appunti");
  assert.equal(copiato, testo);

  /* e il tasto vero, dentro il pannello, fa la stessa cosa */
  copiato = "";
  c.doc.querySelector("#st-diagnostica-copia").click();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(copiato, testo);
  assert.match(c.doc.querySelector("#st-diagnostica-nota").textContent, /Copiata/);
});

/* --- 6. senza dati ----------------------------------------------------- */

test("217.6 senza dati in pagina il pannello non inventa niente", () => {
  const c = apri(null);
  assert.ok(c.pannello);
  assert.equal(valore(c.doc, "programma"), "—");
  assert.equal(valore(c.doc, "lette"), "—");
  assert.equal(valore(c.doc, "pubblicabili"), "nessuna");
  const testo = c.doc.querySelector("#st-diagnostica-testo").value;
  assert.match(testo, /Fonte delle schede: non dichiarata/);
  assert.match(testo, /Ultima pubblicazione: nessuna in questa sessione/);
  const letto = leggiSchede(null);
  assert.deepEqual(letto.lette, []);
  assert.equal(testoDiagnostica(letto).includes("undefined"), false);
});
