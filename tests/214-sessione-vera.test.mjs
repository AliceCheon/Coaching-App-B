/* tests/214-sessione-vera.test.mjs — passo 77.
 *
 * Alice ha provato la Live: il nome dell'esercizio era vero, ma sotto era
 * rimasto il mockup («Top Set 1×6-9», «Back Off»), e nel recupero c'era un
 * «Prossimo: Sissy Squat in piedi» che non esiste in nessuna sua scheda. Qui si
 * controlla la sessione vera: un blocco «Serie» con le righe della scheda, i
 * valori che restano scritti, il recupero con timer e note, il «Prossimo» che è
 * davvero il prossimo, e niente più «Sulla scheda».
 *
 * Si chiamano le funzioni vere dei moduli e si guarda la pagina vera in jsdom,
 * con un cloud finto: nessuna scrittura, nessun accesso.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM, VirtualConsole } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import * as S from "../mobile/sessione.js";
import { htmlLive, htmlLibero, monta, dimentica, LIBERO } from "../mobile/live-scheda.js";
import { leggiSeduta } from "../mobile/sedute.js";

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
  dom.window.document.getElementById("schermo").innerHTML = '<div data-live-scheda></div><div data-recupero></div>';
  dom.window.BD_SESSIONE = S;
  return dom;
}

function dbFinto(prescritto) {
  return {
    collection: (nome) => ({
      doc: () => ({
        get: async () => (prescritto && nome === "prescrizioniTelefono"
          ? { exists: true, data: () => prescritto }
          : { exists: false, data: () => null }),
        collection: () => ({
          orderBy: () => ({ limit: () => ({ get: async () => ({ docs: [] }) }) })
        })
      })
    })
  };
}

const esitoDi = (esercizi) => ({ stato: "letto", codice: "ab12cd34", dati: { scheda: "C", settimana: 2, esercizi: esercizi } });

const DUE = [
  { nome: "Panca piana", serie: "3", ripetizioni: "10-x-x", kg: "60", rec: "1'30" },
  { nome: "Squat", serie: "4", ripetizioni: "6", rec: "2'" },
  { nome: "Stacco", serie: "2", ripetizioni: "5" }
];

async function live(opz) {
  const o = opz || {};
  const dom = pagina();
  S.azzera();
  dimentica();
  await monta({ db: dbFinto(o.prescritto || null), uid: "uid-di-prova-1234", documento: dom.window.document, finestra: dom.window });
  return dom;
}

/* scrive in un campo come farebbe Alice, così il gestore della pagina gira */
function scrivi(dom, nodo, valore) {
  nodo.value = valore;
  nodo.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
}

const piazza = (dom) => dom.window.document.querySelector("[data-live-scheda]");
const recup = (dom) => dom.window.document.querySelector("[data-recupero]");

test("214.01 il blocco serie ha tante righe quante ne dice la scheda", async () => {
  const dom = await live({ prescritto: { esercizi: DUE } });
  assert.equal(piazza(dom).querySelectorAll(".setblk").length, 1, "deve esserci un blocco solo");
  assert.equal(piazza(dom).querySelectorAll(".setblk .sr").length, 3, "Panca piana: 3 serie");

  const tre = pagina();
  S.azzera();
  S.imposta(esitoDi(DUE));
  S.vai(2);
  assert.equal(S.righe(2).length, 4, "Squat: 4 serie");
  assert.equal(dom.window.document.querySelectorAll(".setblk h4").length >= 1, true);
  tre.window.close();
  dom.window.close();
});

test("214.02 niente «Top Set», «Back Off» o nomi inventati nei testi generati", () => {
  const testi = [
    htmlLive({ esito: esitoDi(DUE), indice: 1 }),
    htmlLive({ esito: esitoDi(DUE), indice: 3 }),
    htmlLibero(),
    (S.azzera(), S.imposta(esitoDi(DUE)), S.htmlRecupero())
  ].join("\n");
  ["Top Set", "Back Off", "Sissy", "TUT 6-1-1", "Con elastico sotto il sedere"].forEach((vietato) => {
    assert.ok(!testi.includes(vietato), "nei testi generati c'è ancora «" + vietato + "»");
  });
  /* e nemmeno nel sorgente della schermata: il mockup non torna per sbaglio */
  const sorgenti = ["mobile/telefono.js", "mobile/live-scheda.js", "mobile/prescrizione.js"]
    .map((f) => readFileSync(join(radice, f), "utf8")).join("\n");
  ["Top Set", "Back Off", "Sissy"].forEach((vietato) => {
    assert.ok(!sorgenti.includes(vietato), "il sorgente nomina ancora «" + vietato + "»");
  });
});

