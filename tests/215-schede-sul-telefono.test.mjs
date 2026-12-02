/* tests/215-schede-sul-telefono.test.mjs — passo 78.
 *
 * Fino al passo 77 il telefono sapeva allenare solo la scheda della rotazione:
 * il prescritto portava una scheda sola, quindi B, C e D restavano spente.
 * Qui si controlla che il PC pubblichi tutte le schede della settimana, che il
 * telefono accenda solo quelle vere, che scegliere B cambi l'elenco della Live
 * e il `sessionCode` con cui si salva, e che senza `schede` (PC vecchio) resti
 * tutto come prima.
 *
 * Funzioni vere dei moduli, pagina vera in jsdom, cloud finto: nessuna
 * scrittura, nessun accesso.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM, VirtualConsole } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import * as S from "../mobile/sessione.js";
import { schedeDi, eserciziDellaScheda, esitoPerScheda } from "../mobile/prescrizione.js";
import { monta, dimentica } from "../mobile/live-scheda.js";
import { creaSalvataggio } from "../mobile/sedute.js";
import { schedePerPubblicazione, documentoPrescrizione } from "../comune/prescrizione-giorno.js";
import { pubblicaSettimana } from "../desktop/prescrivi-telefono.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(radice, "mobile", "index.html"), "utf8");
const codice = readFileSync(join(radice, "mobile", "telefono.js"), "utf8");
const ADESSO = () => new Date("2026-12-01T18:30:00");

const A = [
  { nome: "Panca piana", serie: "3", ripetizioni: "10", kg: "60", rec: "2'" },
  { nome: "Croci ai cavi", serie: "3", ripetizioni: "12" }
];
const B = [
  { nome: "Squat", serie: "4", ripetizioni: "6", kg: "80" },
  { nome: "Affondi", serie: "3", ripetizioni: "10" }
];
const C = [
  { nome: "Stacco", serie: "3", ripetizioni: "5", kg: "100" }
];

const SCHE_DE = { A: { esercizi: A }, B: { esercizi: B }, C: { esercizi: C } };

function prescritto(tutte) {
  const sch = tutte === undefined ? SCHE_DE : tutte;
  const d = { scheda: "A", settimana: 2, esercizi: A, uid: "uid-di-prova-1234" };
  if (sch) d.schede = sch;
  return d;
}

const esitoDi = (dati) => ({ stato: "letto", codice: "ab12cd34", dati: dati });

function pagina() {
  const dom = new JSDOM(html, {
    runScripts: "outside-only",
    url: "http://localhost/mobile/index.html",
    virtualConsole: new VirtualConsole(),
    pretendToBeVisual: true
  });
  dom.window.eval(codice);
  dom.window.BD_SESSIONE = S;
  dom.window.BD_LIVE_SCHEDA = { monta: async () => null };
  return dom;
}

function dbFinto(prescrittoDati, registra) {
  return {
    collection: (nome) => ({
      doc: () => ({
        get: async () => (prescrittoDati && nome === "prescrizioniTelefono"
          ? { exists: true, data: () => prescrittoDati }
          : { exists: false, data: () => null }),
        collection: () => ({
          orderBy: () => ({ limit: () => ({ get: async () => ({ docs: [] }) }) })
        })
      })
    }),
    _scritture: registra || []
  };
}

function tasti(dom) {
  return Array.from(dom.window.document.querySelectorAll("[data-scheda-tasto]"));
}

function tocca(dom, codiceScheda) {
  const nodo = dom.window.document.querySelector('[data-scheda-tasto="' + codiceScheda + '"]');
  assert.ok(nodo, "manca il tasto " + codiceScheda);
  nodo.dispatchEvent(new dom.window.Event("click", { bubbles: true }));
}

/* ---------- il PC ------------------------------------------------------- */

