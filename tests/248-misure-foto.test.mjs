/* Passo 105 — «Misure & plicometria» nella forma della foto 04.
 *
 * Alice (brief di #2): la tab con la STRUTTURA della foto 04 e lo stile di
 * Barbell Diva — il selettore della data in testa, le misure circonferenziali
 * (distretto | valore | delta | tendenza | data), la plicometria con la riga
 * evidenziata della somma, le due sagome a destra con i distretti accesi, la
 * riga dei delta in fondo.
 *
 * Qui si fissa quello che non si deve rompere:
 *   1. quali sessioni sono una rilevazione (e quali no);
 *   2. il delta è rispetto alla rilevazione PRECEDENTE, e senza quella è un
 *      trattino (mai il salto su una data più vecchia);
 *   3. la tendenza parte da due punti;
 *   4. la somma è delle SETTE pieghe, e una somma a cinque siti non si spaccia
 *      per quella;
 *   5. la sagoma accende i distretti con una misura e non quelli senza pezzo;
 *   6. il selettore della data cambia davvero i numeri;
 *   7. una misura che manca è un trattino, mai 0;
 *   8. il ponte del telefono legge anche le circonferenze (stesso canale, e le
 *      chiavi della schermata arrivano fino all'archivio);
 *   9. i colori sono i nostri token (niente tinte nuove) e nel tema chiaro il
 *      delta si legge;
 *  10. nessuna lettura nuova: la vista legge l'archivio della pagina.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM, VirtualConsole } from "jsdom";

import {
  DISTRETTI,
  PLICHE,
  TITOLO_SOMMA,
  rilevazioni,
  deltaCirc,
  serieTendenza,
  medianaPlica,
  sommaPliche,
  deltaSomma,
  distrettiAccesi,
  distrettiPresenti,
  distrettiSenzaForma,
  dataGiorno,
  dataLunga
} from "../comune/misure-rilevazioni.js";
import { renderMisure, collegaMisure } from "../comune/vista-misure.js";
import { sessioniPliche, cm, CHIAVI_CIRC } from "../desktop/misure-telefono-pc.js";
import { FORME, SENZA_FORMA } from "../comune/sagoma-corpo.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const HTML = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const APP = readFileSync(join(radice, "desktop", "app-v31.js"), "utf8");
const PONTE = readFileSync(join(radice, "desktop", "misure-telefono-pc.js"), "utf8");
const VISTA = readFileSync(join(radice, "comune", "vista-misure.js"), "utf8");

/* Le sessioni come le scrive l'archivio della pagina (`circ`, `pl7`). */
const SETTE = {
  petto: [8, 9, 8], ascella: [10, 10, 11], tricipite: [8, 9, 8],
  subscapolare: [12, 13, 12], addome: [19, 20, 19], soprailiaca: [14, 13, 14], coscia: [18, 17, 18]
};
const CINQUE = { petto: [8, 9, 8], ascella: [10, 10, 11], tricipite: [8, 9, 8], addome: [19, 20, 19], coscia: [18, 17, 18] };

const SESSIONI = [
  { data: "2026-03-13", circ: { collo: 33, spalle: 43, torace: 87, vita: 78, fianchi: 105, polpacci: 37, radiceDx: 62 }, pl7: SETTE },
  { data: "2026-05-05", circ: { collo: 34, spalle: 46, torace: 93, vita: 80, fianchi: 105, polpacci: 37, radiceDx: 60 }, pl7: CINQUE },
  { data: "2026-06-12", circ: { collo: 33, spalle: 46, torace: 87, vita: 76, fianchi: 103, polpacci: 36 }, pl7: SETTE }
];

function documento() {
  const dom = new JSDOM("<!doctype html><html><body><div id='mv-vivo'></div></body></html>", { url: "http://localhost/" });
  return { doc: dom.window.document, win: dom.window };
}

/* La pagina vera: HTML del desktop + lo script della tab Misure (lo stesso che
 * girano le prove 234/235), così la vista legge l'archivio VERO della pagina. */
function paginaMisure() {
  const inizio = HTML.indexOf('var KEY="bd.misure.v1"');
  assert.ok(inizio > 0, "lo script delle Misure non si trova");
  const apre = HTML.lastIndexOf("<script>", inizio);
  const chiude = HTML.indexOf("</script>", inizio);
  const script = HTML.slice(apre + "<script>".length, chiude);
  const dom = new JSDOM(HTML, { runScripts: "outside-only", url: "http://localhost/desktop/index.html", virtualConsole: new VirtualConsole() });
  dom.window.eval(script);
  return dom.window;
}

