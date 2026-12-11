/* tests/232-volume-tabella-completa.test.mjs — passo 93 (11/12/2026)
 *
 * Alice: «non voglio impazzire a capire cosa sto facendo». Il Riepilogo volume
 * deve mostrare la tabella completa SENZA dover scegliere la settimana:
 *  - righe = distretti, dalla media più alta alla più bassa;
 *  - colonne = S1…S8, più la media (8 settimane) e il totale del distretto;
 *  - una riga di totali in fondo e una colonna di totali a destra;
 *  - tre modi per i sinergici: Principali / Anche sinergici / Solo sinergici,
 *    con la regola di conteggio scritta sotto la tabella;
 *  - cella a zero = trattino tenue, mai uno «0»;
 *  - la tabella scorre in orizzontale dentro la sua card.
 *
 * I numeri vengono TUTTI da contaSerieIntere: la prova confronta la tabella
 * con il conteggio, non con numeri scritti a mano.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { contaSerieIntere, testoMedia } from "../comune/serie-intere-b.js";
import { righeDalleSchede } from "../comune/volume-b.js";
import { renderVolume, datiTabellaVolume, testoRegolaVolume } from "../comune/vista-volume.js";

/* Gli stessi quattro esercizi della guardia 192: Panca 3+4 sul petto
 * (tricipiti secondari), Lat 3+3 sui dorsali (bicipiti), Alzate 3+3 sulle
 * spalle, Hip 4+5 sui glutei (femorali). Totale principale 28. */
const RIGHE = [
  { id: "panca", nome: "Panca piana", primari: ["Pettorali"], secondari: ["Tricipiti"], settimane: [{ numero: 1, serie: 3 }, { numero: 2, serie: 4 }] },
  { id: "lat", nome: "Lat machine", primari: ["Dorsali"], secondari: ["Bicipiti"], settimane: [{ numero: 1, serie: 3 }, { numero: 2, serie: 3 }] },
  { id: "alzate", nome: "Alzate laterali", primari: ["Spalle"], secondari: [], settimane: [{ numero: 1, serie: 3 }, { numero: 2, serie: 3 }] },
  { id: "hip", nome: "Hip thrust", primari: ["Glutei"], secondari: ["Femorali"], settimane: [{ numero: 1, serie: 4 }, { numero: 2, serie: 5 }] }
];

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const documento = () => new JSDOM("<div id=\"c\"></div>").window.document;
const cifra = (td) => String(td.getAttribute("data-serie"));

/* ======================================================================== */
/* 1. i dati della tabella: tutte le settimane, ordine per media, totali    */
/* ======================================================================== */

test("232.1 la tabella ha tutte le settimane, la media e il totale, e ordina per media", () => {
  const conto = contaSerieIntere(RIGHE, { quante: 8 });
  const t = datiTabellaVolume(conto, { quante: 8, modo: "principali" });

  assert.deepEqual(t.settimane, [1, 2, 3, 4, 5, 6, 7, 8], "le colonne devono essere tutte e otto");
  assert.equal(t.righe.length, 4, "una riga per distretto: " + t.righe.map((r) => r.distretto).join(", "));
  assert.deepEqual(t.righe.map((r) => r.distretto), ["Glutei", "Pettorali", "Dorsali", "Spalle"],
    "i distretti vanno dalla media più alta alla più bassa: " + t.righe.map((r) => r.distretto).join(", "));
  assert.equal(t.righe[0].media, 4.5, "glutei: 9 serie su 2 settimane = 4,5");
  assert.equal(t.righe[1].media, 3.5);
  assert.equal(t.righe[3].media, 3);
  t.righe.forEach((r) => assert.equal(r.celle.length, 8, "riga " + r.distretto + " senza le otto settimane"));
  /* Una riga porta il totale del distretto sulle otto settimane. */
  assert.equal(t.righe[0].totale, 9, "totale glutei: " + t.righe[0].totale);
  assert.equal(t.totali.totale, 28, "totale generale: " + t.totali.totale);
  assert.deepEqual(t.totali.celle.map((c) => c.serie), [13, 15, 0, 0, 0, 0, 0, 0],
    "i totali per settimana non tornano: " + JSON.stringify(t.totali.celle.map((c) => c.serie)));
  assert.equal(t.totali.media, 14, "la media del conteggio è 28 / 2 = 14: " + t.totali.media);
});

