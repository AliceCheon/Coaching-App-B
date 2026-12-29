/* tests/343 — audit tab Reset / Bulk / Cut (Claude, 29/12/2026, letto da Alice)
 * Le correzioni chieste dall'audit, tenute ferme:
 *  - il salvataggio parte anche quando la pagina ridisegna i pulsanti (click
 *    in cattura) e lo stato delle scelte non torna a capo ai ridisegni;
 *  - una formula sola (Mifflin-St Jeor): via Katch-McArdle, che partiva da un
 *    22% di grasso mai scelto;
 *  - niente linea del tempo, card e tabella con date/peso obiettivo vuoti;
 *  - «Come ti senti dopo mangiato» sta in Alimentazione, non in Reset/Cut;
 *  - la guida è chiusa in un <details> e senza la nota lunga in fondo.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";

import { NOMI_FASE } from "../desktop/reset-bulk-cut-pc.js";
import { renderGuidaFasi, FASI_GUIDA } from "../comune/guida-fasi.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const leggi = (rel) => readFileSync(join(radice, rel), "utf8");
const pagina = leggi("desktop/index.html");
const modulo = leggi("desktop/reset-bulk-cut-pc.js");
const sezione = (id) => {
  const i = pagina.indexOf('<section class="voce-pag" id="' + id + '">');
  assert.ok(i > 0, "manca la sezione " + id);
  return pagina.slice(i, pagina.indexOf("</section>", i));
};

test("343.1 il clic si salva anche se la pagina ridisegna i pulsanti", () => {
  assert.match(modulo, /doc\.addEventListener\("click", \(ev\) => \{/, "manca l'ascolto del clic");
  assert.match(modulo, /\}, true\);/, "l'ascolto del clic deve stare in fase di cattura");
  assert.match(modulo, /#tb-att \[data-a\], #tb-fase \[data-fase\], #ov-tdee-righe \[data-att\]/, "l'attivita' scelta in Overview atleta deve salvarsi anche lei");
  assert.equal(modulo.includes("#tb-fasi"), false);
  assert.equal(modulo.includes("#tb-formule"), false);
});

test("343.2 le scelte non tornano a capo: stato fuori dal disegno, ascoltatori una volta sola", () => {
  assert.match(pagina, /window\.__BDRESET_STATO \|\| \(window\.__BDRESET_STATO = \{att:1\.55, fase:'mant'\}\)/, "lo stato non vive fuori dal disegno");
  assert.equal((pagina.match(/__bdCalcolatore/g) || []).length >= 2, true, "manca la guardia sugli ascoltatori");
  assert.match(pagina, /function disegna\(\)/, "manca il ridisegno separato dal render");
});

test("343.3 una formula sola: Mifflin-St Jeor, niente 22% inventato", () => {
  const tab = sezione("pag-reset-bulk-cut");
  assert.equal(tab.includes("Katch"), false);
  assert.equal(tab.includes("Harris"), false);
  assert.equal(pagina.includes("GRASSO === null ? 22"), false, "il grasso di default e' ancora 22");
  assert.equal(pagina.includes("piu precisa"), false, "manca l'accento in «piu»");
  assert.match(tab, /Mifflin-St Jeor/);
  assert.match(pagina, /return 10\*w \+ 6\.25\*H - 5\*ETA \+ \(SESSO === 'd' \? -161 : 5\);/);
  assert.ok(FASI_GUIDA.some((f) => f.k === "refeed") && FASI_GUIDA.some((f) => f.k === "minicut"), "la guida tiene refeed e mini-cut: il telefono li ha");
});

test("343.4 fase con i nomi del telefono e niente testi vecchi", () => {
  assert.deepEqual(NOMI_FASE, { cut: "Cut", mant: "Mantenimento", bulk: "Bulk", refeed: "Refeed", "mini-cut": "Mini cut" });
  const tab = sezione("pag-reset-bulk-cut");
  assert.match(pagina, /k:'cut',\s+n:'Cut'/);
  assert.match(pagina, /k:'mant',\s+n:'Mantenimento'/);
  assert.match(pagina, /k:'bulk',\s+n:'Bulk'/);
  assert.equal(pagina.includes("Il percorso periodizzato"), false);
  assert.equal(pagina.includes("soggette a modifiche"), false);
  assert.equal(pagina.includes("Con il grasso così basso"), false, "frase fissa della Diva ancora in giro");
  assert.equal(pagina.includes("Nel backup non c"), false);
  assert.match(tab, /Nessuna fase scelta\. Si sceglie qui sotto, nei tasti/);
});

test("343.5 «Come ti senti dopo mangiato» sta in Alimentazione, non in Reset/Cut", () => {
  const reset = sezione("pag-reset-bulk-cut");
  const alim = sezione("pag-alimentazione");
  assert.equal(reset.includes("data-nutrizione"), false, "il dopo mangiato e' ancora in Reset/Cut");
  assert.match(alim, /data-nutrizione/);
  assert.match(alim, /data-nut-val="fame"/);
  assert.match(pagina, /data-vista="alimentazione"/, "manca la voce di menu");
  assert.match(pagina, /"pag-alimentazione":"Alimentazione"/, "manca l'etichetta della vista");
  assert.match(pagina, /"alimentazione":\["Alimentazione"/, "manca il testo della Diva per la pagina");
});

test("343.6 guida chiusa in un <details> e senza la nota lunga", () => {
  const tab = sezione("pag-reset-bulk-cut");
  assert.match(tab, /<details data-guida-fasi>/);
  const dom = new JSDOM('<div id="rb-guida"></div>');
  const doc = dom.window.document;
  renderGuidaFasi(doc, doc.querySelector("#rb-guida"), { tdee: 2000 });
  assert.equal(doc.querySelectorAll(".gf-nota").length, 0, "la nota lunga e' ancora li'");
  assert.ok(doc.querySelectorAll("tr[data-guida-fase]").length >= 3);
});

test("343.7 la riga di stato sta nel calcolatore, non sotto la fase del telefono", () => {
  const tab = sezione("pag-reset-bulk-cut");
  const iStato = tab.indexOf("data-reset-stato");
  const iCard = tab.indexOf('<div class="p7-two">');
  const iFineCard = tab.indexOf("</div>\n  </div>", iCard);
  assert.ok(iStato > iCard && iStato < iFineCard, "lo stato e' fuori dal riquadro del calcolatore");
  assert.equal(/scriviStato[\s\S]{0,400}data-fase-alim-pc/.test(modulo), false, "il ripiego dello stato guarda ancora la fase del telefono");
});
