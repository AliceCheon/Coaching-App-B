/* tests/237-ciclo-vero.test.mjs — passo 97.
 *
 * Alice: «il ciclo fallo partire oggi, primo giorno, 11 dicembre 2026. e poi
 * da oggi se lo calcola da solo le varie fasi ecc. però mi dai la possibilità
 * di aggiustarlo caso mai mi arriva prima/dopo».
 *
 * Qui si fissa:
 *   1. la regola vive in un posto solo (comune/ciclo.js): giorno 1 il giorno
 *      d'inizio, fasi 1-5 mestruale, 6-13 follicolare, 14 ovulazione,
 *      15-28 luteale;
 *   2. cambiando la durata dichiarata, la fase luteale si allunga o si
 *      accorcia; fuori da 21-45 giorni la regola rifiuta;
 *   3. oltre la durata la fase NON si inventa e la frase chiede di aggiornare
 *      il primo giorno; una data nel futuro non è un giorno 0;
 *   4. il telefono salva il primo giorno in `checkins/{oggi}.dettagli.ciclo`
 *      (lo stesso documento del check-in) e in locale, e spostando la data il
 *      giorno ricalcolato cambia;
 *   5. la card del telefono mostra il giorno e la fase veri, e senza data dice
 *      «Fase non registrata» invece del vecchio «giorno 21 · luteale»;
 *   6. il PC rilegge il primo giorno dai documenti (vince il più recente) e
 *      dipinge la sua card con lo STESSO giorno e la STESSA fase del telefono.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";

import {
  DURATA_PREDEFINITA,
  DURATA_MIN,
  DURATA_MAX,
  FASI,
  dataValida,
  durataValida,
  giornoDiCiclo,
  faseDi,
  indiceFase,
  normalizza,
  statoCiclo,
  testoCiclo
} from "../comune/ciclo.js";
import * as CICLO from "../mobile/ciclo.js";
import { cicloDaDocumenti, pittaCiclo } from "../desktop/ciclo-telefono-pc.js";
import { componiNumeri } from "../comune/numeri-telefono.js";
import { leggiDettagli } from "../comune/checkin-telefono.js";
import { pesateDaDocumenti } from "../desktop/peso-telefono-pc.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const HTML_DESKTOP = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const TELEFONO_JS = readFileSync(join(radice, "mobile", "telefono.js"), "utf8");

/* ------------------------------- la regola -------------------------------- */

test("237.1 dal primo giorno si contano i giorni, con il giorno 1 il giorno stesso", () => {
  assert.deepEqual(giornoDiCiclo("2026-12-11", "2026-12-11"), { giorno: 1, prima: false });
  assert.deepEqual(giornoDiCiclo("2026-12-11", "2026-12-18"), { giorno: 8, prima: false });
  assert.deepEqual(giornoDiCiclo("2026-12-11", "2027-01-08"), { giorno: 29, prima: false });
  assert.equal(giornoDiCiclo("2026-12-11", "2026-12-10").prima, true, "il giorno prima è «prima», non il giorno 0");
  assert.equal(giornoDiCiclo("31/12/2026", "2026-12-11"), null, "una data scritta male non diventa un giorno");
  assert.equal(dataValida("2026-02-31"), false, "il 31 febbraio non esiste");
});

test("237.2 le fasi sono quelle dichiarate, e stanno in un posto solo", () => {
  assert.deepEqual(FASI.map((f) => [f.chiave, f.da, f.a]),
    [["mestruale", 1, 5], ["follicolare", 6, 13], ["ovulazione", 14, 14], ["luteale", 15, null]]);
  assert.equal(faseDi(1, 28).chiave, "mestruale");
  assert.equal(faseDi(5, 28).chiave, "mestruale");
  assert.equal(faseDi(6, 28).chiave, "follicolare");
  assert.equal(faseDi(13, 28).chiave, "follicolare");
  assert.equal(faseDi(14, 28).chiave, "ovulazione");
  assert.equal(faseDi(15, 28).chiave, "luteale");
  assert.equal(faseDi(28, 28).chiave, "luteale", "l'ultima fase arriva fino alla durata dichiarata");
  assert.equal(faseDi(29, 28), null, "oltre il ciclo una fase non c'è");
  assert.equal(faseDi(0, 28), null);
});

