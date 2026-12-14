/* tests/241-muscoli-cliccabili.test.mjs — passo 100 (14/12/2026)
 *
 * Alice, 14/12: «non mi piace che il corpo umano e' solo un'immagine, vorrei
 * che ogni singolo muscolo fosse cliccabile e mi dovrebbero uscire i valori di
 * volume, in quale esercizi compare e in quale scheda, le serie, le ripetizioni
 * e anche prendere i dati dal logbook per le note, rir rpe carichi».
 *
 * Cosa deve restare vero, e che qui si controlla:
 *  - un muscolo della figura si apre col clic e con la tastiera (Tab + Invio),
 *    e apre il pannello del distretto giusto;
 *  - una riga dell'elenco senza figura apre lo STESSO pannello, e il pannello
 *    dice che quella figura non c'e';
 *  - il volume del pannello e' il conto del Riepilogo volume (non un secondo
 *    conto): gli stessi numeri, presi dallo stesso `conto`;
 *  - la prescrizione e' quella scritta nella scheda («4 × 8-10»), non
 *    ricalcolata; una settimana che il documento non porta lo dice;
 *  - dal Logbook: carico, RIR, RPE e nota, e dove manca si scrive «non
 *    registrato» — mai un trattino muto;
 *  - un distretto senza sedute lo dice in una riga, non con caselle vuote;
 *  - lo stile nuovo non introduce colori: solo i nostri token.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";

import { renderSpecializzazione } from "../comune/vista-specializzazione.js";
import { renderVolume } from "../comune/vista-volume.js";
import {
  datiDistretto, eserciziDelDistretto, seduteDelDistretto, mediaSettimana, testoPrescrizione,
  apriPannelloDistretto, SEDUTE_MOSTRATE
} from "../comune/distretto-pannello.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");

/* ---------- i dati di prova ---------------------------------------------- */

const sett = (n, sets, reps) => ({ week: n, sets, reps, rest: { seconds: 90 }, type: "normal", note: "", source: "manual" });
const otto = (sets, reps) => Array.from({ length: 8 }, (_, i) => sett(i + 1, sets, reps));

/* Un esercizio nella forma normalizzata di schede-v2.js (è quella che arriva
 * alla pagina dal riepilogo del programma). */
const esercizio = (id, nome, muscolo, sets, reps) => ({
  id: id, nome: nome, muscolo: muscolo,
  prescrizione: {
    serie: String(sets), ripetizioni: reps,
    elencoSettimane: otto(sets, reps).map((w, i) => ({ numero: i + 1, settimana: i + 1, serie: String(w.sets), ripetizioni: w.reps }))
  }
});

const SCHEDE = [
  { codice: "A", nome: "Spinta", esercizi: [
    esercizio("a1", "Panca_piana", "pettorali", 4, "8-10"),
    esercizio("a2", "Croci_manubri", "pettorali", 3, "12"),
    esercizio("a3", "Lento_avanti", "spalle", 4, "8")
  ] },
  { codice: "B", nome: "Gambe", esercizi: [
    esercizio("b1", "Squat", "quadricipiti", 4, "8-10"),
    esercizio("b2", "Stacco_rumeno", "femorali", 3, "10"),
    esercizio("b3", "Leg_curl", "femorali", 3, "12"),
    esercizio("b4", "Curl_manubri", "bicipiti", 3, "12")
  ] }
];

/* Le sedute nella forma del Logbook (`ex: [{n, np, cs}]`), dalla più recente.
 * La seconda Panca non porta né RIR né RPE né nota: serve a provare il «non
 * registrato». */
const SEDUTE = [
  { d: "07/12/2026", sc: "A", ex: [
    { n: "Panca_piana", np: "Panca piana", cs: [[70, 8, 8, 1], [70, 8, 8, 1], [70, 7, null, 2]] },
    { n: "Croci_manubri", np: "Croci manubri", cs: [[14, 12, null, null]] },
    { n: "Squat", np: "Squat", cs: [[80, 8, 9, 1]] }
  ] },
  { d: "30/11/2026", sc: "B", ex: [
    { n: "Panca_piana", np: "Panca piana", cs: [[67.5, 8, null, null]] },
    { n: "Leg_curl", np: "Leg curl", cs: [[45, 12, 8, 2]] }
  ] }
];

