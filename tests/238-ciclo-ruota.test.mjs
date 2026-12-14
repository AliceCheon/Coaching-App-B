/* tests/238-ciclo-ruota.test.mjs — passo 98.
 *
 * Alice ha visto una proposta esterna fatta con una ruota a 28 tacche e ha
 * chiesto la stessa cosa qui, meglio: «puoi farlo tu?». La card del ciclo del
 * PC (e quella del telefono dove si scrive il primo giorno) diventa una ruota:
 * una tacca per ogni giorno del ciclo dichiarato, i giorni futuri spenti, oggi
 * acceso con la pallina e l'anello del colore della fase, al centro il giorno
 * con OGGI e il nome della fase, a destra la legenda.
 *
 * Qui si fissa quello che Alice ha chiesto, punto per punto:
 *   1. una tacca per giorno, sulla durata dichiarata (28, 30, e la regola che
 *      rifiuta durate impossibili);
 *   2. le fasi si distinguono per colore E per forma — e i colori sono SOLO i
 *      token di Barbell Diva (nessuna tinta nuova);
 *   3. l'ovulazione è UNA tacca più lunga, che non sparisce fra le altre;
 *   4. oggi è al posto giusto: una sola tacca accesa, con la pallina e
 *      l'anello del colore della fase, e il centro dice giorno e fase;
 *   5. fuori dal ciclo o con una data nel futuro la ruota è NEUTRA e lo dice:
 *      nessun giorno inventato;
 *   6. la legenda porta i giorni di ogni fase e accende quella in corso;
 *   7. la card si dipinge DENTRO la pagina vera del desktop, e sotto i 560 px
 *      ruota e legenda vanno una sopra l'altra;
 *   8. il telefono disegna la stessa ruota con lo stesso modulo.
 *
 * Le regole delle fasi (1-5, 6-13, 14, 15-fine) non si riscrivono qui: stanno
 * in comune/ciclo.js, e queste prove leggono lo stato da lì.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";

import { statoCiclo, FASI } from "../comune/ciclo.js";
import {
  COLORI,
  FORME,
  LATO,
  RAGGIO,
  coloreFase,
  formaFase,
  durataRuota,
  eNeutra,
  taccheCiclo,
  geometria,
  centroRuota,
  legendaCiclo,
  legendaHtml,
  svgRuota,
  ruotaHtml,
  testoRuota
} from "../comune/ruota-ciclo.js";
import * as CICLO from "../mobile/ciclo.js";
import { pittaCiclo } from "../desktop/ciclo-telefono-pc.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const HTML_DESKTOP = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const HTML_TELEFONO = readFileSync(join(radice, "mobile", "index.html"), "utf8");
const TELEFONO_JS = readFileSync(join(radice, "mobile", "telefono.js"), "utf8");

/* I cinque colori dichiarati da Alice. La ruota non ne usa altri. */
const TOKEN = [COLORI.mestruale, COLORI.mestrualeCarico, COLORI.follicolare, COLORI.ovulazione, COLORI.luteale, COLORI.spenta];

const oggi10 = { inizio: "2026-12-11", durata: 28 };

/* ------------------------- 1. una tacca per giorno ------------------------ */

test("238.1 una tacca per ogni giorno del ciclo dichiarato: 28 di partenza, 30 se la durata è 30", () => {
  const ventotto = taccheCiclo(statoCiclo({ ...oggi10, oggi: "2026-12-18" }));
  assert.equal(ventotto.length, 28, "28 giorni = 28 tacche");
  assert.deepEqual(ventotto.map((t) => t.giorno), Array.from({ length: 28 }, (_, i) => i + 1));

  const trenta = taccheCiclo(statoCiclo({ inizio: "2026-12-11", durata: 30, oggi: "2026-12-18" }));
  assert.equal(trenta.length, 30, "durata 30 = 30 tacche");
  assert.equal(trenta[29].giorno, 30);

  /* La ruota legge la durata dichiarata e basta: non la ricalcola. */
  assert.equal(durataRuota(30), 30);
  assert.equal(durataRuota(undefined), 28);
  assert.equal(durataRuota("30"), 30);
  assert.equal(durataRuota(0), 28, "una durata storta non fa sparire la ruota");
});

/* ------------------- 2. colore E forma, solo i nostri token -------------- */