test("215.01 il PC compone le schede che il programma ha, e il documento le porta al telefono", () => {
  const righe = [
    { codice: "A", esercizi: [{ nome: "Panca", prescrizione: { serie: "3", ripetizioni: "10" } }] },
    { codice: "B", esercizi: [{ nome: "Squat", prescrizione: { serie: "4", ripetizioni: "6" } }] },
    { codice: "C", esercizi: [] }
  ];
  const schede = schedePerPubblicazione(righe, 1);
  assert.deepEqual(Object.keys(schede), ["A", "B"], "solo le schede vere, e solo se hanno esercizi");
  assert.equal(schede.A.esercizi[0].nome, "Panca");
  assert.equal(schede.A.esercizi[0].serie, "3");
  assert.equal(schede.B.esercizi[0].ripetizioni, "6");

  const doc = documentoPrescrizione({ scheda: "A", settimana: 2, esercizi: A, schede: schede, uid: "u" });
  assert.deepEqual(Object.keys(doc.schede), ["A", "B"]);
  assert.equal(doc.esercizi.length, 2, "il campo esercizi resta, per il telefono vecchio");
  assert.equal(doc.scheda, "A");

  const senza = documentoPrescrizione({ scheda: "A", settimana: 2, esercizi: A, uid: "u" });
  assert.equal("schede" in senza, false, "senza schede il campo non compare");
});

test("215.01b pubblicando, il documento scritto contiene tutte le schede della settimana", async () => {
  let scritto = null;
  const sdk = {
    apps: [{ name: "B", firestore: () => ({ collection: () => ({ doc: () => ({ set: async (d) => { scritto = d; } }) }) }) }],
    firestore: { FieldValue: { serverTimestamp: () => "TS" } }
  };
  const schede = schedePerPubblicazione([
    { codice: "A", esercizi: [{ nome: "Panca", prescrizione: { serie: "3", ripetizioni: "10", elencoSettimane: [{}, { serie: "3", ripetizioni: "10" }] } }] },
    { codice: "D", esercizi: [{ nome: "Stacco", prescrizione: { serie: "3", ripetizioni: "5", elencoSettimane: [{}, { serie: "3", ripetizioni: "5" }] } }] }
  ], 2);
  const esito = await pubblicaSettimana({
    sdk: sdk,
    codice: "abcd1234",
    uid: "uid-di-prova-1234",
    numeriPronti: { prova: true },
    dati: { scheda: "A", settimana: 2, esercizi: A, schede: schede }
  });
  assert.equal(esito.ok, true, esito.motivo);
  assert.deepEqual(Object.keys(scritto.schede), ["A", "D"]);
  assert.equal(scritto.esercizi.length, 2);
});

/* ---------- il telefono -------------------------------------------------- */

test("215.02 i tasti si accendono solo per le schede che ci sono", () => {
  const dom = pagina();
  S.azzera();
  S.imposta(esitoDi(prescritto({ A: { esercizi: A }, B: { esercizi: B } })));
  dom.window.BD_TELEFONO.vai("workout", false);

  const elenco = tasti(dom);
  assert.equal(elenco.length, 4, "i tasti sono sempre quattro");
  const abilitati = elenco.filter((n) => n.getAttribute("data-abilitato") === "1").map((n) => n.getAttribute("data-scheda-tasto"));
  assert.deepEqual(abilitati, ["A", "B"], "accesi solo A e B");
  const spenti = elenco.filter((n) => n.getAttribute("data-abilitato") === "0").map((n) => n.getAttribute("data-scheda-tasto"));
  assert.deepEqual(spenti, ["C", "D"]);
  dom.window.close();
});

