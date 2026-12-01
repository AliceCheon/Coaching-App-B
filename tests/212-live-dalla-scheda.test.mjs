/* tests/212-live-dalla-scheda.test.mjs — passo 75.
 *
 * La Live del telefono era un mockup: nome fisso, «Top Set 1×6-9», TUT 2-0-2,
 * REC 2′, la descrizione della leg press, e le frecce che cambiavano solo un
 * numero. Ora legge il prescritto pubblicato dal PC, esercizio per esercizio,
 * e mostra serie e ripetizioni esattamente come sono scritte.
 *
 * Qui si chiamano le funzioni vere del modulo e si guarda la pagina vera in
 * jsdom, con un cloud finto: nessuna scrittura, nessun accesso.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM, VirtualConsole } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import {
  htmlLive,
  htmlLibero,
  numeroSerie,
  testoRipetizioni,
  tempiDi,
  descrizioneDi,
  ultimaSeduta,
  sullaScheda,
  monta,
  LIBERO
} from "../mobile/live-scheda.js";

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
  dom.window.document.getElementById("schermo").innerHTML = '<div data-live-scheda></div>';
  return dom;
}

/* Il cloud finto: il documento del prescritto e le sedute del telefono. */
function dbFinto(opz) {
  const o = opz || {};
  const prescritto = o.prescritto || null;
  const sedute = o.sedute || [];
  return {
    collection: (nome) => ({
      doc: () => ({
        get: async () => (prescritto && nome === "prescrizioniTelefono"
          ? { exists: true, data: () => prescritto }
          : { exists: false, data: () => null }),
        collection: () => ({
          orderBy: () => ({
            limit: () => ({ get: async () => ({ docs: sedute.map((d) => ({ data: () => d })) }) })
          })
        })
      })
    })
  };
}

function esito(esercizi) {
  return { stato: "letto", codice: "abcd1234", dati: { scheda: "C", settimana: 2, esercizi: esercizi } };
}

/* Due esercizi: il primo con una scala di ripetizioni, il secondo senza niente. */
const DUE = [
  { nome: "Panca piana", serie: "3", ripetizioni: "10-x-x", kg: "60" },
  { nome: "Squat", serie: "4", ripetizioni: "6", note: "ginocchia avanti" }
];

async function montata(opz) {
  const dom = pagina();
  await monta({
    documento: dom.window.document,
    finestra: dom.window,
    db: dbFinto(opz),
    uid: "uid-di-prova",
    rileggi: true
  });
  return dom;
}

test("212.01 il nome cambia davvero con le frecce, e il contatore è quello vero", async () => {
  const dom = await montata({ prescritto: { esercizi: DUE } });
  const doc = dom.window.document;
  const nome = () => doc.querySelector("[data-live-scheda] .car .c b").textContent.trim();
  const contatore = () => doc.querySelector("[data-live-scheda] .car .c small").textContent.trim();
  assert.equal(nome(), "Panca piana");
  assert.equal(contatore(), "Esercizio 1 / 2");
  doc.querySelector('[data-live-nav="avanti"]').dispatchEvent(new dom.window.Event("click"));
  assert.equal(nome(), "Squat");
  assert.equal(contatore(), "Esercizio 2 / 2");
  doc.querySelector('[data-live-nav="indietro"]').dispatchEvent(new dom.window.Event("click"));
  assert.equal(nome(), "Panca piana");
  dom.window.close();
});

test("212.02 le righe serie sono quante ne prescrive la scheda", async () => {
  const dom = await montata({ prescritto: { esercizi: [{ nome: "Stacco", serie: "4", ripetizioni: "5" }] } });
  const doc = dom.window.document;
  const righe = doc.querySelectorAll("[data-live-scheda] .setblk .sr");
  assert.equal(righe.length, 4);
  assert.equal(numeroSerie({ serie: "4" }), 4);
  assert.equal(numeroSerie({ serie: "" }), 0);
  dom.window.close();
});

test("212.03 «10-x-x» si mostra come sta scritto e non diventa «3×10»", async () => {
  const riga = { nome: "Trazioni", serie: "1", ripetizioni: "10-x-x" };
  assert.equal(testoRipetizioni(riga), "10-x-x");
  const dom = await montata({ prescritto: { esercizi: [riga] } });
  const doc = dom.window.document;
  const piazza = doc.querySelector("[data-live-scheda]");
  const rip = piazza.querySelector('[data-ls="rip"]');
  assert.equal(rip.value, "10-x-x");
  assert.equal(piazza.querySelector(".rx .l:nth-child(2) b").textContent.trim(), "10-x-x");
  assert.ok(!piazza.textContent.includes("3×10"), "la scala è diventata un conto");
  dom.window.close();
});

