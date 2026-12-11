/* tests/233-ciambella-volume.test.mjs — passo 94 (11/12/2026)
 *
 * La ciambella del «Quadro atleta» era disegnata a mano: percentuali nel
 * conic-gradient, «84 serie» al centro, legenda e radar fermi. Deve venire
 * dallo stesso conteggio del Riepilogo volume, altrimenti i due numeri
 * divergono e nessuno dei due è credibile.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { contaSerieIntere } from "../comune/serie-intere-b.js";
import { pitturaDaConto } from "../comune/ciambella-volume.js";
import { sezioneSinergie } from "../comune/vista-volume.js";

const RIGHE = [
  { id: "panca", nome: "Panca piana", primari: ["Pettorali"], secondari: ["Tricipiti"], settimane: [{ numero: 1, serie: 3 }, { numero: 2, serie: 4 }] },
  { id: "lat", nome: "Lat machine", primari: ["Dorsali"], secondari: ["Bicipiti"], settimane: [{ numero: 1, serie: 3 }, { numero: 2, serie: 3 }] },
  { id: "alzate", nome: "Alzate laterali", primari: ["Spalle"], secondari: [], settimane: [{ numero: 1, serie: 3 }, { numero: 2, serie: 3 }] },
  { id: "hip", nome: "Hip thrust", primari: ["Glutei"], secondari: ["Femorali"], settimane: [{ numero: 1, serie: 4 }, { numero: 2, serie: 5 }] }
];

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");

const guscio = () => new JSDOM(`<article data-ck-vol>
  <header><h4>Volume <span class="ck-slash">—</span> <span data-ck-vol-periodo>S1–S8</span></h4>
  <p data-ck-vol-nota>serie per settimana</p></header>
  <div class="ck-vol">
    <div class="ck-ciambella" data-ck-vol-torta><div class="ck-ciambella-dentro"><b data-ck-vol-centro>84</b><span data-ck-vol-udm>serie</span></div></div>
    <ul class="ck-legend" data-ck-vol-legenda><li>sporco</li></ul>
  </div>
  <svg><polygon class="ck-area" data-ck-vol-radar points="0,0"></polygon></svg>
  <div class="ck-spec" data-ck-vol-spec><div>vecchio</div></div>
</article>`).window.document;

test("233.1 la pagina ha gli agganci della ciambella", () => {
  for (const aggancio of ["data-ck-vol", "data-ck-vol-torta", "data-ck-vol-legenda", "data-ck-vol-centro", "data-ck-vol-radar", "data-ck-vol-spec", "data-ck-vol-nota"]) {
    assert.ok(pagina.includes(aggancio), "manca " + aggancio + " in pagina");
  }
});

test("233.2 le fette vengono dal conteggio, non dal file", () => {
  const conto = contaSerieIntere(RIGHE, { quante: 8 });
  const doc = guscio();
  const esito = pitturaDaConto(doc, conto, { quante: 8 });
  assert.equal(esito.pittato, true, "la ciambella non si è pittata");

  const torta = doc.querySelector("[data-ck-vol-torta]");
  assert.match(torta.getAttribute("style"), /conic-gradient/, "manca il conic-gradient");
  const fette = torta.getAttribute("style").match(/#[0-9A-Fa-f]{6} [\d.]+% [\d.]+%/g) || [];
  assert.equal(fette.length, 4, "una fetta per distretto: " + fette.length);
  assert.match(fette[fette.length - 1], /100(\.00)?%/, "le fette non chiudono a 100%");

  const voci = [...doc.querySelectorAll("[data-ck-vol-legenda] li")];
  assert.equal(voci.length, 4, "una voce di legenda per distretto");
  assert.equal(voci[0].querySelector("b").textContent, "Glutei", "la prima voce è il distretto con più serie");
  assert.equal(voci[0].querySelector(".ser").textContent, "4,5", "la legenda mostra la media a settimana");
});

test("233.3 il centro è la media a settimana, non un totale scollegato", () => {
  const conto = contaSerieIntere(RIGHE, { quante: 8 });
  const doc = guscio();
  pitturaDaConto(doc, conto, { quante: 8 });
  assert.equal(doc.querySelector("[data-ck-vol-centro]").textContent, String(conto.mediaSettimana).replace(".", ","));
  assert.match(doc.querySelector("[data-ck-vol-udm]").textContent, /serie\/sett/);
  assert.match(doc.querySelector("[data-ck-vol-nota]").textContent, /settiman/);
});

test("233.4 radar e specializzazione usano gli stessi numeri", () => {
  const conto = contaSerieIntere(RIGHE, { quante: 8 });
  const doc = guscio();
  pitturaDaConto(doc, conto, { quante: 8 });
  const punti = doc.querySelector("[data-ck-vol-radar]").getAttribute("points");
  assert.equal((punti.match(/,/g) || []).length, 10, "il radar ha una punta per distretto");
  assert.notEqual(punti, "0,0", "il poligono è rimasto quello scritto a mano");
  const righe = [...doc.querySelectorAll("[data-ck-vol-spec] .ck-riga")];
  assert.equal(righe.length, 3, "la specializzazione mostra i tre distretti con più volume");
  assert.equal(righe[0].querySelector(".ck-nome").textContent, "Glutei");
});

test("233.5 senza distretti non si inventa niente", () => {
  const conto = contaSerieIntere([], { quante: 8 });
  const doc = guscio();
  const esito = pitturaDaConto(doc, conto, { quante: 8 });
  assert.equal(esito.pittato, false);
  assert.equal(doc.querySelector("[data-ck-vol-centro]").textContent, "—");
  assert.equal(doc.querySelectorAll("[data-ck-vol-legenda] li").length, 0);
  assert.match(doc.querySelector("[data-ck-vol-nota]").textContent, /Nessuna scheda|Nessun distretto/);
});

test("233.6 le coppie dicono da dove arriva ogni sinergico", () => {
  const conto = contaSerieIntere(RIGHE, { quante: 8 });
  const per = Object.fromEntries(conto.coppie.map((c) => [c.distretto, c.con]));
  assert.equal(per.Glutei[0].distretto, "Femorali", "i glutei prendono dai femorali");
  assert.equal(per.Glutei[0].serie, 9, "hip thrust: 4+5 serie, femorali secondari");
  assert.equal(per.Pettorali[0].serie, 7, "panca: 3+4 serie, tricipiti secondari");
  assert.ok(per.Spalle == null || per.Spalle.length === 0, "le alzate non hanno secondari");
});

test("233.7 la sezione «Da dove arrivano i sinergici» nomina i muscoli e gli esercizi", () => {
  const conto = contaSerieIntere(RIGHE, { quante: 8 });
  const doc = new JSDOM("<div id=\"c\"></div>").window.document;
  const card = sezioneSinergie(doc, conto, "anche");
  assert.ok(card, "la sezione non c'è con «Anche sinergici»");
  const testo = card.textContent;
  assert.match(testo, /Da dove arrivano i sinergici/);
  assert.match(testo, /Glutei/);
  assert.match(testo, /Femorali 4,5/);
  assert.match(testo, /gli esercizi/);
  assert.equal(sezioneSinergie(doc, conto, "principali"), null, "con «Principali» la sezione non si mostra");
});
