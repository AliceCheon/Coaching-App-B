/* Guardia 246 (passo 103) — la Pianificazione nella forma della foto 10.
 *
 * Alice: la tab «Pianificazione» deve avere la struttura del mockup — la
 * settimana in corso con le date vere, la tabella dei sette giorni (scheda,
 * durata stimata, stato con il pallino) e la carta FATTO / IN CORSO / A VENIRE
 * con i numeri, le percentuali e la barra segmentata. I dati sono quelli veri:
 * programma attivo, rotazione dei giorni, Logbook (telefono compreso) e la
 * durata che l'app calcola già.
 *
 * Qui si fissa:
 *  246.1  la settimana è quella del programma, lunedì→domenica, con le date vere
 *  246.2  i tre stati: completata, in programma, da confermare
 *  246.3  il giorno di riposo, e il riposo passato senza seduta
 *  246.4  le percentuali sommano 100
 *  246.5  durata stimata dichiarata (TUT/recuperi mancanti stimati, +3′ transizioni)
 *  246.6  la pagina: sette righe, i tre blocchi, la barra che riempie
 *  246.7  programma che non copre la settimana: la riga lo dice, niente stati
 *  246.8  «Vai al calendario» porta al Programma attivo
 *  246.9  stile: solo token; la durata viene da un conto solo
 *  246.10 niente seconda lettura: i dati arrivano dalla pagina
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";

import {
  settimanaInCorso, pianoSettimana, statoDelGiorno, percentualiSuCento,
  riepilogoSettimana, lunediDi, REGOLA_STATO
} from "../comune/pianificazione-settimana.js";
import { durataOraria, tempoScheda } from "../comune/tempo-scheda.js";
import { renderPianificazione } from "../comune/vista-pianificazione.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const APP = readFileSync(join(radice, "desktop", "app-v31.js"), "utf8");
const VISTA = readFileSync(join(radice, "comune", "vista-pianificazione.js"), "utf8");
const PROGRAMMA = readFileSync(join(radice, "comune", "vista-programma.js"), "utf8");
const CSS = readFileSync(join(radice, "comune", "dashboard-b.css"), "utf8");
const HTML = readFileSync(join(radice, "desktop", "index.html"), "utf8");

const INIZIO = "2026-10-26";

function esercizi(quanti, senzaDurata) {
  return Array.from({ length: quanti }, () => ({
    prescrizione: {
      elencoSettimane: [{ serie: "4", ripetizioni: "10" }],
      tempo: senzaDurata ? "" : "3",
      recupero: "90 sec"
    }
  }));
}

function scheda(codice, nome, focus, quante, senzaDurata, giorno) {
  const e = esercizi(quante, senzaDurata);
  return { codice, nome, focus: focus || "", giorno: giorno || null, numeroEsercizi: e.length, esercizi: e };
}

const A = scheda("A", "Spinta", "Forza e ipertrofia", 5);
const B = scheda("B", "Tirata", "Forza e ipertrofia", 4);
const C = scheda("C", "Gambe", "Forza e ipertrofia", 6);
const D = scheda("D", "Richiamo", "Ipertrofia", 3);
const SCHEDE = [A, B, C, D];

function seduta(data, codice) {
  return { dateInput: data, sessionCode: codice };
}

function riepilogo(opzioni) {
  const o = opzioni || {};
  return riepilogoSettimana({
    inizio: o.inizio === undefined ? INIZIO : o.inizio,
    durata: o.durata === undefined ? 8 : o.durata,
    giorni: o.giorni === undefined ? 4 : o.giorni,
    schede: o.schede === undefined ? SCHEDE : o.schede,
    rotazione: o.rotazione === undefined ? ["A", "B", "C", "D"] : o.rotazione,
    sedute: o.sedute || [],
    oggi: o.oggi || "2026-12-17",
    settimana: o.settimana
  });
}

function pagina(r) {
  const dom = new JSDOM("<!doctype html><html><body><div id='p'></div></body></html>", { url: "http://localhost/" });
  const chiamate = [];
  dom.window.BDVAI = (id) => chiamate.push(id);
  renderPianificazione(dom.window.document, dom.window.document.getElementById("p"), r);
  return { doc: dom.window.document, window: dom.window, chiamate, dom };
}

const testo = (doc, sel) => {
  const e = doc.querySelector(sel);
  return e ? e.textContent.replace(/\s+/g, " ").trim() : "";
};

/* ---------- i conti ---------- */