test("232.2 le celle sono le somme del conteggio, non numeri a parte", () => {
  const conto = contaSerieIntere(RIGHE, { quante: 8 });
  const t = datiTabellaVolume(conto, { quante: 8, modo: "principali" });
  const per = (d, w) => {
    const cella = (conto.perDistrettoSettimana[d] || []).find((x) => x.numero === w);
    return cella ? cella.serie : 0;
  };
  t.righe.forEach((r) => {
    r.celle.forEach((c) => {
      assert.equal(c.serie, per(r.distretto, c.numero),
        "cella " + r.distretto + " S" + c.numero + " diversa dal conteggio");
    });
    const somma = r.celle.reduce((a, c) => a + c.serie, 0);
    assert.equal(r.totale, somma, "il totale di " + r.distretto + " non è la somma della riga");
  });
  const sommaCelle = t.righe.reduce((a, r) => a + r.totale, 0);
  assert.equal(t.totali.totale, sommaCelle, "la riga dei totali non somma le righe");
  t.totali.celle.forEach((c) => {
    const atteso = t.righe.reduce((a, r) => a + (r.celle[c.numero - 1] || { serie: 0 }).serie, 0);
    assert.equal(c.serie, atteso, "totale S" + c.numero + " diverso dalla colonna");
  });
  assert.equal(t.totali.media, conto.mediaSettimana, "la media della tabella non è quella del conteggio");
});

test("232.3 «Anche sinergici» aggiunge i secondari e non tocca i principali", () => {
  const conto = contaSerieIntere(RIGHE, { quante: 8 });
  const base = datiTabellaVolume(conto, { quante: 8, modo: "principali" });
  const anche = datiTabellaVolume(conto, { quante: 8, modo: "anche" });

  assert.equal(anche.modo, "anche");
  const perBase = Object.fromEntries(base.righe.map((r) => [r.distretto, r]));
  const perAnche = Object.fromEntries(anche.righe.map((r) => [r.distretto, r]));
  /* I principali restano identici, cella per cella. */
  base.righe.forEach((r) => {
    r.celle.forEach((c) => {
      const gemella = perAnche[r.distretto].celle[c.numero - 1];
      assert.equal(gemella.principale, c.principale,
        "in «Anche sinergici» è cambiato il principale di " + r.distretto + " S" + c.numero);
      assert.equal(gemella.serie >= gemella.principale, true,
        "la cella non può perdere il principale: " + r.distretto + " S" + c.numero);
    });
  });
  /* E i secondari compaiono, interi, sul loro distretto. */
  assert.equal(perAnche.Tricipiti.celle[0].sinergico, 3, "tricipiti S1: 3 serie indirette");
  /* La cella di «Anche sinergici» somma davvero principale e sinergico. */
  assert.equal(perAnche.Tricipiti.celle[0].serie, 3, "in «Anche sinergici» la cella dei tricipiti non porta le serie indirette");
  assert.equal(perAnche.Tricipiti.celle[1].serie, 4, "in «Anche sinergici» la cella dei tricipiti non porta le serie indirette");
  assert.equal(perAnche.Pettorali.celle[0].serie, perAnche.Pettorali.celle[0].principale, "un distretto senza secondari non deve guadagnare serie");
  assert.equal(anche.totali.totale, conto.totale.serie + conto.serieSecondarie,
    "il totale di «Anche sinergici» non è principali + sinergici: " + anche.totali.totale);
  assert.equal(perAnche.Tricipiti.celle[1].sinergico, 4, "tricipiti S2: 4 serie indirette");
  assert.equal(perAnche.Bicipiti.totale, 6, "bicipiti: 6 serie indirette");
  assert.equal(perAnche.Femorali.totale, 9, "femorali: 9 serie indirette");
  /* Il totale dei secondari è quello del conteggio. */
  const sommaSecondi = anche.righe.reduce((a, r) => a + r.celle.reduce((b, c) => b + c.sinergico, 0), 0);
  assert.equal(sommaSecondi, conto.serieSecondarie, "i secondari della tabella non sono quelli del conteggio");
  assert.equal(base.righe.reduce((a, r) => a + r.totale, 0), conto.totale.serie, "i principali sono cambiati");
});

