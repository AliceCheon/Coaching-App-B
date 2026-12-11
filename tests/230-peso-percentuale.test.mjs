/* Passo 91 — la pesata del telefono: salvataggio vero e percentuale.
 *
 * Alice: «quando inserisco una pesata mi deve dire la percentuale di aumento
 * o riduzione peso». Qui si fissa:
 *   1. il conto (−0,4 kg (−0,6%) rispetto al 3 dic), con la virgola;
 *   2. la prima pesata senza percentuale inventata;
 *   3. il salvataggio vero in `dettagli.peso` nello stesso giorno del check-in;
 *   4. il vecchio `salvaFinto("peso")` che non c'è più;
 *   5. il PC che legge la stessa pesata e la unisce a quelle della scheda.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";

import {
  numeroPeso,
  calcolaDelta,
  testoDelta,
  calcolaPeriodo,
  testoPeriodo,
  coloreDelta,
  precedenteDi,
  leggiStoria,
  salva
} from "../mobile/peso.js";
import { leggiDettagli } from "../comune/checkin-telefono.js";
import { pittaPesoTelefono } from "../desktop/checkin-telefono-pc.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const telefono = readFileSync(join(radice, "mobile", "telefono.js"), "utf8");
const sync = readFileSync(join(radice, "mobile", "sync.js"), "utf8");

test("230.1 il peso accetta la virgola e rifiuta quello che non è una pesata", () => {
  assert.equal(numeroPeso("63,5"), 63.5);
  assert.equal(numeroPeso("63.5"), 63.5);
  assert.equal(numeroPeso(" 63,45 "), 63.5);
  assert.equal(numeroPeso(""), null);
  assert.equal(numeroPeso("abc"), null);
  assert.equal(numeroPeso("29,9"), null, "sotto 30 kg non è una pesata");
  assert.equal(numeroPeso("250,1"), null, "sopra 250 kg non è una pesata");
});

test("230.2 il delta è «−0,4 kg (−0,6%) rispetto al 3 dic»", () => {
  const d = calcolaDelta(63.4, { giorno: "2026-12-03", kg: 63.8 });
  assert.equal(d.delta, -0.4);
  assert.equal(d.percento, -0.6);
  assert.equal(testoDelta(63.4, { giorno: "2026-12-03", kg: 63.8 }), "−0,4 kg (−0,6%) rispetto al 3 dic");
});

test("230.3 in salita il segno è + e la percentuale resta positiva", () => {
  assert.equal(testoDelta(63.8, { giorno: "2026-12-03", kg: 63.4 }), "+0,4 kg (+0,6%) rispetto al 3 dic");
});

test("230.4 con una sola pesata non si inventa la percentuale", () => {
  assert.equal(calcolaDelta(63.4, null), null);
  assert.equal(testoDelta(63.4, null), "prima pesata: da qui si contano le variazioni");
  assert.equal(testoDelta(63.4, precedenteDi([], "2026-12-10")), "prima pesata: da qui si contano le variazioni");
});

test("230.5 la pesata precedente è quella prima del giorno, non quella stessa", () => {
  const storia = [
    { giorno: "2026-12-01", kg: 64.2 },
    { giorno: "2026-12-03", kg: 63.8 },
    { giorno: "2026-12-10", kg: 63.4 }
  ];
  assert.deepEqual(precedenteDi(storia, "2026-12-10"), { giorno: "2026-12-03", kg: 63.8 });
  assert.deepEqual(precedenteDi(storia, "2026-12-03"), { giorno: "2026-12-01", kg: 64.2 });
  assert.equal(precedenteDi([{ giorno: "2026-12-10", kg: 63.4 }], "2026-12-10"), null);
});

test("230.6 nel Trend la variazione è rispetto alla prima pesata del periodo", () => {
  const giorni = [
    { data: "2026-11-05", kg: 64.5 },
    { data: "2026-11-20", kg: 64.0 },
    { data: "2026-12-03", kg: 63.8 }
  ];
  const p = calcolaPeriodo(giorni);
  assert.equal(p.delta, -0.7);
  assert.equal(p.percento, -1.1);
  assert.equal(testoPeriodo(giorni), "−0,7 kg (−1,1%) dalla prima pesata del periodo (5 nov)");
  assert.equal(testoPeriodo([giorni[0]]), "prima pesata del periodo: da qui si contano le variazioni");
  assert.equal(testoPeriodo([]), "");
});

test("230.7 il colore non giudica da solo: senza obiettivo resta neutro", () => {
  assert.equal(coloreDelta(-0.4, null), null);
  assert.equal(coloreDelta(0.4, ""), null);
  assert.equal(coloreDelta(-0.4, "Mantenimento"), null);
  assert.equal(coloreDelta(-0.4, "Dimagrimento"), "bene");
  assert.equal(coloreDelta(0.4, "Dimagrimento"), "fuori");
  assert.equal(coloreDelta(0.4, "Aumento massa"), "bene");
  assert.equal(coloreDelta(-0.4, "Aumento Massa"), "fuori");
});

test("230.8 il tasto salva davvero: dettagli.peso nel documento del giorno", async () => {
  const dom = new JSDOM(
    '<input id="pesoData" value="2026-12-10">' +
    '<input id="pesoVal" value="63,4">' +
    '<input id="pesoNota" value="a digiuno">'
  );
  const memoria = {};
  const finestra = {
    BD_SYNC: {
      collega: () => Promise.resolve({ db: {}, uid: "u1" }),
      salvaDettagli: (o) => { finestra.__scritto = o; return Promise.resolve({ campi: ["dettagli.peso"] }); }
    },
    localStorage: {
      getItem: (k) => (k in memoria ? memoria[k] : null),
      setItem: (k, v) => { memoria[k] = v; }
    }
  };
  const esito = await salva({ documento: dom.window.document, finestra, adesso: () => new Date("2026-12-10T08:00:00") });
  assert.equal(esito.ok, true);
  assert.equal(esito.giorno, "2026-12-10");
  assert.deepEqual(finestra.__scritto.dettagli.peso, { data: "2026-12-10", kg: 63.4, nota: "a digiuno" });
  assert.equal(finestra.__scritto.giorno, "2026-12-10");
  assert.equal(esito.testo, "prima pesata: da qui si contano le variazioni");
  const salvata = JSON.parse(memoria["bd.peso.v1"]);
  assert.deepEqual(salvata, [{ giorno: "2026-12-10", kg: 63.4 }]);

  /* Un campo vuoto non diventa una pesata. */
  dom.window.document.getElementById("pesoVal").value = "";
  const vuoto = await salva({ documento: dom.window.document, finestra });
  assert.equal(vuoto.ok, false);
  assert.match(vuoto.motivo, /campo è vuoto/);
});

