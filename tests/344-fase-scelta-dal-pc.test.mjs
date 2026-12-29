/* tests/344 — v2.99 (Alice, 29/12/2026): «mancano refeed e mini cut, vanno
 * aggiunte» + «preferisco la prima»: la fase si sceglie dal PC e arriva sul
 * telefono, dove si legge e non si tocca.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { FASI_RESET } from "../comune/checkin-telefono.js";
import { FASI_ALIMENTAZIONE, validaFaseAlimentazione } from "../comune/fase-alimentazione.js";
import { NOMI_FASE, salvaResetBulkCutCloud, testoResetSalvato } from "../desktop/reset-bulk-cut-pc.js";
import { validaResetBulkCut } from "../comune/checkin-telefono.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const leggi = (rel) => readFileSync(join(radice, rel), "utf8");
const pagina = leggi("desktop/index.html");
const telefono = leggi("mobile/telefono.js");

test("344.1 cinque fasi anche sul PC: refeed e mini cut ci sono", () => {
  assert.deepEqual([...FASI_RESET].sort(), ["bulk", "cut", "mant", "mini-cut", "refeed"].sort());
  assert.deepEqual(Object.keys(NOMI_FASE).sort(), [...FASI_RESET].sort());
  const i = pagina.indexOf("var FASI_PC = [");
  const blocco = pagina.slice(i, pagina.indexOf("];", i));
  for (const k of ["'cut'", "'mant'", "'bulk'", "'refeed'", "'mini-cut'"]) assert.ok(blocco.includes(k), "manca " + k);
  assert.match(blocco, /k:'refeed',\s+n:'Refeed', d:'ricarica · 0% sul TDEE', quota:1/);
  assert.match(blocco, /k:'mini-cut', n:'Mini cut', d:'−25% sul TDEE', quota:0\.75/);
  assert.match(pagina, /Fase &middot; la scegli qui, arriva al telefono/);
});

test("344.2 il PC scrive la fase dove il telefono la legge (dettagli.faseAlimentazione)", async () => {
  const scritti = {};
  const db = { collection: () => ({ doc: () => ({ collection: () => ({ doc: () => ({
    set: async (v) => { Object.assign(scritti, v); },
    get: async () => ({ exists: true, data: () => scritti })
  }) }) }) }) };
  const stato = validaResetBulkCut({ attivita: 1.55, faseCalcolatore: "mini-cut", bmr: 1500, tdee: 2325, targetKcal: 1744, data: "2026-12-29" });
  const esito = await salvaResetBulkCutCloud({ db, uid: "uid1", stato });
  assert.equal(esito.ok, true);
  const f = scritti["dettagli.faseAlimentazione"];
  assert.ok(f, "manca dettagli.faseAlimentazione nel documento del giorno");
  assert.equal(f.k, "mini-cut");
  assert.equal(f.nome, "Mini cut");
  assert.equal(f.data, "2026-12-29");
  assert.match(f.fonte, /^PC/);
  const valida = validaFaseAlimentazione(f);
  assert.equal(valida.k, "mini-cut");
  for (const k of FASI_ALIMENTAZIONE.map((x) => x.k)) {
    const s2 = validaResetBulkCut({ attivita: 1.55, faseCalcolatore: k });
    assert.equal(s2.faseCalcolatore, k, "la fase " + k + " non passa la validazione");
  }
});

test("344.3 il testo di conferma dice che la fase va al telefono", () => {
  const stato = validaResetBulkCut({ attivita: 1.2, faseCalcolatore: "refeed", data: "2026-12-29" });
  const testo = testoResetSalvato(stato);
  assert.match(testo, /arriva al telefono/);
  assert.match(testo, /Refeed/);
  assert.match(testo, /non le impone/);
});

test("344.4 telefono: la fase non si tocca piu', si legge soltanto", () => {
  assert.match(telefono, /data-fase-telefono/);
  assert.equal(telefono.includes("data-fase-alim"), false, "restano i tasti fase sul telefono");
  assert.equal(telefono.includes('data-dettagli="fase-alimentazione"'), false, "resta il tasto Salva la fase");
  assert.match(telefono, /La fase si sceglie dal PC/);
  const pc = leggi("desktop/checkin-telefono-pc.js");
  assert.match(pc, /Fase scelta dal PC: /);
});