test("238.2 ogni fase si riconosce dal colore e dalla forma, con i soli token di Barbell Diva", () => {
  assert.equal(coloreFase("mestruale"), "#FF4FA3");
  assert.equal(coloreFase("follicolare"), "#7BE0A8");
  assert.equal(coloreFase("ovulazione"), "#FFE066");
  assert.equal(coloreFase("luteale"), "#A855F7");
  assert.equal(coloreFase("boh"), COLORI.spenta, "una fase che non c'è non prende una tinta nuova");

  /* La mestruale è più spessa e ha l'alone; follicolare e luteale sono fine;
   * l'ovulazione è più lunga. */
  assert.ok(FORME.mestruale.spessore > FORME.follicolare.spessore, "la mestruale è più spessa della follicolare");
  assert.equal(FORME.mestruale.alone, true);
  assert.equal(FORME.follicolare.alone, false);
  assert.equal(FORME.follicolare.spessore, FORME.luteale.spessore, "follicolare e luteale hanno la stessa finezza");
  assert.ok(FORME.ovulazione.lunghezza > FORME.follicolare.lunghezza, "l'ovulazione sporge più delle altre");
  assert.equal(formaFase("boh").spessore, 2, "una fase che non c'è non prende una forma sua");

  const tacche = taccheCiclo(statoCiclo({ ...oggi10, oggi: "2026-12-18" }));
  const perFase = (k) => tacche.filter((t) => t.chiave === k);
  assert.equal(perFase("mestruale").length, 5);
  assert.equal(perFase("follicolare").length, 8);
  assert.equal(perFase("ovulazione").length, 1, "l'ovulazione è una tacca sola");
  assert.equal(perFase("luteale").length, 14);
  assert.ok(perFase("mestruale").every((t) => t.colore === "#FF4FA3" && t.spessore === 7 && t.alone === true));
  assert.ok(perFase("follicolare").every((t) => t.colore === "#7BE0A8" && t.spessore === 3 && t.alone === false));
  assert.ok(perFase("ovulazione").every((t) => t.colore === "#FFE066" && t.lunghezza === 19));
  assert.ok(perFase("luteale").every((t) => t.colore === "#A855F7" && t.spessore === 3));

  /* Nei colori del disegno non entra niente che non sia un token. */
  const svg = svgRuota(statoCiclo({ ...oggi10, oggi: "2026-12-18" }));
  const colori = [...svg.matchAll(/(?:stroke|fill)="(#[0-9A-Fa-f]{6})"/g)].map((m) => m[1].toUpperCase());
  assert.ok(colori.length > 20);
  colori.forEach((c) => assert.ok(TOKEN.map((t) => t.toUpperCase()).includes(c), "colore fuori dai token: " + c));
});

test("238.3 l'ovulazione non sparisce: al giorno 14 c'è una tacca lunga, e una sola", () => {
  const tacche = taccheCiclo(statoCiclo({ ...oggi10, oggi: "2026-12-18" }));
  const lunghe = tacche.filter((t) => t.lunghezza === FORME.ovulazione.lunghezza);
  assert.equal(lunghe.length, 1, "una sola tacca più lunga in tutto il giro");
  assert.equal(lunghe[0].giorno, 14);
  assert.equal(lunghe[0].colore, "#FFE066");

  /* Con durata 30 l'ovulazione resta al 14: la regola non si sposta. */
  const trenta = taccheCiclo(statoCiclo({ inizio: "2026-12-11", durata: 30, oggi: "2026-12-18" }));
  assert.equal(trenta.filter((t) => t.lunghezza === FORME.ovulazione.lunghezza)[0].giorno, 14);
});

/* --------------------------- 3. oggi al suo posto ------------------------ */