test("214.03 il testo della scheda fa da segnaposto, serie per serie", () => {
  assert.equal(S.secondiRecupero({ rec: "1'30" }), 90);
  const uno = htmlLive({ esito: esitoDi([{ nome: "Trazioni", serie: "3", ripetizioni: "10-x-x" }]), indice: 1 });
  const dom = new JSDOM('<div id="p">' + uno + '</div>');
  const campi = Array.from(dom.window.document.querySelectorAll('[data-ls="rip"]'));
  /* Alice: «se ho scritto X resta X» — nessuna traduzione in «max». */
  assert.deepEqual(campi.map((c) => c.placeholder), ["10", "x", "x"]);
  assert.deepEqual(campi.map((c) => c.value), ["", "", ""], "il segnaposto non è un valore scritto");

  const intervallo = htmlLive({ esito: esitoDi([{ nome: "Squat", serie: "3", ripetizioni: "6-9" }]), indice: 1 });
  const d2 = new JSDOM(intervallo);
  const p2 = Array.from(d2.window.document.querySelectorAll('[data-ls="rip"]')).map((c) => c.placeholder);
  assert.deepEqual(p2, ["6-9", "6-9", "6-9"], "un intervallo non diventa una scala");
});

test("214.04 i valori scritti sopravvivono a live → recupero → live e alle frecce", async () => {
  const dom = await live({ prescritto: { esercizi: DUE } });
  const doc = dom.window.document;
  const primaRiga = piazza(dom).querySelectorAll(".sr")[0];
  scrivi(dom, primaRiga.querySelector('[data-ls="kg"]'), "62,5");
  scrivi(dom, primaRiga.querySelector('[data-ls="rip"]'), "9");
  assert.equal(S.righe(1)[0].kg, "62,5", "il valore deve entrare nella sessione");

  /* frecce: avanti e indietro */
  piazza(dom).querySelector('[data-live-nav="avanti"]').dispatchEvent(new dom.window.Event("click"));
  piazza(dom).querySelector('[data-live-nav="indietro"]').dispatchEvent(new dom.window.Event("click"));
  assert.equal(piazza(dom).querySelectorAll(".sr")[0].querySelector('[data-ls="kg"]').value, "62,5");

  /* recupero, e ritorno alla Live */
  S.montaRecupero({ documento: doc, finestra: dom.window, pianifica: () => 1, annulla: () => {} });
  const rec = recup(dom).querySelectorAll(".sr")[0];
  assert.equal(rec.querySelector('[data-ls="kg"]').value, "62,5");
  assert.equal(rec.querySelector('[data-ls="rip"]').value, "9");

  S.fermaTimer();
  piazza(dom).innerHTML = htmlLive({ esito: esitoDi(DUE), indice: 1, sessione: S.snapshot() });
  assert.equal(piazza(dom).querySelectorAll(".sr")[0].querySelector('[data-ls="kg"]').value, "62,5");
  dom.window.close();
});

test("214.05 «+ Serie» aggiunge una riga senza perdere le altre", async () => {
  const dom = await live({ prescritto: { esercizi: DUE } });
  const doc = dom.window.document;
  scrivi(dom, piazza(dom).querySelectorAll(".sr")[0].querySelector('[data-ls="kg"]'), "60");
  S.montaRecupero({ documento: doc, finestra: dom.window, pianifica: () => 1, annulla: () => {} });
  const tasto = recup(dom).querySelector("[data-add-serie]");
  assert.ok(tasto, "manca «+ Serie»");
  tasto.dispatchEvent(new dom.window.Event("click"));
  const righe = recup(dom).querySelectorAll(".setblk .sr");
  assert.equal(righe.length, 4);
  assert.equal(righe[0].querySelector('[data-ls="kg"]').value, "60", "la prima riga si è persa");
  assert.equal(S.righe(1).length, 4, "la riga in più deve stare nella sessione");
  assert.equal(righe[3].querySelector('[data-ls="kg"]').value, "");
  S.fermaTimer();
  dom.window.close();
});

