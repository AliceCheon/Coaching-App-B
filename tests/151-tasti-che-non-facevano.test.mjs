/* Guardia 151 (passo 21): i tasti che sembravano cliccabili e non lo erano.
 *
 *  151.1  «Apri analisi completa» punta a una voce che esiste (riepilogo-volume),
 *         e il vecchio valore `volume` non c'è più
 *  151.2  la coppia «Pesate / Mesi» è uscita da Monitor peso
 *  151.3  la data di una seduta (.lb-link[data-lb]) porta all'Archivio
 *  151.4  il cambio «Solo diretto / Diretto + indiretto» del Riepilogo volume
 *         non solleva «Assignment to constant variable» e cambia quello che si legge
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const sorgente = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const codice = readFileSync(join(radice, "desktop", "app-v31.js"), "utf8")
  + readFileSync(join(radice, "comune", "vista-volume.js"), "utf8");

test("151.1 «Apri analisi completa» punta a una pagina che c'è", () => {
  const dom = new JSDOM(sorgente, { runScripts: "outside-only" });
  const doc = dom.window.document;
  /* Passo 88: il primo [data-vai] della pagina ora è il rimando della
   * Dashboard a Salute e recupero; il tasto in prova è quello col suo testo. */
  const tasto = [...doc.querySelectorAll('[data-vai]')].find((t) => /Apri analisi completa/.test(t.textContent));
  assert.ok(tasto, "manca il tasto «Apri analisi completa»");
  const bersaglio = tasto.dataset.vai;
  assert.ok(doc.querySelector('.voce[data-vista="' + bersaglio + '"]'), "nessuna voce del menu si chiama «" + bersaglio + "»: il tocco cadrebbe nel vuoto");
  assert.equal(bersaglio, "riepilogo-volume");
});

test("151.2 le medie per mese sono in Monitor annuale, non una coppia di linguette (passo 102)", () => {
  const dom = new JSDOM(sorgente, { runScripts: "outside-only" });
  const doc = dom.window.document;
  /* Passo 102 — la foto 07 ha UNA tabella («Ultime pesate»): la coppia
   * «Pesate / Mesi» esce da Monitor peso, ma i mesi non si perdono — stanno
   * nella carta «Peso medio per mese» di Monitor annuale, che conta con lo
   * stesso perMese. Se un giorno la coppia torna, questo test lo dice. */
  assert.equal(doc.querySelector("#pag-monitor-peso .mp-tab"), null, "sono tornate le linguette «Pesate / Mesi»");
  assert.match(sorgente, /Peso medio per mese/, "manca la carta dei mesi in Monitor annuale");
  assert.match(sorgente, /P\.perMese\(st\)/, "il pittore non conta più i mesi per Monitor annuale");
});

test("151.3 la data di una seduta porta all'Archivio", () => {
  assert.equal(codice.includes('closest(".lb-link[data-lb]")'), true, "manca il gestore della data di seduta");
  assert.match(codice, /voce\[data-vista="archivio"\]/, "il gestore non porta all'Archivio");
});

test("151.4 il selettore della scheda nel Riepilogo volume cambia quello che si legge", async () => {
  /* Passo 43 (30/11/2026): lo switch diretto/indiretto e' uscito insieme ai
   * mezzi punti. Il controllo che deve davvero cambiare cosa si legge adesso e'
   * il selettore della scheda: «Tutte / Scheda A / Scheda B». */
  const { renderVolume } = await import(join(radice, "comune", "vista-volume.js"));
  const dom = new JSDOM("<div id=\"c\"></div>");
  const doc = dom.window.document;
  const contenitore = doc.getElementById("c");
  const scheda = (codice, nome, esercizio, muscolo, serie) => ({
    codice: codice,
    nome: nome,
    esercizi: [{
      id: "ex-" + codice,
      nome: esercizio,
      muscolo: muscolo,
      prescrizione: { elencoSettimane: [{ numero: 1, settimana: 1, serie: String(serie), ripetizioni: "10" }] }
    }]
  });
  const schede = [scheda("A", "Dorsali e braccia", "Lat machine", "dorsali", 4),
    scheda("B", "Petto e spalle", "Panca piana", "pettorali", 6)];
  renderVolume(doc, contenitore, schede, { quante: 1, programma: "Prova" });
  const prima = contenitore.textContent;
  assert.match(prima, /Dorsali/, "la scheda A deve contare: " + prima.slice(0, 120));
  assert.match(prima, /Pettorali/, "la scheda B deve contare: " + prima.slice(0, 120));
  const tasti = [...contenitore.querySelectorAll("[data-scelta-scheda] button")];
  assert.equal(tasti.length >= 3, true, "manca il selettore della scheda (Tutte / A / B)");
  const b = tasti.filter((x) => x.getAttribute("data-scheda") === "B")[0];
  assert.ok(b, "manca il tasto «Scheda B»");
  let errore = null;
  try { b.click(); } catch (e) { errore = e; }
  assert.equal(errore, null, "il tocco solleva: " + (errore && errore.message));
  const dopo = contenitore.textContent;
  assert.notEqual(dopo, prima, "il tocco non cambia niente: il selettore è morto");
  assert.match(dopo, /scheda B/, "dopo il tocco la pagina non dice più quale scheda conta: " + dopo.slice(0, 160));
  assert.equal(/Dorsali/.test(dopo), false, "con la scheda B accesa conta ancora la scheda A");
});
