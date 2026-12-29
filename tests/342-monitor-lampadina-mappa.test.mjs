/* tests/342 — Monitor annuale: lampadina e mappa ingrandita (29/12/2026)
 *
 * Alice sul PC: la lampadina del tema (fissa in alto a destra, 44px a 20px
 * dal bordo) copriva l'anno e la freccia avanti del Monitor annuale, e la
 * mappa a caselle fisse da 10px lasciava metà pagina vuota («fammelo un
 * pochettino ingrandita tutta la cosa del monitor annuale la mappa che è
 * molto piccola rimane la pagina quasi vuota»).
 *
 * Qui si bloccano le due correzioni negli stili della pagina PC:
 *  - le testate in cima alla pagina con un tasto a destra riservano 58px,
 *    così il selettore anno e le altre guide restano a sinistra della
 *    lampadina (44 + 20 dal bordo, contenuto a 14px dal bordo: 58 lascia
 *    8px di aria), con una regola più forte del padding di .p7-head;
 *  - le caselle sono fluide (minimo 10px, poi 1fr fino a tutta la larghezza
 *    della card), quadrate, mesi e giorni allineati sulle stesse colonne e
 *    righe, e sotto la larghezza minima la mappa scorre di lato.
 * Le posizioni vere sono state misurate in Chromium a 1800/1280/900/700px.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";
import { pittaMonitorAnnuale } from "../comune/vista-monitor-annuale.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");

test("342.1 la lampadina resta al suo posto e le testate le riservano lo spazio", () => {
  assert.match(pagina, /#bd-tema\{position:fixed;top:16px;right:20px;z-index:10060;width:44px;height:44px/);
  const riserva = pagina.match(/html body \.voce-pag \.ma-testa[^{]*\{padding-right:(\d+)px\}/);
  assert.ok(riserva, "regola di riserva per la testata del Monitor");
  /* 44 di lampadina + 20 dal bordo - 14 di margine della pagina + aria. */
  assert.ok(Number(riserva[1]) >= 44 + 20 - 14 + 4, "riserva abbastanza larga");
  for (const testa of ["ma-testa", "sp-testa", "db-testa", "dc-head", "ar-testa", "sk-testa"]) {
    assert.match(pagina, new RegExp("html body \\.voce-pag \\." + testa + "[,{]"),
      testa + " riserva lo spazio a destra");
  }
});

test("342.2 caselle fluide a tutta larghezza, quadrate, minimo 10px", () => {
  assert.match(pagina, /\.ma-celle\{[^}]*grid-template-columns:repeat\(var\(--ma-sett,53\),minmax\(10px,1fr\)\)/);
  assert.match(pagina, /\.ma-mesi\{[^}]*grid-template-columns:repeat\(var\(--ma-sett,53\),minmax\(10px,1fr\)\)/);
  assert.match(pagina, /\.ma-c\{aspect-ratio:1;/);
  assert.doesNotMatch(pagina, /\.ma-c\{width:10px;height:10px/);
  assert.doesNotMatch(pagina, /\.ma-celle\{[^}]*repeat\(var\(--ma-sett,53\),10px\)/);
  /* Mesi allineati alle caselle: stesso scarto della colonna dei giorni. */
  assert.match(pagina, /\.ma-mesi\{[^}]*margin-left:calc\(var\(--ma-giorni-w\) \+ 6px\)/);
  assert.match(pagina, /\.ma-giorni\{[^}]*grid-template-rows:repeat\(7,1fr\)[^}]*width:var\(--ma-giorni-w\)/);
  /* Schermi stretti: larghezza minima vera, così .ma-gridwrap scorre di lato. */
  assert.match(pagina, /\.ma-gridwrap\{overflow-x:auto;/);
  assert.match(pagina, /\.ma-corpo\{[^}]*min-width:calc\(var\(--ma-giorni-w\) \+ 6px \+ var\(--ma-sett,53\) \* 12px - 2px\)/);
  assert.match(pagina, /\.ma-mesi\{[^}]*min-width:calc\(var\(--ma-sett,53\) \* 12px - 2px\)/);
});

test("342.3 dicembre intero nella griglia e frecce anno agganciate", () => {
  const iS = pagina.indexOf('<section class="voce-pag" id="pag-monitor-annuale">');
  const jS = pagina.indexOf('<section class="voce-pag" id="pag-monitor-peso">');
  const dom = new JSDOM("<!doctype html><body>" + pagina.slice(iS, jS) + "</body>",
    { url: "http://localhost/desktop/index.html" });
  const doc = dom.window.document;
  pittaMonitorAnnuale(doc, {
    sedute: [{ d: "31/12/2025" }, { d: "01/01/2025" }],
    oggi: new Date(2026, 11, 29), anno: 2025, giorniSettimana: 4
  });
  assert.equal(doc.querySelector("[data-ma-anno-val]").textContent, "2025");
  assert.equal(doc.querySelector("[data-ma-anno-prec]").disabled, false);
  assert.equal(doc.querySelector("[data-ma-anno-succ]").disabled, false,
    "dal 2025 si può tornare avanti: la freccia non è più sotto la lampadina");
  const mesi = [...doc.querySelectorAll(".ma-mesi span")].map((s) => s.textContent);
  assert.deepEqual(mesi, ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"]);
  assert.ok(doc.querySelector('[data-data="2025-12-31"]'), "31 dicembre presente");
  assert.ok(doc.querySelector('[data-data="2025-12-31"]').classList.contains("l1"));
  const settimane = Number(doc.querySelector("[data-ma-griglia-vivo]").style.getPropertyValue("--ma-sett"));
  assert.ok(settimane >= 52 && settimane <= 54);
  assert.equal(doc.querySelectorAll(".ma-c").length, settimane * 7);
});