test("214.06 «Sostituisci» propone solo esercizi della scheda e non perde i numeri", async () => {
  const dom = await live({ prescritto: { esercizi: DUE } });
  const doc = dom.window.document;
  scrivi(dom, piazza(dom).querySelectorAll(".sr")[0].querySelector('[data-ls="kg"]'), "55");
  S.montaRecupero({ documento: doc, finestra: dom.window, pianifica: () => 1, annulla: () => {} });
  const proposti = Array.from(recup(dom).querySelectorAll("[data-sostituto]")).map((b) => b.getAttribute("data-sostituto"));
  assert.deepEqual(proposti, ["Squat", "Stacco"], "fuori dalla scheda non si esce");

  recup(dom).querySelector('[data-sostituto="Squat"]').dispatchEvent(new dom.window.Event("click"));
  assert.equal(S.nome(1), "Squat");
  assert.equal(S.righe(1)[0].kg, "55", "sostituire non cancella quello che ha scritto");
  assert.equal(recup(dom).querySelector("[data-recup-nome]").textContent, "Squat");
  S.fermaTimer();
  dom.window.close();
});

test("214.07 il «Prossimo» è l'esercizio dopo; l'ultimo dice «ultimo esercizio»", async () => {
  const dom = await live({ prescritto: { esercizi: DUE } });
  const doc = dom.window.document;
  S.vai(1);
  S.montaRecupero({ documento: doc, finestra: dom.window, pianifica: () => 1, annulla: () => {} });
  assert.ok(recup(dom).querySelector("[data-prossimo]").textContent.includes("Prossimo: Squat"));
  S.fermaTimer();

  S.vai(3);
  S.montaRecupero({ documento: doc, finestra: dom.window, pianifica: () => 1, annulla: () => {} });
  const ultimo = recup(dom).querySelector("[data-prossimo]").textContent;
  assert.ok(ultimo.includes("ultimo esercizio della scheda"), ultimo);
  assert.equal(S.prossimo(3).ultimo, true);
  assert.equal(S.prossimo(1).nome, "Squat");
  S.fermaTimer();
  dom.window.close();
});

test("214.08 il tasto «Sulla scheda» non esiste più nel sorgente", () => {
  ["mobile/telefono.js", "mobile/live-scheda.js", "mobile/prescrizione.js", "mobile/sessione.js"]
    .forEach((f) => {
      const testo = readFileSync(join(radice, f), "utf8");
      /* il tasto si riconosce dai suoi segni, non da una parola in un commento */
      assert.ok(!/data-sulla-scheda|sullaScheda|>\s*Sulla scheda\s*</.test(testo), f + " ha ancora il tasto «Sulla scheda»");
    });
  const uno = htmlLive({ esito: esitoDi(DUE), indice: 1 });
  assert.ok(!/sulla.{0,3}scheda/i.test(uno), "il tasto è ancora nel disegno della Live");
});

test("214.09 senza prescritto la Live resta scrivibile e senza «Prossimo»", async () => {
  const dom = await live({ prescritto: null });
  const doc = dom.window.document;
  assert.ok(piazza(dom).textContent.includes(LIBERO));
  assert.equal(piazza(dom).querySelectorAll('[data-ls="kg"]').length, 3);
  assert.equal(piazza(dom).querySelectorAll("[data-prossimo]").length, 0);

  const campo = piazza(dom).querySelectorAll('[data-ls="kg"]')[0];
  scrivi(dom, campo, "40");
  assert.equal(S.righe(1)[0].kg, "40", "anche senza scheda quello che scrive resta");

  S.montaRecupero({ documento: doc, finestra: dom.window, pianifica: () => 1, annulla: () => {} });
  assert.equal(recup(dom).querySelectorAll("[data-prossimo]").length, 0, "senza scheda non c'è un prossimo");
  assert.equal(recup(dom).querySelector("[data-timer]").textContent, "2:00");
  S.fermaTimer();
  dom.window.close();
});

