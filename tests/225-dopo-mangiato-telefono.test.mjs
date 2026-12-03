/* Guardia 225 (passo 88, commit 1) — il «dopo mangiato» vive in Alimentazione.
 *
 * La schermata separata «Dopo mangiato» non c'è più: le sei voci e la nota
 * libera sono una card dentro Alimentazione, e il tasto salva davvero in
 * `dettagli.nutrizione` del giorno (stesso documento `checkins/{oggi}`, merge).
 * La frase «arrivano sul PC» si scrive solo dopo un salvataggio riuscito.
 *
 *   225.1 la card è in Alimentazione, con le sei voci e la nota
 *   225.2 la schermata «dopomangiato» e il tasto finto non ci sono più
 *   225.3 leggiNutrizione legge i voti e la nota, e non inventa un vuoto
 *   225.4 salva("nutrizione") scrive dettagli.nutrizione e parla del PC solo
 *         quando la scrittura è andata
 */
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM, VirtualConsole } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { leggiNutrizione, leggiComando, salva } from "../mobile/checkin-dettagli.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(radice, "mobile", "index.html"), "utf8");
const codice = readFileSync(join(radice, "mobile", "telefono.js"), "utf8");
const OGGI = new Date(2026, 11, 3, 9, 5);

function pagina() {
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "http://localhost/mobile/index.html",
    virtualConsole: new VirtualConsole(), pretendToBeVisual: true });
  dom.window.eval(codice);
  return dom;
}
const testo = (dom) => dom.window.document.getElementById("telefono").textContent.replace(/\s+/g, " ");

test("225.1 in Alimentazione c'è la card «Come ti senti dopo mangiato» con sei voci e la nota", () => {
  const dom = pagina();
  const d = dom.window.document;
  dom.window.BD_TELEFONO.vai("alimentazione", false);
  const card = d.querySelector("[data-dopo-mangiato]");
  assert.ok(card, "manca la card del dopo mangiato in Alimentazione");
  assert.match(card.textContent, /Come ti senti dopo mangiato/);
  const voci = Array.from(card.querySelectorAll("[data-qm]")).map((g) => g.dataset.qm);
  assert.deepEqual(voci, ["fame", "voglie", "pensiero_cibo", "gonfiore", "pesantezza", "difficolta_pasti"]);
  voci.forEach((k) => assert.equal(card.querySelectorAll('[data-qm="' + k + '"] button').length, 10, "la voce " + k + " non ha dieci tacche"));
  assert.ok(card.querySelector("#qmNota"), "manca la nota libera");
  assert.ok(card.querySelector('[data-dettagli="nutrizione"]'), "manca il tasto che salva davvero");
  assert.ok(card.querySelector('[data-dettagli-stato="nutrizione"]'), "manca la riga dell'esito");
});

test("225.2 la schermata separata e il tasto finto non ci sono più", () => {
  const dom = pagina();
  const api = dom.window.BD_TELEFONO;
  assert.equal(api.schermate.includes("dopomangiato"), false, "«dopomangiato» è ancora una schermata");
  assert.doesNotMatch(codice, /const dopomangiato = \(\)/, "la vecchia schermata è ancora nel modulo");
  api.vai("dopomangiato", false);
  assert.equal(api.vista(), "casa", "un id tolto non deve aprire una schermata vuota");
  assert.equal(dom.window.document.querySelector('[data-salva="risposte di oggi"]'), null, "il tasto finto è rimasto");
  assert.doesNotMatch(testo(dom), /arrivano sul PC e compaiono/, "la promessa statica è rimasta");
});

test("225.3 leggiNutrizione legge voti e nota, e senza niente non inventa", () => {
  const doc = new JSDOM(
    '<div class="sig fless" data-qm="fame" data-scelta>' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => '<button type="button">' + n + "</button>").join("") + "</div>" +
    '<div class="sig fless" data-qm="gonfiore" data-scelta>' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => '<button type="button">' + n + "</button>").join("") + "</div>" +
    '<textarea id="qmNota">dopo pranzo</textarea>').window.document;
  doc.querySelector('[data-qm="fame"] button:nth-child(7)').classList.add("on");
  doc.querySelector('[data-qm="gonfiore"] button:nth-child(2)').classList.add("on");
  const letto = leggiNutrizione(doc, OGGI);
  assert.equal(letto.errore, undefined);
  assert.equal(letto.giorno, "2026-12-03", "il giorno è quello locale di oggi");
  assert.deepEqual(letto.dettagli, { nutrizione: { data: "2026-12-03", fame: 7, gonfiore: 2, nota: "dopo pranzo" } });
  assert.equal(leggiComando("nutrizione", doc, OGGI).dettagli.nutrizione.fame, 7);
  const vuoto = new JSDOM('<div data-qm="fame"><button class="x"></button></div>').window.document;
  assert.match(leggiNutrizione(vuoto, OGGI).errore, /Niente da salvare/);
});

test("225.4 salva(\"nutrizione\") scrive dettagli.nutrizione e il PC lo dice solo a scrittura fatta", async () => {
  const doc = new JSDOM(
    '<div data-qm="fame" data-scelta><button type="button">3</button></div>' +
    '<textarea id="qmNota">ok</textarea>' +
    '<div data-dettagli-stato="nutrizione"></div>').window.document;
  doc.querySelector('[data-qm="fame"] button').classList.add("on");
  const scritture = [];
  const esito = await salva("nutrizione", {
    documento: doc,
    adesso: () => OGGI,
    finestra: {
      BD_SYNC: {
        collega: () => Promise.resolve({ db: {}, uid: "ab12cd34ef56" }),
        salvaDettagli: (o) => { scritture.push(o); return Promise.resolve({ campi: ["dettagli.nutrizione"] }); }
      }
    }
  });
  assert.equal(esito.ok, true);
  assert.equal(scritture.length, 1);
  assert.equal(scritture[0].giorno, "2026-12-03");
  assert.deepEqual(scritture[0].dettagli.nutrizione, { data: "2026-12-03", fame: 3, nota: "ok" });
  assert.equal(doc.querySelector('[data-dettagli-stato="nutrizione"]').textContent, "✓ salvato · 09:05 · arriva al PC");

  const rotto = new JSDOM('<div data-qm="fame" data-scelta><button type="button">3</button></div>' +
    '<div data-dettagli-stato="nutrizione"></div>').window.document;
  rotto.querySelector('[data-qm="fame"] button').classList.add("on");
  const ko = await salva("nutrizione", {
    documento: rotto,
    adesso: () => OGGI,
    finestra: {
      BD_SYNC: { collega: () => Promise.resolve({ db: {}, uid: "ab12cd34ef56" }),
        salvaDettagli: () => Promise.reject(new Error("cloud spento")) }
    }
  });
  assert.equal(ko.ok, false);
  assert.doesNotMatch(rotto.querySelector('[data-dettagli-stato="nutrizione"]').textContent, /arriva al PC/, "la promessa del PC resta solo quando il salvataggio è andato");
});
