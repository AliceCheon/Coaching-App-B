/* tests/347 — v2.102 (Alice, 30/12/2026): registro delle fasi.
 * «la data la scrivo io» → sul PC si scrive a mano la data d'inizio, si può
 * correggere («Salva inizio») e chiudere la fase («Chiudi questa fase oggi»).
 * Quando si sceglie una fase nuova, la precedente si chiude il giorno prima
 * e la nuova parte dalla data scelta. Il registro vive in
 * `dettagli.faseAlimentazione` (dataInizio + registro), quindi arriva al
 * telefono dentro i numeri e la card Fase lo mostra in sola lettura.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";

import {
  aggiornaRegistroFasi,
  durataGiorni,
  durataSettimane,
  giornoPrima,
  giorniTra,
  statoFase,
  totaliFasi,
  validaFaseAlimentazione
} from "../comune/fase-alimentazione.js";
import { salvaResetBulkCutCloud, disegnaFasePc } from "../desktop/reset-bulk-cut-pc.js";
import { validaResetBulkCut, schermateDaDocumenti } from "../comune/checkin-telefono.js";
import { componiNumeri } from "../comune/numeri-telefono.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const leggi = (rel) => readFileSync(join(radice, rel), "utf8");
const doc = (html) => new JSDOM(html).window.document;

test("347.1 registro: la fase nuova chiude la precedente il giorno prima", () => {
  const f = aggiornaRegistroFasi(null, { k: "cut", dataInizio: "2026-12-12", oggi: "2026-12-12" });
  assert.equal(f.k, "cut");
  assert.equal(f.dataInizio, "2026-12-12");
  assert.deepEqual(f.registro, [{ k: "cut", nome: "Definizione", inizio: "2026-12-12", fine: null }]);
  const uguale = aggiornaRegistroFasi(f, { k: "cut", oggi: "2026-12-20" });
  assert.deepEqual(uguale.registro, f.registro, "lo stesso tasto non fa doppioni");
  const b = aggiornaRegistroFasi(f, { k: "bulk", dataInizio: "2027-01-10", oggi: "2027-01-10" });
  assert.equal(b.registro.length, 2);
  assert.equal(b.registro[0].fine, "2027-01-09");
  assert.equal(b.registro[1].k, "bulk");
  assert.equal(b.registro[1].inizio, "2027-01-10");
  assert.equal(b.registro[1].fine, null);
  assert.equal(b.dataInizio, "2027-01-10");
  assert.equal(giornoPrima("2027-01-01"), "2026-12-31");
  assert.equal(validaFaseAlimentazione({ k: "cut" }).registro, undefined, "chi non ha registro resta senza campi in piu'");
});

test("347.2 Salva inizio e Chiudi questa fase oggi", () => {
  const f = aggiornaRegistroFasi(null, { k: "cut", dataInizio: "2026-12-12", oggi: "2026-12-12" });
  const corretto = aggiornaRegistroFasi(f, { tipo: "inizio", k: "cut", dataInizio: "2026-12-05", oggi: "2026-12-30" });
  assert.equal(corretto.registro[0].inizio, "2026-12-05");
  assert.equal(corretto.dataInizio, "2026-12-05");
  const chiusa = aggiornaRegistroFasi(corretto, { tipo: "chiudi", k: "cut", oggi: "2026-12-30" });
  assert.equal(chiusa.registro[0].fine, "2026-12-30");
  assert.equal(chiusa.dataInizio, null);
  const ferma = aggiornaRegistroFasi(chiusa, { k: "cut", oggi: "2026-12-30" });
  assert.deepEqual(ferma.registro, chiusa.registro, "dopo la chiusura il calcolatore non la riapre");
  const nuova = aggiornaRegistroFasi(chiusa, { k: "mant", dataInizio: "2026-12-31", oggi: "2026-12-31" });
  assert.equal(nuova.registro.length, 2);
  assert.equal(nuova.registro[1].k, "mant");
  assert.equal(nuova.registro[1].inizio, "2026-12-31");
  const riaperta = aggiornaRegistroFasi(chiusa, { tipo: "inizio", k: "cut", dataInizio: "2026-12-28", oggi: "2026-12-30" });
  assert.equal(riaperta.registro[0].fine, null);
  assert.equal(riaperta.registro[0].inizio, "2026-12-28");
});

test("347.3 durata: 18 giorni dal 12 dicembre, settimane comprese", () => {
  assert.equal(giorniTra("2026-12-12", "2026-12-30"), 18);
  assert.equal(durataGiorni(18), "18 giorni");
  assert.equal(durataSettimane(18), "2 settimane e 4 giorni");
  assert.equal(durataGiorni(1), "1 giorno");
  assert.equal(durataGiorni(0), "oggi");
  assert.equal(durataSettimane(5), "");
  const f = aggiornaRegistroFasi(null, { k: "cut", dataInizio: "2026-12-12", oggi: "2026-12-12" });
  const st = statoFase(f, "2026-12-30");
  assert.equal(st.inCorso, true);
  assert.equal(st.giorni, 18);
  assert.equal(st.giorniTesto, "18 giorni");
  assert.equal(st.settimane, "2 settimane e 4 giorni");
  const tot = totaliFasi(f.registro, "2026-12-30");
  assert.deepEqual(tot.map((x) => [x.k, x.giorni]), [["cut", 18]]);
  assert.equal(durataGiorni(statoFase(f, "2026-12-30").giorni), "18 giorni");
});

test("347.4 il PC salva data d'inizio e registro in dettagli.faseAlimentazione", async () => {
  const scritti = {};
  const db = { collection: () => ({ doc: () => ({ collection: () => ({ doc: () => ({
    set: async (v) => { Object.assign(scritti, v); },
    get: async () => ({ exists: true, data: () => scritti })
  }) }) }) }) };
  const stato = validaResetBulkCut({ attivita: 1.55, faseCalcolatore: "cut", bmr: 1500, tdee: 2325, targetKcal: 1860, data: "2026-12-12" });
  const r1 = await salvaResetBulkCutCloud({ db, uid: "u", stato, azione: "inizio", dataInizio: "2026-12-12", oggi: "2026-12-12" });
  assert.equal(r1.ok, true);
  const f1 = scritti["dettagli.faseAlimentazione"];
  assert.equal(f1.dataInizio, "2026-12-12");
  assert.equal(f1.registro.length, 1);
  const stato2 = validaResetBulkCut({ attivita: 1.55, faseCalcolatore: "bulk", bmr: 1500, tdee: 2325, targetKcal: 2558, data: "2027-01-10" });
  const r2 = await salvaResetBulkCutCloud({ db, uid: "u", stato: stato2, fasePrecedente: r1.fase, azione: "scegli", oggi: "2027-01-10" });
  assert.equal(r2.ok, true);
  const f2 = scritti["dettagli.faseAlimentazione"];
  assert.equal(f2.k, "bulk");
  assert.equal(f2.registro[0].fine, "2027-01-09");
  assert.equal(f2.dataInizio, "2027-01-10");
  const sch = schermateDaDocumenti([{ id: "2027-01-10", dato: { data: "2027-01-10", "dettagli.faseAlimentazione": f2 } }]);
  const numeri = componiNumeri({ oggi: new Date(2027, 0, 10), schermate: sch });
  assert.equal(numeri.faseAlimentazione.dataInizio, "2027-01-10");
  assert.equal(numeri.faseAlimentazione.registro.length, 2);
});

test("347.5 il PC disegna card e registro (con data, tasti e durate)", () => {
  const pagina = leggi("desktop/index.html");
  assert.match(pagina, /data-fase-pc/);
  assert.match(pagina, /data-registro-fase-pc/);
  assert.match(pagina, /Registro delle fasi/);
  assert.match(pagina, /\.rb-tab\{/);
  const d = doc('<div data-fase-pc></div><div data-registro-fase-pc></div>');
  const f = aggiornaRegistroFasi(
    aggiornaRegistroFasi(null, { k: "mant", dataInizio: "2026-11-01", oggi: "2026-11-01" }),
    { k: "cut", dataInizio: "2026-12-12", oggi: "2026-12-12" });
  disegnaFasePc(d, f, { oggi: "2026-12-30" });
  const card = d.querySelector("[data-fase-pc]").textContent;
  assert.match(card, /Cut/);
  assert.match(card, /Iniziata il 12 dicembre 2026/);
  assert.match(card, /da 18 giorni/);
  assert.match(card, /2 settimane e 4 giorni/);
  const input = d.querySelector("[data-fase-inizio]");
  assert.equal(input.getAttribute("type"), "date");
  assert.equal(input.getAttribute("value"), "2026-12-12");
  assert.ok(d.querySelector("[data-fase-inizio-salva]"), "manca il tasto Salva inizio");
  assert.ok(d.querySelector("[data-fase-chiudi]"), "manca il tasto Chiudi questa fase oggi");
  const reg = d.querySelector("[data-registro-fase-pc]").textContent;
  assert.match(reg, /Mantenimento/);
  assert.match(reg, /41 giorni/);
  assert.match(reg, /in corso/);
  assert.match(reg, /In tutto:/);
  const vuoto = doc('<div data-fase-pc></div><div data-registro-fase-pc></div>');
  disegnaFasePc(vuoto, null, { oggi: "2026-12-30" });
  assert.match(vuoto.querySelector("[data-fase-pc]").textContent, /Nessuna fase ancora registrata/);
  assert.equal(vuoto.querySelector("[data-fase-chiudi]"), null, "senza fase non c'e' niente da chiudere");
});

test("347.6 telefono: card Fase coi colori del Pre-workout, data, durata e barretta", () => {
  const tel = leggi("mobile/telefono.js");
  const html = leggi("mobile/index.html");
  assert.match(tel, /data-fase-telefono/);
  assert.match(tel, /card\.fd-hero|fd-hero/);
  assert.match(tel, /fd-griglia/);
  assert.match(tel, /Iniziata il/);
  assert.match(tel, /Da quanto dura/);
  assert.match(tel, /fd-seg/);
  assert.match(html, /\.card\.fd-hero\{/);
  assert.match(html, /linear-gradient\(165deg,#2b0a57 0%,#4b1289 52%,#7b1fbd 100%\)/);
  assert.match(html, /rgba\(255,45,149,\.35\)/);
  assert.match(tel, /La fase si sceglie dal PC/);
  assert.match(tel, /arriva e si legge, non si tocca/);
  assert.doesNotMatch(tel, /data-fase-alim/, "il telefono non sceglie la fase");
});
