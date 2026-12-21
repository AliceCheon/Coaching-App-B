/* tests/297 — la raccolta degli scheletri non deve dire «non si legge: entra
 * con Google» quando i dati ci sono, e quando è vuota deve dire davvero cosa
 * manca (Alice, 21/12/2026).
 *
 *  297.1  la lettura parte prima dell'accesso: l'avviso è neutro, non manda
 *         a Google; quando i dati arrivano la lista compare e l'avviso sparisce
 *  297.2  raccolta vuota: «Nessuno scheletro salvato…», senza errori di accesso
 *  297.3  senza leggi() la pagina dice cosa manca davvero, non «entra con Google»
 *  297.4  il rifiuto di permesso del database resta spiegato come prima
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";
import { montaPaginaScheletri } from "../comune/vista-scheletri-pagina.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const attesa = (n) => new Promise((r) => setTimeout(r, n || 30));
const COSTRUTTORE = () => ({ schede: [{ lettera: "A", gruppo: "Push", righe: [{ nome: "Panca", serie: 4, k: "Petto" }] }] });

function paginaFinta(servizi) {
  const dom = new JSDOM(pagina, { url: "https://alicecheon.github.io/Coaching-App-B/desktop/" });
  const doc = dom.window.document;
  const p = montaPaginaScheletri(doc, Object.assign({ costruttore: COSTRUTTORE }, servizi || {}));
  return { doc, p };
}

function erroreInAttesa() {
  const e = new Error("la lettura della raccolta non è ancora pronta");
  e.inAttesa = true;
  return e;
}

const SCHELETRO = {
  id: "sk-1",
  dati: {
    tipo: "scheletro", nome: "Push Pull", creatoIl: "2026-12-20T10:00:00.000Z",
    schede: [{ lettera: "A", gruppo: "Push", esercizi: [{ nome: "Panca", serie: 4 }] }],
    esercizi: [{ nome: "Panca", serie: 4 }]
  }
};

test("297.1 prima dell'accesso l'avviso è neutro; poi i dati arrivano e l'avviso sparisce", async () => {
  let stato = "attesa";
  let letta = [];
  const { doc, p } = paginaFinta({
    leggi: () => (stato === "attesa" ? Promise.reject(erroreInAttesa()) : Promise.resolve(letta))
  });
  await attesa();
  const riga = doc.getElementById("sk-esito-raccolta");
  assert.doesNotMatch(riga.textContent, /entra con Google/i, "non deve mandare a un accesso: " + riga.textContent);
  assert.doesNotMatch(riga.textContent, /La raccolta non si legge/i, "non è un guasto: è solo in attesa: " + riga.textContent);
  assert.match(riga.textContent, /sta arrivando|non sono ancora pronti/i);

  stato = "pronta";
  letta = [SCHELETRO];
  await p.ricarica();
  await attesa();
  assert.equal(doc.querySelectorAll("#sk-raccolta .skp-riga").length, 1, "lo scheletro vero deve comparire");
  assert.match(doc.getElementById("sk-raccolta").textContent, /Push Pull/);
  assert.equal(riga.textContent, "", "l'avviso di attesa deve sparire quando i dati arrivano: " + riga.textContent);
  assert.equal(/entra con Google|non si legge/i.test(doc.getElementById("sk-raccolta").textContent), false);
});

test("297.2 raccolta vuota: dice che non ce n'è, e non tira in mezzo l'accesso", async () => {
  let stato = "attesa";
  const { doc, p } = paginaFinta({
    leggi: () => (stato === "attesa" ? Promise.reject(erroreInAttesa()) : Promise.resolve([]))
  });
  await attesa();
  stato = "pronta";
  await p.ricarica();
  await attesa();
  const testo = doc.getElementById("sk-raccolta").textContent;
  assert.match(testo, /Nessuno scheletro salvato/);
  assert.equal(/entra con Google|non si legge/i.test(testo), false, "testo sbagliato: " + testo);
});

test("297.3 senza lettura collegata dice cosa manca davvero, non «entra con Google»", async () => {
  const { doc } = paginaFinta({});
  await attesa();
  const riga = doc.getElementById("sk-esito-raccolta");
  assert.doesNotMatch(riga.textContent, /entra con Google/i, "testo: " + riga.textContent);
  assert.match(riga.textContent, /non è ancora stata letta|mancano i dati/i);
  const app = readFileSync(join(radice, "desktop", "app-v31.js"), "utf8");
  assert.equal(/entra con Google per vedere la raccolta/i.test(app), false);
  assert.equal(/Non sei ancora collegata: entra con Google e la raccolta si legge/i.test(app), false);
  const vista = readFileSync(join(radice, "comune", "vista-scheletri-pagina.js"), "utf8");
  assert.equal(/entra con Google e riprova/i.test(vista), false);
});

test("297.4 il rifiuto di permesso del database resta spiegato e mostrato", async () => {
  let stato = "errore";
  const { doc, p } = paginaFinta({
    leggi: () => (stato === "errore" ? Promise.reject(new Error("Missing or insufficient permissions")) : Promise.resolve([SCHELETRO]))
  });
  await attesa();
  const riga = doc.getElementById("sk-esito-raccolta");
  assert.match(riga.textContent, /Le regole del database non permettono/);
  assert.equal(/Missing or insufficient/.test(riga.textContent), false);
  /* quando il permesso c'è i dati tornano e la vecchia scritta non resta */
  stato = "ok";
  await p.ricarica();
  await attesa();
  assert.equal(riga.textContent, "");
  assert.ok(doc.querySelectorAll("#sk-raccolta .skp-riga").length === 1);
});