function celle(contenitore, selettore) {
  return Array.from(contenitore.querySelectorAll(selettore)).map((e) => String(e.textContent || "").trim());
}

/* ---------- 248.1 · che cos'è una rilevazione ---------------------------- */
test("248.1 una rilevazione è un giorno con una misura, in ordine, senza doppioni", () => {
  const elenco = rilevazioni([
    { data: "2026-06-12", circ: { vita: 76 } },
    { data: "2026-03-13", circ: { collo: 33 } },
    { data: "2026-05-05", circ: {}, pl7: {} },
    { data: "2026-12-05", pl7: {} },
    { data: "non-una-data", circ: { vita: 70 } },
    { data: "2026-06-12", circ: { vita: 77 } }
  ]);
  assert.deepEqual(elenco.map((s) => s.data), ["2026-03-13", "2026-06-12"],
    "il giorno senza misure e la data storta non sono rilevazioni, e la data doppia resta una volta");
  assert.equal(elenco[1].circ.vita, 77, "sulla data doppia resta l'ultima (l'archivio le unisce così)");
  assert.equal(dataGiorno("2026-05-05"), "05/05/2026");
  assert.equal(dataLunga("2026-05-18"), "18 MAG 2026");
  assert.equal(dataGiorno(null), "\u2014");
});

/* ---------- 248.2 · il delta è rispetto alla rilevazione precedente ------ */
test("248.2 il delta è rispetto alla rilevazione precedente, e senza quella è un trattino", () => {
  const elenco = rilevazioni(SESSIONI);
  const primo = deltaCirc(elenco, 0, "collo");
  assert.equal(primo.valore, 33);
  assert.equal(primo.delta, null, "la prima rilevazione non ha un «prima»: il delta non si inventa");

  const secondo = deltaCirc(elenco, 1, "collo");
  assert.equal(secondo.delta, 1, "34 − 33");
  assert.equal(secondo.verso, "su");

  const terzo = deltaCirc(elenco, 2, "collo");
  assert.equal(terzo.delta, -1, "33 − 34");
  assert.equal(terzo.verso, "giu");

  /* La rilevazione precedente non ha la coscia: il delta è un trattino, non il
   * salto su una data più vecchia. */
  const senzaPrima = deltaCirc(elenco, 2, "coscia");
  assert.equal(senzaPrima.valore, null);
  const conBuco = deltaCirc([
    { data: "2026-01-01", circ: { vita: 80 } },
    { data: "2026-02-01", circ: { collo: 33 } },
    { data: "2026-03-01", circ: { vita: 78 } }
  ], 2, "vita");
  assert.equal(conBuco.delta, null, "la precedente non ha la vita: non si confronta con gennaio");
  assert.equal(conBuco.precedente, null);

  /* Pari: la cifra è 0 e il verso è «pari» (muto, come nella foto). */
  const pari = deltaCirc([{ data: "2026-01-01", circ: { vita: 78 } }, { data: "2026-02-01", circ: { vita: 78 } }], 1, "vita");
  assert.equal(pari.delta, 0);
  assert.equal(pari.verso, "pari");
});