test("232.4 «Solo sinergici» somma soltanto i secondari", () => {
  const conto = contaSerieIntere(RIGHE, { quante: 8 });
  const solo = datiTabellaVolume(conto, { quante: 8, modo: "solo" });

  assert.equal(solo.modo, "solo");
  assert.deepEqual(solo.righe.map((r) => r.distretto).slice().sort(), ["Bicipiti", "Femorali", "Tricipiti"],
    "solo i distretti secondari devono restare: " + solo.righe.map((r) => r.distretto).join(", "));
  assert.equal(solo.totali.totale, conto.serieSecondarie,
    "il totale indiretto non è quello del conteggio: " + solo.totali.totale);
  const per = Object.fromEntries(solo.righe.map((r) => [r.distretto, r.totale]));
  assert.deepEqual(per, { Tricipiti: 7, Bicipiti: 6, Femorali: 9 }, "contributi indiretti: " + JSON.stringify(per));
  solo.righe.forEach((r) => r.celle.forEach((c) => {
    assert.equal(c.principale, 0, "in «Solo sinergici» è rimasto un principale su " + r.distretto);
    assert.equal(c.serie, c.sinergico, "la cella non è il contributo indiretto");
  }));
});

/* ======================================================================== */
/* 2. la pagina vera: selettore, trattino, scroll, regola                   */
/* ======================================================================== */

const esercizio = (id, nome, muscolo, serie) => ({
  id: id, nome: nome, muscolo: muscolo,
  prescrizione: {
    serie: String(serie),
    ripetizioni: "8",
    elencoSettimane: [{ numero: 1, settimana: 1, serie: String(serie), ripetizioni: "8" }]
  }
});
const SCHEDA = {
  codice: "A",
  nome: "Dorsali e petto",
  esercizi: [
    esercizio("a1", "Lat machine", "dorsali", 4),
    esercizio("a2", "Panca piana", "pettorali", 6)
  ]
};

function pagina() {
  const dom = new JSDOM("<div id=\"c\"></div>");
  const doc = dom.window.document;
  const box = doc.getElementById("c");
  const conto = renderVolume(doc, box, [SCHEDA], { quante: 8, programma: "Prova" });
  return { doc: doc, box: box, conto: conto };
}

