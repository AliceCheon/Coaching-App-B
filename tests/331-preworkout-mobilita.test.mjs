/* tests/331 — v2.79: il pre-workout che nasce dalla scheda.
 * L'esercizio «MOBILITÀ» messo in scheda (con la sua Descrizione/Setup, che
 * il telefono riceve come `note` della riga) diventa la schermata da spuntare
 * prima della Live; il circuito non è un esercizio da allenare. */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";

import {
  CHIAVE_VISTA, eCircuito, testoCircuito, vociDaTesto, preworkoutDiRighe,
  righeSenzaCircuito, chiaveVista, deveMostrare, provaDallAvvio, chiudiPreworkout
} from "../mobile/preworkout.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const leggi = (p) => readFileSync(join(radice, p), "utf8");

const DESCRIZIONE = [
  "Prima di cominciare fai 1 giro di:",
  "- Orologio pelvico (in quadrupedia sul tappetino)",
  "- Bird dog — braccio e gamba opposti",
  "3. Dead bug: schiena a terra, lento",
  "",
  "  ",
  "• Cat camel"
].join("\n");

const RIGHE = [
  { nome: "Hip Thrust", serie: "4", ripetizioni: "8", note: "" },
  { nome: "MOBILITA'", serie: "1", ripetizioni: "1", note: DESCRIZIONE },
  { nome: "Stacco rumeno", serie: "3", ripetizioni: "10", note: "" }
];

function ambiente(righe = RIGHE, memoria = "") {
  const dom = new JSDOM("<!doctype html><html><body><div id='strati'></div><main id='schermo'></main></body></html>",
    { url: "https://esempio.test/mobile/" });
  const win = dom.window;
  win.BD_TELEFONO = { DATI: { programma: { nome: "Blocco", id: "p1" }, allenamento: { scheda: "A", settimana: 2 } } };
  win.BD_SESSIONE = { esitoAttivo: () => ({ stato: "letto", dati: { esercizi: righe } }) };
  if (memoria) win.localStorage.setItem(CHIAVE_VISTA, memoria);
  return { win, doc: win.document };
}

test("331.1 MOBILITA' è il circuito, Hip Thrust no", () => {
  assert.equal(eCircuito({ nome: "MOBILITA'" }), true);
  assert.equal(eCircuito({ nome: "Mobilità" }), true);
  assert.equal(eCircuito({ nome: "mobilita " }), true);
  assert.equal(eCircuito({ nome: "Circuito mobilità" }), true);
  assert.equal(eCircuito({ nome: "Hip Thrust" }), false);
  assert.equal(eCircuito({ nome: "Ancheggio mobilità" }), false);
  assert.equal(eCircuito(null), false);
  assert.equal(testoCircuito({ nome: "MOBILITA'", note: "  testo  " }), "testo");
  assert.equal(testoCircuito({ nome: "MOBILITA'", descrizione: "vecchio doc" }), "vecchio doc");
});

test("331.2 la descrizione diventa voci: via introduzione, pallini e numeri", () => {
  const voci = vociDaTesto(DESCRIZIONE);
  assert.equal(voci.length, 4);
  assert.deepEqual(voci.map((v) => v.titolo), ["Orologio pelvico (in quadrupedia sul tappetino)", "Bird dog", "Dead bug", "Cat camel"]);
  assert.equal(voci[1].nota, "braccio e gamba opposti");
  assert.equal(voci[2].nota, "schiena a terra, lento");
  assert.equal(voci[0].nota, "", "senza separatore la riga resta tutta nel titolo");
  assert.deepEqual(vociDaTesto("   \n\n "), []);
  assert.deepEqual(vociDaTesto("Fai questo:"), [], "una riga-introduzione da sola non è un esercizio");
});

test("331.3 il pre-workout nasce dalla riga MOBILITA', non da altre righe", () => {
  const pw = preworkoutDiRighe(RIGHE);
  assert.ok(pw);
  assert.equal(pw.nome, "MOBILITA'");
  assert.equal(pw.voci.length, 4);
  assert.equal(preworkoutDiRighe(RIGHE.filter((r) => r.nome !== "MOBILITA'")), null, "senza circuito: niente schermata");
  assert.equal(preworkoutDiRighe([{ nome: "MOBILITA'", note: "  " }]), null, "descrizione vuota: niente schermata");
  assert.deepEqual(righeSenzaCircuito(RIGHE).map((r) => r.nome), ["Hip Thrust", "Stacco rumeno"]);
});