test("238.4 oggi è la sola tacca accesa, al posto giusto nel giro, con pallina e anello della fase", () => {
  const st = statoCiclo({ ...oggi10, oggi: "2026-12-18" });   /* giorno 8, follicolare */
  const tacche = taccheCiclo(st);
  assert.equal(tacche.filter((t) => t.oggi).length, 1, "una sola tacca è oggi");
  assert.equal(tacche.filter((t) => t.oggi)[0].giorno, 8);

  const g = geometria(tacche);
  /* Il giorno 1 sta in alto: parte dal raggio in su, sopra il centro. */
  const uno = g[0];
  assert.equal(uno.angolo, -90);
  assert.ok(Math.abs(uno.x1 - uno.x2) < 0.01, "la tacca del giorno 1 è verticale");
  assert.ok(uno.y2 < uno.y1, "e punta verso l'alto");
  assert.ok(Math.abs(Math.hypot(uno.x1 - LATO / 2, uno.y1 - LATO / 2) - RAGGIO) < 0.05, "le tacche partono tutte dallo stesso raggio");

  /* Il giro è in senso orario: il giorno 8 (metà del primo quarto) sta a
   * destra, il 15 in basso, il 22 a sinistra. */
  const otto = g[7];
  assert.ok(otto.x2 > otto.x1 + 5 && Math.abs(otto.y2 - otto.y1) < 8, "il giorno 8 sporge verso destra");
  assert.ok(g[14].y2 > g[14].y1 + 5, "il giorno 15 sporge verso il basso");
  assert.ok(g[21].x2 < g[21].x1 - 5, "il giorno 22 sporge verso sinistra");

  /* La pallina è in punta alla tacca di oggi, e solo lì. */
  assert.equal(g.filter((t) => t.pallina).length, 1);
  assert.equal(g[7].pallina.r, 3.4);
  assert.ok(Math.hypot(g[7].pallina.x - LATO / 2, g[7].pallina.y - LATO / 2) > RAGGIO + FORME.follicolare.lunghezza,
    "la pallina sta fuori dalla tacca, non sopra");

  /* L'anello è del colore della fase in corso. */
  const svg = svgRuota(st);
  assert.match(svg, /class="rc-anello"[^>]*stroke="#7BE0A8"/, "l'anello della follicolare è verde");
  assert.match(svg, /class="rc-pallina"[^>]*data-giorno="8"/);

  /* E il centro dice giorno e fase. */
  const centro = centroRuota(st);
  assert.deepEqual([centro.etichetta, centro.giorno, centro.fase, centro.colore], ["OGGI", "8", "Fase follicolare", "#7BE0A8"]);

  /* I giorni futuri sono spenti, quelli passati pieni; oggi è acceso. */
  assert.ok(tacche.filter((t) => t.futuro).every((t) => t.opacita <= 0.3));
  assert.ok(tacche.filter((t) => !t.futuro && !t.oggi).every((t) => t.opacita === 1));
  assert.equal(tacche[7].opacita, 1, "oggi non è spento");
});

/* ---------------------------- 4. ruota neutra --------------------------- */

