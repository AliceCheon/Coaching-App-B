/* tests/243-integratori-foto.test.mjs — passo 113 (22/12/2026)
 *
 * La foto 08: una tabella con prodotto, dose, momento, giorni e aderenza a
 * caselle (una per giorno), il periodo in alto a destra e la nota in fondo.
 *
 * I numeri vengono dall'elenco e dalle spunte che il telefono salva. Le cose
 * che qui non devono mai succedere:
 *  - una casella per un giorno in cui quel prodotto non era in lista;
 *  - «0 su 7» per un prodotto appena aggiunto: è «nessuna spunta ancora»;
 *  - un'aderenza calcolata su una spunta sola quando la storia non è stata
 *    letta tutta.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

import { contoIntegratori, renderIntegratori, giorniConSpunte, periodoTesto, tipoMomento } from "../comune/vista-integratori.js";
import { schermateDaDocumenti } from "../comune/checkin-telefono.js";

const documento = () => new JSDOM("<!doctype html><body><div id=c></div></body>").window.document;

const ELENCO = [
  { nome: "Creatina", dose: "5 g", orario: "mattina", periodo: "ottobre-dicembre", scorta: "2027-01-31", note: "micronizzata" },
  { nome: "Vitamina D3", dose: "2000 UI", orario: "colazione", periodo: "", scorta: "", note: "" },
  { nome: "Magnesio", dose: "200 mg", orario: "sera", periodo: "", scorta: "", note: "" }
];

const SPUNTE = [
  { data: "2026-12-15", voci: [{ nome: "Creatina", preso: true }, { nome: "Vitamina D3", preso: true }] },
  { data: "2026-12-14", voci: [{ nome: "Creatina", preso: true }, { nome: "Vitamina D3", preso: false }] },
  { data: "2026-12-16", voci: [{ nome: "Creatina", preso: false }, { nome: "Vitamina D3", preso: true }, { nome: "Magnesio", preso: true }] }
];

/* 243.1 — i giorni si mettono in fila, anche arrivando disordinati. */
test("243.1 i giorni con una spunta, in ordine", () => {
  const g = giorniConSpunte(SPUNTE);
  assert.deepEqual(g.map((x) => x.data), ["2026-12-14", "2026-12-15", "2026-12-16"]);
  assert.equal(giorniConSpunte([]).length, 0);
  assert.equal(giorniConSpunte(null).length, 0);
});

/* 243.2 — l'aderenza conta solo i giorni in cui quel prodotto era in lista. */
test("243.2 il Magnesio vale solo dai giorni in cui c'è", () => {
  const c = contoIntegratori(ELENCO, SPUNTE, {});
  const magnesio = c.righe.find((r) => r.nome === "Magnesio");
  assert.equal(magnesio.giorni, 1, "il Magnesio compare in un giorno solo");
  assert.equal(magnesio.presi, 1);
  assert.equal(magnesio.aderenza, 100);
  const creatina = c.righe.find((r) => r.nome === "Creatina");
  assert.equal(creatina.giorni, 3);
  assert.equal(creatina.presi, 2);
  assert.equal(creatina.aderenza, 67);
});

/* 243.3 — chi non ha spunte non è «0 su 7»: è senza spunte. */
test("243.3 un prodotto senza spunte non ha un'aderenza finta", () => {
  const c = contoIntegratori([{ nome: "Zinco", dose: "10 mg" }], SPUNTE, {});
  const zinco = c.righe[0];
  assert.equal(zinco.giorni, 0);
  assert.equal(zinco.presi, 0);
  assert.equal(zinco.aderenza, null, "senza giorni non c'è percentuale");
  assert.deepEqual(zinco.caselle, []);
});

/* 243.4 — la finestra: gli ultimi N giorni con una spunta. */
test("243.4 la finestra prende gli ultimi giorni con una spunta", () => {
  const tanti = ["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17"]
    .map((d) => ({ data: d, voci: [{ nome: "Creatina", preso: true }] }));
  const c = contoIntegratori([{ nome: "Creatina" }], tanti, { giorni: 7 });
  assert.equal(c.righe[0].giorni, 7, "la finestra è di sette giorni");
  assert.equal(c.dal, "2026-12-11");
  assert.equal(c.al, "2026-12-17");
  assert.equal(c.quantiGiorni, 8);
});