/* ---------- 248.3 · la tendenza parte da due punti ----------------------- */
test("248.3 la tendenza si disegna da due punti in su", () => {
  const elenco = rilevazioni(SESSIONI);
  const uno = serieTendenza(elenco, 0, "collo");
  assert.equal(uno.length, 1, "al primo punto c'è un punto solo");

  const tre = serieTendenza(elenco, 2, "collo");
  assert.deepEqual(tre.map((p) => p.valore), [33, 34, 33]);

  /* Le rilevazioni senza quella misura non entrano (non sono punti a zero). */
  const buco = serieTendenza([
    { data: "2026-01-01", circ: { coscia: 58 } },
    { data: "2026-02-01", circ: {} },
    { data: "2026-03-01", circ: { coscia: 57 } }
  ], 2, "coscia");
  assert.deepEqual(buco.map((p) => p.valore), [58, 57], "il mese senza misura non è un punto");
  assert.equal(serieTendenza(elenco, 2, "ginocchio").length, 0);

  /* La vista: un punto solo → trattino; due punti → linea. */
  const { doc } = documento();
  renderMisure(doc, doc.querySelector("#mv-vivo"), { sessioni: [{ data: "2026-05-05", circ: { collo: 34 } }] }, {});
  const td = doc.querySelector('[data-distretto="collo"] .mv-tend');
  assert.equal(td.textContent.trim(), "\u2014", "con un punto solo la tendenza non è una linea");
  assert.equal(td.getAttribute("data-punti"), "1");

  renderMisure(doc, doc.querySelector("#mv-vivo"), { sessioni: SESSIONI }, {});
  const svg = doc.querySelector('[data-distretto="collo"] .mv-tend svg');
  assert.ok(svg, "con tre punti la mini-linea c'è");
  assert.equal(svg.getAttribute("data-punti"), "3");
  assert.equal(svg.querySelectorAll("circle").length, 3, "un punto per rilevazione");
});

/* ---------- 248.4 · la somma delle SETTE pieghe -------------------------- */
test("248.4 la somma è delle sette pieghe, e una somma parziale lo dichiara", () => {
  assert.equal(medianaPlica({ pl7: { petto: [8, 9, 8] } }, "petto"), 8, "tre prese: conta la mediana");
  assert.equal(medianaPlica({ pl7: { petto: [8, 9] } }, "petto"), 8.5);
  assert.equal(medianaPlica({ pl7: { petto: [] } }, "petto"), null);
  assert.equal(medianaPlica({ pl7: { petto: [0] } }, "petto"), 0, "lo zero è un numero scritto, non un dato mancante");

  const sette = sommaPliche({ pl7: SETTE });
  assert.equal(sette.completo, true);
  assert.equal(sette.quanti, 7);
  assert.equal(sette.somma, 89, "8+10+8+12+19+14+18");

  const cinque = sommaPliche({ pl7: CINQUE });
  assert.equal(cinque.completo, false, "cinque siti non sono la somma delle sette");
  assert.equal(cinque.quanti, 5);
  assert.equal(sommaPliche({ pl7: {} }), null);

  /* Delta della somma: solo fra due somme complete. */
  const elenco = rilevazioni(SESSIONI);
  assert.equal(deltaSomma(elenco, 0).delta, null, "la prima non ha un prima");
  assert.equal(deltaSomma(elenco, 1).delta, null, "la somma di prima è a cinque siti: non è un delta");
  assert.equal(deltaSomma(elenco, 2).delta, null, "anche qui: la rilevazione prima ha la somma a cinque siti");

  const completo = rilevazioni([
    { data: "2026-01-01", pl7: SETTE },
    { data: "2026-02-01", pl7: Object.assign({}, SETTE, { petto: [7, 8, 7] }) }
  ]);
  assert.equal(deltaSomma(completo, 1).delta, -1, "un punto in meno sul petto: −1 sulla somma");
  assert.equal(deltaSomma(completo, 1).verso, "giu");
});

