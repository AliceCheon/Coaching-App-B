/* tests/308 — passo 120 (22/12/2026)
 *
 * Monitor peso nella forma della foto 07: i due riquadri (Ultima media 7
 * giorni · Obiettivo) affiancati in alto a destra della carta del grafico, la
 * legenda in alto a sinistra sotto il titolo, il periodo in una pillola con il
 * calendario che non finisce sotto il tasto fluttuante. E le sezioni della
 * pagina restano sorelle (non una dentro l'altra).
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";
import { renderMonitorPeso } from "../comune/vista-monitor-peso.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const vista = readFileSync(join(radice, "comune", "vista-monitor-peso.js"), "utf8");

const html = () => new JSDOM("<!doctype html><body>" + pagina + "</body>").window.document;

test("308.1 le sezioni Monitor annuale e Monitor peso sono sorelle, non annidate", () => {
  const doc = html();
  const ma = doc.getElementById("pag-monitor-annuale");
  const mp = doc.getElementById("pag-monitor-peso");
  assert.ok(ma && mp, "mancano le due sezioni");
  assert.notEqual(mp.parentElement, ma, "Monitor peso è finita dentro Monitor annuale");
  assert.equal(ma.querySelector("#pag-monitor-peso"), null, "Monitor peso non deve stare dentro Monitor annuale");
  assert.equal(ma.parentElement, mp.parentElement, "le due sezioni devono essere sorelle");
  assert.ok(doc.getElementById("pag-integratori"), "manca Integratori");
});

test("308.2 i due riquadri stanno affiancati dentro la testa della carta, legenda a sinistra", () => {
  const dom = new JSDOM("<!doctype html><body><div id='mp-corpo'></div></body>");
  const doc = dom.window.document;
  renderMonitorPeso(doc, doc.getElementById("mp-corpo"), {
    stato: { stato: "letto", pesate: [{ data: "2026-03-13", kg: 68 }, { data: "2026-05-05", kg: 67.4 }, { data: "2026-06-12", kg: 66.4 }] },
    memoria: { intervallo: "tutto" }, obiettivo: 65
  });
  const ch = doc.querySelector(".pw-card .pw-ch");
  assert.ok(ch, "manca la testa della carta");
  const sx = ch.querySelector(".pw-ch-sx");
  assert.ok(sx && sx.querySelector(".pw-leg"), "la legenda non sta in alto a sinistra sotto il titolo");
  const kpi = ch.querySelector("#mp-kpi");
  assert.ok(kpi, "i due riquadri non stanno nella testa della carta");
  assert.equal(kpi.querySelectorAll(".pw-k").length, 2, "i riquadri sono due");
  assert.ok(ch.children[0] === sx && ch.children[1] === kpi, "legenda a sinistra, riquadri a destra");
  assert.ok(kpi.textContent.includes("Ultima media 7 giorni") && kpi.textContent.includes("Obiettivo"));
  /* il grafico resta da solo nella sua riga, a tutta larghezza */
  assert.equal(doc.querySelector(".pw-corpo #mp-kpi"), null, "i riquadri sono rimasti impilati a destra del grafico");
  assert.match(pagina, /\.pw-kpi\{display:flex;flex-direction:row/);
  assert.match(pagina, /\.pw-k\{[^}]*min-width:132px/);
});

test("308.3 il periodo è una pillola con il calendario e il selettore", () => {
  const dom = new JSDOM("<!doctype html><body><div id='mp-corpo'></div></body>");
  const doc = dom.window.document;
  renderMonitorPeso(doc, doc.getElementById("mp-corpo"), {
    stato: { stato: "letto", pesate: [{ data: "2026-03-13", kg: 68 }, { data: "2026-05-05", kg: 67.4 }] },
    memoria: { intervallo: "tutto" }, obiettivo: null
  });
  const pill = doc.querySelector(".pw-data-pill");
  assert.ok(pill, "manca la pillola del periodo");
  assert.ok(pill.querySelector("svg"), "manca il calendario nella pillola");
  assert.ok(pill.querySelector("[data-pw-periodo]"), "manca il periodo");
  assert.ok(pill.querySelector("#mp-intervallo"), "manca il selettore dell'intervallo");
  assert.match(pill.textContent, /13\/03\/2026 – 05\/05\/2026/);
  assert.match(pagina, /\.pw-testa\{[^}]*padding-right:52px/, "la testata non lascia spazio al tasto fluttuante");
  assert.match(vista, /pw-data-pill/);
});

test("308.4 solo token di colore anche in questo giro", () => {
  assert.match(pagina, /\.pw-legv i\.linea-peso\{background:var\(--pink\)\}/);
  assert.match(pagina, /\.pw-legv i\.linea-obiettivo\{[^}]*var\(--verde\)/);
});