/* 243.5 — la tabella: una riga per prodotto, una casella per giorno. */
test("243.5 la tabella della foto, con le caselle e il totale", () => {
  const doc = documento();
  const box = doc.getElementById("c");
  renderIntegratori(doc, box, { elenco: ELENCO, spunte: SPUNTE });
  const righe = box.querySelectorAll(".in-tab tbody tr");
  assert.equal(righe.length, 3, "una riga per integratore");
  const testo = box.textContent;
  assert.match(testo, /Creatina/);
  assert.match(testo, /5 g/);
  assert.match(testo, /mattina/);
  assert.match(testo, /2\/3/, "aderenza della Creatina");
  assert.match(testo, /1\/1/, "aderenza del Magnesio");
  assert.equal(box.querySelectorAll(".in-caselle i").length, 3 + 3 + 1, "una casella per giorno in cui il prodotto era in lista");
  assert.equal(box.querySelectorAll(".in-caselle i.piena").length, 2 + 2 + 1);
  assert.match(testo, /14 Dic – 16 Dic/, "manca il periodo in alto: " + testo.slice(0, 80));
});

/* 243.6 — dose e momento mancanti si dichiarano, non si lasciano vuoti. */
test("243.6 un campo mancante lo dice", () => {
  const doc = documento();
  const box = doc.getElementById("c");
  renderIntegratori(doc, box, { elenco: [{ nome: "Zinco" }], spunte: SPUNTE });
  const dose = box.querySelector('[data-colonna="dose"]');
  const quando = box.querySelector('[data-colonna="momento"]');
  assert.equal(String(dose.textContent).trim(), "non registrato");
  assert.equal(String(quando.textContent).trim(), "non registrato");
  assert.match(String(box.textContent), /nessuna spunta ancora/);
});

/* 243.7 — senza elenco la pagina dice dove si aggiunge. */
test("243.7 senza elenco la pagina manda al telefono", () => {
  const doc = documento();
  const box = doc.getElementById("c");
  renderIntegratori(doc, box, { elenco: [], spunte: [] });
  assert.equal(box.querySelectorAll(".in-tab").length, 0, "una tabella vuota non si disegna");
  assert.match(String(box.textContent), /Alimentazione/);
});

/* 243.8 — il lettore del telefono porta TUTTE le spunte, non solo l'ultima. */
test("243.8 le spunte di tutti i giorni arrivano al PC", () => {
  const documenti = SPUNTE.map((s) => ({
    id: s.data,
    dato: { data: s.data, dettagli: { integratoriSpunte: { data: s.data, voci: s.voci } } }
  }));
  const sch = schermateDaDocumenti(documenti);
  assert.equal(sch.integratoriSpunteTutte.length, 3, "servono tutti i giorni per le caselle");
  assert.equal(sch.integratoriSpunte.data, "2026-12-16", "l'ultima spunta resta quella del giorno più recente");
});

/* 243.9 — il periodo si scrive come la foto: «16 Dic – 22 Dic 2026». */
test("243.9 il periodo in alto, in chiaro", () => {
  assert.equal(periodoTesto("2026-12-16", "2026-12-22"), "16 Dic \u2013 22 Dic 2026");
  assert.equal(periodoTesto("2026-12-16", "2026-12-16"), "16 Dic");
  assert.equal(periodoTesto(null, null), "nessuna spunta salvata");
});

/* 243.10 — l'icona del momento segue l'orario, e non inventa. */
test("243.10 sole, luna o orologio dall'orario", () => {
  assert.equal(tipoMomento("Dopo colazione"), "sole");
  assert.equal(tipoMomento("Prima di dormire"), "luna");
  assert.equal(tipoMomento("Post-allenamento (entro 30 min)"), "orologio");
  assert.equal(tipoMomento(""), "orologio");
});

/* 243.11 — il tasto del periodo cambia davvero la finestra (7 → 14 → 30). */
test("243.11 il periodo si allarga toccandolo", () => {
  const doc = documento();
  const box = doc.getElementById("c");
  renderIntegratori(doc, box, { elenco: ELENCO, spunte: SPUNTE, quantiGiorni: 7 });
  assert.match(String(box.textContent), /su 7/);
  const tasto = box.querySelector("[data-periodo-integratori]");
  assert.ok(tasto, "manca il tasto del periodo");
  tasto.dispatchEvent(new (new JSDOM("").window.Event)("click"));
  assert.match(String(box.textContent), /su 14/, "il tocco deve allargare la finestra");
});