const OPZIONI = { quante: 8, programma: "Prova", settimanaCorrente: 4, sedute: SEDUTE, rotazione: ["A", "B"], giorniSettimana: 4 };

function paginaFinta(opzioni) {
  const dom = new JSDOM("<!doctype html><html><body><div id=\"p\"></div></body></html>");
  const doc = dom.window.document;
  const box = doc.querySelector("#p");
  const calcolo = renderSpecializzazione(doc, box, SCHEDE, opzioni || OPZIONI);
  return { dom, doc, box, calcolo };
}

const dato = (doc, nome) => doc.querySelector('[data-pannello] [data-distretto]') && nome;
const pannello = (doc) => doc.querySelector("[data-pannello]");
const pezzo = (doc, codice) => doc.querySelector('.sg-m[data-cod="' + codice + '"]');
const riga = (box, distretto) => Array.from(box.querySelectorAll(".sg-riga")).find((x) => x.getAttribute("data-distretto") === distretto);

/* ======================================================================== */

/* 241.1 — il muscolo acceso si clicca e apre il pannello del distretto giusto. */
test("241.1 clic su un muscolo della figura apre il pannello giusto, con i suoi numeri", () => {
  const { doc, box, calcolo } = paginaFinta();
  const muscolo = pezzo(doc, "P");
  assert.ok(muscolo, "manca il pezzo dei pettorali nella figura");
  assert.ok(muscolo.classList.contains("sg-m-clic"), "il muscolo acceso non è cliccabile");
  assert.equal(muscolo.getAttribute("role"), "button", "il muscolo non è un tasto per la tastiera");
  assert.equal(muscolo.getAttribute("tabindex"), "0", "il muscolo non si raggiunge con Tab");

  muscolo.onclick({ stopPropagation() {} });
  const p = pannello(doc);
  assert.ok(p, "il clic sul muscolo non ha aperto il pannello");
  assert.equal(p.getAttribute("data-distretto"), "Pettorali", "pannello di un altro distretto: " + p.getAttribute("data-distretto"));

  const voce = calcolo.conto.distretti.find((d) => d.distretto === "Pettorali");
  assert.ok(voce, "i pettorali devono essere in classifica");
  assert.equal(p.querySelector("[data-volume-serie-totali]").getAttribute("data-volume-serie-totali"), String(voce.serie),
    "le serie nel blocco non sono quelle del conto");
  assert.equal(p.querySelector("[data-volume-serie-settimana]").getAttribute("data-volume-serie-settimana"),
    String(Math.round((voce.serie / calcolo.conto.settimaneContate) * 10) / 10).replace(".", ","),
    "la serie a settimana non è la media del conto");
  assert.equal(p.querySelector("[data-volume-settimane]").getAttribute("data-volume-settimane"),
    String(calcolo.conto.settimaneContate), "le settimane contate non sono quelle del conto");

  /* gli esercizi che lo toccano, con il ruolo */
  const diretti = Array.from(p.querySelectorAll('[data-ruolo="diretto"]')).map((x) => x.getAttribute("data-esercizio"));
  assert.deepEqual(diretti.sort(), ["Croci_manubri", "Panca_piana"], "esercizi diretti dei pettorali: " + diretti.join(", "));
});

/* 241.2 — una riga senza figura apre lo stesso pannello, e lo dice. */
test("241.2 una riga senza figura apre lo stesso pannello e dichiara che la figura non c'è", () => {
  const { doc, box } = paginaFinta();
  /* Passo 101 — femorali e addominali hanno ora la loro forma; senza figura
   * restano bicipiti e tricipiti. */
  const bicipiti = riga(box, "Bicipiti");
  assert.ok(bicipiti, "manca la riga dei bicipiti");
  assert.equal(pezzo(doc, "B"), null, "i bicipiti non devono avere un pezzo nella figura");
  assert.ok(pezzo(doc, "E"), "i femorali adesso hanno la loro forma");

  bicipiti.onclick();
  const p = pannello(doc);
  assert.ok(p, "la riga senza figura non ha aperto il pannello");
  assert.equal(p.getAttribute("data-distretto"), "Bicipiti", "pannello sbagliato: " + p.getAttribute("data-distretto"));
  assert.match(p.textContent, /senza figura nel disegno/i, "il pannello non dice che il distretto non ha una figura");
  const nomi = Array.from(p.querySelectorAll('[data-ruolo="diretto"]')).map((x) => x.getAttribute("data-esercizio"));
  assert.deepEqual(nomi.sort(), ["Curl_manubri"], "esercizi dei bicipiti: " + nomi.join(", "));
});