test("232.5 la pagina mostra la tabella completa sempre aperta, con i suoi numeri", () => {
  const { box, conto } = pagina();
  const card = box.querySelector("[data-tabella-volume]");
  assert.ok(card, "manca la tabella completa nella pagina");
  const tab = card.querySelector("table");
  const intestazioni = [...tab.querySelectorAll("thead th")].map((x) => String(x.textContent || "").trim());
  assert.deepEqual(intestazioni, ["Distretto", "S1", "S2", "S3", "S4", "S5", "S6", "S7", "S8", "Media", "Totale"],
    "intestazioni: " + intestazioni.join(" | "));

  const righe = [...tab.querySelectorAll("tbody tr")];
  assert.equal(righe.length, conto.distretti.length, "una riga per distretto");
  const per = (d, w) => {
    const cella = (conto.perDistrettoSettimana[d] || []).find((x) => x.numero === w);
    return cella ? String(cella.serie) : "0";
  };
  righe.forEach((tr) => {
    const d = tr.getAttribute("data-distretto");
    for (let w = 1; w <= 8; w += 1) {
      const td = tr.querySelector('[data-tcol="S' + w + '"]');
      assert.ok(td, "manca la cella " + d + " S" + w);
      assert.equal(cifra(td), per(d, w), "cella " + d + " S" + w + " diversa dal conteggio");
    }
    const sommaRiga = [...tr.querySelectorAll('[data-tcol^="S"]')].reduce((a, td) => a + Number(cifra(td)), 0);
    const tdTot = tr.querySelector('[data-tcol="totale"]');
    assert.equal(cifra(tdTot), String(sommaRiga), "il totale della riga " + d + " non somma le celle");
    assert.equal(String(tdTot.textContent || "").trim(), String(sommaRiga), "la cella del totale di " + d + " è vuota o sbagliata");
  });

  /* La riga dei totali. */
  const tot = tab.querySelector("tfoot tr");
  assert.ok(tot, "manca la riga dei totali in fondo");
  const sommaS1 = tab.querySelectorAll("tbody [data-tcol=\"S1\"]");
  const attesoS1 = [...sommaS1].reduce((a, td) => a + Number(cifra(td)), 0);
  assert.equal(cifra(tot.querySelector('[data-ttot="S1"]')), String(attesoS1), "il totale di S1 non somma la colonna");
  const tdTotale = tot.querySelector('[data-ttot="totale"]');
  assert.equal(cifra(tdTotale), String(conto.totale.serie), "il totale generale non è quello del conteggio");
  assert.equal(String(tdTotale.textContent || "").trim(), String(conto.totale.serie), "la cella del totale generale è vuota");
  const mediaTot = String(tot.querySelector('[data-ttot="media"]').textContent || "").trim();
  assert.equal(mediaTot, testoMedia(conto.mediaSettimana), "la media dei totali non è quella del conteggio: " + mediaTot);
});

test("232.6 una cella a zero è un trattino tenue, non uno «0»", () => {
  const { box } = pagina();
  const tab = box.querySelector("[data-tabella-volume] table");
  const vuote = [...tab.querySelectorAll("tbody td[data-serie=\"0\"]")];
  assert.ok(vuote.length > 0, "la pagina di prova non ha celle a zero: la prova non direbbe niente");
  vuote.forEach((td) => {
    assert.ok(td.querySelector(".rv-zero"), "una cella a zero non ha il trattino");
    assert.equal(String(td.textContent || "").trim(), "\u2013", "la cella a zero mostra «" + String(td.textContent || "").trim() + "»");
  });
});

