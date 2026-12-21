/* tests/250-progressioni-foto.test.mjs — passo 107 (21/12/2026)
 *
 * Alice: la tab «Progressioni» con la STRUTTURA della foto 13 — la linea dei
 * blocchi in cima con i mesi, sotto le barre del volume per settimana e la
 * linea dell'intensità, i separatori fra i blocchi, la legenda.
 *
 * Qui si fissano le tre regole del brief e le due cose che la pagina non deve
 * mai tornare a fare:
 *  1. l'intensità si legge dalle RIPETIZIONI (6, 8, 10, 12 RM): la percentuale
 *     di 1RM non compare in nessuna forma, né in pagina né in legenda né in un
 *     titolo. Le prove la cercano come testo e come sorgente;
 *  2. i blocchi sono quelli veri — i programmi letti con il loro nome e la loro
 *     data d'inizio — e una riga in pagina dice che i nomi dei mesocicli non
 *     sono nel dato;
 *  3. il volume è `contaSerieIntere`, lo stesso conto del Riepilogo volume:
 *     le settimane del blocco in corso escono identiche, non «quasi».
 * E la regola del disegno: una settimana senza ripetizioni INTERROMPE la linea
 * invece di farla scendere a zero.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";

import {
  numeroRipetizioni, ripetizioniDellaSettimana, rmPesato, settimaneDelBlocco,
  blocchiDellaLinea, segmentiIntensita, scalaRM, scalaSerie, mesiDelBlocco,
  periodoDellaLinea, FRASE_MESOCICLI, FRASE_RM, SETTIMANE_BLOCCO
} from "../comune/progressioni-dati.js";
import { renderProgressioni } from "../comune/vista-progressioni.js";
import { contaSerieIntere } from "../comune/serie-intere-b.js";
import { righeDalleSchede } from "../comune/volume-b.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const sorgenteConti = readFileSync(join(radice, "comune", "progressioni-dati.js"), "utf8");
const sorgenteVista = readFileSync(join(radice, "comune", "vista-progressioni.js"), "utf8");

/* ---------- le schede di prova -------------------------------------------- */

const settimana = (numero, serie, ripetizioni) => ({ settimana: numero, serie: serie, ripetizioni: ripetizioni });
const esercizio = (nome, muscolo, settimane) => ({ n: nome, muscolo: muscolo, settimane: settimane });
const scheda = (codice, esercizi) => ({ codice: codice, nome: "Scheda " + codice, esercizi: esercizi });

/* Otto settimane con le ripetizioni che scendono e le serie che salgono: è il
 * caso che la foto racconta. La settimana 4 del blocco in corso NON ha
 * ripetizioni: serve al buco della linea (e non è l'ultima, così il tratto dopo
 * il buco è lungo). */
function ottoSettimane(serieBase, ripetizioni, senzaRip) {
  const out = [];
  for (let w = 1; w <= 8; w += 1) {
    const serie = serieBase + (w > 4 ? 1 : 0);
    const rip = senzaRip && senzaRip.indexOf(w) !== -1 ? null : (ripetizioni[w - 1] || ripetizioni[ripetizioni.length - 1]);
    out.push(settimana(w, serie, rip));
  }
  return out;
}

const BLOCCO_CHIUSO = {
  id: "prg-vecchio",
  nome: "Full body settembre",
  inizio: "2026-09-07",
  durata: 8,
  attivo: false,
  ordine: "2026-09-01T09:00:00.000Z",
  schede: [
    scheda("A", [
      esercizio("Panca piana", "pettorali", ottoSettimane(4, [12, 12, 10, 10, 8, 8, 10, 10])),
      esercizio("Lento avanti", "spalle", ottoSettimane(3, [12, 12, 10, 10, 8, 8, 10, 10]))
    ]),
    scheda("B", [
      esercizio("Lat machine", "dorsali", ottoSettimane(3, [10, 10, 10, 10, 10, 10, 10, 10]))
    ])
  ]
};

