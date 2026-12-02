/* tests/203-numeri-veri-sul-telefono.test.mjs — passo 65.
 *
 * I numeri veri che il PC pubblica e che il telefono mostra. Niente rete,
 * niente dati veri: composizione pura, documento pubblicato e la pagina del
 * telefono caricata in jsdom.
 *
 *   1. i campi veri finiscono nei posti giusti di `numeri` (atleta, recupero,
 *      check-in, peso, allenamento);
 *   2. un check-in assente produce `recupero: null` e un motivo, non un numero;
 *   3. peso con un solo punto → `trend: null`;
 *   4. esercizio con una sola seduta escluso da `progresso`;
 *   5. senza `numeri` il telefono mostra la fascia «dati d'esempio» e i valori
 *      restano quelli del mockup;
 *   6. con `numeri` la fascia sparisce, i numeri entrano in DATI e il vuoto
 *      dichiara «dato non disponibile» + motivo;
 *   7. il telefono non scrive mai: nessuna chiamata di scrittura sul documento.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { componiNumeri, trendDaPunti, progressoEsercizi, recuperoDaCheckin, dataLunga } from "../comune/numeri-telefono.js";
import { documentoPrescrizione } from "../comune/prescrizione-giorno.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const ADESSO = new Date("2026-11-29T10:00:00");

const ATLETA = { nome: "Alice", sesso: "Donna", eta: 31, altezza_cm: 170, peso_kg: null };
const CHECKIN = {
  giorno: "2026-11-28",
  quando: new Date("2026-11-28T08:00:00"),
  valori: { energia: 4, sonno: 3, doms: 2, stress: 2, fame: 4 }
};

function seduta(data, codice, esercizi) {
  return { data: data, sessionCode: codice, esercizi: esercizi };
}
const SEDUTE = [
  seduta("2026-11-27", "A", [
    { nome: "Panca piana", serie: [{ kg: 60, rip: 8 }, { kg: 62.5, rip: 6 }] },
    { nome: "Curl manubri", serie: [{ kg: 12, rip: 12 }] }
  ]),
  seduta("2026-11-24", "B", [
    { nome: "Panca piana", serie: [{ kg: 50, rip: 10 }] },
    { nome: "Lat machine", serie: [{ kg: 45, rip: 10 }] }
  ])
];

/* --- la pagina del telefono, caricata in jsdom ---------------------------- */
function telefono() {
  const dom = new JSDOM(`<!doctype html><html><body>
    <div id="testata"></div><div id="schermo"></div><div id="barra"></div><div id="strati"></div>
    <div id="cornice"></div>
  </body></html>`, { url: "https://esempio.test/mobile/", runScripts: "outside-only" });
  const win = dom.window;
  win.matchMedia = () => ({ matches: false });
  win.BD_B = { build: "b1.16-passo65-numeri-veri-sul-telefono" };
  const codice = readFileSync(join(radice, "mobile", "telefono.js"), "utf8");
  win.eval(codice);
  return win;
}

const schermo = (win) => String(win.document.getElementById("schermo").innerHTML || "");

test("203.01 i campi veri finiscono nei posti giusti di numeri", () => {
  const n = componiNumeri({
    oggi: ADESSO,
    atleta: ATLETA,
    checkin: CHECKIN,
    pesate: [{ data: "2026-11-20", kg: 64.2 }, { data: "2026-11-27", kg: 63.9 }],
    sedute: SEDUTE
  });
  assert.equal(n.esempio, false);
  assert.equal(n.oggi.iso, "2026-11-29");
  assert.equal(n.oggi.riga, "Domenica 29 nov");
  assert.equal(n.atleta.nome, "Alice");
  assert.equal(n.atleta.altezza_cm, 170);
  assert.equal(n.atleta.peso_kg, 63.9, "il peso attuale viene dall'ultimo punto vero");
  assert.equal(n.recupero.readiness, 4);
  assert.equal(n.recupero.doms, 2);
  assert.equal(n.recupero.data, "2026-11-28");
  assert.equal(n.checkin.valori.fame, 4);
  assert.equal(n.peso.ultimo.kg, 63.9);
  assert.equal(n.peso.trend, "giu");
  assert.equal(n.allenamento.sedute, 2);
  assert.equal(n.allenamento.volume, 60 * 8 + 62.5 * 6 + 12 * 12 + 50 * 10 + 45 * 10);
  assert.equal(n.allenamento.ultima.data, "2026-11-27");
  assert.equal(n.motivi.peso, undefined, "il peso c'è: nessun motivo");
  assert.equal(n.motivi.passi, "nessun passo registrato", "i passi non ci sono: lo dice");
});

test("203.02 un check-in assente produce recupero null e non un numero", () => {
  const n = componiNumeri({ oggi: ADESSO, atleta: ATLETA, checkin: null });
  assert.equal(n.recupero, null);
  assert.equal(n.checkin, null);
  assert.equal(n.motivi.checkin, "nessun check-in negli ultimi 7 giorni");
  const vecchio = recuperoDaCheckin({ giorno: "2026-10-01", quando: new Date("2026-10-01T08:00:00"), valori: CHECKIN.valori }, ADESSO);
  assert.equal(vecchio.recupero, null, "un check-in di due mesi fa non vale per oggi");
});

