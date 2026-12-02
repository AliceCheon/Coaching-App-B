/* tests/223-tasto-copia-non-naviga.test.mjs — passo 86.
 *
 * Premendo ⧉ la pagina tornava alla schermata prima e il workout sembrava
 * cancellato: il tocco globale vedeva il `data-esercizio` del blocco serie
 * (che è la scheda, non un comando) e navigava. Il tasto copia è un comando
 * della Live: non deve mai navigare.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const sorgente = readFileSync(join(radice, "mobile", "telefono.js"), "utf8");

test("223.01 la guardia della Live esce anche sul tasto copia", () => {
  const guardia = sorgente.match(/if \(t\.closest\("\[data-live-scheda\]"\)[^;]*;/);
  assert.ok(guardia, "la guardia esiste");
  const testo = guardia[0];
  assert.match(testo, /\[data-ls\]/, "i campi serie restano protetti");
  assert.match(testo, /\.sr/, "tutta la riga serie è protetta");
  assert.match(testo, /data-copia/, "il tasto copia è protetto");
});

test("223.02 il blocco serie porta data-esercizio: per questo serviva la guardia", () => {
  const html = readFileSync(join(radice, "mobile", "live-scheda.js"), "utf8");
  assert.match(html, /data-blocco="serie"/);
  assert.match(sorgente, /t\.closest\("\[data-esercizio\]"\)/, "il tocco globale guarda data-esercizio");
});

test("223.03 il tasto copia è dentro la Live, quindi la guardia lo copre", () => {
  const html = readFileSync(join(radice, "mobile", "live-scheda.js"), "utf8");
  assert.match(html, /data-live-scheda/);
  assert.match(html, /class="cps" data-copia/);
});