test("246.1 la settimana è quella del programma, lunedì in testa, con le date vere", async () => {
  const s = settimanaInCorso({ inizio: INIZIO, durata: 8, oggi: "2026-12-15" });
  assert.equal(s.numero, 8);
  assert.equal(s.etichetta, "settimana 8 di 8");
  assert.equal(s.coperta, true);
  assert.equal(s.lunedi.toISOString().slice(0, 10), "2026-12-14", "il lunedì della settimana è sbagliato");
  assert.equal(s.domenica.toISOString().slice(0, 10), "2026-12-20", "la domenica della settimana è sbagliata");
  assert.equal(s.periodo, "14 – 20 dicembre 2026");
  assert.equal(s.giorni[0].nome, "lunedì");
  assert.equal(s.giorni[6].nome, "domenica");
  /* Lo stesso numero e la stessa etichetta del modulo unico delle settimane. */
  await import("../comune/settimana-blocco.js");
  const blocco = globalThis.BDSettimana.settimanaDelBlocco({ programmaPresente: true, inizio: INIZIO, durata: 8, oggi: new Date(2026, 11, 15) });
  const conBlocco = settimanaInCorso({ inizio: INIZIO, durata: 8, oggi: "2026-12-15", settimana: blocco });
  assert.equal(conBlocco.numero, blocco.numero);
  assert.equal(conBlocco.etichetta, blocco.etichetta);
  /* La settimana comincia di lunedì anche se il programma comincia un altro giorno. */
  assert.equal(lunediDi("2026-10-28").toISOString().slice(0, 10), "2026-10-26");
});

