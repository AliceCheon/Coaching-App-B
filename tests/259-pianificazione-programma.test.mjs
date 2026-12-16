/* Guardia 259 — Pianificazione: programma, prossima scheda, tutte le settimane.
 * La settimana corrente esisteva già (passo 103); mancavano il nome del
 * programma, la prossima scheda dichiarata, la panoramica delle settimane
 * e uno stato vuoto con azione chiara invece di righe tutte «fuori». */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";
import { riepilogoSettimana } from "../comune/pianificazione-settimana.js";
import { renderPianificazione } from "../comune/vista-pianificazione.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const APP = readFileSync(join(radice, "desktop", "app-v31.js"), "utf8");
const HTML = readFileSync(join(radice, "desktop", "index.html"), "utf8");

function scheda(codice, nome) {
  return { codice, nome, focus: "", giorno: null, numeroEsercizi: 1,
    esercizi: [{ prescrizione: { elencoSettimane: [{ serie: "4", ripetizioni: "10" }], tempo: "3", recupero: "90 sec" } }] };
}
const SCHEDE = [scheda("A", "Spinta"), scheda("B", "Tirata"), scheda("C", "Gambe"), scheda("D", "Richiamo")];

function riepilogo(o = {}) {
  return riepilogoSettimana({
    programma: o.programma === undefined ? "Blocco volume dicembre-febbraio" : o.programma,
    inizio: o.inizio === undefined ? "2026-12-14" : o.inizio,
    durata: o.durata === undefined ? 8 : o.durata,
    giorni: 4,
    schede: o.schede === undefined ? SCHEDE : o.schede,
    rotazione: o.rotazione === undefined ? ["A", "B", "C", "D"] : o.rotazione,
    sedute: o.sedute || [],
    oggi: o.oggi || "2026-12-16"
  });
}
function pagina(r) {
  const dom = new JSDOM("<!doctype html><html><body><div id='p'></div></body></html>", { url: "http://localhost/" });
  const chiamate = [];
  dom.window.BDVAI = (id) => chiamate.push(id);
  renderPianificazione(dom.window.document, dom.window.document.getElementById("p"), r);
  return { doc: dom.window.document, chiamate, dom };
}
const testo = (doc, sel) => {
  const e = doc.querySelector(sel);
  return e ? e.textContent.replace(/\s+/g, " ").trim() : "";
};

test("259.1 programma attivo, settimana 1 e prossima scheda di oggi", () => {
  const r = riepilogo({ sedute: [{ dateInput: "2026-12-14", sessionCode: "A" }, { dateInput: "2026-12-15", sessionCode: "B" }] });
  assert.equal(r.programma, "Blocco volume dicembre-febbraio");
  assert.equal(r.settimana.numero, 1);
  assert.equal(r.prossima.codice, "C");
  assert.equal(r.prossima.oggi, true);
  const p = pagina(r);
  try {
    assert.match(testo(p.doc, ".pz-programma"), /Blocco volume dicembre-febbraio/);
    assert.match(testo(p.doc, ".pz-prossima"), /Prossima scheda/);
    assert.match(testo(p.doc, ".pz-prossima"), /C · Gambe/);
    assert.match(testo(p.doc, ".pz-prossima"), /oggi/);
  } finally { p.dom.window.close(); }
});

test("259.2 tutte le settimane: periodi, schede, sedute registrate, stato", () => {
  const r = riepilogo({ sedute: [{ dateInput: "2026-12-14", sessionCode: "A" }] });
  assert.equal(r.settimane.length, 8);
  assert.equal(r.settimane[0].stato, "in-corso");
  assert.equal(r.settimane[0].sedute, 1);
  assert.deepEqual(r.settimane[0].codici, ["A", "B", "C", "D"]);
  assert.equal(r.settimane[1].stato, "a-venire");
  assert.match(r.settimane[7].periodo, /febbraio 2027/);
  const p = pagina(r);
  try {
    assert.equal(p.doc.querySelectorAll(".pz-settimana").length, 8);
    assert.match(testo(p.doc, '[data-settimana="1"]'), /In corso/);
    assert.match(testo(p.doc, '[data-settimana="1"]'), /1 seduta registrata/);
  } finally { p.dom.window.close(); }
});

test("259.3 nessuna prossima inventata a settimana finita o fuori programma", () => {
  const finita = riepilogo({ oggi: "2026-12-20", sedute: [] });
  assert.equal(finita.prossima, null, "domenica di riposo non è una prossima scheda");
  const fuori = riepilogo({ inizio: "", durata: null });
  assert.equal(fuori.prossima, null);
  assert.deepEqual(fuori.settimane, [], "senza inizio/durata niente calendario inventato");
});

test("259.4 stato vuoto spiegato, con azione verso il Programma attivo", () => {
  const r = riepilogo({ inizio: "", durata: null });
  const p = pagina(r);
  try {
    assert.match(testo(p.doc, ".pz-vuoto"), /non può ancora disegnare la settimana/);
    assert.match(testo(p.doc, ".pz-vuoto"), /manca la data d'inizio/);
    assert.match(testo(p.doc, ".pz-vuoto"), /Controlla data d'inizio, durata e schede/);
    p.doc.querySelector(".pz-vuoto .pz-vai").click();
    assert.deepEqual(p.chiamate, ["programma-1"]);
  } finally { p.dom.window.close(); }
});

test("259.5 caricamento dichiarato e nome programma passato dalla pagina", () => {
  assert.match(HTML, /id="pianificazione-viva"><p class="pz-caricamento">Pianificazione: leggo programma attivo/);
  assert.match(APP, /programma: rp\.profilo && rp\.profilo\.presente \? rp\.profilo\.nome : ""/);
});