/* ---------- 248.5 · la sagoma accende, e dice dove non può -------------- */
test("248.5 la sagoma accende i distretti con una misura, e non quelli senza pezzo", () => {
  /* Passo 127 — le righe sono tutte le misure che il telefono sa registrare
   * (comprese quelle senza lato, che ora hanno una riga propria: braccio
   * rilassato e contratto, avambraccio, coscia, polpaccio). In tabella però
   * finisce solo chi ha un dato: vedi `distrettiPresenti`. */
  assert.ok(DISTRETTI.length >= 13, "i distretti della foto 04 restano in elenco");
  assert.equal(PLICHE.length, 7, "le pieghe in archivio sono sette");
  const perChiave = DISTRETTI.reduce((acc, d) => { acc[d.chiave] = d; return acc; }, {});
  assert.equal(perChiave.braccioRil.nome, "Braccio rilassato");
  assert.equal(perChiave.braccioCon.nome, "Braccio contratto");
  ["avambraccio", "coscia", "polpacci"].forEach((k) => assert.ok(perChiave[k], "manca la riga " + k));

  const accesi = distrettiAccesi({ circ: { spalle: 46, torace: 87, vita: 76, fianchi: 103, coscia: 58, polpacci: 36, collo: 33, avambraccio: 24 } });
  assert.deepEqual(Object.keys(accesi).sort(), ["A", "G", "P", "Q", "S", "Z"],
    "collo e avambraccio non hanno un pezzo nel disegno: non si accende il muscolo sbagliato");
  Object.keys(accesi).forEach((codice) => {
    assert.ok(FORME[codice], "il codice " + codice + " non è una forma di sagoma-corpo.js");
    assert.equal(accesi[codice], "sopra", "lo stato acceso è quello che la sagoma disegna");
  });

  /* Gli stessi distretti che il resto dell'app dichiara senza forma. */
  const senza = distrettiSenzaForma();
  ["Collo", "Braccio rilassato", "Braccio contratto", "Avambraccio", "Polso", "Caviglia"].forEach((nome) => {
    assert.ok(senza.indexOf(nome) >= 0, "«" + nome + "» non è dichiarato senza forma");
  });
  assert.equal(senza.length, DISTRETTI.filter((d) => !d.forma).length);
  SENZA_FORMA.forEach((codice) => assert.equal(Object.prototype.hasOwnProperty.call(FORME, codice), false));

  /* I distretti presenti nell'archivio: chi non è mai stato misurato non ha
   * una riga vuota in tabella. */
  const presenti = distrettiPresenti(rilevazioni(SESSIONI)).map((d) => d.chiave);
  assert.ok(presenti.indexOf("collo") >= 0 && presenti.indexOf("vita") >= 0);
  assert.ok(presenti.indexOf("radiceDx") >= 0, "la radice coscia DX è misurata: la sua riga c'è");
  assert.equal(presenti.indexOf("glutei"), -1, "i glutei non sono mai stati misurati: nessuna riga");
  assert.equal(presenti.indexOf("braccioRil"), -1, "il braccio rilassato non c'è in queste rilevazioni: nessuna riga vuota");
});

/* ---------- 248.6 · il selettore della data cambia i numeri ------------- */
test("248.6 il selettore della data cambia i numeri della tabella", () => {
  const win = paginaMisure();
  win.BDM.ingest(SESSIONI.map((s) => Object.assign({ fonte: "prova" }, s)), { fonte: "prova 248" });
  const esito = collegaMisure(win);
  const doc = win.document;
  const cont = doc.querySelector("#mv-vivo");

  assert.equal(esito.elenco.length, 3);
  assert.equal(cont.getAttribute("data-rilevazioni"), "3");
  assert.equal(doc.querySelectorAll("[data-data-scelta] option").length, 3, "una voce per rilevazione");
  assert.equal(doc.querySelector("[data-data-scelta]").value, "2026-06-12", "si parte dalla più recente");

  const vitaPrima = doc.querySelector('[data-distretto="vita"] .mv-val').textContent;
  assert.equal(vitaPrima, "76,0");
  assert.match(doc.querySelector('[data-distretto="vita"] .mv-delta').textContent, /4/);

  /* Il selettore: cambio data e la riga della vita cambia numero e delta. */
  const sel = doc.querySelector("[data-data-scelta]");
  sel.value = "2026-03-13";
  sel.dispatchEvent(new win.Event("change"));
  assert.equal(cont.getAttribute("data-scelta"), "2026-03-13");
  assert.equal(doc.querySelector('[data-distretto="vita"] .mv-val').textContent, "78,0");
  assert.equal(doc.querySelector('[data-distretto="vita"] .mv-delta').textContent.trim(), "\u2014",
    "la prima rilevazione non ha un delta");

  /* E le frecce: avanti torna alla più recente, indietro si ferma alla prima. */
  doc.querySelector("[data-data-next]").click();
  assert.equal(cont.getAttribute("data-scelta"), "2026-05-05", "la freccia avanti va alla rilevazione dopo");
  doc.querySelector("[data-data-prev]").click();
  doc.querySelector("[data-data-prev]").click();
  assert.equal(cont.getAttribute("data-scelta"), "2026-03-13");
  assert.equal(doc.querySelector("[data-data-prev]").disabled, true, "sulla prima la freccia indietro è spenta");
  assert.equal(doc.querySelector("[data-data-next]").disabled, false);

  /* Una rilevazione nuova: se si guardava la più recente la scelta la segue,
   * se si era tornati indietro resta dov'è. */
  doc.querySelector("[data-data-next]").click();
  doc.querySelector("[data-data-next]").click();
  assert.equal(cont.getAttribute("data-scelta"), "2026-06-12");
  win.BDM.ingest([{ data: "2026-09-01", fonte: "prova", circ: { collo: 36 } }]);
  win.BDM.render();
  assert.equal(cont.getAttribute("data-scelta"), "2026-09-01", "la rilevazione nuova non si vede: la scelta non l'ha seguita");
  doc.querySelector("[data-data-prev]").click();
  assert.equal(cont.getAttribute("data-scelta"), "2026-06-12");
  win.BDM.ingest([{ data: "2026-10-01", fonte: "prova", circ: { collo: 36 } }]);
  win.BDM.render();
  assert.equal(cont.getAttribute("data-scelta"), "2026-06-12", "guardando una data vecchia la scelta non deve saltare avanti");
  assert.equal(cont.getAttribute("data-rilevazioni"), "5");
  win.close();
});