test("215.03 scegliere la B cambia l'elenco della Live e il sessionCode salvato", async () => {
  const dom = pagina();
  S.azzera();
  dimentica();
  const dati = prescritto();
  S.imposta(esitoDi(dati));
  dom.window.BD_TELEFONO.vai("workout", false);
  tocca(dom, "B");

  assert.equal(dom.window.BD_TELEFONO.DATI.allenamento.scheda, "B", "la scheda in corso è la B");
  assert.equal(S.scheda(), "B");
  const nomi = S.snapshot().esercizi.map((e) => e.nome);
  assert.deepEqual(nomi, ["Squat", "Affondi"], "l'elenco è quello della B");

  /* la Live vera, con la B dentro */
  dom.window.BD_TELEFONO.vai("live", false);
  await monta({ db: dbFinto(dati), uid: "uid-di-prova-1234", documento: dom.window.document, finestra: dom.window });
  const piazza = dom.window.document.querySelector("[data-live-scheda]");
  assert.match(piazza.textContent, /Squat/);
  assert.doesNotMatch(piazza.textContent, /Panca piana/, "la A non c'entra più");

  /* il salvataggio si crea prima di scrivere: il quaderno ascolta gli input */
  const scritti = new Map();
  const db = {
    collection: (c) => ({
      doc: (uid) => ({
        collection: (s) => ({
          doc: (id) => ({
            set: async (riga) => { scritti.set(id, Object.assign({}, scritti.get(id) || {}, riga)); }
          })
        })
      })
    })
  };
  dom.window.BD_SYNC = { collega: async () => ({ db: db, uid: "uid-di-prova-1234" }) };
  const C = creaSalvataggio({
    documento: dom.window.document,
    finestra: dom.window,
    sdk: { firestore: { FieldValue: { serverTimestamp: () => "TS" } } },
    config: { firebase: {} },
    adesso: ADESSO
  });

  const kg = piazza.querySelector('.sr [data-ls="kg"]');
  kg.value = "82,5";
  kg.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  const rip = piazza.querySelector('.sr [data-ls="rip"]');
  rip.value = "6";
  rip.dispatchEvent(new dom.window.Event("input", { bubbles: true }));

  dom.window.BD_TELEFONO.vai("salva", false);
  const quando = dom.window.document.querySelector("#allQuando");
  if (quando) quando.value = "";
  const esito = await C.salva();
  assert.equal(esito.ok, true, esito.motivo);
  const chiavi = Array.from(scritti.keys());
  assert.equal(chiavi.length, 1);
  assert.match(chiavi[0], /^2026-12-01-B$/, "il documento è quello della B");
  assert.equal(scritti.get(chiavi[0]).sessionCode, "B");
  assert.equal(scritti.get(chiavi[0]).exercises[0].name, "Squat");
  dom.window.close();
});

test("215.04 la scheda consigliata resta evidenziata, quella scelta si vede", () => {
  const dom = pagina();
  S.azzera();
  S.imposta(esitoDi(prescirtiConConsigliata()));
  dom.window.BD_TELEFONO.vai("workout", false);
  tocca(dom, "B");

  const a = dom.window.document.querySelector('[data-scheda-tasto="A"]');
  const b = dom.window.document.querySelector('[data-scheda-tasto="B"]');
  /* Passo 79e — rosa solo la scheda in corso: la consigliata porta la stella,
     ma non resta accesa, altrimenti sembra bloccata sulla A. */
  assert.doesNotMatch(a.className, /\bon\b/, "la consigliata non resta accesa");
  assert.match(a.innerHTML, /★/, "ma conserva la sua stella");
  assert.match(b.className, /\bon\b/, "la scelta è accesa");
  assert.equal(b.getAttribute("data-scelta-ora"), "1", "la B è quella che stai facendo");
  const avviso = dom.window.document.querySelector("[data-scheda-avviso]");
  assert.match(avviso.textContent, /consigliata è la A/);
  dom.window.close();
});

function prescirtiConConsigliata() {
  const d = prescritto();
  d.scheda = "A";
  return d;
}

test("215.05 una scheda che non c'è dice «questa scheda non c'è nel programma»", () => {
  const dom = pagina();
  S.azzera();
  S.imposta(esitoDi(prescritto({ A: { esercizi: A }, B: { esercizi: B } })));
  dom.window.BD_TELEFONO.vai("workout", false);
  const prima = dom.window.BD_TELEFONO.DATI.allenamento.scheda;
  tocca(dom, "D");

  const avviso = dom.window.document.querySelector("[data-scheda-avviso]");
  assert.equal(avviso.textContent, "questa scheda non c'è nel programma");
  assert.equal(S.scheda(), "A", "la scheda in corso non cambia");
  assert.equal(dom.window.BD_TELEFONO.DATI.allenamento.scheda, prima, "la scheda in corso non cambia");
  dom.window.close();
});

