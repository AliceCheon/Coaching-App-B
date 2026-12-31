/* tests/242-due-tab-foto.test.mjs — passo 112 (21/12/2026)
 *
 * Due tab con la struttura della foto e i numeri dove ci sono:
 *  - Overview atleta (foto 09): la striscia Peso · BMR · TDEE · Target. I
 *    numeri sono quelli del calcolatore di Reset / Bulk / Cut: una cifra sola,
 *    non un secondo conto. Se il profilo non è confermato la striscia dice
 *    perché è vuota, non resta un trattino muto.
 *  - Reset / Bulk / Cut (foto 05): la linea del tempo delle tre fasi e la
 *    tabella Regime · Periodo · Kcal target · Peso obiettivo · Stato. Le date
 *    delle fasi e il peso obiettivo non sono registrati, e la cella lo dice.
 *
 * Qui si controlla il legame in pagina (la struttura e chi la riempie): il
 * comportamento del calcolatore è già coperto dai test 147 e 148, che ora
 * leggono la struttura al posto del vuoto.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");

/* 242.1 — la striscia della foto 09, con i suoi quattro numeri. */
test("242.1 Overview atleta: la striscia BMR, TDEE, Target (audit 31/12/2026)", () => {
  const i = pagina.indexOf('id="ov-spesa"');
  assert.ok(i > 0, "manca la striscia del fabbisogno");
  const blocco = pagina.slice(i, pagina.indexOf('id="ov-sp-nota"', i));
  ["ov-sp-bmr", "ov-sp-tdee", "ov-sp-target", "ov-sp-fase"].forEach((id) => {
    assert.ok(blocco.includes('id="' + id + '"'), "manca " + id + " nella striscia");
  });
  /* Il peso non sta più nella striscia: ha il suo riquadro in «Oggi». */
  assert.equal(pagina.includes('id="ov-sp-peso"'), false, "il peso è ancora mescolato alle cifre del fabbisogno");
  /* La striscia sta nella pagina Overview, prima del Logbook. */
  const inizio = pagina.indexOf('id="pag-overview-atleta"');
  assert.ok(inizio > 0 && i > inizio, "la striscia non è dentro Overview atleta");
  assert.ok(i < pagina.indexOf('id="pag-logbook"'), "la striscia sta in Overview, prima del Logbook");
});

/* 242.2 — le cifre sono quelle del calcolatore: la striscia legge, non rifà. */
test("242.2 la striscia legge i numeri del calcolatore, non li ricalcola", () => {
  assert.match(pagina, /if\(el\('ov-sp-bmr'\)\) el\('ov-sp-bmr'\)\.textContent = it\(Math\.round\(b\)\)/);
  assert.match(pagina, /if\(el\('ov-sp-tdee'\)\) el\('ov-sp-tdee'\)\.textContent = it\(Math\.round\(t\)\)/);
  assert.match(pagina, /if\(el\('ov-sp-target'\)\) el\('ov-sp-target'\)\.textContent = it\(Math\.round\(target\)\)/);
  /* Un conto solo: nella pagina non c'è una seconda formula di Mifflin. */
  const mifflin = pagina.match(/10\*w \+ 6\.25\*H - 5\*ETA/g) || [];
  assert.equal(mifflin.length, 1, "la formula del BMR compare " + mifflin.length + " volte");
});

/* 242.3 — senza dati la striscia dice perché, e non inventa cifre. */
test("242.3 senza i dati del profilo la striscia dice cosa fare", () => {
  const frase = "Completa altezza, età e sesso in Dati cliente.";
  assert.ok(pagina.includes(frase), "manca la frase che spiega perché la striscia è vuota");
  assert.ok(pagina.includes("if(el('ov-sp-nota')) el('ov-sp-nota').textContent"), "la frase deve arrivare in #ov-sp-nota");
  assert.equal(pagina.includes("Senza quei dati il conto sarebbe inventato"), false, "la frase dell'audit non deve tornare");
  const iOv = pagina.indexOf('id="pag-overview-atleta"');
  const striscia = pagina.slice(iOv, pagina.indexOf('id="pag-logbook"', iOv));
  assert.equal(striscia.includes("BMR, TDEE e target non si mostrano"), false, "la frase vecchia non deve tornare in Overview");
});

/* 242.4 — Reset / Bulk / Cut dopo l'audit 29/12: niente linea del tempo,
 * niente tabella con date e peso obiettivo; calcolatore con la fase a tre
 * tasti, guida chiusa, riga dello stato dentro il calcolatore. */
test("242.4 Reset / Bulk / Cut: niente tabella, fase a tre tasti, guida chiusa", () => {
  const inizio = pagina.indexOf('<section class="voce-pag" id="pag-reset-bulk-cut">');
  const fine = pagina.indexOf("</section>", inizio);
  const tab = pagina.slice(inizio, fine);
  ["date non registrate", "Peso obiettivo", "rb-linea", "rb-tab", "tb-fasi", "tb-formule"].forEach((v) => {
    assert.equal(tab.includes(v), false, "resta «" + v + "» nella tab");
  });
  assert.match(tab, /id="tb-fase"/, "manca la fase a tre tasti");
  assert.match(tab, /<details data-guida-fasi>/, "la guida deve stare in un <details> chiuso");
  assert.equal(tab.includes("<details data-guida-fasi open"), false);
  const iStato = tab.indexOf("data-reset-stato");
  const iAtt = tab.indexOf('id="tb-att"');
  assert.ok(iStato > iAtt && iAtt > 0, "la riga dello stato sta nel riquadro del calcolatore");
  assert.equal(tab.includes("Katch"), false, "Katch-McArdle non c'e' piu'");
});

/* 242.5 — nessun colore nuovo in questi due blocchi. */
test("242.5 i due blocchi nuovi non inventano colori", () => {
  const inizio = pagina.indexOf("passo 112 · Overview atleta");
  assert.ok(inizio > 0, "manca il blocco di stile del passo 112");
  const blocco = pagina.slice(inizio, pagina.indexOf("</style>", inizio));
  const esadecimali = blocco.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  assert.deepEqual(esadecimali, [], "colori scritti a mano: " + esadecimali.join(", "));
  /* e i token che usa sono quelli di sempre */
  assert.match(blocco, /var\(--pink\)/);
  assert.match(blocco, /var\(--linea\)/);
});