/* ---------- 248.7 · la pagina: punto di montaggio, niente blocco di prima --- */
test("248.7 la pagina ha il posto per la vista e il blocco «registra / importa / storico» non c'è più", () => {
  const i = HTML.indexOf('<section class="voce-pag" id="pag-misure">');
  const j = HTML.indexOf('<section class="voce-pag" id="pag-reset-bulk-cut">');
  assert.ok(i > 0 && j > i, "la sezione Misure non si trova");
  const sezione = HTML.slice(i, j);
  assert.match(sezione, /<div class="mv" id="mv-vivo"><\/div>/, "manca il punto di montaggio della vista");
  /* Passo 127 — Alice: «rimuovi registra, importa, storico perché non serve:
   * i dati arrivano dal telefono e c'è già la parte alta della pagina». */
  ["ms-rows", "ms-stor", "ms-in", "ms-import", "ms-import-esito", "ms-copy", "ms-reset", "ms-reset-conf", "ms-save", "p7-siti", "ms-chi", "ms-src", "p7-date"].forEach((id) => {
    assert.equal(sezione.indexOf('id="' + id + '"'), -1, "la tab ha ancora il nodo #" + id + " del blocco rimosso");
  });
  assert.equal(sezione.indexOf('class="ms"'), -1, "il blocco «registra / importa / storico» è ancora in pagina");
  /* Resta la riga di stato del ponte: una tab vuota deve poter dire perché. */
  assert.match(sezione, /<p class="mv-stato" id="mv-stato" role="status" hidden><\/p>/, "manca la riga di stato del ponte");
  /* Il titolo della pagina ora è quello della vista: non ce n'è un secondo. */
  assert.equal((sezione.match(/<h2>Misure/g) || []).length, 0, "resta il vecchio titolo accanto a quello della vista");
  assert.match(APP, /import \{ collegaMisure \} from "\.\.\/comune\/vista-misure\.js"/, "app-v31 non importa la vista");
  assert.match(APP, /collegaMisure\(window\)/, "app-v31 non monta la vista");
  /* L'archivio resta la fonte della vista, e la vista si ridipinge da sola. */
  assert.match(sezione, /window\.BD_MISURE\.pitta\(\)/, "lo script della tab non ridipinge la vista quando l'archivio cambia");
  assert.match(sezione, /window\.BDM=API/, "l'archivio delle misure non è più esposto alla pagina");
});