const BLOCCO_ATTIVO = {
  id: "prg-attivo",
  nome: "Full body dicembre",
  inizio: "2026-10-26",
  durata: 8,
  attivo: true,
  ordine: "2026-10-20T09:00:00.000Z",
  schede: [
    scheda("A", [
      esercizio("Squat", "quadricipiti", ottoSettimane(4, [10, 10, 8, 8, 6, 6, 10, 10], [4])),
      esercizio("Pressa", "quadricipiti", ottoSettimane(3, [10, 10, 8, 8, 6, 6, 10, 10], [4]))
    ]),
    scheda("B", [
      esercizio("Hip thrust", "glutei", ottoSettimane(4, [12, 12, 10, 10, 10, 10, 12, 12], [4]))
    ])
  ]
};

/* Un blocco vecchio senza data d'inizio: sta sulla linea (le settimane si
 * contano), ma i mesi non si inventano. */
const BLOCCO_SENZA_DATA = {
  id: "prg-senza-data",
  nome: "Richiamo estivo",
  inizio: null,
  durata: 8,
  attivo: false,
  ordine: "2026-08-01T09:00:00.000Z",
  schede: [scheda("A", [esercizio("Curl manubri", "bicipiti", ottoSettimane(3, [12, 12, 12, 12, 10, 10, 10, 10]))])]
};

const GRUPPI = [BLOCCO_SENZA_DATA, BLOCCO_CHIUSO, BLOCCO_ATTIVO];

function paginaFinta(gruppi, opzioni) {
  const dom = new JSDOM("<!doctype html><html><body><div id=\"pv-vivo\"></div></body></html>");
  const doc = dom.window.document;
  const box = doc.getElementById("pv-vivo");
  const dati = renderProgressioni(doc, box, gruppi || GRUPPI, Object.assign({
    programma: "Full body dicembre",
    settimanaCorrente: 7
  }, opzioni || {}));
  return { dom: dom, doc: doc, box: box, dati: dati };
}

/* ======================================================================== */
/* 1. le ripetizioni                                                        */
/* ======================================================================== */

test("250.1 le ripetizioni si leggono come sono scritte: un intervallo vale il numero più basso", () => {
  assert.equal(numeroRipetizioni("10"), 10);
  assert.equal(numeroRipetizioni(10), 10);
  /* «8-10»: la ripetizione che devi fare almeno, quindi la più pesante. */
  assert.equal(numeroRipetizioni("8-10"), 8);
  assert.equal(numeroRipetizioni("8 / 10 / 12"), 8);
  assert.equal(numeroRipetizioni("12+"), 12);
  assert.equal(numeroRipetizioni(6.5), 6.5);
  /* Quello che non è un numero non diventa zero: resta «non c'è». */
  ["", null, undefined, "AMRAP", "max", "-", "  "].forEach((v) => {
    assert.equal(numeroRipetizioni(v), null, "«" + String(v) + "» non è una ripetizione e non deve diventare un numero");
  });
  /* Il campo della settimana si cerca in tutti i nomi che l'app usa. */
  assert.equal(ripetizioniDellaSettimana({ reps: "8-10" }), 8);
  assert.equal(ripetizioniDellaSettimana({ ripetizioni: "6" }), 6);
  assert.equal(ripetizioniDellaSettimana({ repsTesto: "12" }), 12);
  assert.equal(ripetizioniDellaSettimana({ serie: 4 }), null);
});

test("250.2 la ripetizione della settimana è la mediana pesata sulle serie, non una media di comodo", () => {
  /* Quattro serie da 6 e due da 12: la settimana vale 6 RM, non 8. */
  assert.equal(rmPesato([{ rm: 6, serie: 4 }, { rm: 12, serie: 2 }]), 6);
  /* Pari serie: vince il numero più basso (più pesante), che è già in ordine. */
  assert.equal(rmPesato([{ rm: 8, serie: 2 }, { rm: 6, serie: 2 }]), 8 - 2);
  /* Le serie a zero non pesano, e una settimana senza valori non ha una RM. */
  assert.equal(rmPesato([{ rm: 10, serie: 0 }]), null);
  assert.equal(rmPesato([]), null);
  assert.equal(rmPesato(null), null);
  /* Con tre esercizi (4×10, 3×8, 3×6) la mediana pesata è 8. */
  assert.equal(rmPesato([{ rm: 10, serie: 4 }, { rm: 8, serie: 3 }, { rm: 6, serie: 3 }]), 8);
});

/* ======================================================================== */
/* 2. il volume è quello del Riepilogo                                      */
/* ======================================================================== */