test("203.03 peso con un solo punto: trend null", () => {
  const uno = trendDaPunti([{ data: "2026-11-27", kg: 63.9 }], ADESSO);
  assert.equal(uno.giorni.length, 1);
  assert.equal(uno.trend, null);
  const due = trendDaPunti([{ data: "2026-11-20", kg: 64 }, { data: "2026-11-27", kg: 64 }], ADESSO);
  assert.equal(due.trend, "pari");
  const fuori = trendDaPunti([{ data: "2026-09-01", kg: 66 }], ADESSO);
  assert.equal(fuori.giorni.length, 0, "oltre i 30 giorni non entra");
});

test("203.04 esercizio con una sola seduta escluso da progresso", () => {
  const righe = progressoEsercizi(SEDUTE, ADESSO);
  const nomi = righe.map((r) => r.esercizio);
  assert.deepEqual(nomi, ["Panca piana"], "Curl e Lat hanno una seduta sola");
  assert.equal(righe[0].esito, "meglio");
  assert.equal(righe[0].da, 50);
  assert.equal(righe[0].a, 62.5);
  const n = componiNumeri({ oggi: ADESSO, sedute: SEDUTE });
  assert.equal(n.progresso.length, 1);
  assert.equal(n.motivi.progresso, undefined);
});

test("203.05 senza numeri: fascia «dati d'esempio» e valori del mockup", () => {
  const win = telefono();
  win.BD_TELEFONO.vai("casa", false);
  const html = schermo(win);
  assert.match(html, /dati d’esempio/);
  assert.match(html, /pubblica dal PC per vedere i tuoi/);
  assert.equal(win.BD_TELEFONO.DATI.esempio, true);
  assert.equal(win.BD_TELEFONO.DATI.peso.attuale, 63.9, "resta il valore del mockup");
  assert.equal(win.BD_TELEFONO.DATI.recupero.doms, "—", "senza DOMS non compare «undefined», ma un trattino");
});

test("203.06 con numeri: la fascia sparisce, i veri entrano e il vuoto si dichiara", () => {
  const win = telefono();
  const n = componiNumeri({
    oggi: ADESSO,
    aggiornato: "2026-11-29",
    atleta: ATLETA,
    checkin: CHECKIN,
    pesate: [{ data: "2026-11-20", kg: 64.2 }, { data: "2026-11-27", kg: 63.9 }],
    sedute: SEDUTE
  });
  assert.equal(win.BD_TELEFONO.applicaNumeri(n), true);
  win.BD_TELEFONO.vai("casa", false);
  const html = schermo(win);
  assert.equal(html.includes("dati d’esempio"), false, "la fascia sparisce appena arrivano i veri");
  /* Passo 78d — la data in alto è **oggi** secondo il telefono, non il giorno in
   * cui il PC ha pubblicato: «Martedì 1 dic» con oggi 2 era un difetto. */
  assert.ok(!/Domenica 29 nov/.test(html), "la data pubblicata dal PC non diventa «oggi»");
  const adesso = new Date();
  const mesi = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
  assert.match(html, new RegExp(adesso.getDate() + " " + mesi[adesso.getMonth()]), "la data è quella di oggi sul telefono");
  assert.match(html, /Aggiornato dal PC il 29 nov/);
  assert.match(html, /4\/5/, "l'anello mostra la readiness vera");
  assert.equal(win.BD_TELEFONO.DATI.peso.attuale, 63.9);
  assert.equal(win.BD_TELEFONO.DATI.peso.reale, true);
  assert.match(html, /dato non disponibile/, "macro e passi non ci sono: si dichiara");
  assert.match(html, /macro non tracciati|nessun passo registrato/);
});

test("203.07 il telefono non scrive mai, e il documento ha la forma del passo 64 + numeri", () => {
  const win = telefono();
  const n = componiNumeri({ oggi: ADESSO, atleta: ATLETA });
  win.BD_TELEFONO.applicaNumeri(n);
  const sorgente = readFileSync(join(radice, "mobile", "telefono.js"), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:])\/\/[^\n]*/g, "$1 ");
  for (const vietato of ["signIn", "signOut", "setPersistence", "initializeApp"]) {
    assert.equal(sorgente.includes(vietato), false, vietato + " non deve comparire nel telefono");
  }
  assert.equal(/\.set\s*\(/.test(sorgente), false, "il telefono non scrive sul documento");
  const forma = documentoPrescrizione({ scheda: "A", settimana: 2, esercizi: [], uid: "u" });
  assert.deepEqual(Object.keys(forma).sort(), ["esercizi", "scheda", "settimana", "uid"], "la forma del passo 64 non cambia");
  assert.equal(dataLunga(ADESSO), "Domenica 29 nov");
});

test("203.08 la griglia del progresso e i tasti scheda seguono la settimana vera", () => {
  const win = telefono();
  assert.equal(win.BD_TELEFONO.DATI.allenamento.settimana, 2, "il mockup parte da S2");
  win.BD_TELEFONO.DATI.allenamento.settimana = 7;
  win.BD_TELEFONO.DATI.allenamento.scheda = "A";
  win.BD_TELEFONO.applicaNumeri({ allenamento: { sedute: 3, scheda: "A", settimana: 7, settimane: 8, perScheda: [] } });
  assert.equal(win.BD_TELEFONO.DATI.allenamento.settimana, 7);
  win.BD_TELEFONO.DATI.progresso.forEach((l) => assert.equal(l.corrente, 7, "ogni riga segna la settimana in corso"));
});