/* ---------- 248.8 · una misura che manca è un trattino, mai 0 ----------- */
test("248.8 una misura che manca è un trattino, mai zero", () => {
  const { doc } = documento();
  const sessioni = [
    { data: "2026-01-01", circ: { collo: 33, vita: 78 } },
    { data: "2026-02-01", circ: { collo: 33 } }
  ];
  renderMisure(doc, doc.querySelector("#mv-vivo"), { sessioni }, {});
  /* La vita c'è a gennaio, manca a febbraio: la riga resta, il valore è un trattino. */
  assert.equal(doc.querySelector('[data-distretto="vita"] .mv-val').textContent, "\u2014");
  assert.equal(doc.querySelector('[data-distretto="vita"] .mv-delta').textContent.trim(), "\u2014");
  /* Passo 127 — in tabella stanno solo le due misure che hanno un dato nello
   * storico (collo e vita): il trattino è di febbraio, non di una riga mai
   * misurata. */
  assert.equal(doc.querySelectorAll("[data-distretto]").length, 2, "le righe sono quelle con un dato nello storico, non le tredici della foto");
  assert.equal(doc.querySelector('[data-distretto="collo"] .mv-val').textContent, "33,0");

  /* Nessuna riga porta uno zero al posto di un dato mancante. */
  const zeri = celle(doc.querySelector("#mv-vivo"), ".mv-val").filter((t) => t === "0,0" || t === "0");
  assert.deepEqual(zeri, [], "c'è uno zero dove il dato manca");

  /* Archivio vuoto: la tab dice che è vuoto, non inventa righe né numeri. */
  const vuoto = documento();
  renderMisure(vuoto.doc, vuoto.doc.querySelector("#mv-vivo"), { sessioni: [] }, {});
  const testo = vuoto.doc.querySelector("#mv-vivo").textContent;
  assert.match(testo, /Nessuna rilevazione in archivio/);
  assert.equal(vuoto.doc.querySelectorAll("[data-distretto]").length, 0);
  assert.equal(vuoto.doc.querySelectorAll("[data-tabella]").length, 0, "senza dati non si disegna una tabella di trattini");
  assert.match(vuoto.doc.querySelector('[data-blocco="plicometria"]').textContent, /Nessuna rilevazione in archivio/);
  assert.equal(vuoto.doc.querySelector("[data-sagome]").getAttribute("data-accesi"), "", "senza dati la figura non accende niente");
  assert.equal(vuoto.doc.querySelector("[data-data-scelta]"), null, "senza rilevazioni non c'è un selettore da aprire");
  assert.match(vuoto.doc.querySelector("[data-selettore-data]").textContent, /nessuna data/);
});

/* ---------- 248.9 · la riga evidenziata della plicometria -------------- */
test("248.9 la riga della somma è evidenziata e dice che è delle quattro della foto", () => {
  const { doc } = documento();
  renderMisure(doc, doc.querySelector("#mv-vivo"), { sessioni: SESSIONI }, {});
  const riga = doc.querySelector("[data-somma]");
  assert.ok(riga.classList.contains("mv-somma"), "la riga della somma non è evidenziata");
  assert.equal(TITOLO_SOMMA, "Somma 4 pieghe");
  assert.match(String(riga.textContent).toUpperCase(), /SOMMA 4 PIEGHE/, "non dice che la somma è delle quattro");
  /* petto 8 + addome 19 + coscia 18 + tricipite 8 = 53 */
  assert.equal(riga.querySelector(".mv-val").textContent, "53,0", "la somma delle quattro pieghe della foto");
  assert.deepEqual(doc.querySelectorAll("[data-piega]").length, 4, "le pieghe in tabella sono le quattro della foto");
  assert.match(doc.querySelector('[data-blocco="plicometria"]').textContent, /quattro/i);
  assert.match(doc.querySelector('[data-blocco="plicometria"]').textContent, /ascella/i, "le altre tre pieghe si nominano nel piede");
  /* Passo 127 — una riga per misura che ha un dato: niente più «Braccio DX/SX»
   * sempre col trattino, e la riga del polpaccio porta il numero vero. */
  assert.equal(doc.querySelectorAll("[data-distretto]").length, 7, "le righe sono le misure che hanno un dato in queste tre rilevazioni");
  assert.equal(doc.querySelector('[data-distretto="collo"] .mv-val').textContent, "33,0");
  assert.equal(doc.querySelector('[data-distretto="braccioDx"]'), null, "la riga «Braccio DX» non ha mai un dato: non sta in tabella");
  assert.equal(doc.querySelector('[data-distretto="polpacci"] .mv-val').textContent, "36,0", "il polpaccio ha la sua riga, col numero del telefono");

  /* Somma parziale: si vede, ma dichiara quanti siti sono. */
  const parziale = documento();
  renderMisure(parziale.doc, parziale.doc.querySelector("#mv-vivo"), {
    sessioni: [{ data: "2026-05-05", pl7: { petto: [8, 9, 8], addome: [19, 20, 19] } }]
  }, {});
  const riga2 = parziale.doc.querySelector("[data-somma]");
  assert.match(String(riga2.textContent), /2 siti su 4/, "la somma parziale non dice quanti siti sono");
});

