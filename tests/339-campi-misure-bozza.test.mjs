/* tests/339 — v2.93 (Alice, 29/12/2026)
 * «Dalle circonferenze presenti nell'app togli collo, polso, glutei, coscia
 * cm. Aggiungi polpaccio dx e sx.»
 * «Stavano scritte le circonferenze ma non ho fatto in tempo a fare salva che
 * si sono tolte (penso sia un altro micro riavvio).»
 * Qui si tiene fermo: la lista campi nuova su telefono/CSV/Fitdays/PC e la
 * bozza che rimette i valori quando la schermata si ridisegna.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { MISURE } from "../mobile/storico-misure.js";
import { CIRCONFERENZE } from "../mobile/import-storico.js";
import { leggiFitdays, NOMI } from "../comune/fitdays-immagine.js";
import { CHIAVI_CIRC } from "../desktop/misure-telefono-pc.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const leggi = (rel) => readFileSync(join(radice, rel), "utf8");

test("339.1 lista campi: via collo, polso, glutei, coscia; dentro polpaccio DX e SX", () => {
  const chiavi = MISURE.map((r) => r[0]);
  ["collo", "polso", "glutei", "coscia"].forEach((k) => assert.equal(chiavi.includes(k), false, "resta ancora: " + k));
  ["spalle", "torace", "braccio_rilassato", "braccio_contratto", "avambraccio", "vita", "fianchi",
    "radice_coscia_dx", "radice_coscia_sx", "caviglia", "polpaccio", "polpaccio_dx", "polpaccio_sx"]
    .forEach((k) => assert.equal(chiavi.includes(k), true, "manca: " + k));
  assert.equal(chiavi.length, 13);
  const et = MISURE.map((r) => r[1]);
  assert.ok(et.includes("Polpaccio DX") && et.includes("Polpaccio SX"));
});

test("339.2 la card del telefono non mostra piu' i quattro campi, mostra DX e SX", () => {
  const t = leggi("mobile/telefono.js");
  const card = t.slice(t.indexOf('const circonferenze = () =>'), t.indexOf("const pliche = () =>"));
  ["collo", "polso", "glutei", "\"coscia\""].forEach((k) => assert.equal(card.includes('["' + k.replace(/"/g, "") + '",'), false, "campo ancora in pagina: " + k));
  assert.match(card, /\["polpaccio_dx", "🦵 Polpaccio DX"\]/);
  assert.match(card, /\["polpaccio_sx", "🦵 Polpaccio SX"\]/);
  assert.match(card, /\["polpaccio", "🦵 Polpaccio"\]/);
});

test("339.3 CSV storico e PC conoscono le chiavi nuove", () => {
  const chiaviCsv = CIRCONFERENZE.map((r) => r[0]);
  ["collo", "polso", "glutei", "coscia"].forEach((k) => assert.equal(chiaviCsv.includes(k), false, "ancora nel CSV: " + k));
  assert.ok(chiaviCsv.includes("polpaccio_dx") && chiaviCsv.includes("polpaccio_sx"));
  assert.ok(CHIAVI_CIRC.includes("polpaccio_dx") && CHIAVI_CIRC.includes("polpaccio_sx"));
});

test("339.4 Fitdays riempie Polpaccio DX e SX, e la coscia non finisce piu' nei campi", () => {
  assert.equal(NOMI.polpaccio_dx, "Polpaccio DX");
  assert.equal(NOMI.polpaccio_sx, "Polpaccio SX");
  const e = leggiFitdays("Alice 24/12/2026 15:24\nL Polpaccio 36.6 cm\nR Polpaccio 37.3 cm\nL Coscia 56.9 cm\nR Coscia 60.3 cm");
  assert.equal(e.ok, true, e.motivo);
  assert.equal(e.misure.polpaccio, 36.95);
  assert.equal(e.misure.polpaccio_sx, 36.6);
  assert.equal(e.misure.polpaccio_dx, 37.3);
  assert.equal("coscia" in e.misure, false);
});

test("339.5 bozza: la schermata ridisegnata rimette i campi, si cancella solo dopo il salva", () => {
  const t = leggi("mobile/telefono.js");
  assert.match(t, /const CHIAVE_BOZZE_MISURE = "bd-b\.v1\.bozzeMisure"/);
  assert.match(t, /function ricordaBozzeMisure\(\)/);
  assert.match(t, /function rimettiBozzeMisure\(\)/);
  assert.match(t, /function cancellaBozzaMisure\(tipo\)/);
  /* in vai(): si ricorda PRIMA di sostituire la schermata, si rimette DOPO */
  const iRicorda = t.indexOf("  ricordaBozzeMisure();\n  const schermo = document.getElementById(\"schermo\");");
  const iInHtml = t.indexOf("  schermo.innerHTML = s.html();");
  const iDate = t.indexOf("  riempiDate();\n  /* v2.93 — e subito dopo il ridisegno, la bozza torna nei campi. */\n  rimettiBozzeMisure();");
  assert.ok(iRicorda > 0 && iInHtml > iRicorda, "la bozza va letta prima del ridisegno");
  assert.ok(iDate > iInHtml, "la bozza va rimessa dopo il ridisegno");
  assert.match(t, /document\.addEventListener\("input", \(e\) => \{/);
  assert.match(t, /cancellaBozzaMisure\("circonferenze"\)/);
  assert.match(t, /cancellaBozzaMisure\("pliche"\)/);
  assert.match(t, /ricordaBozzeMisure\(\);\n      toast\("📷 Circonferenze lette/);
});
