/* tests/307 — passo 119 (22/12/2026)
 *
 * Monitor annuale nella forma della foto 06: la griglia dell'anno (Lun–Dom ×
 * gen–dic) con una cella per giorno accesa se c'è una seduta, e in fondo
 * quattro numeri: Settimane di fila, Settimana attuale x/5, Sedute nell'anno scelto, Migliore
 * mese. Tutto dal logbook vero; quello che il logbook non ha resta vuoto.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";
import {
  GIORNI, grigliaAnno, sedutePerGiorno, settimaneDiFila, settimanaAttuale, seduteAnno,
  miglioreMese, contiMonitorAnnuale, pittaMonitorAnnuale
} from "../comune/vista-monitor-annuale.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const app = readFileSync(join(radice, "desktop", "app-v31.js"), "utf8");

const iS = pagina.indexOf('<section class="voce-pag" id="pag-monitor-annuale">');
const jS = pagina.indexOf('<section class="voce-pag" id="pag-monitor-peso">');
const sezione = pagina.slice(iS, jS);

const SED = ["07/12/2026", "07/12/2026", "30/11/2026", "23/11/2026", "16/11/2026", "19/10/2026"].map((d) => ({ d }));

test("307.1 la pagina ha il titolo, le quattro card e i nomi della foto", () => {
  const doc = new JSDOM(sezione).window.document;
  assert.match(String(doc.querySelector("h1").textContent), /Monitor annuale/i);
  assert.equal(doc.querySelector(".p7-sub"), null, "sottotitolo doppione ancora presente (7A)");
  assert.ok(doc.querySelector("[data-ma-anno-prec]"), "manca la freccia anno prima (1A)");
  assert.ok(doc.querySelector("[data-ma-anno-succ]"), "manca la freccia anno dopo (1A)");
  assert.ok(doc.querySelector("[data-ma-anno-val]"), "manca l'anno scelto in alto (1A)");
  const l = [...doc.querySelectorAll(".ma-k .ma-l")].map((x) => x.textContent.trim());
  assert.deepEqual(l, ["Settimane di fila", "Settimana attuale", "Sedute nell\u2019anno", "Migliore mese"]);
  assert.equal(doc.querySelectorAll(".ma-k").length, 4);
  assert.ok(doc.querySelector("[data-ma-griglia-vivo]"), "manca la griglia");
  assert.equal(doc.querySelector("#ma-kpi"), null, "la vecchia riga delle pesate non deve tornare");
  assert.doesNotMatch(sezione, /Peso medio per mese/);
});

test("307.2 la griglia: una cella per giorno, accesa solo dove c'è una seduta", () => {
  const g = grigliaAnno(SED, 2026, new Date(2026, 11, 22));
  assert.equal(g.mesi.length, 12);
  assert.deepEqual(g.mesi.map((m) => m.nome), ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"]);
  assert.equal(g.celle.length, g.settimane * 7);
  const accese = g.celle.filter((c) => c.sedute > 0);
  assert.equal(accese.length, 5, "cinque giorni con una seduta");
  const sette = g.celle.find((c) => c.iso === "2026-12-07");
  assert.equal(sette.sedute, 2, "due sedute lo stesso giorno");
  assert.equal(sette.livello, 1, "un rosa solo anche con due sedute (3A)");
  const vuoto = g.celle.find((c) => c.iso === "2026-12-22");
  assert.equal(vuoto.sedute, 0);
  assert.equal(vuoto.livello, 0);
  /* le celle fuori dall'anno non si accendono */
  g.celle.filter((c) => !c.dentro).forEach((c) => assert.equal(c.livello, 0));
  assert.deepEqual(GIORNI, ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"]);
});

test("307.3 settimane di fila e settimana attuale", () => {
  const oggi = new Date(2026, 11, 22);
  assert.equal(settimaneDiFila(SED, oggi), 0, "settimana corrente e scorsa vuote: serie chiusa");
  /* Lun/Mer/Ven con riposi in mezzo + una seduta la settimana prima: 2 settimane di fila. */
  assert.equal(settimaneDiFila(
    [{ d: "21/12/2026" }, { d: "23/12/2026" }, { d: "25/12/2026" }, { d: "16/12/2026" }], oggi), 2,
    "i giorni di riposo non rompono la serie (2A)");
  /* Settimana corrente ancora vuota: non azzera, conta fino alla scorsa. */
  assert.equal(settimaneDiFila([{ d: "16/12/2026" }, { d: "09/12/2026" }], oggi), 2);
  const s = settimanaAttuale([{ d: "22/12/2026" }, { d: "20/12/2026" }, { d: "14/12/2026" }], oggi);
  assert.equal(s.fatte, 1, "lunedì–domenica della settimana di oggi: solo il 22, senza il 20 e il 14");
  assert.equal(s.da, "2026-12-21");
  assert.equal(s.a, "2026-12-27");
});

