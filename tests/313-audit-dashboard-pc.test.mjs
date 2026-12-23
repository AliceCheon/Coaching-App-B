/* Audit Dashboard PC 23/12/2026: niente numeri fissi, niente pittori doppi. */
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { pitturaDaConto } from "../comune/ciambella-volume.js";
import { pittaDecisioniFeedback, storicoDecisioni } from "../desktop/decisioni-feedback-pc.js";
const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");
test("313.1 markup Dashboard senza numeri fissi", () => {
  for (const falso of ["Spalle 18", "data-ck-vol-centro>84", "fuori perimetro (nutrizione)", "0 = leggero", "sui 12 gruppi", "Buonasera, Alice", "istantanea incorporata"]) {
    assert.ok(!pagina.includes(falso), "resta in pagina: " + falso);
  }
  assert.ok(pagina.includes("data-ck-specializzazione"));
  assert.ok(pagina.includes("data-ck-trend"));
  assert.ok(!pagina.includes("this.diario(); this.feedback();"));
});
test("313.2 specializzazione nella sua card, trend intatto", () => {
  const doc = new JSDOM(`<article data-ck-vol><p data-ck-vol-nota></p><div data-ck-vol-torta></div><b data-ck-vol-centro></b><span data-ck-vol-udm></span><ul data-ck-vol-legenda></ul><svg><polygon data-ck-vol-radar></polygon></svg></article>
  <article><h4>Trend gruppi muscolari</h4><div class="ck-spec" data-ck-trend>trend vero</div></article>
  <article><h4>Specializzazione</h4><div class="ck-spec" data-ck-specializzazione>vecchio</div></article>`).window.document;
  const conto = { distretti: [{distretto:"Glutei",serie:18},{distretto:"Spalle",serie:12}], totale:{serie:30}, settimaneContate:2, mediaSettimana:15 };
  pitturaDaConto(doc, conto, {quante:8});
  assert.equal(doc.querySelector("[data-ck-trend]").textContent, "trend vero");
  assert.match(doc.querySelector("[data-ck-specializzazione]").textContent, /Glutei/);
  assert.match(doc.querySelector("[data-ck-specializzazione]").textContent, /ser\/sett/);
});
test("313.3 pillole oneste senza dati e storico descrittivo", () => {
  const doc = new JSDOM(`<p id="ck-fed-p"></p><ul id="ck-giorn"></ul><span data-feedback-pill></span>
  <div data-decisione-titolo></div><div data-decisione-pills></div><p data-decisione-testo></p>
  <span data-decisione-pill></span><p data-decisione-nota></p><b data-decisione-salute></b><div data-storico-decisioni></div>`).window.document;
  pittaDecisioniFeedback(doc, {sedute:[], checkin:[], oggi:"2026-12-23"});
  assert.equal(doc.querySelector("[data-decisione-pill]").textContent, "dati insufficienti");
  assert.equal(doc.querySelector("[data-feedback-pill]").textContent, "nessun feedback");
  const storico = storicoDecisioni([{d:"2026-12-22", ex:[{cs:[[60,8,9]]}]}]);
  assert.equal(storico[0].decisione, "RPE alto");
});

/* Scelte Alice 23/12: B energia, B pulita, B carico articolazioni;
   1A Diva cliccabile, 2B Guida completa, 3 questionario telefono pulito,
   4 link Anamnesi + consiglio Diva, 5 via link Readiness, 6B
   Specializzazione, 7A entrambi i modi consigli (incerta, tenuto). */
import { consiglioDivaCarico } from "../comune/vista-reds.js";
import { unisciDocumentiCheckin } from "../comune/checkin-telefono.js";
import { pittaFineBlocco } from "../desktop/checkin-telefono-pc.js";
import { consigli } from "../comune/diva-consigli.js";
test("313.4 scelte Alice: pulita, nomi, rimandi", () => {
  const dash = pagina.slice(pagina.indexOf('id="pag-dashboard"'), pagina.indexOf('id="pag-dati-cliente"'));
  for (const via of ["Questionari di check-in", "Andamento peso", "Sonno &amp; passi",
    "Radar dei distretti", "Stress allenamento", "Rischio strutturale (RED-S)", "data-decisione-salute"]) {
    assert.ok(!dash.includes(via), "resta in Dashboard: " + via);
  }
  assert.ok(dash.includes("Carico sulle articolazioni"));
  assert.ok(dash.includes('data-vai="specializzazione"'));
  assert.ok(dash.includes('data-vai-tab="anamnesi"'));
  assert.ok(dash.includes("data-ck-rimando-righe"));
  assert.ok(dash.includes("data-diva-carico"));
});
test("313.5 questionario nuovo in forma puntata vince sul vecchio annidato", () => {
  const vecchi = [{ id: "2026-12-22", dato: { data: "2026-12-22", uid: "u1", aggiornato: "2026-12-22T10:00:00Z",
    dettagli: { questionario: { data: "2026-12-15", voti: { q11: 3 }, aperte: {}, nota: "vecchio" } } } }];
  const nuovi = [{ id: "2026-12-22", dato: { data: "2026-12-22", uid: "u1", aggiornato: "2026-12-22T12:00:00Z",
    "dettagli.questionario": { data: "2026-12-22", voti: { q11: 8, q13: 6 }, aperte: { q1: "spalle" }, nota: "nuovo" } } }];
  const elenco = unisciDocumentiCheckin(nuovi, vecchi, ["u1"]);
  const doc = new JSDOM(`<article data-ck-rimando><p data-ck-rimando-frase></p><span data-ck-rimando-data></span><div data-ck-rimando-righe></div></article>`).window.document;
  pittaFineBlocco(doc, elenco);
  assert.match(doc.querySelector("[data-ck-rimando-righe]").textContent, /Stress8\/10/);
  assert.match(doc.querySelector("[data-ck-rimando-righe]").textContent, /spalle/);
  assert.equal(doc.querySelector("[data-ck-rimando-data]").textContent, "22/12/2026");
});
test("313.6 consiglio Diva su dolori, riposo e volume dai dati veri", () => {
  const testo = consiglioDivaCarico(
    { leggibile: true, sopraCento: ["Spalla"], piuCaricata: { articolazione: "Spalla" }, tutteAZero: false },
    ["Spalla"]);
  assert.match(testo, /togli volume/);
  assert.match(testo, /riposo/);
  const lista = consigli({ adesso: "2026-12-23", checkin: [], sedute: [], dolori: [{ distretto: "ginocchio" }] });
  assert.ok(lista.some((c) => /ginocchio/.test(c.testo) && /volume basso/.test(c.testo)));
});