test("212.04 TUT, REC e PREP ci sono solo se la scheda li porta", async () => {
  const senza = await montata({ prescritto: { esercizi: [{ nome: "Rematore", serie: "3", ripetizioni: "8" }] } });
  assert.equal(senza.window.document.querySelectorAll("[data-live-tempi]").length, 0);
  senza.window.close();

  const con = { nome: "Rematore", serie: "3", ripetizioni: "8", tut: "3-1-1", rec: "2'", prep: "0" };
  assert.deepEqual(tempiDi(con).map((x) => x.sigla), ["TUT", "REC", "PREP"]);
  const conDom = await montata({ prescritto: { esercizi: [con] } });
  const celle = conDom.window.document.querySelectorAll("[data-live-tempi] div");
  assert.equal(celle.length, 3);
  conDom.window.close();
});

test("212.05 la descrizione compare solo se c'è un dato vero", async () => {
  const senza = await montata({ prescritto: { esercizi: [{ nome: "Rematore", serie: "3", ripetizioni: "8" }] } });
  assert.equal(senza.window.document.querySelectorAll("[data-live-descrizione]").length, 0);
  senza.window.close();

  assert.equal(descrizioneDi({ nome: "X", ripetizioni: "10-x-x" }), "");
  const conDom = await montata({ prescritto: { esercizi: [{ nome: "Rematore", serie: "3", ripetizioni: "8", descrizione: "Schiena ferma, gomiti al corpo." }] } });
  const riquadro = conDom.window.document.querySelector("[data-live-descrizione]");
  assert.ok(riquadro && riquadro.textContent.includes("Schiena ferma"));
  conDom.window.close();
});

test("212.06 «ultima seduta» porta i kg della volta scorsa, o non c'è", async () => {
  const sedute = [
    { data: "2026-11-29", sessionCode: "C", exercises: [{ name: "Panca piana", sets: [{ kg: 60, reps: 10 }, { kg: 62.5, reps: 8 }] }] },
    { data: "2026-11-20", sessionCode: "C", exercises: [{ name: "Panca piana", sets: [{ kg: 55, reps: 10 }] }] }
  ];
  assert.deepEqual(ultimaSeduta(sedute, "panca piana"), { giorno: "2026-11-29", kg: [60, 62.5], note: "" });
  assert.equal(ultimaSeduta(sedute, "Squat"), null);

  const conDom = await montata({ prescritto: { esercizi: [{ nome: "Panca piana", serie: "2", ripetizioni: "8" }] }, sedute: sedute });
  const riga = conDom.window.document.querySelector("[data-ultima-seduta]");
  assert.ok(riga, "manca la riga dell'ultima seduta");
  assert.ok(riga.textContent.includes("62,5 kg"), riga.textContent);
  assert.ok(riga.textContent.includes("quello che hai fatto"));
  assert.ok(!/consiglio|prova a|dovresti/i.test(riga.textContent));
  conDom.window.close();

  const senzaDom = await montata({ prescritto: { esercizi: [{ nome: "Panca piana", serie: "2", ripetizioni: "8" }] }, sedute: [] });
  assert.equal(senzaDom.window.document.querySelectorAll("[data-ultima-seduta]").length, 0);
  senzaDom.window.close();
});

test("212.07 senza prescritto la Live dice «segna libero», un esercizio solo", async () => {
  const dom = await montata({ prescritto: null });
  const doc = dom.window.document;
  const piazza = doc.querySelector("[data-live-scheda]");
  assert.ok(piazza.textContent.includes(LIBERO), piazza.textContent);
  assert.equal(piazza.querySelectorAll(".setblk").length, 1);
  assert.equal(piazza.querySelectorAll(".setblk .sr").length, 3);
  assert.ok(piazza.innerHTML.includes("come da scheda"));
  assert.ok(htmlLibero().includes(LIBERO));
  dom.window.close();
});

test("212.08 «Sulla scheda» porta serie e ripetizioni, i kg scritti restano", async () => {
  const dom = await montata({ prescritto: { esercizi: [{ nome: "Panca piana", serie: "3", ripetizioni: "6-9" }] } });
  const doc = dom.window.document;
  const blocco = doc.querySelector("[data-live-scheda] .setblk");
  assert.equal(blocco.querySelectorAll(".sr").length, 3);
  blocco.querySelector('[data-ls="kg"]').value = "70";
  blocco.querySelector('[data-ls="rip"]').value = "8";
  const esitoSulla = sullaScheda(doc, { nome: "Panca piana", serie: "4", ripetizioni: "6-9" });
  assert.equal(esitoSulla.ok, true);
  assert.equal(blocco.querySelectorAll(".sr").length, 4);
  assert.equal(blocco.querySelector('[data-ls="kg"]').value, "70", "il kg scritto da Alice è stato toccato");
  Array.from(blocco.querySelectorAll('[data-ls="rip"]')).forEach((i) => assert.equal(i.value, "6-9"));
  dom.window.close();
});