test("307.4 i conti dell'anno e il migliore mese", () => {
  assert.equal(seduteAnno(SED, 2026), 6);
  assert.equal(seduteAnno(SED, 2025), 0);
  assert.equal(sedutePerGiorno([{ d: "storta" }, { d: "07/12/2026" }])["2026-12-07"], 1);
  const m = miglioreMese([{ d: "07/12/2026" }, { d: "08/12/2026" }, { d: "01/11/2026" }], 2026);
  assert.equal(m.nome, "dic");
  assert.equal(m.sedute, 2);
  assert.equal(miglioreMese([], 2026), null);
  const c = contiMonitorAnnuale({ sedute: SED, oggi: new Date(2026, 11, 22), giorniSettimana: 5 });
  assert.equal(c.letto, true);
  assert.equal(c.annoSedute, 6);
  assert.equal(c.previste, 5);
});

test("307.5 senza logbook: griglia e numeri dicono perché sono vuoti", () => {
  const c = contiMonitorAnnuale({ sedute: null, motivo: "il logbook non è ancora stato letto" });
  assert.equal(c.letto, false);
  assert.match(c.motivo, /logbook/);
  const dom = new JSDOM(sezione);
  const doc = dom.window.document;
  pittaMonitorAnnuale(doc, { sedute: null });
  assert.match(doc.querySelector("[data-ma-griglia-vivo]").textContent, /logbook non ancora letto/i);
  [...doc.querySelectorAll(".ma-k")].forEach((k) => {
    assert.equal(k.querySelector("[data-ma-val]").textContent, "—");
    assert.match(k.querySelector("[data-ma-motivo]").textContent, /logbook/i);
  });
});

test("307.6 la pittura riempie griglia e numeri con il logbook vero", () => {
  const dom = new JSDOM(sezione);
  const doc = dom.window.document;
  pittaMonitorAnnuale(doc, { sedute: SED, oggi: new Date(2026, 11, 22), giorniSettimana: 5 });
  const griglia = doc.querySelector("[data-ma-griglia-vivo]");
  assert.equal(griglia.getAttribute("data-anno"), "2026");
  assert.equal(griglia.querySelectorAll(".ma-c.l1").length, 5);
  assert.equal(griglia.querySelectorAll(".ma-c.l2").length, 0, "niente secondo rosa (3A)");
  assert.equal(griglia.querySelector(".ma-leg"), null, "legenda lunga ancora presente (7A)");
  assert.match(griglia.querySelector('[data-data="2026-12-07"]').title, /2 sedute/, "il tooltip dice quante sedute");
  const k = (x) => doc.querySelector('[data-ma-k="' + x + '"]');
  assert.equal(k("streak").querySelector("[data-ma-val]").textContent, "0");
  assert.equal(k("settimana").querySelector("[data-ma-val]").textContent, "0 / 5");
  assert.equal(k("anno").querySelector("[data-ma-val]").textContent, "6");
  assert.equal(k("migliore").querySelector("[data-ma-val]").textContent, "nov");
  assert.match(k("migliore").querySelector("[data-ma-motivo]").textContent, /3 sedute/);
});

test("307.7 la pagina aggancia la vista e la ridipinge quando arriva il logbook", () => {
  assert.match(app, /import \{ collegaMonitorAnnuale \} from "\.\.\/comune\/vista-monitor-annuale\.js"/);
  assert.match(app, /collegaMonitorAnnuale\(window\)/);
  const v = readFileSync(join(radice, "comune", "vista-monitor-annuale.js"), "utf8");
  assert.match(v, /BD_LB\.tutto/);
  assert.match(v, /bd-sedute/);
});

test("307.8 lo stile nuovo non scrive colori a mano", () => {
  const i = pagina.indexOf("passo 119 · Monitor annuale");
  assert.ok(i > 0);
  const blocco = pagina.slice(i, pagina.indexOf("passo 118 · Reset", i));
  const esadecimali = blocco.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  assert.deepEqual(esadecimali, []);
  assert.match(blocco, /var\(--pink\)/);
});
