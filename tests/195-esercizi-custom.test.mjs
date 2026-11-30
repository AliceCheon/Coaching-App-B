/* Guardia 195 (30/11/2026) — esercizi custom e categorie cambiate.
 * Alice: «aggiungi "crea esercizio custom" dentro database esercizi e permetti
 * di modificare quelli già esistenti, per esempio di cambiargli di categoria
 * (es. da quadricipiti a glutei), aggiungi una matitina accanto agli esercizi».
 */
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  chiaveEsercizio, leggiEserciziCustom, catalogoConOverride, documentoConEsercizi,
  applicaEserciziAlDom, montaEditorCatalogo, preferenzeCatalogo, pubblicaCatalogo
} from "../comune/esercizi-custom-b.js";
import { creaSelettoreEserciziB } from "../comune/selettore-esercizi-b.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");

test("195.1 le preferenze si leggono e si scrivono senza perdere il resto", () => {
  const prefs = { tipo: "preferenze", nascoste: ["a", "b"], eserciziCustom: [{ nome: "X", distretto: "Glutei" }], categorieEsercizi: { "leg extension": "Glutei" } };
  const lette = leggiEserciziCustom(prefs);
  assert.equal(lette.custom.length, 1);
  assert.equal(lette.categorie["leg extension"], "Glutei");
  const dopo = documentoConEsercizi(prefs, [{ nome: "Y", distretto: "Spalle" }], { "leg extension": "Femorali" });
  assert.deepEqual(dopo.nascoste, ["a", "b"], "le formule nascoste restano");
  assert.equal(dopo.eserciziCustom[0].nome, "Y");
  assert.equal(dopo.categorieEsercizi["leg extension"], "Femorali");
});

test("195.2 una categoria cambiata vale nel catalogo, il resto resta com'è", () => {
  const catalogo = [{ nome: "Leg extension", distretto: "Quadricipiti" }, { nome: "Panca piana", distretto: "Pettorali" }];
  const dopo = catalogoConOverride(catalogo, { categorieEsercizi: { "leg extension": "Glutei" }, eserciziCustom: [{ nome: "Curl cavo", distretto: "Bicipiti" }] });
  assert.equal(dopo[0].nome, "Curl cavo", "i custom stanno in cima");
  assert.equal(dopo[0].custom, true);
  const leg = dopo.find((e) => e.nome === "Leg extension");
  assert.equal(leg.distretto, "Glutei");
  assert.equal(leg.categoriaCambiata, true);
  assert.equal(dopo.find((e) => e.nome === "Panca piana").distretto, "Pettorali");
});

test("195.3 nel DOM: la cella del distretto cambia e la riga custom compare in cima", () => {
  const dom = new JSDOM(pagina);
  const doc = dom.window.document;
  const corpo = doc.querySelector("#db-body");
  assert.ok(corpo && corpo.querySelectorAll("tr.riga").length > 3, "la pagina ha le righe del catalogo");
  const prima = corpo.querySelector('tr[data-n="leg extension"]');
  assert.ok(prima, "la riga di prova c'è");
  applicaEserciziAlDom(doc, { categorieEsercizi: { "leg extension": "Glutei" }, eserciziCustom: [{ nome: "Curl cavo nuovo", distretto: "Bicipiti" }] });
  const dopo = corpo.querySelector('tr[data-n="leg extension"]');
  assert.equal(dopo.getAttribute("data-g"), "Glutei");
  assert.equal(dopo.querySelector(".db-dist").textContent, "Glutei");
  assert.match(dopo.getAttribute("data-dett") || "", /distretto Glutei/, "il pannello della riga deve dire il distretto nuovo");
  assert.doesNotMatch(dopo.getAttribute("data-dett") || "", /distretto Quadricipiti/, "il pannello non deve restare indietro");
  const custom = corpo.querySelector('tr[data-custom="1"]');
  assert.ok(custom, "manca la riga custom");
  assert.match(custom.textContent, /Curl cavo nuovo/);
  assert.equal(corpo.querySelectorAll('tr[data-custom="1"]').length, 1, "applicare due volte non duplica");
});

test("195.4 il tasto «+ Crea esercizio» e la matitina ci sono, e salvano", async () => {
  const dom = new JSDOM(pagina);
  const doc = dom.window.document;
  const scritti = [];
  let letto = { dati: { eserciziCustom: [], categorieEsercizi: {} }, versione: 3 };
  montaEditorCatalogo(doc, {
    leggi: () => Promise.resolve(letto),
    salva: (dati, versione) => { scritti.push({ dati: dati, versione: versione }); letto = { dati: dati, versione: versione + 1 }; return Promise.resolve({ ok: true, versione: versione + 1 }); }
  });
  await new Promise((r) => setTimeout(r, 0));
  const crea = doc.querySelector("#ec-crea");
  assert.ok(crea, "manca «+ Crea esercizio»");
  assert.ok(doc.querySelector('tr[data-n="leg extension"] [data-matita]'), "manca la matitina sulla riga");

  crea.click();
  const campo = doc.querySelector('.ec-velo [data-campo="nome"]');
  assert.ok(campo, "la finestrella non chiede il nome");
  campo.value = "Curl cavo nuovo";
  doc.querySelector('.ec-velo [data-azione="salva"]').click();
  assert.equal(scritti.length, 1, "non ha scritto");
  assert.equal(scritti[0].dati.eserciziCustom[0].nome, "Curl cavo nuovo");
  assert.equal(scritti[0].versione, 3, "scrive con la versione letta");

  /* La matitina su una riga vera: cambia il distretto. */
  const matita = doc.querySelector('tr[data-n="leg extension"] [data-matita]');
  matita.click();
  const sel = doc.querySelector('.ec-velo [data-campo="distretto"]');
  sel.value = "Glutei";
  doc.querySelector('.ec-velo [data-azione="salva"]').click();
  assert.equal(scritti.length, 2);
  assert.equal(scritti[1].dati.categorieEsercizi["leg extension"], "Glutei");
});

