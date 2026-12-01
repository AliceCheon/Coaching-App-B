/* tests/205-diva-flottante.test.mjs — passo 67.
 *
 * Le sette facce sulla robottina flottante (#bd-diva), non sulla carta della
 * Dashboard. Qui si controlla il meccanismo, non l'estetica: le <g> ci sono
 * tutte e sette, un solo attributo le accende, un solo nome per volta si vede,
 * il consiglio finisce nel fumetto, il nome della pagina in #dv-where, e
 * nessuno apre l'audio prima di un gesto.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

import { faccia, gruppiFacce, iniettaFacce, ESPRESSIONI_DIVA } from "../comune/diva-facce.js";
import { creaSuonatore } from "../comune/diva-suoni.js";
import { monta, etichettaPagina } from "../desktop/diva-pc.js";

const HTML = readFileSync(new URL("../desktop/index.html", import.meta.url), "utf8");

function markupDiva() {
  const i = HTML.indexOf('<div id="bd-diva"');
  assert.ok(i >= 0, "la flottante deve stare in index.html");
  const coda = "</svg></button></div>";
  const j = HTML.indexOf(coda, i);
  assert.ok(j > i, "il markup della flottante deve chiudersi");
  return HTML.slice(i, j + coda.length);
}

function conDiva(extra) {
  const dom = new JSDOM(
    '<!doctype html><html><body><div class="db-diva" id="db-diva-carta"></div>' +
      markupDiva() + (extra || "") + "</body></html>",
    { url: "https://esempio.test/" }
  );
  return dom.window;
}

function cssFacce() {
  const m = HTML.match(/<style id="dv-facce-fix">([\s\S]*?)<\/style>/);
  assert.ok(m, "il foglio delle facce deve esistere");
  return m[1];
}

/* Le facce accese per un certo data-faccia, lette dal foglio (niente browser). */
function accese(css, attributo) {
  const nomi = [];
  const pezzi = css.split("}");
  for (let p = 0; p < pezzi.length; p++) {
    const regola = pezzi[p];
    if (regola.indexOf("display:block") < 0) continue;
    const selettori = regola.slice(0, regola.indexOf("{")).split(",");
    for (let i = 0; i < selettori.length; i++) {
      const sel = selettori[i].trim();
      if (sel.indexOf('[data-faccia="' + attributo + '"]') < 0) continue;
      const m = sel.match(/\.diva-bot-face-([a-z]+)$/);
      if (m && nomi.indexOf(m[1]) < 0) nomi.push(m[1]);
    }
  }
  return nomi;
}

test("205.1 le sette <g> stanno dentro #bd-diva e sono le sette espressioni", () => {
  const win = conDiva();
  const diva = win.document.getElementById("bd-diva");
  assert.equal(iniettaFacce(diva), true);
  const g = diva.querySelectorAll(".diva-bot-face > g");
  assert.equal(g.length, 7);
  const classi = Array.prototype.map.call(g, (n) => n.getAttribute("class"));
  assert.deepEqual(classi, ESPRESSIONI_DIVA.map((n) => "diva-bot-face-" + n));
  assert.equal(diva.querySelector('.diva-bot-face > g[data-espressione="assonnata"]') !== null, true);
});

test("205.2 faccia() disegna tutte e sette, e rifiuta un nome inventato", () => {
  ESPRESSIONI_DIVA.forEach((n) => {
    const svg = faccia(n);
    assert.match(svg, new RegExp('data-espressione="' + n + '"'));
  });
  assert.throws(() => faccia("euforica"), /espressione sconosciuta/);
  const gruppi = gruppiFacce();
  ESPRESSIONI_DIVA.forEach((n) => assert.ok(gruppi.indexOf("diva-bot-face-" + n) >= 0));
});

test("205.3 data-faccia=\"assonnata\" accende una faccia sola (e così per tutte)", () => {
  const css = cssFacce();
  assert.match(css, /#bd-diva \.diva-bot-face > g\{display:none\}/);
  ESPRESSIONI_DIVA.forEach((n) => {
    const acc = accese(css, n);
    assert.deepEqual(acc, [n], "con data-faccia=" + n + " deve vedersi solo " + n + " (viste: " + acc.join(",") + ")");
  });
  assert.deepEqual(accese(css, "euforica"), []);
});

test("205.4 nessun selettore .coach-avatar e nessun vecchio data-s nell'HTML", () => {
  assert.equal(HTML.indexOf("coach-avatar"), -1);
  assert.equal(/\[data-s="/.test(HTML), false);
  assert.equal(HTML.indexOf("data-coach-state"), -1);
  assert.equal(HTML.indexOf("diva-bot-face-idle"), -1);
});

test("205.5 il consiglio finisce in #dv-testo, la pagina in #dv-where", () => {
  const win = conDiva('<section class="voce-pag on" id="pag-pianificazione"></section>');
  const res = monta({
    finestra: win,
    snapshot: { adesso: new Date("2026-12-01T09:00:00"), checkin: [], sedute: [] }
  });
  assert.ok(res && res.elenco.length, "la Diva deve avere almeno un consiglio");
  const doc = win.document;
  assert.match(doc.getElementById("dv-testo").textContent, /check-in/i);
  assert.equal(doc.getElementById("dv-where").textContent, "Pianificazione");
  assert.equal(doc.getElementById("bd-diva").getAttribute("data-faccia"), "studiosa");
  assert.ok(doc.getElementById("db-consigli"), "la card della Dashboard deve restare un elenco");
  assert.equal(etichettaPagina("pag-curve-forza"), "Curve di forza");
});

test("205.6 senza gesto nessun suono: il suonatore risponde false", () => {
  const win = conDiva();
  const s = creaSuonatore(win);
  assert.equal(s.suona("felice"), false);
  assert.equal(HTML.indexOf("new (window.AudioContext"), -1);
  assert.equal(HTML.indexOf("new AudioContext("), -1);
});

test("205.7 iniettare le facce due volte non le raddoppia", () => {
  const win = conDiva();
  const diva = win.document.getElementById("bd-diva");
  iniettaFacce(diva);
  iniettaFacce(diva);
  assert.equal(diva.querySelectorAll(".diva-bot-face > g").length, 7);
});

test("205.8 il foglio delle facce non usa !important, e le animazioni si spengono", () => {
  const css = cssFacce();
  assert.equal(css.indexOf("!important"), -1);
  ["felice", "carica", "assonnata", "arrabbiata", "studiosa", "concentrata", "triste"].forEach((n) => {
    assert.match(css, new RegExp('#bd-diva\\[data-faccia="' + n + '\\"] \\.diva-bot'));
  });
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /animation:none/);
});