test("331.4 si ripropone ogni giorno, ma non due volte per stessa scheda/settimana", () => {
  const pw = preworkoutDiRighe(RIGHE);
  const oggi = { preworkout: pw, scheda: "A", settimana: 2, giorno: "2026-12-28" };
  assert.equal(deveMostrare(oggi, ""), true);
  assert.equal(deveMostrare(oggi, chiaveVista(oggi)), false, "già spuntato oggi: non si ripropone");
  assert.equal(deveMostrare({ ...oggi, giorno: "2026-12-29" }, chiaveVista(oggi)), true, "domani torna");
  assert.equal(deveMostrare({ ...oggi, scheda: "B" }, chiaveVista(oggi)), true, "altra scheda: torna");
  assert.equal(deveMostrare({ ...oggi, settimana: 3 }, chiaveVista(oggi)), true, "altra settimana: torna");
});

test("331.5 la schermata: spunte, 4/4 sblocca, poi parte la Live e si segna la vista", () => {
  const { win, doc } = ambiente();
  let partita = 0;
  assert.equal(provaDallAvvio({ finestra: win, documento: doc, dopo: () => { partita += 1; }, adesso: new Date(2026, 11, 28) }), true);
  const velo = doc.querySelector("[data-preworkout]");
  assert.ok(velo, "la schermata è a schermo");
  assert.equal(doc.getElementById("strati").classList.contains("strati-preworkout"), true, "#strati sale sopra la barra");
  assert.equal(doc.querySelectorAll("[data-pw-voce]").length, 4);
  const inizia = doc.querySelector("[data-pw-inizia]");
  assert.equal(inizia.getAttribute("aria-disabled"), "true");

  inizia.dispatchEvent(new win.Event("click"));
  assert.equal(partita, 0, "senza spunte il tasto non fa partire niente");
  assert.equal(doc.querySelector("[data-pw-conta]").textContent, "0/4");

  doc.querySelectorAll("[data-pw-voce]").forEach((b) => b.dispatchEvent(new win.Event("click")));
  assert.equal(doc.querySelector("[data-pw-conta]").textContent, "4/4");
  assert.equal(inizia.getAttribute("aria-disabled"), "false");
  assert.equal(doc.querySelector("[data-pw-aiuto]").textContent, "Fatto. Si parte.");

  inizia.dispatchEvent(new win.Event("click"));
  assert.equal(partita, 1, "la Live parte dal chiamante");
  assert.equal(doc.querySelector("[data-preworkout]"), null, "la schermata si chiude");
  assert.equal(doc.getElementById("strati").classList.contains("strati-preworkout"), false, "chiusa: #strati torna giù");
  assert.ok(win.localStorage.getItem(CHIAVE_VISTA), "la vista di oggi è segnata");

  /* stessa scheda, stesso giorno: non si ripropone */
  assert.equal(provaDallAvvio({ finestra: win, documento: doc, dopo: () => {}, adesso: new Date(2026, 11, 28) }), false);
  /* giorno dopo: torna */
  assert.equal(provaDallAvvio({ finestra: win, documento: doc, dopo: () => {}, adesso: new Date(2026, 11, 29) }), true);
});