test("195.5 il catalogo modificato è quello che la pagina e il selettore leggono", () => {
  const catalogo = [{ n: "Leg extension", g: "Quadricipiti" }, { n: "Panca piana", g: "Pettorali" }];
  const dopo = catalogoConOverride(catalogo, {
    categorieEsercizi: { "leg extension": "Glutei" },
    eserciziCustom: [{ nome: "Curl cavo", distretto: "Bicipiti" }]
  });
  const leg = dopo.find((v) => v.n === "Leg extension");
  assert.equal(leg.g, "Glutei", "il gruppo letto dal selettore deve essere quello nuovo");
  assert.equal(dopo[0].n, "Curl cavo");
  assert.equal(dopo[0].g, "Bicipiti", "l'esercizio custom deve portare il suo distretto");
});

test("195.6 il catalogo si pubblica con la finestra della pagina, ovunque", () => {
  const prefs = {
    tipo: "preferenze", id: "catalogo-esercizi",
    categorieEsercizi: { "leg extension": "Glutei" },
    eserciziCustom: [{ nome: "Curl cavo", distretto: "Bicipiti" }]
  };
  assert.equal(preferenzeCatalogo([{ id: "x", dati: {} }, { id: "catalogo-esercizi", dati: prefs }]).id, "catalogo-esercizi");
  const win = {};
  const cat = pubblicaCatalogo(win, prefs);
  assert.equal(win.BD_CATALOGO, cat, "la pagina Database legge BD_CATALOGO");
  assert.equal(cat[0].n, "Curl cavo", "l'esercizio custom sta in cima");
  assert.equal(cat.find((v) => String(v.n).toLowerCase() === "leg extension").g, "Glutei", "la categoria cambiata arriva al catalogo");
});

test("195.7 il selettore dei Programmi vede l'esercizio custom e la categoria cambiata", () => {
  const dom = new JSDOM("<body></body>");
  const doc = dom.window.document;
  /* Prima apertura: il selettore nasce col catalogo di partenza. */
  const selettore = creaSelettoreEserciziB(doc, {});
  selettore.apri();
  assert.doesNotMatch(selettore.griglia.textContent, /Curl cavo nuovo/);

  /* Alice crea un esercizio e cambia una categoria: la finestra riceve il
   * catalogo nuovo. Riaprendo il selettore (stessa istanza, come in pagina)
   * le modifiche devono esserci. */
  pubblicaCatalogo(dom.window, {
    categorieEsercizi: { "leg extension": "Glutei" },
    eserciziCustom: [{ nome: "Curl cavo nuovo", distretto: "Bicipiti" }]
  });
  selettore.apri();
  assert.match(selettore.griglia.textContent, /Curl cavo nuovo/, "l'esercizio custom non compare");
  assert.match(selettore.griglia.textContent, /BICIPITI/i, "l'esercizio custom porta il suo distretto");
  const leg = Array.from(selettore.griglia.querySelectorAll(".bdsel-it")).filter((b) => (b.getAttribute("data-n") || "").toLowerCase() === "leg extension")[0];
  assert.ok(leg, "Leg extension deve esserci");
  assert.equal(leg.getAttribute("data-g"), "Glutei", "la categoria cambiata deve arrivare al selettore");

  selettore.input.value = "cavo nuovo";
  selettore.input.dispatchEvent(new dom.window.Event("input"));
  assert.match(selettore.griglia.textContent, /Curl cavo nuovo/, "la ricerca deve trovare l'esercizio custom");
  assert.equal(selettore.griglia.querySelectorAll(".bdsel-it").length, 1, "la ricerca restringe a una voce");
});

test("195.8 creando un esercizio dal Database, il selettore lo vede subito", async () => {
  const dom = new JSDOM(pagina);
  const doc = dom.window.document;
  montaEditorCatalogo(doc, {
    leggi: () => Promise.resolve({ dati: { eserciziCustom: [], categorieEsercizi: {} }, versione: 1 }),
    salva: (dati, versione) => Promise.resolve({ ok: true, versione: versione + 1 })
  });
  await new Promise((r) => setTimeout(r, 0));
  doc.querySelector("#ec-crea").click();
  doc.querySelector('.ec-velo [data-campo="nome"]').value = "Curl cavo nuovo";
  doc.querySelector('.ec-velo [data-azione="salva"]').click();
  const vivo = dom.window.BD_CATALOGO || [];
  assert.ok(vivo.find((v) => v.n === "Curl cavo nuovo"), "il catalogo della pagina non ha l'esercizio appena creato");
});
