/* tests/309 — passo 121 (22/12/2026)
 *
 * Integratori: il titolo «INTEGRATORI» con il sottotitolo della foto 08, il
 * periodo in una pillola con il calendario, l'icona del prodotto e la nota
 * «Consistenza è la chiave.» con sotto, in piccolo, da dove vengono le caselle.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { renderIntegratori } from "../comune/vista-integratori.js";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const doc = () => new JSDOM("<!doctype html><body><div id=c></div></body>").window.document;

const ELENCO = [
  { nome: "Creatina", dose: "5 g", orario: "Dopo colazione", periodo: "", scorta: "", note: "micronizzata" }
];
const SPUNTE = [
  { data: "2026-12-14", voci: [{ nome: "Creatina", preso: true }] },
  { data: "2026-12-15", voci: [{ nome: "Creatina", preso: true }] }
];

test("309.1 titolo e sottotitolo della foto 08", () => {
  const d = doc();
  const box = d.getElementById("c");
  renderIntegratori(d, box, { elenco: ELENCO, spunte: SPUNTE });
  assert.equal(box.querySelector("h2").textContent.trim(), "Integratori");
  assert.match(box.querySelector(".v-testo").textContent, /Piano giornaliero dei tuoi integratori per supportare la performance e il recupero\./);
  assert.doesNotMatch(box.textContent, /Cosa prendi/);
});

test("309.2 il periodo è una pillola con il calendario", () => {
  const d = doc();
  const box = d.getElementById("c");
  renderIntegratori(d, box, { elenco: ELENCO, spunte: SPUNTE });
  const pill = box.querySelector("[data-periodo-integratori]");
  assert.ok(pill, "manca il periodo");
  assert.equal(pill.querySelectorAll("svg").length, 1, "manca il calendario");
  assert.match(pill.textContent, /14\/12 – 15\/12/);
});

test("309.3 ogni prodotto ha la sua icona e la nota è quella della foto", () => {
  const d = doc();
  const box = d.getElementById("c");
  renderIntegratori(d, box, { elenco: ELENCO, spunte: SPUNTE });
  assert.equal(box.querySelectorAll(".in-tab tbody tr .in-ico svg").length, 1);
  const nota = box.querySelector(".mk-nota").textContent;
  assert.match(nota, /Consistenza è la chiave\./);
  assert.match(nota, /Segui il piano con costanza per ottenere i massimi benefici dai tuoi integratori\./);
  assert.match(nota, /Ogni casella è un giorno con una spunta salvata dal telefono/);
  assert.match(nota, /Alimentazione › Integratori/);
  assert.doesNotMatch(nota, /La costanza è la chiave/);
});

test("309.4 lo stile del passo usa i token, niente colori a mano", () => {
  const i = pagina.indexOf("passo 121 · Integratori");
  assert.ok(i > 0);
  const blocco = pagina.slice(i, pagina.indexOf("passo 119 · Monitor annuale", i));
  const hex = blocco.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  assert.deepEqual(hex, []);
  assert.match(blocco, /var\(--pink\)/);
});
