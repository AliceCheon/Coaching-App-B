/* tests/296 — la Diva sul PC: espressioni per contesto e suggerimenti veri
 * tab per tab (richiesta di Alice, 21/12/2026).
 *
 *  296.1  le facce cambiano col contesto, non restano tutte «studiosa»
 *  296.2  ogni tab legge i dati veri della sua pagina, con le fonti sotto
 *         e mai numeri inventati (testo ≤ 140)
 *  296.3  se una tab non ha niente da dire, nessun suggerimento (niente fumetto)
 *  296.4  nel DOM: il fumetto si apre solo dove c'è qualcosa da dire, e
 *         «Un altro suggerimento» gira DENTRO la stessa tab
 *  296.5  la fonte è scritta sotto la frase nel fumetto
 *  296.6  mai due Diva Bot nella stessa schermata (il giudizio in Programma e
 *         in Scheletri non mette un secondo robottino se c'è #bd-diva)
 *  296.7  lo sticker corona resta solo nel popup PR del telefono, mai sul PC
 *  296.8  il giudizio dello scheletro legge le righe vere del costruttore
 *  296.9  i numeri arrivano alla Diva anche quando la pubblicazione è solo
 *         un controllo (`soloNumeri`) — altrimenti resta sempre senza dati
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { suggerimentiDiPagina, espressioneDiPagina, FACCIA_CONTESTO } from "../comune/diva-tab-suggerimenti.js";
import { monta } from "../desktop/diva-pc.js";
import { giudizioScheletro } from "../comune/suggerimenti-diva.js";

const leggi = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const ADESSO = new Date("2026-12-21T10:00:00Z");

const DATI = {
  adesso: ADESSO,
  checkin: [
    { giorno: "2026-12-20", energia: 2, sonno: 2, doms: 4, stress: 4, fame: 3 },
    { giorno: "2026-12-18", energia: 4, sonno: 4, doms: 1, stress: 2, fame: 4 }
  ],
  sedute: [{ giorno: "2026-12-19", data: "2026-12-19", codice: "A", volume: 1200 }],
  peso: { pesate: [{ data: "2026-12-01", kg: 63 }, { data: "2026-12-20", kg: 62.4 }] },
  allenamento: { sedute: 3, volume: 4500, ultima: { data: "2026-12-19", breve: "19 dic" } },
  progresso: [{ esercizio: "Squat", esito: "meglio", da: 60, a: 63, sedute: 3 }],
  nutrizione: {
    fase: { k: "cut", nome: "Definizione", data: "2026-12-01" },
    macro: { kcal: 1800, proteine: 140, carbo: 180, grassi: 55 },
    alimentazione: { data: "2026-12-21", mangiate: 1750 }
  },
  integratori: {
    elenco: [{ nome: "Creatina", dose: "5 g", orario: "mattina", periodo: "sempre", scorta: "2027-01-31" }, { nome: "Vitamina D" }],
    spunte: { data: "2026-12-21", voci: [{ nome: "Creatina", preso: true }, { nome: "Vitamina D", preso: false }] }
  },
  misure: [
    { data: "2026-12-01", circ: { vita: 78 }, pl7: { petto: [8, 9, 8], ascella: [10, 10, 11], tricipite: [12, 12, 13], subscapolare: [13, 12, 13], addome: [19, 20, 19], soprailiaca: [14, 13, 14], coscia: [18, 17, 18] } },
    { data: "2026-12-20", circ: { vita: 76 }, pl7: { petto: [7, 8, 7], ascella: [9, 10, 10], tricipite: [11, 11, 12], subscapolare: [12, 11, 12], addome: [17, 18, 18], soprailiaca: [13, 12, 13], coscia: [17, 16, 17] } }
  ],
  sonno: { oreSonno: 5.5, data: "2026-12-20" },
  settimana: { scheda: "A", settimana: 5, settimane: 8, esercizi: [{}, {}, {}] },
  scheletro: { schede: [{ lettera: "A", gruppo: "Push", righe: [{ nome: "Panca", serie: 4, k: "Petto" }] }] }
};

const MARKUP_DIVA =
  '<div id="bd-diva" class="dv-on" data-faccia="studiosa">' +
  '<div class="bub" id="dv-fumetto"><span id="dv-where">Dashboard</span><span id="dv-testo"></span>' +
  '<button id="dv-piu" type="button">Clicca qui per saperne di più</button>' +
  '<button id="dv-suono" type="button">🔊</button><button id="dv-x" type="button">×</button></div>' +
  '<button class="ava" id="dv-ava" type="button"><svg><g class="diva-bot-face"></g></svg></button></div>';

function paginaDiva(dati) {
  const dom = new JSDOM(
    '<!doctype html><html><body><div class="db-diva" id="db-diva-carta"></div>' +
      MARKUP_DIVA +
      '<section class="voce-pag on" id="pag-misure"></section>' +
      '<section class="voce-pag" id="pag-programma-1"></section>' +
      '<section class="voce-pag" id="pag-study-time"></section>' +
      "</body></html>",
    { url: "https://esempio.test/" }
  );
  const win = dom.window;
  win.BDDIVA = { sistema: () => true };
  const res = monta({ finestra: win, dati: dati || DATI, adesso: ADESSO });
  return { win, doc: win.document, res };
}

function vaiA(doc, id) {
  doc.querySelectorAll(".voce-pag").forEach((n) => n.classList.toggle("on", n.id === "pag-" + id));
}

test("296.1 le facce cambiano col contesto, non restano tutte studiosa", () => {
  const facce = ["dashboard", "salute-recupero", "misure", "programma-1", "study-time", "impostazioni"]
    .map((p) => espressioneDiPagina(p, []));
  assert.ok(new Set(facce).size >= 3, "troppe poche facce diverse: " + facce.join(", "));
  assert.notEqual(FACCIA_CONTESTO.dashboard, "studiosa");
  assert.notEqual(FACCIA_CONTESTO["programma-1"], "studiosa");
  assert.notEqual(FACCIA_CONTESTO.misure, "studiosa");
});

test("296.2 ogni tab dà suggerimenti veri dai suoi dati, con le fonti e senza superare 140 caratteri", () => {
  const atteso = {
    "salute-recupero": /DOMS 4\/5/,
    misure: /somma 88 mm.*6 mm in meno/i,
    "monitor-peso": /62,4 kg.*−0,6 kg/,
    integratori: /1 su 2 presi.*Vitamina D/,
    "reset-bulk-cut": /1750 kcal contro un target di 1800/,
    "programma-1": /Squat: da 60 a 63 kg/
  };
  for (const [pagina, regex] of Object.entries(atteso)) {
    const elenco = suggerimentiDiPagina(pagina, DATI);
    assert.ok(elenco.length > 0, "nessun suggerimento per " + pagina);
    assert.match(elenco.map((s) => s.testo).join(" | "), regex, "frase sbagliata per " + pagina);
    elenco.forEach((s) => {
      assert.ok(s.fonti.length > 0 && s.fonti.every((f) => String(f).trim().length > 0), "fonti vuote in " + pagina);
      assert.ok(s.testo.length <= 140, "testo lungo " + s.testo.length + " in " + pagina + ": " + s.testo);
      assert.ok(["felice", "arrabbiata", "assonnata", "triste", "carica", "studiosa", "concentrata"].indexOf(s.espressione) >= 0);
    });
  }
  assert.match(suggerimentiDiPagina("programma-1", DATI).map((s) => s.testo).join(" | "), /Settimana 5 di 8 · scheda A · 3 esercizi/);
  assert.match(suggerimentiDiPagina("misure", DATI)[0].fonti.join(" · "), /misure del 20\/12\/2026/);
});

test("296.3 se una tab non ha niente da dire, l'elenco è vuoto: niente frasi inventate", () => {
  assert.deepEqual(suggerimentiDiPagina("misure", { adesso: ADESSO, misure: [] }), []);
  assert.deepEqual(suggerimentiDiPagina("monitor-peso", { adesso: ADESSO, peso: { pesate: [] } }), []);
  assert.deepEqual(suggerimentiDiPagina("salute-recupero", { adesso: ADESSO, checkin: [] }), []);
  assert.deepEqual(suggerimentiDiPagina("integratori", { adesso: ADESSO, integratori: null }), []);
  assert.deepEqual(suggerimentiDiPagina("programma-1", { adesso: ADESSO }), []);
  assert.deepEqual(suggerimentiDiPagina("scheletri", { adesso: ADESSO }), []);
  assert.deepEqual(suggerimentiDiPagina("impostazioni", DATI), []);
});

test("296.4 il fumetto si apre solo con un suggerimento vero, e «altro» gira dentro la stessa tab", () => {
  const { doc, res } = paginaDiva();
  const fumetto = doc.getElementById("dv-fumetto");
  const testo = doc.getElementById("dv-testo");
  const piu = doc.getElementById("dv-piu");

  assert.equal(res.mostraPagina(false), true);
  assert.equal(fumetto.classList.contains("off"), false, "sulla tab Misure, con i dati, il fumetto deve comparire");
  assert.match(testo.textContent, /Plichometria del 20\/12/);
  assert.equal(doc.getElementById("dv-where").textContent, "Misure");
  assert.equal(doc.getElementById("bd-diva").getAttribute("data-faccia"), "felice");
  assert.match(doc.querySelector("#dv-testo .dv-fonti").textContent, /20\/12\/2026/);
  assert.equal(piu.style.display, "none", "un solo suggerimento: niente tasto «altro»");

  /* Tab senza dati da dire: il fumetto non compare. */
  vaiA(doc, "study-time");
  res.mostraPagina(false);
  assert.ok(fumetto.classList.contains("off"), "su Study time senza dati il fumetto non deve comparire");
  assert.notEqual(doc.getElementById("bd-diva").getAttribute("data-faccia"), "", "la faccia segue il contesto");
  assert.equal(doc.getElementById("dv-where").textContent, "Study time");

  /* Tab Programma: due suggerimenti veri, il tasto gira DENTRO la tab. */
  vaiA(doc, "programma-1");
  res.mostraPagina(false);
  assert.equal(fumetto.classList.contains("off"), false);
  assert.match(testo.textContent, /Squat: da 60 a 63 kg/);
  assert.notEqual(piu.style.display, "none", "due suggerimenti: il tasto c'è");
  assert.match(piu.textContent, /1 di 2/);
  res.prossimo();
  assert.match(testo.textContent, /Settimana 5 di 8 · scheda A · 3 esercizi/);
  assert.match(piu.textContent, /2 di 2/);
  res.prossimo();
  assert.match(testo.textContent, /Squat: da 60 a 63 kg/, "gira dentro la tab, non salta a un'altra pagina");
});