/* 241.3 — da tastiera: Tab arriva al muscolo, Invio lo apre, Esc chiude e il
 * fuoco torna da dove è partito. */
test("241.3 da tastiera funziona: Invio apre, Esc chiude e riporta il fuoco", () => {
  const { dom, doc, box } = paginaFinta();
  const muscolo = pezzo(doc, "P");
  muscolo.focus();
  assert.equal(doc.activeElement, muscolo, "il muscolo non prende il fuoco");
  muscolo.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  const p = pannello(doc);
  assert.ok(p, "Invio sul muscolo non ha aperto il pannello");
  assert.equal(p.getAttribute("data-distretto"), "Pettorali");
  /* il fuoco va al tasto di chiusura: chi arriva da tastiera sa dove è */
  assert.equal(doc.activeElement, p.querySelector(".dp-x"), "il fuoco non è finito sulla chiusura");

  doc.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.equal(pannello(doc), null, "Esc non ha chiuso il pannello");
  assert.equal(doc.activeElement, muscolo, "il fuoco non è tornato al muscolo");

  /* e la riga: Invio sul tasto apre, come un clic */
  const spalle = riga(box, "Spalle");
  spalle.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  assert.ok(pannello(doc), "Invio sulla riga non ha aperto il pannello");
  doc.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
});

/* 241.4 — i numeri del volume sono quelli del Riepilogo volume, non un secondo
 * conto. Si confrontano i due disegni con gli stessi dati. */
test("241.4 il volume del pannello coincide con la tabella del Riepilogo volume", () => {
  const { doc } = paginaFinta();
  const volume = doc.createElement("div");
  renderVolume(doc, volume, SCHEDE, { quante: 8, programma: "Prova", settimanaCorrente: 4 });

  pezzo(doc, "P").onclick({ stopPropagation() {} });
  const p = pannello(doc);
  const cellaTotale = volume.querySelector('[data-distretto="Pettorali"] [data-tcol="totale"]');
  const cellaMedia = volume.querySelector('[data-distretto="Pettorali"] [data-tcol="media"]');
  assert.ok(cellaTotale && cellaMedia, "la tabella del Riepilogo volume non ha la riga dei pettorali");
  assert.equal(p.querySelector("[data-volume-serie-totali]").getAttribute("data-volume-serie-totali"),
    cellaTotale.textContent.trim(), "serie nel blocco diverse dalla tabella del volume");
  assert.equal(p.querySelector("[data-volume-serie-settimana]").getAttribute("data-volume-serie-settimana"),
    cellaMedia.textContent.trim(), "media a settimana diversa dalla tabella del volume");
});

/* 241.5 — nessuna seduta nel Logbook: una riga, non caselle vuote. */
test("241.5 un distretto senza sedute lo dice in una riga", () => {
  const { doc, box } = paginaFinta({ quante: 8, programma: "Prova", settimanaCorrente: 4, sedute: [], rotazione: ["A", "B"] });
  riga(box, "Pettorali").onclick();
  const p = pannello(doc);
  const vuoto = p.querySelector("[data-nessuna-seduta]");
  assert.ok(vuoto, "manca la riga «nessuna seduta»");
  assert.match(vuoto.textContent, /Nessuna seduta nel Logbook/i, "la riga non dice che non ci sono sedute: " + vuoto.textContent);
  assert.equal(p.querySelectorAll("[data-seduta]").length, 0, "con zero sedute non devono comparire righe di seduta");
});