test("237.3 la durata è una regola: 28 di partenza, e se cambia le fasi seguono", () => {
  assert.equal(DURATA_PREDEFINITA, 28);
  assert.equal(durataValida(undefined), 28);
  assert.equal(durataValida(30), 30);
  assert.equal(durataValida(28.4), 28);
  assert.equal(durataValida(DURATA_MIN - 1), null, "sotto il minimo la regola rifiuta");
  assert.equal(durataValida(DURATA_MAX + 1), null, "sopra il massimo la regola rifiuta");
  /* Con 30 giorni la luteale arriva al 30, non si ferma al 28. */
  assert.equal(faseDi(29, 30).chiave, "luteale");
  assert.equal(faseDi(30, 30).chiave, "luteale");
  assert.equal(faseDi(31, 30), null);
  /* Con 24 giorni finisce prima. */
  assert.equal(faseDi(24, 24).chiave, "luteale");
  assert.equal(faseDi(25, 24), null);
  const st = statoCiclo({ inizio: "2026-12-11", durata: 30, oggi: "2026-12-25" });
  assert.equal(st.durata, 30);
  assert.equal(st.giorno, 15);
  assert.equal(st.fase.chiave, "luteale");
});

test("237.4 oltre la durata la fase non si inventa; una data futura non è un giorno", () => {
  const oltre = statoCiclo({ inizio: "2026-12-11", durata: 28, oggi: "2027-01-08" });
  assert.equal(oltre.registrato, true);
  assert.equal(oltre.giorno, 29);
  assert.equal(oltre.oltre, true);
  assert.equal(oltre.fase, null, "il ciclo può essere arrivato prima o dopo: la fase la decide la persona");
  assert.match(testoCiclo(oltre), /oltre i 28 giorni dichiarati/);
  assert.match(testoCiclo(oltre), /aggiorna il primo giorno/);

  const futuro = statoCiclo({ inizio: "2026-12-15", durata: 28, oggi: "2026-12-11" });
  assert.equal(futuro.registrato, true);
  assert.equal(futuro.prima, true);
  assert.equal(futuro.giorno, null);
  assert.equal(futuro.fase, null);
  assert.match(testoCiclo(futuro), /nel futuro/);

  const senza = statoCiclo({ inizio: null, durata: 28, oggi: "2026-12-11" });
  assert.equal(senza.registrato, false);
  assert.match(testoCiclo(senza), /Nessuna data d'inizio/);
  assert.equal(indiceFase(oltre), -1);
  assert.equal(indiceFase(statoCiclo({ inizio: "2026-12-11", oggi: "2026-12-24" })), 2, "il 14 dicembre è ovulazione");
});

/* ------------------------------- il telefono ------------------------------ */

function telefono() {
  const dom = new JSDOM(`<!doctype html><html><body>
    <div id="testata"></div><div id="schermo"></div><div id="barra"></div><div id="strati"></div>
    <div id="cornice"></div>
  </body></html>`, { url: "https://esempio.test/mobile/", runScripts: "outside-only" });
  const win = dom.window;
  win.matchMedia = () => ({ matches: false });
  win.BD_B = { build: "b1.77-passo97-ciclo-vero" };
  /* mobile/ciclo.js è un modulo: qui si passa allo script classico come fa la
   * pagina vera, che lo carica con sync.js. */
  win.BD_CICLO = CICLO;
  win.eval(TELEFONO_JS);
  return win;
}

function syncFinto(opz) {
  const o = opz || {};
  const scritte = [];
  return {
    scritte,
    collega: () => Promise.resolve({ db: { finto: true }, uid: "uid-di-prova" }),
    salvaDettagli: (arg) => {
      if (o.fallisce) return Promise.reject(new Error("rete assente"));
      scritte.push(arg);
      return Promise.resolve({ giorno: arg.giorno });
    }
  };
}

const schermo = (win) => String(win.document.getElementById("schermo").innerHTML || "");

test("237.5 il telefono salva il primo giorno nel documento del giorno e in locale", async () => {
  const win = telefono();
  const sync = syncFinto();
  win.BD_SYNC = sync;
  const esito = await CICLO.salva({ finestra: win, inizio: "2026-12-11", oggi: "2026-12-11" });
  assert.equal(esito.ok, true);
  assert.equal(esito.stato.giorno, 1);
  assert.equal(esito.stato.fase.chiave, "mestruale");
  assert.equal(sync.scritte.length, 1, "una scrittura sola");
  assert.equal(sync.scritte[0].giorno, "2026-12-11");
  assert.deepEqual(sync.scritte[0].dettagli, { ciclo: { inizio: "2026-12-11", durata: 28 } });
  assert.deepEqual(JSON.parse(win.localStorage.getItem(CICLO.CHIAVE)), { inizio: "2026-12-11", durata: 28 });
  assert.equal(esito.cloud.salvato, true);
  assert.match(CICLO.riepilogo(esito), /oggi è il giorno 1 \(fase mestruale\)/);

  /* Lo stato si rilegge dal telefono, senza aspettare il PC. */
  const oggi = CICLO.stato(win, "2026-12-18");
  assert.equal(oggi.giorno, 8);
  assert.equal(oggi.fase.nome, "Follicolare");
});

test("237.6 spostando la data il giorno e la fase si ricalcolano (e il PC riceve il nuovo)", async () => {
  const win = telefono();
  const sync = syncFinto();
  win.BD_SYNC = sync;
  await CICLO.salva({ finestra: win, inizio: "2026-12-11", oggi: "2026-12-11" });
  /* Il ciclo è arrivato prima: il primo giorno si sposta al 9. */
  const esito = await CICLO.salva({ finestra: win, inizio: "2026-12-09", oggi: "2026-12-11" });
  assert.equal(esito.ok, true);
  assert.equal(esito.stato.giorno, 3);
  assert.equal(esito.stato.fase.chiave, "mestruale");
  assert.equal(sync.scritte.length, 2, "la correzione è una seconda scrittura, nello stesso documento di oggi");
  assert.equal(sync.scritte[1].giorno, "2026-12-11");
  assert.equal(sync.scritte[1].dettagli.ciclo.inizio, "2026-12-09");
  assert.equal(CICLO.stato(win, "2026-12-20").giorno, 12, "con il 9 il 20 dicembre è il giorno 12");
});

test("237.7 date impossibili, durate impossibili e futuro non si salvano", async () => {
  const win = telefono();
  const sync = syncFinto();
  win.BD_SYNC = sync;
  assert.equal((await CICLO.salva({ finestra: win, inizio: "11/12/2026", oggi: "2026-12-11" })).ok, false);
  const durataMatta = await CICLO.salva({ finestra: win, inizio: "2026-12-11", durata: 90, oggi: "2026-12-11" });
  assert.equal(durataMatta.ok, false);
  assert.match(durataMatta.motivo, /fra 21 e 45/);
  const futuro = await CICLO.salva({ finestra: win, inizio: "2026-12-20", oggi: "2026-12-11" });
  assert.equal(futuro.ok, false);
  assert.match(futuro.motivo, /nel futuro/);
  assert.equal(sync.scritte.length, 0, "un rifiuto non scrive niente");
  assert.equal(win.localStorage.getItem(CICLO.CHIAVE), null);
});

test("237.8 se il cloud non risponde il dato resta sul telefono e lo si dice", async () => {
  const win = telefono();
  win.BD_SYNC = syncFinto({ fallisce: true });
  const esito = await CICLO.salva({ finestra: win, inizio: "2026-12-11", oggi: "2026-12-11" });
  assert.equal(esito.ok, true, "sul telefono il salvataggio è vero");
  assert.equal(esito.cloud.salvato, false);
  assert.equal(CICLO.stato(win, "2026-12-11").giorno, 1);
  assert.match(CICLO.riepilogo(esito), /Sul telefono sì; al PC non è ancora arrivato/);
});

test("237.9 la card del telefono: senza data dice che manca, con la data mostra giorno e fase", async () => {
  const win = telefono();
  win.BD_TELEFONO.vai("casa", false);
  let html = schermo(win);
  assert.match(html, /Fase non registrata/);
  assert.ok(!/giorno 21/.test(html), "il giorno 21 scritto a mano non c'è più");
  assert.ok(!/luteale/i.test(html), "la fase luteale finta non c'è più");
  assert.match(html, /data-ciclo-salva/, "offre di registrare il primo giorno");
  assert.equal(win.BD_TELEFONO.DATI.ciclo && win.BD_TELEFONO.DATI.ciclo.registrato, false);

  win.BD_SYNC = syncFinto();
  await CICLO.salva({ finestra: win, inizio: "2026-12-11", oggi: "2026-12-11" });
  win.BD_TELEFONO.DATI.ciclo = CICLO.stato(win, new Date().toISOString().slice(0, 10));
  win.BD_TELEFONO.vai("casa", false);
  html = schermo(win);
  assert.match(html, /Fase mestruale/);
  assert.ok(!/Fase non registrata/.test(html));
  assert.match(html, /data-ciclo-giorno[^>]*>giorno \d+ di 28</, "la pillola porta il giorno vero");
});

test("237.10 il tasto «È iniziato oggi» scrive la data del telefono, davvero", async () => {
  const win = telefono();
  const sync = syncFinto();
  win.BD_SYNC = sync;
  win.BD_TELEFONO.vai("casa", false);
  win.document.querySelector("[data-ciclo-oggi]").click();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(sync.scritte.length, 1);
  const adesso = new Date();
  const due = (n) => (n < 10 ? "0" : "") + n;
  const oggi = adesso.getFullYear() + "-" + due(adesso.getMonth() + 1) + "-" + due(adesso.getDate());
  assert.equal(sync.scritte[0].dettagli.ciclo.inizio, oggi, "il primo giorno è oggi sul telefono");
  assert.equal(CICLO.stato(win, oggi).giorno, 1);
});

/* --------------------------------- il PC --------------------------------- */

/* La pagina del desktop senza script remoti né moduli: resta il markup vero
 * della card, che è quello che il modulo dipinge. */
function paginaDesktop() {
  const html = HTML_DESKTOP.replace(/<script[\s\S]*?<\/script>/g, "");
  return new JSDOM(html, { url: "http://localhost/desktop/index.html" }).window.document;
}

const DOCUMENTI = [
  { id: "2026-12-11", dato: { data: "2026-12-11", dettagli: { ciclo: { inizio: "2026-12-11", durata: 28 } } } },
  /* Un documento più recente senza ciclo (solo sonno) non conta. */
  { id: "2026-12-12", dato: { data: "2026-12-12", dettagli: { sonno: 4 } } }
];

test("237.11 il PC prende il ciclo dai documenti, e vince la correzione più recente", () => {
  assert.deepEqual(cicloDaDocumenti(DOCUMENTI), { inizio: "2026-12-11", durata: 28 });
  assert.deepEqual(cicloDaDocumenti([
    DOCUMENTI[0],
    { id: "2026-12-13", dato: { data: "2026-12-13", dettagli: { ciclo: { inizio: "2026-12-08", durata: 28 } } } }
  ]), { inizio: "2026-12-08", durata: 28 }, "la data spostata il 13 vince su quella del 11");
  assert.equal(cicloDaDocumenti([{ id: "2026-12-12", dato: { dettagli: { peso: { kg: 64 } } } }]), null);
  assert.equal(cicloDaDocumenti([{ id: "2026-12-12", dato: { dettagli: { ciclo: { inizio: "domani" } } } }]), null);
  assert.deepEqual(cicloDaDocumenti([{ id: "2026-12-12", dato: { dettagli: { ciclo: { data: "2026-12-10" } } } }]),
    { inizio: "2026-12-10", durata: 28 }, "la forma vecchia {data} vale come inizio");
  assert.equal(normalizza(null), null);
});

test("237.12 la card del PC dice che manca e, con la data, mostra lo stesso giorno del telefono", async () => {
  const doc = paginaDesktop();
  const card = doc.querySelector("[data-ciclo-card]");
  assert.ok(card, "la card del ciclo è nel markup della Dashboard");

  const vuota = pittaCiclo(doc, null, "2026-12-18");
  assert.equal(vuota.registrato, false);
  assert.equal(doc.querySelector("[data-ciclo-vuoto]").hasAttribute("hidden"), false);
  assert.notEqual(doc.querySelector("[data-ciclo-vuoto]").style.display, "none", "il riquadro «manca» si vede");
  assert.equal(doc.querySelector("[data-ciclo-valore]").style.display, "none", "senza dati il blocco dei valori è nascosto");
  assert.equal(doc.querySelector("[data-ciclo-giorno]").hasAttribute("hidden"), true);
  assert.match(doc.querySelector("[data-ciclo-card]").textContent, /Fase non registrata/);
  /* Passo 98: la ruota si disegna al momento della pittura, quindi prima non
   * c'è ancora né il disegno né il testo della fase. */
  assert.equal(doc.querySelectorAll("[data-ciclo-ruota] .rc-tacca").length, 0, "senza dati nessuna tacca: non si inventa un giorno");
  assert.equal(doc.querySelector("[data-ciclo-ruota]").textContent.trim(), "");

  const piena = pittaCiclo(doc, { inizio: "2026-12-11", durata: 28 }, "2026-12-18");
  assert.equal(piena.registrato, true);
  assert.equal(piena.giorno, 8);
  assert.equal(piena.fase, "Follicolare");
  assert.equal(doc.querySelector("[data-ciclo-vuoto]").hasAttribute("hidden"), true);
  assert.equal(doc.querySelector("[data-ciclo-vuoto]").style.display, "none", "il riquadro «manca» sparisce davvero: `hidden` da solo non basta perché .ck-vuoto-c ha display:flex");
  assert.equal(doc.querySelector("[data-ciclo-valore]").hasAttribute("hidden"), false);
  assert.notEqual(doc.querySelector("[data-ciclo-valore]").style.display, "none");
  assert.equal(doc.querySelector("[data-ciclo-nota]").style.display, "none", "con i dati la riga in fondo non raddoppia il messaggio");
  /* Il testo resta nel DOM (nascosto): quello che conta è che il riquadro
   * «manca» non si veda, cioè che non dica insieme «manca» e «c'è». */
  assert.match(doc.querySelector("[data-ciclo-fase]").textContent, /Fase follicolare/);
  assert.equal(doc.querySelector("[data-ciclo-giorno]").textContent, "giorno 8 di 28");
  assert.equal(doc.querySelector("[data-ciclo-fase]").textContent, "Fase follicolare");
  assert.match(doc.querySelector("[data-ciclo-frase]").textContent, /Giorno 8 di 28 · primo giorno 11 dic/);
  /* Passo 98: al posto della barra di quattro pezzi c'è la ruota, una tacca
   * per giorno del ciclo dichiarato, e la sola di oggi è accesa. */
  assert.equal(doc.querySelectorAll("[data-ciclo-ruota] .rc-tacca").length, 28, "una tacca per giorno (28)");
  const oggiTacca = doc.querySelector('[data-ciclo-ruota] .rc-tacca[data-oggi="si"]');
  assert.ok(oggiTacca, "oggi ha la sua tacca accesa");
  assert.equal(oggiTacca.getAttribute("data-giorno"), "8");
  assert.equal(doc.querySelectorAll("[data-ciclo-ruota] .rc-tacca[data-oggi=\"si\"]").length, 1, "una sola tacca è oggi");

  /* Telefono e PC dicono la stessa cosa: la regola è una sola. */
  const win = telefono();
  win.BD_SYNC = syncFinto();
  await CICLO.salva({ finestra: win, inizio: "2026-12-11", oggi: "2026-12-18" });
  const dalTelefono = CICLO.stato(win, "2026-12-18");
  assert.equal(dalTelefono.giorno, piena.giorno);
  assert.equal(dalTelefono.fase.nome, piena.fase);
});

test("237.13 oltre il ciclo il PC non inventa la fase e chiede di spostare la data", () => {
  const doc = paginaDesktop();
  const esito = pittaCiclo(doc, { inizio: "2026-12-11", durata: 28 }, "2027-01-08");
  assert.equal(esito.oltre, true);
  assert.equal(esito.fase, null);
  assert.equal(doc.querySelector("[data-ciclo-fase]").textContent, "Aggiorna il primo giorno", "la ruota è neutra e dice cosa fare, non un giorno");
  assert.match(doc.querySelector("[data-ciclo-frase]").textContent, /oltre i 28 giorni dichiarati/);
  assert.equal(doc.querySelector("[data-ciclo-giorno]").textContent, "giorno 29");
  assert.match(doc.querySelector("[data-ciclo-piede]").textContent, /sposta il primo giorno dal telefono/);
});

test("237.14 i numeri pubblicati portano giorno e fase dalla stessa regola", () => {
  const n = componiNumeri({ oggi: new Date("2026-12-18T10:00:00"), ciclo: { inizio: "2026-12-11", durata: 28 } });
  assert.equal(n.ciclo.giorno, 8);
  assert.equal(n.ciclo.fase, "Follicolare");
  assert.equal(n.ciclo.durata, 28);
  assert.equal(n.ciclo.ultima, "2026-12-11");
  assert.equal(n.motivi.ciclo, undefined);
  const senza = componiNumeri({ oggi: new Date("2026-12-18T10:00:00") });
  assert.equal(senza.ciclo, null);
  assert.equal(senza.motivi.ciclo, "ciclo non registrato");
});

/* ------------------- la memoria persa: si rilegge dal cloud --------------- */

function documentiCloud() {
  const riga = (id, data) => ({ id, data: () => data });
  return [
    riga("2026-12-12", { data: "2026-12-12", uid: "u", dettagli: { sonno: 4 } }),
    riga("2026-12-11", { data: "2026-12-11", uid: "u", dettagli: { ciclo: { inizio: "2026-12-09", durata: 28 } } })
  ];
}

function dbFinto(opz) {
  const o = opz || {};
  return {
    collection: () => {
      const query = {
        orderBy: () => {
          if (o.senzaOrdine) throw new Error("orderBy non disponibile");
          return { limit: () => ({ get: () => Promise.resolve({ docs: documentiCloud() }) }) };
        },
        where: () => query,
        limit: () => ({ get: () => Promise.resolve({ docs: documentiCloud() }) }),
        doc: () => ({ collection: () => query })
      };
      return query;
    }
  };
}

test("237.15 con la memoria locale vuota il primo giorno si rilegge dai documenti già scritti", async () => {
  const win = telefono();
  win.BD_SYNC = { collega: () => Promise.resolve({ db: dbFinto(), uid: "u" }) };
  assert.deepEqual(await CICLO.leggiDalCloud({ finestra: win }), { inizio: "2026-12-09", durata: 28 });
  /* Il documento di ieri con il sonno non porta un ciclo: non diventa un giorno. */
  assert.equal(CICLO.cicloDaDocumenti([{ id: "2026-12-12", dato: { dettagli: { sonno: 4 } } }]), null);
  /* Se `orderBy` non si può fare si riprova senza: un documento vecchio non sparisce. */
  win.BD_SYNC = { collega: () => Promise.resolve({ db: dbFinto({ senzaOrdine: true }), uid: "u" }) };
  assert.deepEqual(await CICLO.leggiDalCloud({ finestra: win }), { inizio: "2026-12-09", durata: 28 });
  /* Una lettura impossibile non inventa niente. */
  win.BD_SYNC = { collega: () => Promise.reject(new Error("rete")) };
  assert.equal(await CICLO.leggiDalCloud({ finestra: win }), null);
});

/* --- il ponte dei dettagli: come sono scritti DAVVERO ---------------------- */

/* Il documento vero della raccolta `checkins` (letto il 2026-12-13): i dettagli
 * sono campi con il PUNTO NEL NOME, non una mappa annidata. È la forma che il
 * telefono scrive con `set({merge:true})` e che il PC deve saper leggere. */
const DOC_CICLO = {
  id: "2026-12-13",
  dato: { data: "2026-12-13", uid: "XoWn2xqO", aggiornato: "2026-12-13T13:38:42Z", "dettagli.ciclo": { inizio: "2026-12-11", durata: 28 } }
};

test("237.16 i dettagli scritti con il punto nel nome si leggono lo stesso", () => {
  const det = leggiDettagli(DOC_CICLO.dato);
  assert.equal(det.esiste, true);
  assert.deepEqual(det.ciclo, { inizio: "2026-12-11", durata: 28 });

  const pieno = {
    data: "2026-12-07",
    "dettagli.peso": { data: "2026-12-07", kg: 64.3 },
    "dettagli.circonferenze": { collo: 32 },
    "dettagli.pliche": { tricipite: [8, 9] },
    "dettagli.questionario": { nota: "ok" },
    "dettagli.sonno": 4
  };
  const d2 = leggiDettagli(pieno);
  assert.equal(d2.peso.kg, 64.3, "la pesata scritta con il punto nel nome si legge");
  assert.equal(d2.pliche.tricipite.length, 2);
  assert.equal(d2.circonferenze.collo, 32);
  assert.equal(d2.questionario.nota, "ok");
  assert.equal(d2.sonno, 4);

  /* La forma annidata resta valida (e convive senza rompere niente). */
  assert.deepEqual(leggiDettagli({ dettagli: { ciclo: { inizio: "2026-12-01" } } }).ciclo, { inizio: "2026-12-01" });
  assert.deepEqual(leggiDettagli({ dettagli: { peso: { kg: 64 } }, "dettagli.ciclo": { inizio: "2026-12-01" } }).ciclo,
    { inizio: "2026-12-01" });
  /* Un documento senza dettagli dice che non ce ne sono. */
  assert.equal(leggiDettagli({ data: "2026-12-11", uid: "x" }).esiste, false);
});

test("237.17 il PC trova la data del ciclo e la pesata scritte con il punto nel nome", () => {
  assert.deepEqual(cicloDaDocumenti([DOC_CICLO]), { inizio: "2026-12-11", durata: 28 });
  assert.deepEqual(CICLO.cicloDaDocumenti([DOC_CICLO]), { inizio: "2026-12-11", durata: 28 });
  assert.deepEqual(pesateDaDocumenti([{ id: "2026-12-07", dato: { data: "2026-12-07", "dettagli.peso": { data: "2026-12-07", kg: 64.3 } } }]),
    [{ data: "2026-12-07", kg: 64.3 }], "la pesata del telefono non resta invisibile al PC");

  /* Fino in fondo: dai documenti veri alla card del PC. */
  const doc = paginaDesktop();
  const salvato = cicloDaDocumenti([DOC_CICLO]);
  const dipinto = pittaCiclo(doc, salvato, "2026-12-13");
  assert.equal(dipinto.registrato, true);
  assert.equal(dipinto.giorno, 3);
  assert.equal(doc.querySelector("[data-ciclo-fase]").textContent, "Fase mestruale");
  assert.equal(doc.querySelector("[data-ciclo-giorno]").textContent, "giorno 3 di 28");
});