test("296.5 quando il fumetto è chiuso per quella pagina non riappare, ma un'altra tab lo riaccende", () => {
  const { doc, win, res } = paginaDiva();
  res.mostraPagina(false);
  assert.equal(doc.getElementById("dv-fumetto").classList.contains("off"), false);
  win.sessionStorage.setItem("bd.diva.chiusa.misure", "1");
  res.mostraPagina(false);
  assert.ok(doc.getElementById("dv-fumetto").classList.contains("off"), "la chiusura scritta deve valere");
  /* Il tocco esplicito sulla Diva la riapre e dimentica la chiusura. */
  res.mostraPagina(true);
  assert.equal(doc.getElementById("dv-fumetto").classList.contains("off"), false);
  assert.equal(win.sessionStorage.getItem("bd.diva.chiusa.misure"), null);
});

test("296.6 mai due Diva Bot nella stessa schermata", () => {
  const html = leggi("desktop/index.html");
  assert.equal((html.match(/<div id="bd-diva"/g) || []).length, 1, "una sola flottante nel desktop");
  const prog = leggi("comune/vista-programma.js");
  const scheletri = leggi("comune/vista-scheletri-pagina.js");
  assert.match(prog, /doc\.getElementById\("bd-diva"\)\s*\?\s*null\s*:\s*creaFigura\(doc, espr\)/, "il giudizio in Programma non deve aggiungere una seconda Diva se c'è la flottante");
  assert.match(scheletri, /doc\.getElementById\("bd-diva"\)\s*\?\s*null\s*:\s*creaFigura\(doc,/, "il giudizio in Scheletri non deve aggiungere una seconda Diva");
});

test("296.7 lo sticker con la corona resta solo nel popup PR del telefono, mai sul PC", () => {
  const desktop = ["desktop/index.html", "desktop/diva-pc.js", "desktop/decisioni-feedback-pc.js", "comune/vista-programma.js", "comune/vista-scheletri-pagina.js"]
    .map(leggi).join("\n");
  assert.equal(/markupSticker|diva-sticker/.test(desktop), false, "lo sticker corona non sta sul PC");
  assert.match(leggi("mobile/workout-vivo.js"), /markupSticker\("cele"\)/);
});

test("296.8 il giudizio dello scheletro legge le righe vere del costruttore", () => {
  const conRighe = { schede: [{ lettera: "A", gruppo: "Push", righe: [{ nome: "Panca", serie: 4, k: "Petto" }, { nome: "Croci", serie: 3, k: "Petto" }] }] };
  const conEsercizi = { schede: [{ lettera: "A", gruppo: "Push", esercizi: [{ nome: "Panca", serie: 4, gruppo: "Petto" }, { nome: "Croci", serie: 3, gruppo: "Petto" }] }] };
  const a = giudizioScheletro(conRighe, {});
  const b = giudizioScheletro(conEsercizi, {});
  assert.equal(a.voto, b.voto, "le righe devono contare come gli esercizi");
  assert.equal(a.metriche.esercizi, 2);
  assert.ok(suggerimentiDiPagina("scheletri", { adesso: ADESSO, scheletro: conRighe }).length > 0);
});

test("296.9 i numeri arrivano alla Diva anche quando si controlla soltanto (soloNumeri)", () => {
  const prescrivi = leggi("desktop/prescrivi-telefono.js");
  const iNumeri = prescrivi.indexOf("window.BD_NUMERI = doc.numeri");
  const iSolo = prescrivi.indexOf("if (o.soloNumeri)");
  assert.ok(iNumeri > 0 && iSolo > 0);
  assert.ok(iNumeri < iSolo, "BD_NUMERI va scritto prima del ritorno di soloNumeri, o a pagina ferma la Diva resta senza dati");
  const diva = leggi("desktop/diva-pc.js");
  assert.match(diva, /bd-schermate-telefono/);
  assert.match(diva, /suggerimentiDiPagina/);
});
