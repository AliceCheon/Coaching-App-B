/* Passo 90 — via HRV e FC, e una riga sola per il check-in del telefono.
 * Le occorrenze dentro i base64 delle immagini non contano: qui si guarda il
 * testo della pagina, non i dati incorporati. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const comune = readFileSync(join(radice, "comune", "checkin-telefono.js"), "utf8");

/* Toglie i pezzi che non sono testo visibile: script inline con base64, data URI. */
const senzaDati = pagina
  .replace(/data:[a-z0-9/+.-]+;base64,[A-Za-z0-9+/=]+/gi, "")
  .replace(/[A-Za-z0-9+/]{120,}={0,2}/g, "");

test("225.1 la pagina non nomina più HRV né la sigla FC", () => {
  assert.equal(/HRV/.test(senzaDati), false, "resta un HRV nel testo della pagina");
  assert.equal(/>FC</.test(senzaDati), false, "resta una card FC nel testo della pagina");
});

test("225.2 le righe tecniche di Salute sono sparite", () => {
  assert.equal(/Prontezza pesata/.test(pagina), false, "resta la frase sulla prontezza pesata");
  assert.equal(/data-sr-account/.test(pagina), false, "resta il nodo dell'account nella pagina");
  assert.equal(/data-sr-ck-frase/.test(pagina), false, "resta il secondo nodo della frase del check-in");
});

test("225.3 il check-in del telefono si dice in una riga sola", () => {
  assert.match(comune, /Check-in del telefono: " \+ quando \+ " · " \+ ck\.registrate \+ " segnali su 5\./);
  assert.equal(/Check-in del telefono letto/.test(comune), false, "resta la seconda frase del check-in");
});

test("225.4 la build dichiarata è quella della pagina", () => {
  const config = readFileSync(join(radice, "app-config-b.js"), "utf8");
  const build = /build: "([^"]+)"/.exec(config)[1];
  assert.ok(pagina.includes("?v=" + build), "le sei ?v= non portano la build dichiarata");
});