/* 241.6 — dal Logbook: carico, RIR, RPE, nota; dove manca, «non registrato». */
test("241.6 il Logbook porta carico, RIR, RPE e nota, e dice cosa manca", () => {
  const { doc } = paginaFinta();
  pezzo(doc, "P").onclick({ stopPropagation() {} });
  const p = pannello(doc);
  const sedute = Array.from(p.querySelectorAll("[data-seduta]"));
  assert.ok(sedute.length >= 2, "il pannello deve mostrare le ultime sedute: " + sedute.length);

  /* la più recente: Panca 70 kg × 8, RIR 2 (dalla terza serie), RPE 8 */
  const prima = sedute[0];
  assert.match(prima.textContent, /70 kg/, "manca il carico della seduta: " + prima.textContent);
  assert.match(prima.textContent, /RIR 2/, "manca il RIR: " + prima.textContent);
  assert.match(prima.textContent, /RPE 8/, "manca l'RPE: " + prima.textContent);
  assert.match(prima.textContent, /nota: non registrato/i, "una nota che non c'è deve dirlo: " + prima.textContent);

  /* la seduta del 30/11 non porta né RIR né RPE: lo dice, non mette un trattino */
  const vecchia = sedute.find((x) => /30\/11\/2026/.test(x.textContent));
  assert.ok(vecchia, "manca la seduta del 30/11");
  assert.match(vecchia.textContent, /RIR non registrato/i, "RIR mancante non dichiarato: " + vecchia.textContent);
  assert.match(vecchia.textContent, /RPE non registrato/i, "RPE mancante non dichiarato: " + vecchia.textContent);
  assert.equal(/RIR\s*—/.test(vecchia.textContent), false, "un trattino muto al posto del RIR");
  assert.ok(sedute.length <= SEDUTE_MOSTRATE, "il pannello mostra più sedute del dichiarato");
});

/* 241.7 — la prescrizione è quella scritta nella scheda. */
test("241.7 serie e ripetizioni prescritte come stanno scritte", () => {
  assert.equal(testoPrescrizione({ serie: "4", ripetizioni: "8-10" }), "4 \u00d7 8-10");
  assert.equal(testoPrescrizione({ serie: "3", ripetizioni: "12" }), "3 \u00d7 12");
  assert.equal(testoPrescrizione({ sets: 4, reps: "8" }), "4 \u00d7 8", "la forma grezza (sets/reps) non si legge");

  const { doc } = paginaFinta();
  pezzo(doc, "P").onclick({ stopPropagation() {} });
  const p = pannello(doc);
  const testo = p.textContent.replace(/\s+/g, " ");
  assert.match(testo, /4 \u00d7 8-10/, "manca la prescrizione della panca: " + testo.slice(0, 400));
  assert.match(testo, /3 \u00d7 12/, "manca la prescrizione delle croci");
  assert.match(testo, /settimana 4/, "il pannello non dice a quale settimana si riferisce");

  /* Una settimana che il documento non porta: si dichiara, non si inventa. */
  const soloDue = [{ codice: "A", nome: "Spinta", esercizi: [{
    id: "x1", nome: "Panca_piana", muscolo: "pettorali",
    prescrizione: { serie: "4", ripetizioni: "8", elencoSettimane: [
      { numero: 1, settimana: 1, serie: "4", ripetizioni: "8" },
      { numero: 2, settimana: 2, serie: "4", ripetizioni: "8" }
    ] }
  }] }];
  const righe = eserciziDelDistretto(soloDue, "Pettorali", { settimana: 6 });
  assert.equal(righe.length, 1);
  assert.equal(righe[0].prescrizione.testo, "", "una settimana non scritta non porta prescrizione");
  assert.equal(righe[0].prescrizione.mancante, true, "la settimana mancante non è dichiarata");
});