test("238.5 fuori dal ciclo o con una data nel futuro la ruota è neutra e lo dice", () => {
  const oltre = statoCiclo({ ...oggi10, oggi: "2027-01-08" });     /* giorno 29 su 28 */
  const futuro = statoCiclo({ inizio: "2026-12-20", durata: 28, oggi: "2026-12-14" });
  const senza = statoCiclo({ inizio: null, oggi: "2026-12-14" });

  [oltre, futuro, senza].forEach((st) => {
    assert.equal(eNeutra(st), true);
    const tacche = taccheCiclo(st);
    assert.equal(tacche.filter((t) => t.oggi).length, 0, "nessuna tacca accesa");
    assert.equal(tacche.filter((t) => t.futuro).length, 0);
    assert.ok(tacche.every((t) => t.chiave === null && t.opacita <= 0.3), "tutte spente, senza fase");
    const svg = svgRuota(st);
    assert.equal(/rc-anello/.test(svg), false, "niente anello: non c'è una fase in corso");
    assert.equal(/rc-pallina/.test(svg), false, "niente pallina: non si inventa un giorno");
    assert.equal(/data-oggi="si"/.test(svg), false);
    const c = centroRuota(st);
    assert.equal(c.giorno, "", "il centro non mostra un giorno che non c'è");
    assert.equal(c.colore, "");
    assert.match(c.fase, /Aggiorna il primo giorno|Il ciclo parte quel giorno|Data d'inizio non registrata/);
  });

  assert.equal(centroRuota(oltre).etichetta, "FUORI CICLO");
  assert.equal(centroRuota(futuro).etichetta, "NON INIZIATO");
  assert.equal(centroRuota(senza).etichetta, "NESSUNA DATA");
  assert.match(testoRuota(oltre), /oltre i 28 giorni dichiarati/);
  /* Neutra sì, ma le tacche restano: si vede la forma del ciclo dichiarato. */
  assert.equal(taccheCiclo(oltre).length, 28);
});

/* ------------------------------- 5. legenda ----------------------------- */

test("238.6 la legenda porta i giorni di ogni fase e accende quella in corso", () => {
  const st = statoCiclo({ ...oggi10, oggi: "2026-12-18" });       /* giorno 8, follicolare */
  const righe = legendaCiclo(st);
  assert.deepEqual(righe.map((r) => [r.chiave, r.giorni]), [["mestruale", "1–5"], ["follicolare", "6–13"], ["ovulazione", "14"], ["luteale", "15–28"]]);
  assert.deepEqual(righe.filter((r) => r.corrente).map((r) => r.chiave), ["follicolare"]);
  assert.equal(righe[1].colore, "#7BE0A8");

  /* Con durata 30 la luteale arriva a 30, come la regola. */
  const trenta = legendaCiclo(statoCiclo({ inizio: "2026-12-11", durata: 30, oggi: "2026-12-18" }));
  assert.equal(trenta[3].giorni, "15–30");

  /* L'HTML: quattro righe, una sola accesa. */
  const html = legendaHtml(st);
  assert.equal((html.match(/class="rc-voce"/g) || []).length, 4);
  assert.equal((html.match(/data-corrente="si"/g) || []).length, 1);
  assert.match(html, /data-fase="follicolare" data-corrente="si"/);

  /* Neutra: nessuna fase accesa. */
  assert.equal(legendaCiclo(statoCiclo({ ...oggi10, oggi: "2027-01-08" })).filter((r) => r.corrente).length, 0);
});

/* ------------------------ 6. la card sulla pagina vera ------------------- */

function paginaDesktop() {
  const html = HTML_DESKTOP.replace(/<script[\s\S]*?<\/script>/g, "");
  return new JSDOM(html, { url: "http://localhost/desktop/index.html" }).window.document;
}

test("238.7 la card del desktop si dipinge sulla pagina vera: ruota, centro e legenda", () => {
  const doc = paginaDesktop();
  const esito = pittaCiclo(doc, { inizio: "2026-12-11", durata: 28 }, "2026-12-18");
  assert.equal(esito.registrato, true);

  const card = doc.querySelector("[data-ciclo-card]");
  assert.ok(card.querySelector("[data-ciclo-ruota] .rc-svg"), "la ruota è dentro la card del desktop");
  assert.equal(card.querySelectorAll("[data-ciclo-ruota] .rc-tacca").length, 28);
  assert.equal(card.querySelectorAll('[data-ciclo-ruota] .rc-tacca[data-oggi="si"]').length, 1);
  assert.equal(card.querySelector('[data-ciclo-ruota] .rc-tacca[data-oggi="si"]').getAttribute("data-giorno"), "8");
  assert.equal(card.querySelector("[data-ciclo-numero]").textContent, "8");
  assert.equal(card.querySelector("[data-ciclo-oggi]").textContent, "OGGI");
  assert.equal(card.querySelector("[data-ciclo-fase]").textContent, "Fase follicolare");
  assert.equal(card.querySelector("[data-ciclo-fase]").getAttribute("style"), "color:#7BE0A8");
  assert.equal(card.querySelectorAll("[data-ciclo-legenda] .rc-voce").length, 4);
  assert.equal(card.querySelector('[data-ciclo-legenda] .rc-voce[data-corrente="si"]').getAttribute("data-fase"), "follicolare");
  assert.match(card.querySelector("[data-ciclo-frase]").textContent, /Giorno 8 di 28/);

  /* La legenda sta accanto alla ruota, e sotto i 560 px va una sopra l'altra. */
  const css = HTML_DESKTOP.slice(HTML_DESKTOP.indexOf(".ck-ciclo{"), HTML_DESKTOP.indexOf(".ck-ciclo{") + 1600);
  assert.match(css, /\.ck-ciclo\{[^}]*display:flex/);
  assert.match(HTML_DESKTOP, /@media \(max-width:560px\)\{[\s\S]{0,200}\.ck-ciclo\{flex-direction:column/,
    "sotto i 560 px ruota e legenda si mettono una sopra l'altra");

  /* Dipingere di nuovo con uno stato neutro spegne la ruota, non la inventa. */
  pittaCiclo(doc, { inizio: "2026-12-11", durata: 28 }, "2027-01-08");
  assert.equal(card.querySelectorAll('[data-ciclo-ruota] .rc-tacca[data-oggi="si"]').length, 0);
  assert.equal(card.querySelector("[data-ciclo-numero]").textContent, "");
  assert.equal(card.querySelector("[data-ciclo-oggi]").textContent, "FUORI CICLO");
  assert.equal(card.querySelectorAll('[data-ciclo-legenda] [data-corrente="si"]').length, 0);
});

/* ---------------------------- 7. telefono ------------------------------- */

function telefono() {
  const dom = new JSDOM(`<!doctype html><html><body>
    <div id="testata"></div><div id="schermo"></div><div id="barra"></div><div id="strati"></div>
    <div id="cornice"></div>
  </body></html>`, { url: "https://esempio.test/mobile/", runScripts: "outside-only" });
  const win = dom.window;
  win.matchMedia = () => ({ matches: false });
  win.BD_B = { build: "b1.80-passo98-ruota-ciclo" };
  win.BD_CICLO = CICLO;
  win.eval(TELEFONO_JS);
  return win;
}

test("238.8 il telefono disegna la stessa ruota, con lo stesso modulo", () => {
  const win = telefono();
  const scritte = [];
  win.BD_SYNC = {
    collega: () => Promise.resolve({ db: {}, uid: "u" }),
    salvaDettagli: (a) => { scritte.push(a); return Promise.resolve({}); }
  };
  assert.equal(typeof CICLO.ruotaHtml, "function", "il modulo del telefono porta la ruota");
  assert.equal(typeof CICLO.legendaHtml, "function");

  const st = statoCiclo({ inizio: "2026-12-11", durata: 28, oggi: "2026-12-18" });
  CICLO.scrivi(win, { inizio: "2026-12-11", durata: 28 });
  win.BD_TELEFONO.DATI.ciclo = st;
  win.BD_TELEFONO.vai("casa", false);
  const html = win.document.getElementById("schermo").innerHTML;

  assert.match(html, /class="rc-ruota rc-ruota--compatto"/, "la ruota c'è anche sul telefono");
  const card = win.document.querySelector("[data-ciclo-card]");
  assert.equal(card.querySelectorAll(".rc-tacca").length, 28);
  assert.equal(card.querySelectorAll('.rc-tacca[data-oggi="si"]').length, 1);
  assert.equal(card.querySelector("[data-ciclo-numero]").textContent, "8");
  assert.equal(card.querySelector("[data-ciclo-fase]").textContent, "Fase follicolare");
  assert.equal(card.querySelectorAll(".rc-legenda .rc-voce").length, 4);
  assert.equal(card.querySelectorAll('.rc-legenda .rc-voce[data-corrente="si"]').length, 1);
  /* La legenda a due colonne: c'è la regola, e il modulo chiede quella classe. */
  assert.match(HTML_TELEFONO, /\.rc-legenda--due\{display:grid;grid-template-columns:1fr 1fr/);

  /* Senza data la card del telefono non disegna un giorno: dice che manca. */
  win.localStorage.clear();
  win.BD_TELEFONO.DATI.ciclo = null;
  win.BD_TELEFONO.vai("casa", false);
  const vuota = win.document.getElementById("schermo").innerHTML;
  assert.match(vuota, /Fase non registrata/);
  assert.equal(/rc-tacca/.test(vuota), false, "senza data nessuna tacca: non si inventa un giorno");
});

test("238.9 la ruota non ricalcola la regola: la legge da comune/ciclo.js", () => {
  /* Le stesse fasi di comune/ciclo.js, senza riscriverle qui. */
  const st = statoCiclo({ ...oggi10, oggi: "2026-12-18" });
  assert.deepEqual(FASI.map((f) => [f.da, f.a]), [[1, 5], [6, 13], [14, 14], [15, null]]);
  const tacche = taccheCiclo(st);
  FASI.forEach((f) => {
    const a = f.a == null ? 28 : f.a;
    assert.equal(tacche.filter((t) => t.chiave === f.chiave).length, a - f.da + 1, "i giorni di " + f.chiave);
  });
  /* Cambiare la durata cambia solo la coda: le prime fasi non si spostano. */
  const trenta = taccheCiclo(statoCiclo({ inizio: "2026-12-11", durata: 30, oggi: "2026-12-18" }));
  assert.equal(trenta.filter((t) => t.chiave === "mestruale").length, 5);
  assert.equal(trenta.filter((t) => t.chiave === "luteale").length, 16);
  /* E il giorno pubblicato dalla regola è quello che la ruota accende. */
  assert.equal(tacche.filter((t) => t.oggi)[0].giorno, st.giorno);
});