test("246.2 i tre stati: completata dal Logbook, in programma oggi o dopo, da confermare se è passato", () => {
  const r = riepilogo({ sedute: [seduta("2026-12-14", "A")] });
  const per = (nome) => r.giorni.find((g) => g.nome === nome);
  assert.equal(per("lunedì").stato, "completata", "la seduta del 14/12 non ha reso completato il lunedì");
  assert.equal(per("martedì").stato, "da-confermare", "il 15/12 è passato e non ha seduta");
  assert.equal(per("mercoledì").stato, "da-confermare");
  assert.equal(per("giovedì").stato, "in-programma", "oggi è giovedì e la scheda è prevista");
  assert.equal(per("venerdì").stato, "in-programma", "il riposo futuro è in programma");
  /* La regola è quella dichiarata in pagina. */
  assert.match(REGOLA_STATO, /Completata: nel Logbook c'è una seduta/);
  assert.match(REGOLA_STATO, /Da confermare: giorno passato senza seduta registrata/);
  /* Una seduta senza codice vale lo stesso: la regola parla di seduta, non di scheda. */
  assert.equal(statoDelGiorno("2026-12-15", "2026-12-17", 1), "completata");
  /* E la seduta di un altro giorno non conta. */
  assert.equal(riepilogo({ sedute: [seduta("2026-12-11", "D")] }).giorni[0].stato, "da-confermare");
});

test("246.3 il riposo è il giorno senza scheda, e da confermare quando è passato", () => {
  const r = riepilogo();
  const riposi = r.giorni.filter((g) => g.riposo);
  assert.deepEqual(riposi.map((g) => g.nome), ["venerdì", "sabato", "domenica"]);
  assert.ok(riposi.every((g) => g.scheda == null));
  assert.ok(riposi.every((g) => g.durataTesto == null), "il riposo non porta una durata inventata");
  const venerdi = riepilogo({ oggi: "2026-12-20" }).giorni[4];
  assert.equal(venerdi.riposo, true);
  assert.equal(venerdi.stato, "da-confermare", "il riposo passato senza seduta resta da confermare");
  assert.equal(riepilogo({ oggi: "2026-12-20" }).giorni[6].stato, "in-programma", "il riposo di oggi è in programma");
  /* Se una scheda si chiama «Riposo», la riga mostra quel nome e la sua durata. */
  const schedaRiposo = scheda("E", "Riposo attivo", "Mobilità", 2);
  const conRiposo = riepilogo({ schede: SCHEDE.concat([schedaRiposo]), rotazione: ["A", "B", "C", "D", "E"], giorni: 5 });
  assert.equal(conRiposo.giorni[4].riposo, false, "una scheda chiamata Riposo è pur sempre la scheda del giorno");
  assert.equal(conRiposo.giorni[4].codice, "E");
});

test("246.4 le percentuali sono intere e sommano 100", () => {
  assert.deepEqual(percentualiSuCento([1, 2, 4]), [14, 29, 57]);
  assert.deepEqual(percentualiSuCento([0, 0, 7]), [0, 0, 100]);
  assert.deepEqual(percentualiSuCento([1, 1, 1]), [34, 33, 33]);
  assert.deepEqual(percentualiSuCento([0, 0, 0]), [0, 0, 0]);
  const r = riepilogo({ sedute: [seduta("2026-12-14", "A")] });
  const q = [r.percentuali.completata, r.percentuali.inProgramma, r.percentuali.daConfermare];
  assert.equal(q.reduce((a, b) => a + b, 0), 100, "le tre percentuali non sommano 100");
  assert.deepEqual(q, [14, 57, 29]);
});

test("246.5 durata stimata dichiarata: transizioni e valori mancanti stimati", () => {
  assert.equal(durataOraria(null), null);
  assert.equal(durataOraria(0), null);
  assert.equal(durataOraria(75 * 60), "01:15");
  assert.equal(durataOraria(50 * 60 + 40), "00:51");
  assert.equal(tempoScheda(A).totale, 5 * (4 * 10 * 3 + 90 * 3) + 4 * 180); /* +3′ tra esercizi */
  const senzaTempo = scheda("B", "Senza tempo", "", 3, true); /* codice B: è il martedì in rotazione */
  assert.equal(tempoScheda(senzaTempo).assunti.tut, 3, "TUT mancante stimato e dichiarato");
  assert.ok(tempoScheda(senzaTempo).totale > 0);
  const r = riepilogo({ schede: [A, senzaTempo, C, D] });
  assert.equal(r.giorni[1].durataTesto, "00:26", "stima con TUT mancante dichiarato");
  const p = pagina(r);
  try {
    assert.equal(testo(p.doc, '[data-giorno="martedì"] .pz-durata'), "00:26");
    assert.equal(testo(p.doc, '[data-giorno="lunedì"] .pz-durata'), "00:45");
  } finally { p.dom.window.close(); }
});

test("246.5b un codice in rotazione senza scheda resta una seduta prevista, non un riposo", () => {
  const r = riepilogo({ schede: [A], rotazione: ["A", "Z"], giorni: 2 });
  const martedi = r.giorni[1];
  assert.equal(martedi.riposo, false, "la scheda mancante è diventata un riposo");
  assert.equal(martedi.prevista, true);
  assert.equal(martedi.codice, "Z");
  assert.equal(martedi.scheda, null);
  assert.equal(martedi.durataTesto, null);
  const p = pagina(r);
  try {
    assert.match(testo(p.doc, '[data-giorno="martedì"] .pz-scheda-nome'), /Scheda Z/);
    assert.match(testo(p.doc, '[data-giorno="martedì"] .pz-durata'), /non stimata/);
  } finally { p.dom.window.close(); }
  /* Senza nessuna scheda leggibile il giorno non si chiama «riposo»: si dichiara il buco. */
  const senzaSchede = riepilogo({ schede: [], rotazione: [], giorni: 4 });
  assert.ok(senzaSchede.giorni.every((g) => g.riposo === false && g.stato === "fuori"));
  assert.match(senzaSchede.giorni[0].motivo, /non ha schede leggibili/);
});

/* ---------- la pagina ---------- */

test("246.6 la pagina ha le sette righe, i tre blocchi e la barra che riempie", () => {
  const r = riepilogo({ sedute: [seduta("2026-12-14", "A")] });
  const p = pagina(r);
  try {
    const { doc } = p;
    assert.equal(testo(doc, ".pz-titolo"), "Pianificazione");
    assert.equal(testo(doc, ".pz-dates-lab"), "Settimana in corso");
    assert.equal(testo(doc, ".pz-dates-val"), "14 – 20 dicembre 2026");
    assert.match(testo(doc, ".pz-meta"), /settimana 8 di 8/);
    assert.equal(doc.querySelectorAll(".pz-riga").length, 7);
    assert.deepEqual([...doc.querySelectorAll(".pz-riga")].map((x) => x.getAttribute("data-giorno")),
      ["lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato", "domenica"]);
    /* Le quattro colonne della foto. */
    const th = [...doc.querySelectorAll(".pz-th")].map((x) => x.textContent.trim());
    assert.deepEqual(th, ["Giorno", "Scheda programmata", "Durata stimata", "Stato"]);
    /* Il tipo della scheda, quando l'app lo sa. */
    assert.equal(testo(doc, '[data-giorno="lunedì"] .pz-scheda-tipo'), "Forza e ipertrofia");
    assert.match(testo(doc, '[data-giorno="lunedì"] .pz-scheda-nome'), /A · Spinta/);
    /* Lo stato con il pallino. */
    assert.ok(doc.querySelector('[data-giorno="lunedì"] .pz-pallino'));
    assert.equal(testo(doc, '[data-giorno="lunedì"] .pz-stato'), "Completata");
    assert.equal(testo(doc, '[data-giorno="giovedì"] .pz-stato'), "In programma");
    assert.equal(testo(doc, '[data-giorno="martedì"] .pz-stato'), "Da confermare");
    /* Il riposo. */
    assert.match(testo(doc, '[data-giorno="venerdì"] .pz-scheda-nome'), /Riposo \/ Recupero/);
    /* La regola dichiarata. */
    assert.match(testo(doc, ".pz-regola"), /Completata: nel Logbook/);
    /* I tre blocchi: numero, parola, percentuale. */
    const blocchi = [...doc.querySelectorAll(".pz-blocco")];
    assert.deepEqual(blocchi.map((b) => b.getAttribute("data-blocco")), ["fatto", "corso", "venire"]);
    assert.equal(testo(doc, '.pz-blocco-fatto .pz-blocco-et'), "Fatto");
    assert.equal(testo(doc, '.pz-blocco-fatto .pz-blocco-n b'), "01");
    assert.equal(testo(doc, '.pz-blocco-fatto .pz-blocco-n span'), "Allenamento");
    assert.equal(testo(doc, '.pz-blocco-fatto .pz-blocco-pct'), "14% del totale");
    assert.equal(testo(doc, '.pz-blocco-corso .pz-blocco-n b'), "04");
    assert.equal(testo(doc, '.pz-blocco-venire .pz-blocco-n b'), "02");
    /* La barra segmentata: tre pezzi, larghezze pari alle percentuali, 100. */
    const segmenti = [...doc.querySelectorAll(".pz-seg")];
    assert.equal(segmenti.length, 3);
    const totale = segmenti.reduce((a, s) => a + Number(s.getAttribute("data-pct")), 0);
    assert.equal(totale, 100, "la barra non riempie il 100%");
    assert.deepEqual(segmenti.map((s) => s.style.width), ["14%", "57%", "29%"]);
  } finally { p.dom.window.close(); }
});

test("246.7 se il programma non copre la settimana la riga lo dice, senza stati inventati", () => {
  const r = riepilogo({ durata: 4, oggi: "2026-12-17" });
  assert.equal(r.settimana.coperta, false);
  assert.match(r.settimana.motivo, /è finito/);
  assert.ok(r.giorni.every((g) => g.stato === "fuori"));
  assert.ok(r.giorni.every((g) => g.scheda == null && g.riposo === false));
  const p = pagina(r);
  try {
    const { doc } = p;
    assert.equal(doc.querySelectorAll(".pz-scheda-manca").length, 7);
    assert.match(testo(doc, ".pz-scheda-manca"), /il programma attivo non copre questa settimana/);
    assert.equal(testo(doc, '.pz-riga .pz-stato'), "—");
    assert.match(testo(doc, ".pz-conto-nota"), /Nessuna riga da contare/);
    assert.equal(doc.querySelectorAll(".pz-seg").length, 0);
    /* E la settimana dichiara perché. */
    assert.match(testo(doc, ".pz-meta"), /settimana non registrata: il programma è di 4 settimane/);
  } finally { p.dom.window.close(); }
  /* Senza data d'inizio: la settimana è quella di calendario, dichiarata. */
  const senza = riepilogo({ inizio: "" });
  assert.equal(senza.settimana.coperta, false);
  assert.match(senza.settimana.motivo, /manca la data d'inizio/);
  assert.equal(senza.settimana.periodo, "14 – 20 dicembre 2026");
});

test("246.8 «Vai al calendario» porta al Programma attivo", () => {
  const p = pagina(riepilogo());
  try {
    const tasto = p.doc.querySelector(".pz-vai");
    assert.ok(tasto, "manca il tasto del calendario");
    assert.equal(testo(p.doc, ".pz-vai"), "Vai al calendario");
    tasto.click();
    assert.deepEqual(p.chiamate, ["programma-1"]);
  } finally { p.dom.window.close(); }
});

test("246.9 lo stile usa solo i token, e la durata viene da un conto solo", () => {
  const inizio = CSS.indexOf("/* ---------- Pianificazione (passo 103)");
  assert.ok(inizio > 0, "manca il blocco di stile del passo 103");
  const fine = CSS.indexOf("@media(max-width:820px)", inizio);
  const blocco = CSS.slice(inizio, fine > 0 ? fine : inizio + 6000);
  assert.doesNotMatch(blocco, /#[0-9a-fA-F]{3,8}\b/, "c'è un colore scritto a mano nel blocco della Pianificazione");
  for (const token of ["--pink", "--verde", "--core", "--lav", "--surface", "--linea", "--testo"]) {
    assert.ok(blocco.includes("var(" + token + ")"), "manca il token " + token);
  }
  assert.doesNotMatch(VISTA, /#[0-9a-fA-F]{6}\b/, "la vista ha un colore scritto a mano");
  /* La durata: una funzione sola, condivisa con la pagina Programma. */
  assert.match(PROGRAMMA, /import\s*\{\s*tempoScheda,\s*minutiSecondi\s*\}\s*from\s*"\.\/tempo-scheda\.js"/);
  assert.doesNotMatch(PROGRAMMA, /function tempoScheda\(/, "la pagina Programma tiene ancora una copia del conto");
  assert.doesNotMatch(PROGRAMMA, /function minutiSecondi\(/);
});

test("246.10 niente seconda lettura: la tab riceve i dati che la pagina ha già letto", () => {
  assert.doesNotMatch(VISTA, /firebase|getDocs|getDoc\(|collection\(|fetch\(/i, "la vista legge il cloud da sola");
  assert.match(APP, /riepilogoSettimana\(\{/);
  assert.doesNotMatch(APP, /riepilogoPianificazione\(sedutePulite/, "la pagina usa ancora il vecchio prospetto");
  /* Passo 108 — la Pianificazione si disegna dentro una funzione (per poterla
   * rifare quando arrivano le sedute del telefono), ma i dati sono sempre
   * quelli già letti dalla pagina: nessuna lettura nuova. */
  const i = APP.indexOf("const disegnaPianificazione = (seduteVive) => {");
  assert.ok(i > 0, "la Pianificazione non è montata con il riepilogo nuovo");
  const blocco = APP.slice(i, i + 900);
  for (const campo of ["schede: rp.schede", "rotazione: rp.rotazione", "settimana: settimanaBlocco", "sedute: sedute", "unisciSedutePubblicazione", "sedutePulite.sedute"]) {
    assert.ok(blocco.includes(campo), "manca " + campo + " nel passaggio dei dati");
  }
  assert.ok(APP.indexOf("renderPianificazione(doc, piazzaP, riepilogoSettimana({") > i,
    "la Pianificazione non è montata con il riepilogo nuovo");
  /* La sezione della pagina resta il solo punto di montaggio. */
  const sezione = HTML.slice(HTML.indexOf('<section class="voce-pag" id="pag-pianificazione">'), HTML.indexOf("</section>", HTML.indexOf('<section class="voce-pag" id="pag-pianificazione">')));
  assert.match(sezione, /id="pianificazione-viva"/);
  assert.equal((sezione.match(/\d{2}:\d{2}/g) || []).length, 0, "la sezione tiene una durata scritta a mano");
});