/* ---------- 248.10 · solo i nostri colori, e il tema chiaro si legge ---- */
test("248.10 il blocco di stile non introduce tinte nuove e il tema chiaro si legge", () => {
  const inizio = HTML.indexOf("passo 105 · Misure & plicometria nella forma della foto 04");
  assert.ok(inizio > 0, "il blocco di stile del passo 105 non c'è");
  const blocco = HTML.slice(inizio, HTML.indexOf("</style>", inizio));
  const hex = blocco.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  assert.deepEqual(hex, [], "il blocco usa esadecimali: " + hex.join(", "));
  assert.match(blocco, /var\(--pink\)/, "il rosa acceso non passa dal token");
  assert.match(blocco, /var\(--verde\)/);
  assert.match(blocco, /body\[data-theme="light"\] \.mv-delta\.su/, "nel tema chiaro il delta rosa non è corretto");
  assert.match(blocco, /body\[data-theme="light"\] \.mv-delta\.giu/);

  /* Nessuna lettura nuova: la vista non parla con Firestore, non scarica e non
   * importa il ponte del telefono — legge l'archivio della pagina. */
  assert.doesNotMatch(VISTA, /firebase|firestore|fetch\(|XMLHttpRequest|import\(/i,
    "la vista fa una lettura sua");
  assert.match(VISTA, /import \{ figura, accendi \} from "\.\/sagoma-corpo\.js"/, "la vista non riusa le sagome di sempre");
  assert.match(VISTA, /comune\/misure-rilevazioni\.js/, "i conti non stanno nel loro modulo");
});

/* ---------- 248.11 · il ponte del telefono legge anche le circonferenze - */
test("248.11 il ponte del telefono porta anche le circonferenze, sullo stesso canale", () => {
  assert.equal(cm("33,5"), 33.5);
  assert.equal(cm("76"), 76);
  assert.equal(cm(""), null);
  assert.equal(cm("0"), null, "zero centimetri non è un giro");
  assert.equal(cm("400"), null, "400 cm non è un giro");
  assert.deepEqual(CHIAVI_CIRC.slice(0, 3), ["collo", "spalle", "torace"]);

  /* Un documento con le sole circonferenze (nessuna plica) è una sessione:
   * prima usciva qui e le misure del telefono non arrivavano mai. */
  const soloCirc = sessioniPliche([{
    id: "2026-12-09",
    dato: { data: "2026-12-09", "dettagli.circonferenze": { collo: 33, vita: "76,5", radice_coscia_dx: 62, polpaccio: 39, glutei: "" } }
  }]);
  assert.equal(soloCirc.length, 1);
  assert.deepEqual(soloCirc[0].circonferenze, { collo: 33, vita: 76.5, radice_coscia_dx: 62, polpaccio: 39 },
    "le chiavi sono quelle della schermata, e «glutei» vuoto resta fuori");

  /* Le due strade insieme: pieghe e circonferenze nello stesso giorno. */
  const entrambe = sessioniPliche([{
    id: "2026-12-10",
    dato: { data: "2026-12-10", "dettagli.circonferenze": { vita: 76 }, "dettagli.pliche": { addome: [19, 20, 19] } }
  }]);
  assert.equal(entrambe.length, 1);
  assert.deepEqual(entrambe[0].pliche7, { addome: [19, 20, 19] });
  assert.deepEqual(entrambe[0].circonferenze, { vita: 76 });

  /* Un giorno senza misure non diventa una sessione vuota. */
  assert.equal(sessioniPliche([{ id: "2026-12-11", dato: { data: "2026-12-11", "dettagli.ciclo": { inizio: "2026-12-01" } } }]).length, 0);

  /* Le chiavi arrivano fino all'archivio della pagina: `radice_coscia_dx`
   * diventa `radiceDx` (senza l'alias la misura si perdeva in silenzio). */
  const win = paginaMisure();
  win.BDM.daTelefono(soloCirc);
  const sessione = win.BDM.all().sessioni[0];
  assert.equal(sessione.circ.vita, 76.5);
  assert.equal(sessione.circ.radiceDx, 62, "«radice_coscia_dx» non è diventata «radiceDx»");
  assert.equal(sessione.circ.polpacci, 39, "«polpaccio» non è diventato «polpacci»");
  assert.match(PONTE, /dettagli\.circonferenze/);
  win.close();
});