test("214.10 il timer usa il REC della scheda e allo zero porta al prossimo", async () => {
  assert.equal(S.secondiRecupero({ rec: "2'" }), 120);
  assert.equal(S.secondiRecupero({ rec: "2:30" }), 150);
  assert.equal(S.secondiRecupero({ rec: "90″" }), 90);
  assert.equal(S.secondiRecupero({}), 120, "senza REC: 2:00");
  assert.equal(S.testoSecondi(150), "2:30");

  const dom = await live({ prescritto: { esercizi: DUE } });
  const visite = [];
  dom.window.BD_TELEFONO.vai = (v) => visite.push(v);
  S.vai(1);
  const coda = [];
  S.montaRecupero({
    documento: dom.window.document,
    finestra: dom.window,
    pianifica: (fn) => { coda.push(fn); return coda.length; },
    annulla: () => {}
  });
  assert.equal(recup(dom).querySelector("[data-timer]").textContent, "1:30", "il REC di Panca piana è 1′30″");
  for (let i = 0; i < 90; i += 1) {
    const f = coda.shift();
    if (!f) break;
    f();
  }
  assert.deepEqual(visite, ["live"], "finito il timer si va al prossimo esercizio");
  assert.equal(dom.window.BD_TELEFONO.stato.esercizio, 2);
  S.fermaTimer();
  dom.window.close();
});

test("214.11 la nota scritta nel recupero va con la seduta", async () => {
  const dom = await live({ prescritto: { esercizi: DUE } });
  const doc = dom.window.document;
  scrivi(dom, piazza(dom).querySelectorAll(".sr")[0].querySelector('[data-ls="kg"]'), "60");
  S.montaRecupero({ documento: doc, finestra: dom.window, pianifica: () => 1, annulla: () => {} });
  const campoNota = recup(dom).querySelector("[data-nota]");
  assert.ok(campoNota, "manca il campo della nota");
  scrivi(dom, campoNota, "gomito destro fastidio");
  assert.equal(S.notaDi(1), "gomito destro fastidio");

  const letto = leggiSeduta(doc, null, S.snapshot());
  assert.ok(letto && letto.exercises.length, "la seduta deve avere almeno un esercizio");
  assert.equal(letto.exercises[0].name, "Panca piana", "il nome è quello della scheda");
  assert.equal(letto.exercises[0].nota, "gomito destro fastidio");
  assert.equal(letto.exercises[0].block, "serie");
  S.fermaTimer();
  dom.window.close();
});

test("214.12 i tasti scheda spenti spiegano, e i comandi finti sono spariti", () => {
  const src = readFileSync(join(radice, "mobile", "telefono.js"), "utf8");
  assert.ok(/data-scheda-tasto/.test(src), "i tasti scheda hanno un aggancio");
  assert.ok(/data-scheda-avviso[^\n]*le schede del programma non sono ancora arrivate/.test(src), "senza schede la riga lo dice");
  assert.ok(!/Non mi alleno oggi/.test(src), "via il comando che non faceva niente");
  assert.ok(!/<div class="seg" data-scelta><div data-vai="workout">Lista<\/div>/.test(src), "via il finto tab Lista");
});

test("214.13 un tocco su un campo serie non naviga, e il tasto Live è uno solo", () => {
  const src = readFileSync(join(radice, "mobile", "telefono.js"), "utf8");
  assert.ok(/data-live-scheda[^\n]*\[data-ls\]/.test(src) || /closest\("\[data-live-scheda\]"\)[^\n]*data-ls/.test(src),
    "il tocco sui campi serie esce prima di qualunque [data-vai]");
  const tastiLive = (src.match(/data-vai="live"/g) || []).length;
  assert.ok(tastiLive <= 2, "niente tasti doppi per aprire la Live (trovati " + tastiLive + ")");
  assert.ok(!/Apri la Live/.test(src), "via il tasto duplicato «Apri la Live»");
});

test("214.14 la fine allenamento non annuncia record inventati", () => {
  const src = readFileSync(join(radice, "mobile", "telefono.js"), "utf8");
  assert.ok(!/Nuovo record sulla/.test(src), "niente «nuovo record» finto");
  assert.ok(!/\+9 kg!/.test(src), "niente +9 kg inventato nel testo mostrato");
  assert.ok(/esercizi su \$\{c\.totale\}|esercizi su /.test(src), "il riepilogo conta gli esercizi scritti");
  assert.ok(/contoScritto/.test(src), "i numeri vengono dalla sessione, non dal mockup");
});
