/* tests/257 — card Salute/Garmin onesta e inserimento guidato vero.
 * Caso Alice 2026-12-16: card «Sincronizza con Salute» mockup, toast
 * «nella copia del mockup resta qui». La pagina web non può leggere
 * Health Connect: si copiano a mano i numeri dell'orologio e si salvano
 * nei dettagli del giorno che il PC già legge. */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { leggiSalute, leggiComando } from "../mobile/checkin-dettagli.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const leggi = (p) => readFileSync(join(radice, p), "utf8");

function docFinto(campi) {
  return {
    querySelector: (sel) => (sel in campi ? { value: campi[sel] } : null),
    querySelectorAll: () => []
  };
}

test("257.1 i numeri dell'orologio diventano dettagli del giorno", () => {
  const doc = docFinto({
    "#saluteData": "2026-12-17", "#salutePassi": "8.500",
    "#saluteSonnoOre": "7,5", "#saluteBattito": "58", "#salutePeso": "63,5"
  });
  const letto = leggiSalute(doc, new Date("2026-12-17T08:00:00"));
  assert.equal(letto.giorno, "2026-12-17");
  assert.equal(letto.dettagli.passi, 8500);
  assert.equal(letto.dettagli.oreSonno, 7.5);
  assert.equal(letto.dettagli.battitoRiposo, 58);
  assert.deepEqual(letto.dettagli.peso, { data: "2026-12-17", kg: 63.5, nota: "da orologio/salute" });
  assert.equal(letto.dettagli.salute.fonte, "orologio, inserito a mano");
});

test("257.2 campo vuoto non inventa, numero illeggibile si spiega", () => {
  const soloPassi = leggiSalute(docFinto({ "#salutePassi": "9000" }), new Date("2026-12-17T08:00:00"));
  assert.equal(soloPassi.dettagli.passi, 9000);
  assert.equal("oreSonno" in soloPassi.dettagli, false);
  assert.match(leggiSalute(docFinto({})).errore, /Niente da salvare/);
  assert.match(leggiSalute(docFinto({ "#saluteBattito": "abc" })).errore, /battito/);
  assert.match(leggiSalute(docFinto({ "#saluteSonnoOre": "30" })).errore, /sonno/);
});

test("257.3 il comando salute passa dalla stessa strada degli altri dettagli", () => {
  const letto = leggiComando("salute", docFinto({ "#salutePassi": "100" }), new Date("2026-12-17T08:00:00"));
  assert.equal(letto.dettagli.passi, 100);
});

test("257.4 niente più mockup nella card, stato onesto in pagina", () => {
  const tel = leggi("mobile/telefono.js");
  assert.equal(tel.includes("nella copia del mockup resta qui"), false);
  assert.equal(tel.includes("7 / 8 voci attive"), false);
  assert.match(tel, /Salute e Garmin/);
  assert.match(tel, /non può leggere Health Connect da sola/);
  assert.match(tel, /data-dettagli="salute"/);
  assert.match(tel, /data-dettagli-stato="salute"/);
});