/* 241.8 — il pannello legge il conto che riceve: non rifà il conto. */
test("241.8 il volume viene dal conto ricevuto, non da un secondo conto", () => {
  const conto = {
    settimaneContate: 4,
    distretti: [{ distretto: "Pettorali", serie: 99, esercizi: ["Panca piana"], settimane: [] }],
    secondari: [{ distretto: "Pettorali", serie: 12, esercizi: ["Panca piana"], settimane: [] }]
  };
  const dati = datiDistretto({ distretto: "Pettorali", schede: SCHEDE, conto: conto, rotazione: ["A", "B"], settimana: 2 });
  assert.equal(dati.volume.serieTotali, 99, "il pannello non legge le serie dal conto: " + dati.volume.serieTotali);
  assert.equal(dati.volume.serieSettimana, 24.8, "la media non è quella del conto: " + dati.volume.serieSettimana);
  assert.equal(dati.volume.settimaneContate, 4);
  assert.equal(dati.volume.serieSecondarie, 12, "i secondari non vengono dal conto");
  assert.equal(dati.settimana, 2);
  /* e la regola della media è una sola: la stessa del Riepilogo volume */
  assert.equal(mediaSettimana(99, 4), 24.8);
  assert.equal(mediaSettimana(0, 0), 0, "senza settimane la media non si divide per zero");

  /* il modulo del pannello è quello che la pagina chiama: nessuna copia */
  const vista = readFileSync(join(radice, "comune", "vista-specializzazione.js"), "utf8");
  assert.match(vista, /from "\.\/distretto-pannello\.js"/, "la pagina non usa il modulo del pannello");
  assert.match(vista, /apriPannelloDistretto\(/, "la pagina non apre il pannello del modulo");
  assert.match(vista, /conto: calcolo\.conto/, "la pagina non passa il suo conto al pannello");
});

/* 241.9 — niente colori nuovi: solo token, e il muscolo acceso si illumina. */
test("241.9 lo stile del pannello usa i nostri token, e il muscolo si illumina", () => {
  const inizio = pagina.indexOf("passo 100 · il pannello di un distretto");
  assert.ok(inizio > 0, "manca il blocco di stile del passo 100");
  const blocco = pagina.slice(inizio, pagina.indexOf("</style>", inizio));
  const esadecimali = blocco.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  assert.deepEqual(esadecimali, [], "colori scritti a mano nel blocco nuovo: " + esadecimali.join(", "));
  assert.match(blocco, /\.sg-m-clic:hover,\.sg-m-clic:focus-visible\{filter:drop-shadow/, "il muscolo acceso non si illumina al passaggio");
  assert.match(blocco, /\.dp-velo\{position:fixed/, "manca lo sfondo del pannello");
  assert.match(blocco, /@media\(max-width:560px\)/, "il pannello non ha la forma stretta per il telefono");
});

/* 241.10 — la lettura delle sedute è una funzione sola, e prende solo le sedute
 * degli esercizi del distretto. */
test("241.10 le sedute del distretto sono solo quelle dei suoi esercizi", () => {
  const sedute = seduteDelDistretto(SEDUTE, ["Panca_piana"], { quante: 5 });
  assert.equal(sedute.length, 2, "sedute della panca: " + sedute.length);
  assert.deepEqual(sedute.map((s) => s.esercizio), ["Panca piana", "Panca piana"]);
  assert.equal(sedute[0].kg, 70, "il carico è quello della serie più pesante: " + sedute[0].kg);
  assert.equal(sedute[0].ripetizioni, 8);
  assert.equal(sedute[0].rir, 2, "il RIR è quello dell'ultima serie che lo scrive");
  assert.equal(sedute[1].kg, 67.5);
  assert.equal(sedute[1].rir, null, "senza RIR resta null, non zero");
  assert.equal(seduteDelDistretto(SEDUTE, ["Esercizio_inesistente"]).length, 0);
});

/* 241.11 — il pannello si riusa dove il conto ha un'altra forma (Stress, conto
 * vecchio 1 / 0,5): i numeri si passano, il codice non si copia. */
test("241.11 il pannello accetta i numeri del volume anche da un conto diverso", () => {
  const dati = datiDistretto({
    distretto: "Pettorali",
    schede: SCHEDE,
    volume: { serieTotali: 22.5, serieSecondarie: 7.5, settimaneContate: 8 },
    rotazione: ["A", "B"]
  });
  assert.equal(dati.volume.serieTotali, 22.5, "i numeri passati non arrivano al pannello");
  assert.equal(dati.volume.serieSecondarie, 7.5);
  assert.equal(dati.volume.serieSettimana, 2.8, "22,5 / 8 = 2,8");
  assert.equal(dati.volume.registrato, true);
});

/* 241.12 — il distretto scelto si accende anche sulla figura, quando ha una
 * forma: chi non ce l'ha resta senza, e la pagina lo dice gia' nella sua nota. */
test("241.12 il distretto scelto prende l'alone sulla figura, se ha una forma", () => {
  const { doc, box } = paginaFinta();
  riga(box, "Spalle").onclick();
  const nodo = pezzo(doc, "S");
  assert.ok(nodo, "manca il pezzo delle spalle");
  assert.ok(nodo.classList.contains("sg-scelto"), "il distretto scelto non si accende sulla figura");
  const altri = Array.from(box.querySelectorAll(".sg-m.sg-scelto")).filter((x) => x.getAttribute("data-cod") !== "S");
  assert.equal(altri.length, 0, "più di un muscolo segnato come scelto");
  doc.dispatchEvent(new doc.defaultView.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.match(pagina, /\.sg-scelto\{filter:drop-shadow/, "manca lo stile dell'alone");
});