test("230.9 lo storico locale vince su quello pubblicato, a parità di giorno", () => {
  const memoria = { "bd.peso.v1": JSON.stringify([{ giorno: "2026-12-03", kg: 63.5 }]) };
  const win = { localStorage: { getItem: (k) => memoria[k] || null } };
  const storia = leggiStoria(win, { storico: [{ iso: "2026-12-03", kg: 63.8 }, { iso: "2026-12-01", kg: 64.2 }] });
  assert.deepEqual(storia, [
    { giorno: "2026-12-01", kg: 64.2 },
    { giorno: "2026-12-03", kg: 63.5 }
  ]);
});

test("230.10 il salvataggio finto del peso non c'è più", () => {
  assert.equal(/data-salva="peso"/.test(telefono), false, "il tasto del peso è ancora quello finto");
  assert.equal(/salvaFinto\("peso"\)/.test(telefono), false, "il peso finisce ancora in salvaFinto");
  assert.match(telefono, /data-peso-salva/, "manca il tasto vero del peso");
  assert.match(telefono, /salvaPesoVera/, "manca il salvataggio vero del peso");
  assert.match(sync, /import "\.\/peso\.js"/, "il modulo del peso non è caricato dalla pagina");
});

test("230.11 il PC legge la stessa pesata da dettagli.peso", () => {
  const dettagli = leggiDettagli({ dettagli: { peso: { data: "2026-12-10", kg: 63.4, nota: "a digiuno" } } });
  assert.deepEqual(dettagli.peso, { kg: 63.4, nota: "a digiuno", data: "2026-12-10" });
  assert.equal(leggiDettagli({ dettagli: { peso: { data: "2026-12-10", kg: 5 } } }).peso, null, "5 kg non è una pesata");
});

test("230.12 Monitor peso unisce le pesate del telefono a quelle della scheda", () => {
  const w = new JSDOM("", { runScripts: "outside-only" }).window;
  w.eval(readFileSync(join(radice, "comune", "peso-b.js"), "utf8"));
  let stato = null;
  w.BDPESO_PITTA = (s) => { stato = s; };
  w.__BDPESO_ULTIMO = { profilo: null };
  const elenco = [{
    id: "2026-12-10",
    dato: { data: "2026-12-10", uid: "u1", dettagli: { peso: { data: "2026-12-10", kg: 63.4 } } }
  }];
  const esito = pittaPesoTelefono(w.document, elenco, w);
  assert.equal(esito.pittato, true);
  assert.equal(esito.telefono, 1);
  assert.ok(stato && Array.isArray(stato.pesate));
  const ultima = stato.pesate[stato.pesate.length - 1];
  assert.equal(ultima.data, "2026-12-10");
  assert.equal(ultima.kg, 63.4);
  assert.equal(ultima.fonte, "telefono");
  /* Le cinque della scheda restano: il telefono aggiunge, non sostituisce. */
  assert.ok(stato.pesate.length >= 5, "le pesate della scheda sono sparite");
  assert.equal(stato.stato, "letto");
});
