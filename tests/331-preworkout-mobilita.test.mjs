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
  righeSenzaCircuito, chiaveVista, deveMostrare, provaDallAvvio, chiudiPreworkout, indietro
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


test("331.10 indietro col pre-workout aperto: non esce dall'app, chiede «Sicura di voler chiudere?»", () => {
  const { win, doc } = ambiente();
  win.BD_TELEFONO.DATI.allenamento.scheda = "C";
  let partita = 0;
  provaDallAvvio({ finestra: win, documento: doc, dopo: () => { partita += 1; }, adesso: new Date(2026, 11, 28), volto: () => "<svg data-bot></svg>" });
  assert.ok(doc.querySelector("[data-preworkout]"));
  assert.equal(indietro(doc), true, "il gesto indietro è gestito dal pre-workout");
  const uscita = doc.querySelector("[data-pw-uscita]");
  assert.ok(uscita, "compare la conferma di uscita");
  assert.match(uscita.textContent, /Sicura di voler chiudere\?/);
  assert.ok(uscita.querySelector(".messaggio-bot svg"), "la Diva parla come nella conferma della Live");
  assert.ok(uscita.querySelector("[data-pw-uscita-resta]"), "c'è «Resta qui»");
  assert.ok(uscita.querySelector("[data-pw-uscita-salta]"), "c'è «Salta il pre-workout e allenati»");
  assert.ok(uscita.querySelector("[data-pw-uscita-esci]"), "c'è «Esci dal pre-workout»");

  /* indietro di nuovo: chiude la conferma, il pre-workout resta a schermo */
  assert.equal(indietro(doc), true);
  assert.equal(doc.querySelector("[data-pw-uscita]"), null);
  assert.ok(doc.querySelector("[data-preworkout]"));
  assert.equal(partita, 0);

  /* «Resta qui»: si torna al pre-workout */
  indietro(doc);
  doc.querySelector("[data-pw-uscita-resta]").dispatchEvent(new win.Event("click"));
  assert.equal(doc.querySelector("[data-pw-uscita]"), null);
  assert.ok(doc.querySelector("[data-preworkout]"));
  assert.equal(partita, 0);

  /* «Esci dal pre-workout»: la schermata si chiude, la Live non parte, la vista non si segna */
  indietro(doc);
  doc.querySelector("[data-pw-uscita-esci]").dispatchEvent(new win.Event("click"));
  assert.equal(doc.querySelector("[data-preworkout]"), null);
  assert.equal(doc.querySelector("[data-pw-uscita]"), null);
  assert.equal(partita, 0, "uscire non fa partire la Live");
  assert.equal(win.localStorage.getItem(CHIAVE_VISTA), null, "uscire non segna la vista: si ripropone");
  assert.equal(provaDallAvvio({ finestra: win, documento: doc, dopo: () => { partita += 1; }, adesso: new Date(2026, 11, 28) }), true, "stesso giorno: torna");

  /* «Salta il pre-workout e allenati»: parte la Live, la vista non si segna */
  indietro(doc);
  doc.querySelector("[data-pw-uscita-salta]").dispatchEvent(new win.Event("click"));
  assert.equal(partita, 1, "salta e allenati fa partire la Live");
  assert.equal(doc.querySelector("[data-preworkout]"), null);
  assert.equal(doc.querySelector("[data-pw-uscita]"), null);
  assert.equal(win.localStorage.getItem(CHIAVE_VISTA), null, "saltare non segna niente");
});

test("331.11 indietro richiude prima la conferma «Salta»; la ✕ chiede conferma", () => {
  const { win, doc } = ambiente();
  win.BD_TELEFONO.DATI.allenamento.scheda = "D";
  provaDallAvvio({ finestra: win, documento: doc, dopo: () => {}, adesso: new Date(2026, 11, 28) });
  doc.querySelector("[data-pw-salta]").dispatchEvent(new win.Event("click"));
  assert.equal(doc.querySelector("[data-pw-conferma]").hidden, false);
  assert.equal(indietro(doc), true);
  assert.equal(doc.querySelector("[data-pw-conferma]").hidden, true, "indietro richiude solo la conferma «Salta»");
  assert.equal(doc.querySelector("[data-pw-uscita]"), null);
  doc.querySelector("[data-pw-x]").dispatchEvent(new win.Event("click"));
  assert.ok(doc.querySelector("[data-pw-uscita]"), "anche la ✕ chiede «Sicura di voler chiudere?»");
  doc.querySelector("[data-pw-uscita-esci]").dispatchEvent(new win.Event("click"));
  assert.equal(doc.querySelector("[data-preworkout]"), null);
});

test("331.12 aggancio: il gesto indietro del telefono passa dal pre-workout", () => {
  const tel = leggi("mobile/telefono.js");
  const i = tel.indexOf("window.BD_INDIETRO = function");
  assert.ok(i > 0);
  const blocco = tel.slice(i, i + 1800);
  assert.match(blocco, /document\.querySelector\("\[data-preworkout\]"\)/, "BD_INDIETRO guarda il pre-workout");
  assert.match(blocco, /BD_PREWORKOUT/);
  assert.match(blocco, /P\.indietro\(document\)/);
  const jPre = blocco.indexOf("[data-preworkout]");
  const jLive = blocco.indexOf('["live", "recupero", "salva"]');
  assert.ok(jPre > 0 && jLive > 0 && jPre < jLive, "il pre-workout viene prima delle regole Live/uscita");
  assert.match(tel, /P\.provaDallAvvio\(\{ dopo: \(\) => vai\("live"\), volto: \(espressione\) => bot\(espressione\) \}\)/,
    "la conferma del pre-workout usa la Diva di telefono.js");
});

test("331.13 colori Barbell Diva: fondo gradiente viola e rosa neon", () => {
  const src = leggi("mobile/preworkout.js");
  assert.match(src, /\.mo-preworkout\{[^}]*radial-gradient\([^}]*#190733 0%,#3a0e78 46%,#6a1cb8 100%\)/, "sfondo gradiente viola");
  assert.match(src, /\.mo-preworkout\{[^}]*rgba\(255,45,149,\.5\)/, "bagliore rosa neon");
  assert.match(src, /\.pw-voce\.on\{[^}]*#ff5cb4/, "bordo rosa neon sulla voce spuntata");
  assert.match(src, /\.pw-voce\.on \.pw-tick\{[^}]*linear-gradient\(135deg,#ff2d95,#ff7ad9\)/, "spunta rosa neon");
  assert.match(src, /\.pw-seg i\.on\{[^}]*linear-gradient\(90deg,#ff2d95,#ff7ad9\)/, "barre di avanzamento rosa neon");
  assert.match(src, /html\.schermo-cover \.mo-preworkout \.pw-carta\{[^}]*background:transparent!important/, "cover: il gradiente arriva dal fondo");
});
