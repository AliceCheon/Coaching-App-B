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

/* ============ passo 55 (b1.04): doppioni e nomi uguali ============ */
import { datiCurve } from "../comune/curve-forza-dati.js";

test("195.9 un nome con l'alias non esce più dal catalogo vivo", () => {
  const dopo = catalogoConOverride([
    { n: "Pull down sbarra", g: "Dorsali" },
    { n: "pulldown sbarra", g: "Dorsali" },
    { n: "Panca piana", g: "Pettorali" }
  ], { alias: { "pulldown sbarra": "pull down sbarra" } });
  assert.equal(dopo.length, 2, "il nome perdente non deve restare nel catalogo");
  assert.equal(dopo.find((v) => chiaveEsercizio(v.n) === "pulldown sbarra"), undefined);
  assert.ok(dopo.find((v) => v.n === "Pull down sbarra"));

  const conCustom = catalogoConOverride([{ n: "Panca piana", g: "Pettorali" }], {
    eserciziCustom: [{ nome: "Panca piana 30", distretto: "Pettorali" }],
    alias: { "panca piana 30": "panca piana" }
  });
  assert.equal(conCustom.length, 1, "anche un custom unito deve sparire");
  assert.equal(conCustom[0].n, "Panca piana");
});

test("195.10 il nome perdente conta nel distretto del vincente", () => {
  const sedute = [
    { d: "2026-11-02", w: 1, ex: [{ n: "pulldown sbarra", np: "pulldown sbarra", cs: [[60, 10], [60, 10]] }] },
    { d: "2026-11-09", w: 2, ex: [{ n: "pulldown sbarra", np: "pulldown sbarra", cs: [[62.5, 10]] }] }
  ];
  const catalogo = [{ n: "Pull down sbarra", g: "Dorsali" }];
  const conAlias = datiCurve(sedute, { catalogo: catalogo, alias: { "pulldown sbarra": "pull down sbarra" } });
  const voce = conAlias.esercizi.find((e) => String(e.nome).toLowerCase() === "pulldown sbarra");
  assert.ok(voce, "l'esercizio deve esserci");
  assert.equal(voce.distretto, "Dorsali", "l'alias deve portarlo nei Dorsali");
  assert.deepEqual(conAlias.nonRiconosciuti, [], "e non deve restare fuori catalogo");

  /* Prova che segue davvero l'alias: il vincente sta in una categoria scelta
   * a mano, che la mappa dei muscoli non conosce. */
  const conCategoria = datiCurve(sedute, {
    catalogo: [],
    categorie: { "pull down sbarra": "Centro schiena" },
    alias: { "pulldown sbarra": "pull down sbarra" }
  });
  const v2 = conCategoria.esercizi.find((e) => String(e.nome).toLowerCase() === "pulldown sbarra");
  assert.equal(v2.distretto, "Centro schiena", "deve seguire l'alias fino alla categoria del vincente");
});

test("195.11 il pannello propone la coppia esatta per prima e «Sono diversi» la chiude", async () => {
  const dom = new JSDOM(pagina);
  const doc = dom.window.document;
  const scritti = [];
  montaEditorCatalogo(doc, {
    leggi: () => Promise.resolve({ dati: {}, versione: 2 }),
    salva: (dati, versione) => { scritti.push({ dati: dati, versione: versione }); return Promise.resolve({ ok: true, versione: versione + 1 }); }
  });
  await new Promise((r) => setTimeout(r, 0));
  const testa = doc.querySelector("#db-dop .db-dop-testa");
  assert.ok(testa, "manca il pannello dei doppioni");
  assert.match(testa.textContent, /Doppioni e nomi uguali \(\d+( \u00b7 [^)]*)?\)/);
  assert.equal(doc.querySelectorAll("#db-dop .db-dop-r").length, 0, "chiuso di partenza: nessuna riga");
  testa.click();
  const prima = doc.querySelector("#db-dop .db-dop-r");
  assert.equal(prima.getAttribute("data-a"), "Pull down sbarra", "la coppia esatta deve stare per prima");
  assert.equal(prima.getAttribute("data-b"), "pulldown sbarra");
  prima.querySelector("[data-diversi]").click();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(scritti.length, 1, "la decisione non è stata scritta");
  assert.deepEqual(scritti[0].dati.doppioniIgnorati, ["pull down sbarra|pulldown sbarra"]);
  assert.equal(doc.querySelector('#db-dop [data-coppia="pull down sbarra|pulldown sbarra"]'), null,
    "la coppia chiusa non deve tornare");
});

test("195.12 «Sono lo stesso» unisce: il perdente esce dal catalogo e resta come alias", async () => {
  const dom = new JSDOM(pagina);
  const doc = dom.window.document;
  const scritti = [];
  montaEditorCatalogo(doc, {
    leggi: () => Promise.resolve({ dati: {}, versione: 5 }),
    salva: (dati, versione) => { scritti.push({ dati: dati, versione: versione }); return Promise.resolve({ ok: true, versione: versione + 1 }); }
  });
  await new Promise((r) => setTimeout(r, 0));
  doc.querySelector("#db-dop .db-dop-testa").click();
  const prima = doc.querySelector("#db-dop .db-dop-r");
  prima.querySelector("[data-unisci]").click();
  const scelta = prima.querySelector(".db-dop-scelta");
  assert.ok(scelta, "manca la scelta di quale nome resta");
  assert.equal(scelta.querySelectorAll(".db-dop-vince").length, 2, "la scelta deve offrire i due nomi");
  assert.equal(scelta.querySelector(".db-dop-vince.on").getAttribute("data-vince"), "Pull down sbarra",
    "a parità di uso resta il nome scritto meglio");
  scelta.querySelector("[data-conferma]").click();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(scritti.length, 1, "l'unione non è stata scritta");
  assert.equal(scritti[0].dati.alias["pulldown sbarra"], "pull down sbarra");
  assert.equal(scritti[0].versione, 5, "scrive con la versione letta");
  assert.equal(doc.querySelector('tr[data-n="pulldown sbarra"]'), null, "la riga del perdente deve uscire");
  const vivo = dom.window.BD_CATALOGO || [];
  assert.ok(vivo.find((v) => chiaveEsercizio(v.n) === "pull down sbarra"));
  assert.equal(vivo.find((v) => chiaveEsercizio(v.n) === "pulldown sbarra"), undefined, "il perdente non deve essere nel catalogo vivo");
});

test("195.13 se il salvataggio fallisce le coppie restano a schermo", async () => {
  const dom = new JSDOM(pagina);
  const doc = dom.window.document;
  montaEditorCatalogo(doc, {
    leggi: () => Promise.resolve({ dati: {}, versione: 1 }),
    salva: () => Promise.reject(new Error("versione vecchia"))
  });
  await new Promise((r) => setTimeout(r, 0));
  doc.querySelector("#db-dop .db-dop-testa").click();
  const prima = doc.querySelector("#db-dop .db-dop-r");
  prima.querySelector("[data-unisci]").click();
  prima.querySelector("[data-conferma]").click();
  await new Promise((r) => setTimeout(r, 0));
  assert.match(doc.querySelector("#db-dop .db-dop-msg").textContent, /Non ho salvato/);
  assert.ok(doc.querySelector('#db-dop [data-coppia="pull down sbarra|pulldown sbarra"]'), "la coppia non deve sparire");
  assert.ok(doc.querySelector('tr[data-n="pulldown sbarra"]'), "e la riga del catalogo resta");
});
