/* tests/253-fase3-rifiniture.test.mjs — Fase 3: testi coerenti con la realtà.
 *
 * L'app non è più «sola lettura»: ingresso e README non devono dirlo.
 * Impostazioni parla in parole semplici (niente zona B / localStorage /
 * uid anonimo nei testi visibili), le notifiche telefono non si dichiarano
 * attive, e le pagine lasciano spazio in fondo per Diva Bot.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const leggi = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("253.01 ingresso: niente «sola lettura», dice PC schede e telefono palestra", () => {
  const html = leggi("index.html");
  assert.doesNotMatch(html, /sola lettura/i);
  assert.match(html, /sul telefono registri in palestra/i);
  assert.match(html, /account Google/);
});

test("253.02 impostazioni: parole semplici, niente gergo nei testi visibili", () => {
  const html = leggi("desktop/index.html");
  const inizio = html.indexOf("<h2 class=\"pg-tit\">Impostazioni</h2>");
  const fine = html.indexOf("id=\"pag-study-time\"");
  assert.ok(inizio > 0 && fine > inizio, "sezione Impostazioni non trovata");
  const sezione = html.slice(inizio, fine);
  assert.doesNotMatch(sezione, /zona B|localStorage|uid anonimo|prescrizioniTelefono/);
  assert.match(sezione, /Cosa manca ancora/);
  assert.match(sezione, /Vecchie modifiche locali/);
  assert.match(sezione, /pliche/);
  assert.doesNotMatch(sezione, /le pliche non ancora/);
});

test("253.03 Diva Bot: spazio in fondo alle pagine", () => {
  const html = leggi("desktop/index.html");
  assert.match(html, /fase3-diva-spazio/);
  assert.match(html, /\.voce-pag\{padding-bottom:150px\}/);
});

test("253.04 caricamenti onesti: niente «Calcolo in corso» fisso", () => {
  const html = leggi("desktop/index.html");
  assert.doesNotMatch(html, /Calcolo in corso…/);
  assert.match(html, /In attesa dei dati della scheda…/);
});

test("253.05 telefono: promemoria veri ma dichiarati onesti (v2.05)", () => {
  const js = leggi("mobile/telefono.js");
  assert.doesNotMatch(js, /Notifiche<\/b><span class="pill ok">Attive/);
  assert.match(js, /Promemoria della Diva/);
  assert.doesNotMatch(js, /Non ancora attive/);
});

test("253.06 README: stato reale, niente promesse assenti", () => {
  const md = leggi("README.md");
  assert.doesNotMatch(md, /dashboard di sola lettura/i);
  assert.match(md, /codice di abbinamento/);
  assert.match(md, /Cosa manca ancora/);
});
