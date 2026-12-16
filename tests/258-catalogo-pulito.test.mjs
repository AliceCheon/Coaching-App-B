/* 258 — Catalogo esercizi pulito (16/12/2026).
 * Prima: 551 voci, 234 con attrezzo «Non indicato», refusi nei nomi.
 * Dopo: 543 voci (8 doppioni uniti), 130 senza attrezzo, refusi corretti
 * con i nomi vecchi come alias. Nessun attrezzo inventato: si deduce solo
 * quando il nome lo dichiara. */
import test from "node:test";
import assert from "node:assert/strict";
import { CATALOGO_ESERCIZI_B, conteggioCatalogoB } from "../comune/catalogo-esercizi-b.js";
import { attrezzoDaNome, SENZA_ATTREZZO } from "../comune/database-esercizi.js";
import { normalizzaNome, risolviEsercizio, ALIAS_NOMI } from "../comune/riconoscimento-esercizio.js";

test("258.1 conteggio e nessun duplicato esatto", () => {
  assert.equal(conteggioCatalogoB(), 543);
  const visti = new Set();
  for (const v of CATALOGO_ESERCIZI_B) {
    const k = normalizzaNome(v.n);
    assert.ok(!visti.has(k), "duplicato: " + v.n);
    visti.add(k);
  }
});

test("258.2 senza attrezzo scesi da 234 a 130, senza inventare", () => {
  const senza = CATALOGO_ESERCIZI_B.filter((v) => attrezzoDaNome(v.n) === SENZA_ATTREZZO);
  assert.equal(senza.length, 130);
  /* Ambigui restano Non indicato. */
  assert.equal(attrezzoDaNome("Squat"), SENZA_ATTREZZO);
  assert.equal(attrezzoDaNome("Alzate laterali"), SENZA_ATTREZZO);
  assert.equal(attrezzoDaNome("Hip Thrust"), SENZA_ATTREZZO);
});

test("258.3 attrezzo dichiarato dal nome viene riconosciuto", () => {
  assert.equal(attrezzoDaNome("Seated cable row"), "Cavi");
  assert.equal(attrezzoDaNome("Lat pulldown presa larga"), "Cavi");
  assert.equal(attrezzoDaNome("Leg Extension"), "Macchina");
  assert.equal(attrezzoDaNome("Low row presa neutra"), "Macchina");
  assert.equal(attrezzoDaNome("Crunch classici"), "Peso corporeo");
  assert.equal(attrezzoDaNome("Pull-up"), "Peso corporeo");
  assert.equal(attrezzoDaNome("Alzate frontali con disco"), "Disco");
  assert.equal(attrezzoDaNome("Curls trx"), "TRX");
  assert.equal(attrezzoDaNome("Leg curl fitball"), "Fitball");
  /* L'impugnato vince sulla macchina, come prima. */
  assert.equal(attrezzoDaNome("Clam shell con disco"), "Disco");
});

test("258.4 refusi corretti e nomi vecchi alias risolvibili", () => {
  const nomi = new Set(CATALOGO_ESERCIZI_B.map((v) => v.n));
  for (const giusto of ["Affondi frontali manubri", "Burpees", "Curls bilanciere Z",
    "Curls panca Scott", "Hip thrust mono", "Kroc row", "Leg curl fitball", "Pec deck"]) {
    assert.ok(nomi.has(giusto), "manca " + giusto);
  }
  for (const vecchio of ["Affondi forntali manubri", "Burbees", "Jefferson Culs",
    "Pendaly Row", "Tapins Roulant", "Squat al multypower",
    "Squat jump", "Low row presa neutra singolo",
    "Stacco rumeno su step al multipower", "Stacco sumo su step al multipower"]) {
    assert.ok(ALIAS_NOMI[vecchio], "alias mancante " + vecchio);
    const r = risolviEsercizio(vecchio);
    assert.ok(r.chiave, "non risolve " + vecchio);
    assert.ok(nomi.has(r.chiave), "alias verso voce assente " + vecchio);
  }
});

test("258.5 ogni alias punta a una voce di catalogo esistente", () => {
  const nomi = new Set(CATALOGO_ESERCIZI_B.map((v) => v.n));
  for (const [alias, canonico] of Object.entries(ALIAS_NOMI)) {
    assert.ok(nomi.has(canonico), alias + " -> " + canonico + " assente");
  }
});