test("250.3 le serie per settimana sono le stesse del Riepilogo volume: contaSerieIntere, nessun secondo conto", () => {
  const blocco = settimaneDelBlocco(BLOCCO_ATTIVO.schede, { quante: 8 });
  assert.equal(blocco.quante, SETTIMANE_BLOCCO);
  /* Lo stesso conto, rifatto qui come lo fa la pagina del Riepilogo volume. */
  const riepilogo = contaSerieIntere(righeDalleSchede(BLOCCO_ATTIVO.schede), { quante: 8 });
  const sue = riepilogo.settimane.map((s) => s.serie);
  const mie = blocco.settimane.map((s) => s.serie);
  assert.deepEqual(mie, sue, "le serie del blocco non sono quelle del Riepilogo volume: " + mie.join(",") + " contro " + sue.join(","));
  assert.ok(mie.every((v) => v > 0), "il blocco di prova ha serie in tutte le settimane: " + mie.join(","));

  /* Il conto è quello del modulo del Riepilogo, non una copia: la vista e i
   * conti importano `contaSerieIntere`, non rifanno le somme. */
  assert.match(sorgenteConti, /from "\.\/serie-intere-b\.js"/, "i conti non usano il modulo delle serie intere");
  assert.doesNotMatch(sorgenteVista, /serie\s*\+\s*serie|reduce\(/,
    "la vista somma le serie per conto suo: il volume deve venire dal conto");
});

test("250.4 una settimana senza ripetizioni interrompe la linea invece di farla scendere a zero", () => {
  const blocco = settimaneDelBlocco(BLOCCO_ATTIVO.schede, { quante: 8 });
  const senzaRip = blocco.settimane[3];
  assert.equal(senzaRip.rm, null, "la settimana 4 non ha ripetizioni: la RM deve essere «non c'è», mai zero");
  assert.ok(senzaRip.serie > 0, "le serie di quella settimana ci sono lo stesso");

  const segmenti = segmentiIntensita(blocco.settimane);
  assert.equal(segmenti.length, 2, "con un buco la linea deve essere fatta di due tratti: " + segmenti.length);
  assert.deepEqual(segmenti[0].map((p) => p.numero), [1, 2, 3], "il primo tratto arriva al buco");
  assert.deepEqual(segmenti[1].map((p) => p.numero), [5, 6, 7, 8], "il secondo tratto riparte dopo il buco");

  /* E nella pagina: due tratti disegnati, nessun punto sullo zero. */
  const { box } = paginaFinta();
  const tratti = box.querySelectorAll("[data-linea]");
  assert.equal(tratti.length, 2, "la pagina deve disegnare due tratti, non uno che scende a zero");
  const punti = [...box.querySelectorAll("[data-punto]")].map((p) => p.getAttribute("data-punto"));
  /* Il buco cade sulla quarta settimana del blocco in corso: la ventesima
   * colonna della linea (due blocchi da otto prima, poi la quarta). */
  assert.equal(punti.indexOf("20"), -1, "sulla settimana senza ripetizioni non c'è un punto");
  /* Nessun punto sta sul fondo del grafico (la riga dello zero). */
  const fondo = box.querySelector('[data-asse="serie"][data-valore="0"]');
  const yZero = Number(fondo.getAttribute("y"));
  [...box.querySelectorAll("[data-punto]")].forEach((p) => {
    assert.ok(Number(p.getAttribute("cy")) < yZero - 4,
      "un punto della linea sta sullo zero: la linea è scesa invece di interrompersi");
  });
  /* La pagina lo dice anche a parole. */
  assert.match(String(box.textContent), /interrompe/i, "la pagina non spiega che la linea si interrompe");
});

/* ======================================================================== */
/* 3. l'intensità in RM, mai in %1RM                                        */
/* ======================================================================== */

test("250.5 l'asse dell'intensità è in RM e ha i numeri che scendono salendo", () => {
  const { box } = paginaFinta();
  const tacche = [...box.querySelectorAll('[data-asse="rm"]')];
  assert.ok(tacche.length >= 3, "l'asse dell'intensità deve avere le sue tacche: " + tacche.length);
  const valore = (t) => Number(t.getAttribute("data-valore"));
  const y = (t) => Number(t.getAttribute("y"));
  /* La tacca più in alto è il numero più basso (6 RM è più pesante di 12). */
  const ordinati = tacche.slice().sort((a, b) => valore(a) - valore(b));
  assert.ok(y(ordinati[0]) < y(ordinati[ordinati.length - 1]),
    "l'asse è rovesciato: 6 RM deve stare in alto, 12 RM in basso");
  /* Le tacche sono numeri di ripetizioni tondi intorno al prescritto. */
  assert.ok(valore(ordinati[0]) >= 4 && valore(ordinati[0]) <= 10, "la scala delle ripetizioni parte da un numero vero: " + valore(ordinati[0]));
  /* L'asse destro si chiama in chiaro. */
  assert.match(String(box.querySelector("svg").textContent), /Intensit/, "l'asse dell'intensità non è intitolato");
});

test("250.6 la percentuale di 1RM non c'è, in nessuna forma: né in pagina, né in legenda, né in un titolo", () => {
  const { box } = paginaFinta();
  const testo = String(box.textContent) + " " + [...box.querySelectorAll("[title]")].map((x) => x.getAttribute("title")).join(" ");
  assert.doesNotMatch(testo, /1RM|%1rm|% ?1rm/i, "la pagina nomina la percentuale di 1RM: " + testo.match(/.{0,40}(1RM).{0,40}/i));
  assert.doesNotMatch(sorgenteConti, /1RM/i, "i conti nominano 1RM");
  assert.doesNotMatch(sorgenteVista, /1RM/i, "la vista nomina 1RM");
  /* La legenda dice RM, e il piede spiega come si legge. */
  const legenda = box.querySelector("[data-legenda]").textContent;
  assert.match(legenda, /Intensit\u00e0 \(RM\)/, "la legenda non dice che l'intensità è in RM: " + legenda);
  assert.match(legenda, /Volume \(serie\)/, "la legenda non dice che le barre sono serie: " + legenda);
  const piede = box.querySelector('[data-piede="rm"]').textContent;
  assert.match(piede, /ripetizioni/, "il piede non dice che l'intensità sono le ripetizioni");
  assert.match(piede, /6 RM/, "il piede non nomina le ripetizioni vere");
  assert.equal(piede.indexOf("6 RM \u00e8 pi\u00f9 pesante di 12 RM") >= 0, true,
    "il piede non spiega perché l'asse scende salendo");
  assert.equal(FRASE_RM.indexOf("1RM"), -1);
});

test("250.7 le barre sono le serie di ogni settimana, con il numero sotto e il totale dichiarato", () => {
  const { box, dati } = paginaFinta();
  const colonne = [...box.querySelectorAll("[data-col]")];
  assert.equal(colonne.length, dati.quanteSettimane, "una colonna per settimana: " + colonne.length);
  /* La numerazione è continua lungo la linea, come nella foto (01…24). */
  const etichette = [...box.querySelectorAll("[data-etichetta-settimana]")].map((x) => x.textContent);
  assert.equal(etichette[0], "01");
  assert.equal(etichette[etichette.length - 1], String(dati.quanteSettimane).padStart(2, "0"));
  /* Ogni barra porta il suo numero, e nessuna barra ha un'altezza inventata. */
  const barre = [...box.querySelectorAll("[data-barra]")].map((b) => Number(b.getAttribute("data-barra")));
  assert.deepEqual(barre, dati.settimane.map((s) => s.serie), "le barre non sono le serie delle settimane");
  /* Il totale della testata è la somma delle barre, dichiarata. */
  const totale = box.querySelector(".pv-tot").textContent;
  assert.match(totale, new RegExp(String(barre.reduce((a, b) => a + b, 0)) + " serie"), "il totale non è la somma delle barre: " + totale);
  /* Le scale non si inventano un tetto tondo che nasconde il massimo. */
  const scala = scalaSerie(barre);
  assert.ok(scala.massimo >= Math.max.apply(null, barre), "il tetto dell'asse taglia il massimo");
  const rm = scalaRM(dati.settimane.map((s) => s.rm));
  assert.ok(rm.max >= 10, "la scala delle ripetizioni deve arrivare alle settimane vere: " + rm.max);
});

/* ======================================================================== */
/* 4. i blocchi                                                             */
/* ======================================================================== */

test("250.8 i blocchi sono i programmi veri, con il nome, lo stato e i mesi dalla data d'inizio", () => {
  const { box, dati } = paginaFinta();
  assert.equal(dati.blocchi.length, 3, "i tre blocchi di prova devono stare sulla linea");
  const pezzi = [...box.querySelectorAll("[data-blocco]")].map((x) => x.getAttribute("data-blocco"));
  assert.deepEqual(pezzi, ["prg-senza-data", "prg-vecchio", "prg-attivo"], "l'ordine dei blocchi non è quello del tempo: " + pezzi.join(","));
  assert.match(String(box.textContent), /Full body dicembre/, "il blocco non porta il suo nome vero");
  assert.match(String(box.textContent), /Full body settembre/);
  /* Lo stato: il blocco in corso si vede, i chiusi anche. */
  const attivo = box.querySelector('[data-blocco="prg-attivo"]');
  assert.ok(attivo.className.indexOf("on") !== -1, "il blocco in corso non è segnato");
  assert.match(String(attivo.textContent), /in corso/);
  assert.match(String(box.querySelector('[data-blocco="prg-vecchio"]').textContent), /chiuso/);
  /* I separatori: uno in meno dei blocchi. */
  assert.equal(box.querySelectorAll("[data-separatore]").length, 2, "i separatori fra i blocchi non sono quelli giusti");
  assert.equal(box.querySelectorAll("[data-divisore]").length, 2, "nel grafico mancano i tratteggi dei confini");

  /* I mesi vengono dalla data d'inizio del blocco, non da oggi. */
  const mesi = [...box.querySelectorAll("[data-mese]")].map((m) => m.textContent);
  assert.ok(mesi.indexOf("SET '26") !== -1, "mancano i mesi del blocco di settembre: " + mesi.join(" "));
  assert.ok(mesi.indexOf("OTT '26") !== -1, "mancano i mesi del blocco di dicembre: " + mesi.join(" "));
  const senzaData = box.querySelector('[data-blocco="prg-senza-data"]');
  assert.ok(senzaData, "il blocco senza data deve stare lo stesso sulla linea");
  assert.match(String(box.textContent), /data non registrata/i, "un blocco senza data d'inizio deve dirlo, non inventare un mese");
  /* E la riga che dice dove finisce il dato. */
  assert.match(String(box.textContent), /mesocicli/, "la pagina non dice che i nomi dei mesocicli non sono nel dato");
  assert.ok(String(box.textContent).indexOf(FRASE_MESOCICLI) !== -1, "la frase sui mesocicli non è quella dichiarata");
});

test("250.9 la linea si ferma al tetto delle settimane e dice chi resta fuori", () => {
  const stretto = blocchiDellaLinea(GRUPPI, { settimaneMassime: 10 });
  assert.equal(stretto.blocchi.length, 1, "con dieci colonne ci sta un blocco solo: " + stretto.blocchi.length);
  assert.equal(stretto.blocchi[0].attivo, true, "quello che resta è sempre il blocco in corso");
  assert.equal(stretto.fuori.length, 2, "i blocchi tagliati fuori devono essere detti: " + stretto.fuori.length);
  stretto.fuori.forEach((f) => assert.match(f.motivo, /settimane della linea/, "il motivo del taglio non è chiaro: " + f.motivo));

  /* Senza blocco in corso non si disegna la linea di nessuno. */
  const senzaAttivo = blocchiDellaLinea([BLOCCO_CHIUSO], {});
  assert.equal(senzaAttivo.blocchi.length, 0);
  assert.equal(senzaAttivo.fuori.length, 1);
  /* Un blocco senza schede non si finge: resta fuori e lo dice. */
  const senzaSchede = blocchiDellaLinea([{ id: "x", nome: "vuoto", attivo: true, schede: [] }], {});
  assert.equal(senzaSchede.blocchi.length, 0);
  assert.match(senzaSchede.fuori[0].motivo, /nessuna scheda/);
});

test("250.10 le settimane di un blocco sono al massimo otto, come le S1–S8 del Riepilogo", () => {
  const lungo = settimaneDelBlocco(BLOCCO_ATTIVO.schede, { quante: 12 });
  assert.equal(lungo.quante, 8, "un blocco più lungo di otto settimane si legge su otto, come il Riepilogo");
  const corto = settimaneDelBlocco(BLOCCO_ATTIVO.schede, { quante: 5 });
  assert.equal(corto.quante, 5, "un blocco che dichiara cinque settimane si legge su cinque");
  /* I mesi si fermano alle settimane del blocco, non al calendario. */
  const blocco = blocchiDellaLinea(GRUPPI, {}).blocchi[1];
  const mesi = mesiDelBlocco(blocco);
  assert.ok(mesi.length >= 1, "un blocco con la data d'inizio deve avere i suoi mesi");
  assert.equal(mesi[0].da, 1, "il primo mese parte dalla prima settimana");
  assert.equal(mesiDelBlocco({ inizio: "non una data" }).length, 0, "una data storta non produce mesi");
  /* Il periodo scritto in testata viene dalle date vere. */
  const periodo = periodoDellaLinea(blocchiDellaLinea(GRUPPI, {}).blocchi);
  assert.match(periodo.da, /07\/09\/2026/, "il periodo non parte dal primo blocco con una data: " + periodo.da);
  assert.match(periodo.a, /14\/12\/2026/, "il periodo non finisce con l'ultima settimana del blocco in corso: " + periodo.a);
});

/* ======================================================================== */
/* 5. la pagina: montaggio, vuoto, stile                                    */
/* ======================================================================== */

test("250.11 senza programmi la pagina dice perché è vuota e non inventa numeri", () => {
  const { box, dati } = paginaFinta([], {});
  assert.equal(dati.blocchi.length, 0);
  const vuoto = box.querySelector("[data-pagina-vuota]");
  assert.ok(vuoto, "manca la riga che dice perché la pagina è vuota");
  assert.match(String(vuoto.textContent), /Nessun programma letto/, "il vuoto non dice il motivo: " + vuoto.textContent);
  assert.equal(box.querySelectorAll("[data-barra]").length, 0, "senza blocchi non ci sono barre");
  assert.equal(box.querySelectorAll("[data-blocco]").length, 0, "senza blocchi non ci sono blocchi");
});

test("250.12 il punto di montaggio è nella tab Progressioni, sopra la libreria, e la libreria resta", () => {
  const inizio = pagina.indexOf('id="pag-progressioni"');
  assert.ok(inizio > 0, "manca la sezione Progressioni");
  const dopo = pagina.slice(inizio, inizio + 200000);
  const pv = dopo.indexOf('id="pv-vivo"');
  const libreria = dopo.indexOf('id="pr-libgrid"');
  assert.ok(pv > 0, "manca il punto di montaggio #pv-vivo");
  assert.ok(libreria > pv, "la libreria delle progressioni deve restare sotto la pagina nuova");
  /* La pagina nuova è agganciata al modulo della vista, non a un disegno a mano. */
  const app = readFileSync(join(radice, "desktop", "app-v31.js"), "utf8");
  assert.match(app, /from "\.\.\/comune\/vista-progressioni\.js"/, "l'app non carica la vista delle Progressioni");
  assert.match(app, /renderProgressioni\(doc, doc\.querySelector\("#pv-vivo"\)/, "l'app non monta la pagina nel suo punto");
  assert.match(app, /BD_RIDISEGNA_PROGRESSIONI/, "l'app non lascia un modo per ridisegnare la pagina");
});

test("250.13 lo stile nuovo non scrive colori a mano e la pagina si stringe sotto i 760 px", () => {
  const inizio = pagina.indexOf("passo 107 · Progressioni nella forma della foto 13");
  assert.ok(inizio > 0, "manca il blocco di stile del passo 107");
  const blocco = pagina.slice(inizio, pagina.indexOf("</style>", inizio));
  const esadecimali = blocco.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  assert.deepEqual(esadecimali, [], "colori scritti a mano: " + esadecimali.join(", "));
  ["--purple", "--pink", "--lav", "--surface", "--linea"].forEach((token) => {
    assert.ok(blocco.includes("var(" + token + ")"), "il blocco non usa il token " + token);
  });
  assert.match(blocco, /@media\(max-width:760px\)/, "manca la regola per la pagina stretta");
});

test("250.14 i conti non aprono letture proprie: usano le schede che la pagina ha già", () => {
  [sorgenteConti, sorgenteVista].forEach((sorgente) => {
    assert.doesNotMatch(sorgente, /firestore|getDocs|collection\(|onSnapshot|localStorage/i,
      "un modulo delle Progressioni apre una lettura sua");
  });
  assert.doesNotMatch(sorgenteConti, /writeBatch|\.set\(|\.add\(/, "i conti scrivono qualcosa");
});