test("232.7 il selettore dei sinergici c'è e cambia i numeri; la regola è scritta sotto", () => {
  const { box, doc } = pagina();
  const sel = box.querySelector("[data-scelta-sinergici]");
  assert.ok(sel, "manca il selettore dei sinergici");
  const voci = [...sel.querySelectorAll("button")].map((b) => String(b.textContent || "").trim());
  assert.deepEqual(voci, ["Principali", "Anche sinergici", "Solo sinergici"], "voci del selettore: " + voci.join(" | "));

  const card = box.querySelector("[data-tabella-volume]");
  assert.equal(card.getAttribute("data-modo"), "principali");
  assert.ok(String(card.querySelector("[data-regola-volume]").textContent || "").length > 20,
    "la regola di conteggio non è scritta sotto la tabella");

  /* I principali di partenza, per confronto. */
  const principali = {};
  [...card.querySelectorAll("tbody tr")].forEach((tr) => {
    principali[tr.getAttribute("data-distretto")] = [...tr.querySelectorAll('[data-tcol^="S"]')]
      .map((td) => td.getAttribute("data-principale"));
  });

  sel.querySelector('[data-modo="anche"]').click();
  const cardAnche = box.querySelector("[data-tabella-volume]");
  assert.equal(cardAnche.getAttribute("data-modo"), "anche", "il tocco non ha cambiato modo");
  assert.match(String(cardAnche.querySelector("[data-regola-volume]").textContent || ""), /secondar/i,
    "in «Anche sinergici» la regola deve parlare dei secondari");
  const dopo = {};
  [...cardAnche.querySelectorAll("tbody tr")].forEach((tr) => {
    dopo[tr.getAttribute("data-distretto")] = [...tr.querySelectorAll('[data-tcol^="S"]')]
      .map((td) => td.getAttribute("data-principale"));
  });
  Object.keys(principali).forEach((d) => assert.deepEqual(dopo[d], principali[d],
    "«Anche sinergici» ha cambiato i principali di " + d));
  /* E la cella di un distretto solo secondario somma davvero le sue serie. */
  const soloSecondario = [...cardAnche.querySelectorAll("tbody tr")].find((tr) => {
    const celle = [...tr.querySelectorAll('[data-tcol^="S"]')];
    return celle.length && celle.every((td) => Number(td.getAttribute("data-principale")) === 0)
      && celle.some((td) => Number(td.getAttribute("data-sinergico")) > 0);
  });
  assert.ok(soloSecondario, "in «Anche sinergici» non compare nessun distretto solo secondario");
  [...soloSecondario.querySelectorAll('[data-tcol^="S"]')].forEach((td) => {
    assert.equal(td.getAttribute("data-serie"), td.getAttribute("data-sinergico"),
      "la cella di «Anche sinergici» non somma il contributo indiretto di " + soloSecondario.getAttribute("data-distretto"));
  });

  /* «Solo sinergici»: solo contributi indiretti. */
  box.querySelector('[data-scelta-sinergici] [data-modo="solo"]').click();
  const cardSolo = box.querySelector("[data-tabella-volume]");
  assert.equal(cardSolo.getAttribute("data-modo"), "solo");
  let somma = 0;
  [...cardSolo.querySelectorAll("tbody td[data-tcol^=\"S\"]")].forEach((td) => { somma += Number(td.getAttribute("data-sinergico")); });
  const conto = contaSerieIntere(righeDalleSchede([SCHEDA]), { quante: 8 });
  assert.equal(somma, conto.serieSecondarie, "«Solo sinergici» non somma i secondari del conteggio: " + somma);
});

test("232.8 la tabella scorre in orizzontale dentro la card e non allarga la pagina", () => {
  const { box } = pagina();
  const scroll = box.querySelector("[data-tabella-volume] .rv-tabscroll");
  assert.ok(scroll, "manca il contenitore che scorre");
  const css = String(box.textContent || "");
  /* La classe è quella che il foglio di stile rende `overflow-x:auto`. */
  assert.equal(scroll.parentNode.getAttribute("data-tabella-volume") !== null, true, "il contenitore non sta nella card");
  const tab = scroll.querySelector("table.rv-tab-volume");
  assert.ok(tab, "la tabella non sta nel contenitore che scorre");
  /* La regola che rende quel contenitore scorrevole deve stare nel foglio. */
  const foglio = readFileSync(join(radice, "desktop", "index.html"), "utf8");
  assert.match(foglio, /\.rv-tabscroll\{[^}]*overflow-x:auto/, "manca la regola che fa scorrere la tabella dentro la card");
  /* La tabella non usa [data-col]: quelli sono le colonne del grafico (137.4). */
  assert.equal(tab.querySelectorAll("[data-col]").length, 0, "la tabella ruba gli attributi del grafico");
});

test("232.9 la regola di conteggio dice le tre cose giuste", () => {
  assert.match(testoRegolaVolume("principali"), /una volta sola/i);
  assert.match(testoRegolaVolume("anche"), /secondari/i);
  assert.match(testoRegolaVolume("solo"), /indiretto|indirett/i);
});