test("331.6 «Salta» chiede conferma e non segna la vista: domani si ripropone", () => {
  const { win, doc } = ambiente();
  win.BD_TELEFONO.DATI.allenamento.scheda = "B"; /* altra scheda: la vista del test prima non vale qui */
  let partita = 0;
  provaDallAvvio({ finestra: win, documento: doc, dopo: () => { partita += 1; }, adesso: new Date(2026, 11, 28) });
  const conf = doc.querySelector("[data-pw-conferma]");
  assert.equal(conf.hidden, true, "la conferma parte nascosta");
  doc.querySelector("[data-pw-salta]").dispatchEvent(new win.Event("click"));
  assert.equal(conf.hidden, false, "«Salta» apre la conferma");
  doc.querySelector("[data-pw-conferma-no]").dispatchEvent(new win.Event("click"));
  assert.equal(conf.hidden, true, "«No, lo faccio» richiude");
  assert.equal(partita, 0);
  doc.querySelector("[data-pw-salta]").dispatchEvent(new win.Event("click"));
  doc.querySelector("[data-pw-conferma-si]").dispatchEvent(new win.Event("click"));
  assert.equal(partita, 1, "«Salta comunque» fa partire la Live");
  assert.equal(win.localStorage.getItem(CHIAVE_VISTA), null, "saltare non segna niente");
  assert.equal(doc.querySelector("[data-preworkout]"), null);
  assert.equal(provaDallAvvio({ finestra: win, documento: doc, dopo: () => {}, adesso: new Date(2026, 11, 28) }), true, "stesso giorno: si ripropone");
  assert.equal(chiudiPreworkout(doc), true);
  assert.equal(doc.querySelector("[data-preworkout]"), null);
});

test("331.7 senza circuito non compare niente (resta il messaggio della coach)", () => {
  const { win, doc } = ambiente(RIGHE.filter((r) => r.nome !== "MOBILITA'"));
  assert.equal(provaDallAvvio({ finestra: win, documento: doc, dopo: () => {} }), false);
  assert.equal(doc.querySelector("[data-preworkout]"), null);
});

test("331.8 aggancio: telefono, sync, Live", () => {
  const tel = leggi("mobile/telefono.js");
  assert.match(tel, /function provaPreworkoutDaAvvia\(\)/);
  assert.match(tel, /window\.BD_PREWORKOUT/);
  assert.match(tel, /data-avvia-workout"\) && \(provaPreworkoutDaAvvia\(\) \|\| provaMessaggioAtletaDaAvvia\(\)\)\) return;/,
    "dal tasto Avvia workout il pre-workout viene prima del messaggio");
  assert.match(tel, /if\(!provaPreworkoutDaAvvia\(\) && !provaMessaggioAtletaDaAvvia\(\)\)vai\("live"\);/,
    "anche l'anteprima di oggi passa dal pre-workout");
  assert.match(leggi("mobile/sync.js"), /import "\.\/preworkout\.js\?v=/);
  const live = leggi("mobile/live-scheda.js");
  assert.match(live, /elencoEsercizi\(esito\)[\s\S]*?!eCircuitoMobilita\(r\)/,
    "MOBILITA' non è un esercizio della Live: è il pre-workout");
});

test("331.9 schermo cover Z Flip 7: cover piena, una colonna, piede fermo, testi grandi", () => {
  const src = leggi("mobile/preworkout.js");
  assert.match(src, /#strati\.strati-preworkout\{z-index:60!important\}/);
  assert.match(src, /\.pw-corpo\{flex:1 1 auto;min-height:0;overflow-y:auto/, "scorre solo il corpo");
  assert.match(src, /\.pw-piede\{display:flex;flex-direction:column;gap:8px;margin-top:4px;flex:0 0 auto\}/, "Inizia e Salta restano in fondo");
  assert.match(src, /html\.schermo-cover \.mo-preworkout\{[^}]*overflow:hidden!important;align-items:stretch!important/);
  assert.match(src, /html\.schermo-cover \.mo-preworkout\{padding:0!important/);
  assert.match(src, /html\.schermo-cover \.mo-preworkout \.pw-carta\{width:100%;max-width:none;height:100%;max-height:100%;margin:0;border:0;border-radius:0/);
  assert.match(src, /html\.schermo-cover \.pw-inizia\{min-height:54px;font-size:19px/);
  assert.match(src, /html\.schermo-cover \.pw-testo strong\{font-size:19px/);
  assert.match(src, /html\.schermo-cover \.pw-testa h3\{font-size:27px/);
  assert.match(src, /html\.schermo-cover \.pw-piede\{border-top:1px solid/);
  assert.match(src, /html\.schermo-cover \.pw-spiega\{display:none\}/);
  assert.match(src, /\.pw-corpo\.pw-scorre\{/);
});