test("215.06 senza `schede` (PC vecchio) tutto resta come prima", async () => {
  const dom = pagina();
  S.azzera();
  dimentica();
  const dati = prescritto(null);
  assert.equal("schede" in dati, false);
  S.imposta(esitoDi(dati));
  dom.window.BD_TELEFONO.vai("workout", false);

  /* Passo 78c — i tasti spenti hanno un aggancio e spiegano perché: senza
   * `schede` sono tutti spenti, e nessuno accende niente. */
  const chips = Array.from(dom.window.document.querySelectorAll("[data-scelta-schede] [data-scheda-tasto]"));
  assert.equal(chips.length, 4, "i quattro tasti ci sono come prima");
  const accesi = chips.filter((n) => n.getAttribute("data-abilitato") === "1");
  assert.equal(accesi.length, 0, "senza schede nessun tasto è acceso");
  assert.match(dom.window.document.querySelector("[data-scheda-avviso]").textContent, /non sono ancora arrivate/);

  const prima = dom.window.BD_TELEFONO.DATI.allenamento.scheda;
  chips[1].dispatchEvent(new dom.window.Event("click", { bubbles: true }));
  assert.equal(dom.window.BD_TELEFONO.DATI.allenamento.scheda, prima, "toccare non cambia niente");
  assert.equal(S.scheda(), "A");

  dom.window.BD_TELEFONO.vai("live", false);
  await monta({ db: dbFinto(dati), uid: "uid-di-prova-1234", documento: dom.window.document, finestra: dom.window });
  const piazza = dom.window.document.querySelector("[data-live-scheda]");
  assert.match(piazza.textContent, /Panca piana/, "la Live resta quella del campo esercizi");
  dom.window.close();
});

test("215.07 la Live che legge le schede non scrive niente", async () => {
  const scritture = [];
  const dom = pagina();
  S.azzera();
  dimentica();
  const dati = prescritto();
  const db = {
    collection: (nome) => ({
      doc: () => ({
        get: async () => (nome === "prescrizioniTelefono" ? { exists: true, data: () => dati } : { exists: false, data: () => null }),
        collection: () => ({ orderBy: () => ({ limit: () => ({ get: async () => ({ docs: [] }) }) }) }),
        set: async () => { scritture.push(nome); },
        update: async () => { scritture.push(nome); }
      })
    })
  };
  await monta({ db: db, uid: "uid-di-prova-1234", documento: dom.window.document, finestra: dom.window });
  assert.equal(scritture.length, 0, "la lettura delle schede non scrive");
  dom.window.close();
});

test("215.08 le schede si leggono dal documento, e una che manca non inventa righe", () => {
  const dati = prescritto();
  assert.deepEqual(schedeDi(dati), ["A", "B", "C"]);
  assert.deepEqual(schedeDi({ scheda: "A", esercizi: A }), []);
  assert.equal(eserciziDellaScheda(dati, "B")[0].nome, "Squat");
  assert.deepEqual(eserciziDellaScheda(dati, "D"), [], "la D non c'è: nessuna riga inventata");
  assert.equal(esitoPerScheda(esitoDi(dati), "B").dati.esercizi[0].nome, "Squat");
  const vecchio = { scheda: "A", esercizi: A };
  assert.equal(eserciziDellaScheda(vecchio, "A")[0].nome, "Panca piana", "PC vecchio: il campo esercizi");
});

test("215.09 la scheda scelta vive nella sessione e alla riapertura torna la consigliata", () => {
  S.azzera();
  S.imposta(esitoDi(prescirtiConConsigliata()));
  assert.equal(S.scheda(), "A");
  const esito = S.scegli("B");
  assert.equal(esito.ok, true);
  assert.equal(S.scheda(), "B");
  assert.equal(S.consigliata(), "A");
  S.azzera();
  S.imposta(esitoDi(prescirtiConConsigliata()));
  assert.equal(S.scheda(), "A", "alla riapertura si riparte dalla consigliata");
});

test("215.10 i codici con la cifra (A6, C6) valgono per la loro lettera", () => {
  const schede = [
    { codice: "A", esercizi: [{ nome: "Panca", serie: "3", ripetizioni: "8" }] },
    { codice: "A6", esercizi: [{ nome: "Panca", serie: "3", ripetizioni: "8" }, { nome: "Remo", serie: "3", ripetizioni: "10" }] },
    { codice: "C6", esercizi: [{ nome: "Squat", serie: "3", ripetizioni: "6" }, { nome: "Leg curl", serie: "3", ripetizioni: "10" }, { nome: "Calf", serie: "4", ripetizioni: "12" }] },
    { codice: "D", esercizi: [{ nome: "Stacco", serie: "3", ripetizioni: "5" }] }
  ];
  const mappa = schedePerPubblicazione(schede, 7);
  assert.deepEqual(Object.keys(mappa).sort(), ["A", "C", "D"], "con la cifra la scheda non sparisce");
  assert.equal(mappa.A.esercizi.length, 2, "a parità di lettera vince la scheda più piena");
  assert.equal(mappa.C.esercizi.length, 3);
});
