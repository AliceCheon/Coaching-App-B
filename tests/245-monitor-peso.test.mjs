/* Guardia 245 (passo 102) — il Monitor peso nella forma della foto 07.
 *
 * Alice: la tab «Monitor peso» deve avere la struttura della foto del mockup —
 * il peso MEDIO a sette giorni (linea rosa), l'obiettivo tratteggiato (solo se
 * dichiarato), le ultime pesate con delta e media a sette giorni — con i colori
 * e i font di Barbell Diva. Le pesate sono quelle vere: scheda della coach e
 * telefono, unite dal ponte che esiste già.
 *
 * Qui si fissa:
 *  245.1  media a 7 giorni da pesate NON quotidiane (e il bordo della finestra)
 *  245.2  delta: giù, su, pari — e la prima pesata non ha delta
 *  245.3  a schermo il delta ha la freccia e il colore giusto
 *  245.4  obiettivo assente: niente tratteggiata, niente riquadro, la carta lo dice
 *  245.5  obiettivo dichiarato: tratteggiata, targhetta e riquadro con il valore
 *  245.6  nessuna pesata: la pagina dice perché e non disegna nessuna linea
 *  245.7  i numeri coincidono con quelli della Dashboard (ultimo peso e conteggio)
 *  245.8  il selettore dell'intervallo ritaglia le pesate e scrive il periodo vero
 *  245.9  stile: solo token, nessun colore nuovo
 *  245.10 niente seconda lettura: la tab non legge il cloud da sola
 *  245.11 il ponte del telefono trova la pagina (e la tabella che disegna)
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM, VirtualConsole } from "jsdom";

import { mediaSette, serieMedia7, conDelta, ritaglia, obiettivoKg, settimaneTra, normalizza } from "../comune/peso-medie.js";
import { renderMonitorPeso, disegnaGrafico, obiettivoDichiarato } from "../comune/vista-monitor-peso.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const HTML = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const PESO_B = readFileSync(join(radice, "comune", "peso-b.js"), "utf8");
const PONTE = readFileSync(join(radice, "desktop", "peso-telefono-pc.js"), "utf8");
const VISTA = readFileSync(join(radice, "comune", "vista-monitor-peso.js"), "utf8");

/* Pesate vere ma non quotidiane: è il caso che la media a sette giorni deve
 * saper contare (una sola misura dentro la finestra non è un errore). */
const PESATE = [
  { data: "2026-11-02", kg: 67.5 },
  { data: "2026-11-05", kg: 67.9 },
  { data: "2026-11-09", kg: 67.4 },
  { data: "2026-11-12", kg: 67.2 },
  { data: "2026-11-16", kg: 67.8 },
  { data: "2026-11-19", kg: 67.3 }
];

function pagina(larghezza = 900) {
  const html = HTML
    .replace('<script src="../comune/peso-b.js"></script>', "<script>" + PESO_B + "</script>")
    .replace(/<script[^>]*\ssrc="[^"]*"[^>]*><\/script>/g, "");
  const rumori = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => { const m = String((e && e.message) || ""); if (!/Not implemented/.test(m)) rumori.push(m); });
  const dom = new JSDOM(html, { runScripts: "dangerously", url: "http://localhost/desktop/index.html", virtualConsole: vc });
  const w = dom.window;
  Object.defineProperty(w.HTMLElement.prototype, "clientWidth", { configurable: true, get() { return larghezza; } });
  Object.defineProperty(w.HTMLElement.prototype, "offsetWidth", { configurable: true, get() { return larghezza; } });
  return { w, rumori };
}

const testo = (w, sel) => {
  const e = w.document.querySelector(sel);
  return e ? e.textContent.replace(/\s+/g, " ").trim() : "";
};

function disegna(w, opzioni) {
  const P = w.BDPesoB;
  const o = Object.assign({}, opzioni);
  if (!o.stato) o.stato = P.leggiPeso({ pesate: P.PESATE_SCHEDA.concat(PESATE) });
  if (!o.testoStato) o.testoStato = (s) => P.testoPeso(s);
  return renderMonitorPeso(w.document, w.document.querySelector("#mp-corpo"), o);
}

/* ---------- i conti ---------- */

test("245.1 la media a 7 giorni conta le pesate non quotidiane, e il bordo è sette giorni", () => {
  const m = (giorno) => mediaSette(PESATE, giorno);
  /* 05/11: dentro la finestra (30/10 → 05/11) ci sono il 2 e il 5. */
  assert.deepEqual([m("2026-11-05").media, m("2026-11-05").n], [67.7, 2]);
  /* 09/11: 3-9 novembre → il 5 e il 9. */
  assert.deepEqual([m("2026-11-09").media, m("2026-11-09").n], [67.7, 2]);
  /* 12/11: 6-12 → il 9 e il 12. */
  assert.deepEqual([m("2026-11-12").media, m("2026-11-12").n], [67.3, 2]);
  /* 02/11: nella finestra c'è solo lui: la media di una è quella pesata. */
  assert.deepEqual([m("2026-11-02").media, m("2026-11-02").n], [67.5, 1]);
  /* Il bordo: il 30/10 è sei giorni prima del 05/11 e conta; il 29/10 no. */
  assert.equal(mediaSette(PESATE.concat([{ data: "2026-10-30", kg: 70 }]), "2026-11-05").n, 3);
  assert.equal(mediaSette(PESATE.concat([{ data: "2026-10-29", kg: 70 }]), "2026-11-05").n, 2);
  /* La serie per il grafico: un punto per pesata, con la sua media. */
  const serie = serieMedia7(PESATE);
  assert.equal(serie.length, 6);
  assert.equal(serie[5].data, "2026-11-19");
  assert.equal(serie[5].media7, 67.6);
  /* Una pesata illeggibile non diventa un punto. */
  assert.equal(normalizza([{ data: "2026-11-20", kg: 4 }, { data: "ieri", kg: 65 }]).length, 0);
});

test("245.2 il delta è la differenza con la pesata prima: giù, su, pari, e la prima non ce l'ha", () => {
  const righe = conDelta([
    { data: "2026-11-02", kg: 67.5 },
    { data: "2026-11-05", kg: 67.9 },
    { data: "2026-11-09", kg: 67.9 },
    { data: "2026-11-12", kg: 67.2 }
  ]);
  assert.equal(righe[0].delta, null, "la prima pesata non ha un delta");
  assert.equal(righe[0].verso, null);
  assert.deepEqual([righe[1].delta, righe[1].verso], [0.4, "su"]);
  assert.deepEqual([righe[2].delta, righe[2].verso], [0, "pari"]);
  assert.deepEqual([righe[3].delta, righe[3].verso], [-0.7, "giu"]);
});

/* ---------- la pagina ---------- */

test("245.3 a schermo il delta ha la freccia e il colore giusto", () => {
  const { w, rumori } = pagina();
  try {
    disegna(w, { stato: w.BDPesoB.leggiPeso({ pesate: [
      { data: "2026-11-02", kg: 67.5 },
      { data: "2026-11-05", kg: 67.9 },
      { data: "2026-11-06", kg: 67.9 },
      { data: "2026-11-07", kg: 67.2 }
    ] }) });
    const celle = [...w.document.querySelectorAll("#mp-sett [data-verso]")];
    assert.equal(celle.length, 4);
    const per = Object.fromEntries(celle.map((c) => [c.getAttribute("data-verso"), c.textContent.trim()]));
    assert.equal(per.su, "↑ 0,4");
    assert.equal(per.giu, "↓ 0,7");
    assert.equal(per.pari, "= 0,0");
    assert.equal(per.prima, "—");
    const classes = celle.map((c) => c.className);
    assert.ok(classes.some((c) => /\bsu\b/.test(c)), "il delta in salita non ha la classe su");
    assert.ok(classes.some((c) => /\bgiu\b/.test(c)), "il delta in discesa non ha la classe giu");
    /* I colori: giù verde, su rosa — le stesse di Barbell Diva, nessun colore nuovo. */
    assert.match(HTML, /\.pw-c3\.giu\{color:var\(--verde\)\}/);
    assert.match(HTML, /\.pw-c3\.su\{color:var\(--pink\)\}/);
    assert.deepEqual(rumori, []);
  } finally { w.close(); }
});

test("245.4 senza obiettivo non si disegna la tratteggiata e la carta dice che manca", () => {
  const { w } = pagina();
  try {
    disegna(w, { obiettivo: null });
    assert.equal(w.document.querySelectorAll("[data-linea-obiettivo]").length, 0, "c'è una tratteggiata senza obiettivo");
    assert.equal(w.document.querySelectorAll("[data-targa-obiettivo]").length, 0, "c'è una targhetta dell'obiettivo senza obiettivo");
    assert.equal(w.document.querySelector("[data-pw-legenda]").getAttribute("data-pw-legenda"), "senza-obiettivo");
    assert.doesNotMatch(testo(w, ".pw-leg"), /obiettivo/i, "la legenda promette l'obiettivo quando non c'è");
    const kpi = testo(w, "#mp-kpi");
    assert.match(kpi, /non dichiarato/i);
    assert.doesNotMatch(kpi, /65/, "un obiettivo inventato è comparso");
    assert.equal(obiettivoKg(null), null);
    assert.equal(obiettivoKg(""), null);
    assert.equal(obiettivoKg(4), null, "4 kg non è un obiettivo");
    assert.equal(obiettivoDichiarato({ BD_OBIETTIVO_PESO: null }), null);
  } finally { w.close(); }
});

test("245.5 con l'obiettivo dichiarato la tratteggiata e il riquadro ci sono", () => {
  const { w } = pagina();
  try {
    disegna(w, { obiettivo: 65 });
    const linea = w.document.querySelector("[data-linea-obiettivo]");
    assert.ok(linea, "manca la linea dell'obiettivo");
    assert.equal(linea.getAttribute("stroke"), "var(--verde)");
    assert.equal(linea.getAttribute("stroke-dasharray"), "6 5");
    assert.equal(testo(w, "[data-targa-obiettivo]"), "65,0");
    assert.equal(w.document.querySelector("[data-pw-legenda]").getAttribute("data-pw-legenda"), "con-obiettivo");
    assert.match(testo(w, ".pw-leg"), /Obiettivo/);
    assert.match(testo(w, "#mp-kpi"), /65,0 kg/);
    assert.equal(obiettivoKg("65,0"), 65);
    assert.equal(obiettivoDichiarato({ BD_OBIETTIVO_PESO: { kg: 65 } }), 65);
  } finally { w.close(); }
});

test("245.6 senza pesate la pagina lo dice in breve e non disegna nessuna linea", () => {
  const { w } = pagina();
  try {
    disegna(w, { stato: w.BDPesoB.leggiPeso({ pesate: [] }) });
    assert.equal(w.document.querySelectorAll("#mp-chart svg").length, 0, "con zero pesate è comparsa una linea");
    /* E il disegno, chiamato a mano senza punti, non inventa un punto a zero
       (una linea piatta): restituisce null e non tocca il riquadro. */
    const vuotoBox = w.document.createElement("div");
    assert.equal(disegnaGrafico(w.document, vuotoBox, [], {}), null, "con zero punti il grafico si è disegnato lo stesso");
    assert.equal(vuotoBox.querySelectorAll("svg").length, 0);
    assert.match(testo(w, "#mp-chart"), /nessuna pesata registrata/i); /* frase corta, scelta 7A */
    assert.match(testo(w, "#mp-kpi"), /nessuna pesata registrata/i);
    assert.doesNotMatch(testo(w, "#mp-kpi"), /\b0\b/, "lo zero al posto del vuoto");
    assert.equal(w.document.querySelectorAll("#mp-sett .pw-tr").length, 0);
    assert.equal(w.document.querySelector("#mp-corpo").getAttribute("data-vista-peso"), "vuoto");
    /* Anche la lettura negata non mostra numeri. */
    disegna(w, { stato: w.BDPesoB.leggiPeso({ errore: "permission-denied" }) });
    assert.equal(w.document.querySelectorAll("#mp-chart svg").length, 0);
    assert.match(testo(w, "#mp-kpi"), /non ho potuto leggere/i);
    assert.equal(w.document.querySelector("#mp-corpo").getAttribute("data-vista-peso"), "non-letto");
  } finally { w.close(); }
});

test("245.7 i numeri coincidono con quelli della Dashboard", () => {
  const { w } = pagina();
  try {
    /* Il pittore della pagina chiama la vista con lo stato che ha in mano:
     * così la tab e la tessera della Dashboard vengono dallo stesso conto. */
    w.BD_MONITOR_PESO = { pitta: (st) => disegna(w, { stato: st }) };
    const script = w.document.querySelector("script#peso-pittore");
    assert.ok(script, "manca il pittore del peso");
    w.eval(script.textContent);
    const stato = w.BDPesoB.leggiPeso({ pesate: w.BDPesoB.PESATE_SCHEDA });
    w.BDPESO_PITTA(stato);
    const ultimo = PESATE[PESATE.length - 1];
    const primoDellaTabella = w.document.querySelector("#mp-sett .pw-tr .pw-c2");
    assert.equal(testo(w, "#ck-peso-v").trim(), w.BDPesoB.kg(w.BDPesoB.PESATE_SCHEDA.slice(-1)[0].kg));
    assert.equal(primoDellaTabella.textContent.trim(), testo(w, "#ck-peso-v").trim());
    assert.match(testo(w, "#ck-peso-n"), new RegExp(String(w.BDPesoB.PESATE_SCHEDA.length) + " pesate"));
    assert.equal(w.document.querySelectorAll("#mp-sett .pw-tr").length, w.BDPesoB.PESATE_SCHEDA.length);
    /* E il badge della tab dice la stessa frase delle altre pagine. */
    assert.equal(testo(w, "#mp-badge").trim(), w.BDPesoB.testoPeso(stato));
    void ultimo;
  } finally { w.close(); }
});

test("245.8 il selettore dell'intervallo ritaglia le pesate e scrive il periodo vero", () => {
  const { w } = pagina();
  try {
    const esito = disegna(w, {});
    assert.equal(esito.intervallo, "tutto");
    assert.equal(testo(w, "[data-pw-periodo]"), "13/03/2026 – 19/11/2026");
    const tutti = w.document.querySelectorAll("#mp-sett .pw-tr").length;
    const sel = w.document.querySelector("#mp-intervallo");
    assert.ok(sel, "manca il selettore dell'intervallo");
    sel.value = "mese";
    sel.onchange();
    assert.equal(testo(w, "[data-pw-periodo]"), "21/10/2026 – 19/11/2026");
    const ultimoMese = w.document.querySelectorAll("#mp-sett .pw-tr").length;
    assert.ok(ultimoMese < tutti, "l'intervallo non ha ritagliato niente");
    const date = [...w.document.querySelectorAll("#mp-sett .pw-tr")].map((r) => r.getAttribute("data-riga-peso"));
    assert.ok(date.every((d) => d >= "2026-10-21"), "una pesata fuori dall'ultimo mese è rimasta in tabella");
    /* Il periodo è calcolato dall'ultima pesata, non da oggi. */
    const r = ritaglia(PESATE, "mese");
    assert.equal(r.a, "2026-11-19");
    assert.equal(r.da, "2026-10-21");
    /* Le tacche dell'asse sono settimanali. */
    const tacche = settimaneTra("2026-10-21", "2026-11-19");
    assert.equal(tacche.length, 5);
    assert.deepEqual(tacche.slice(0, 2), ["2026-10-21", "2026-10-28"]);
  } finally { w.close(); }
});

test("245.9 lo stile nuovo usa solo i token di Barbell Diva", () => {
  const inizio = HTML.indexOf("/* ---------- passo 102 · Monitor peso");
  assert.ok(inizio > 0, "manca il blocco di stile del passo 102");
  const fine = HTML.indexOf("@media(max-width:720px){.pw-th", inizio);
  const blocco = HTML.slice(inizio, fine > 0 ? fine + 200 : inizio + 6000);
  assert.doesNotMatch(blocco, /#[0-9a-fA-F]{3,8}\b/, "c'è un colore scritto a mano (esadecimale)");
  for (const token of ["--pink", "--verde", "--lav", "--surface", "--linea", "--testo"]) {
    assert.ok(blocco.includes("var(" + token + ")"), "manca il token " + token);
  }
  /* La vista non inventa colori: il rosa e il verde arrivano dai token. */
  assert.doesNotMatch(VISTA, /#[0-9a-fA-F]{6}\b/, "la vista ha un colore scritto a mano");
});

test("245.10 la tab non fa una seconda lettura: il peso arriva dallo stato di peso-b", () => {
  assert.doesNotMatch(VISTA, /firebase|getDocs|getDoc\(|collection\(|fetch\(/i, "la vista legge il cloud da sola");
  assert.match(VISTA, /import\s*\{[^}]*\}\s*from\s*"\.\/peso-medie\.js"/s);
  /* La pagina ha il guscio: nessun numero scritto a mano dentro la sezione. */
  const sezione = HTML.slice(HTML.indexOf('<section class="voce-pag" id="pag-monitor-peso">'),
    HTML.indexOf("</section>", HTML.indexOf('<section class="voce-pag" id="pag-monitor-peso">')));
  assert.match(sezione, /id="mp-corpo"/);
  assert.doesNotMatch(sezione, /\d+,\d/, "la sezione tiene dei numeri scritti a mano");
});

test("245.11 il ponte del telefono trova la pagina anche se la tabella arriva dopo", () => {
  assert.match(PONTE, /querySelector\("#pag-monitor-peso"\)/, "il ponte guarda ancora #mp-sett e parte prima del disegno");
  assert.doesNotMatch(PONTE, /querySelector\("#mp-sett"\)/);
  const { w } = pagina();
  try {
    disegna(w, {});
    assert.ok(w.document.querySelector("#mp-sett"), "manca la tabella che il ponte cerca");
    assert.ok(w.document.querySelector("#mp-telefono"), "manca la riga dello stato del telefono");
    assert.ok(w.document.querySelector("#mp-intervallo"), "manca il selettore dell'intervallo");
    /* Un punto per pesata: nessuna pesata inventata per fare la linea. */
    const grafico = w.document.querySelector("#mp-chart svg");
    assert.ok(grafico, "manca il grafico");
    const pesate = w.BDPesoB.PESATE_SCHEDA.concat(PESATE).length;
    assert.equal(w.document.querySelectorAll("#mp-sett .pw-tr").length, pesate);
    assert.equal(grafico.querySelectorAll("circle").length, pesate);
  } finally { w.close(); }
});

test("245.12 il grafico sta nelle misure del riquadro, con l'asse in kg e le settimane", () => {
  const { w } = pagina(880);
  try {
    const box = w.document.createElement("div");
    box.id = "mp-chart";
    w.document.body.appendChild(box);
    const esito = disegnaGrafico(w.document, box, serieMedia7(PESATE), { da: PESATE[0].data, a: PESATE[PESATE.length - 1].data, obiettivo: 65 });
    assert.equal(esito.punti, 6);
    const svg = box.querySelector("svg");
    assert.equal(svg.getAttribute("height"), "190");
    assert.equal(svg.getAttribute("viewBox"), "0 0 880 190");
    const punti = [...svg.querySelectorAll("circle")];
    assert.equal(punti.length, 6);
    for (const c of punti) {
      const y = Number(c.getAttribute("cy"));
      assert.ok(y >= 0 && y <= 190, "punto fuori dal grafico: " + y);
    }
    assert.equal(svg.querySelectorAll("[data-asse-kg]").length >= 3, true, "manca l'asse in kg");
    assert.ok(svg.querySelector("[data-tacca-settimana]"), "manca la tacca della settimana");
    assert.ok(svg.querySelector("[data-linea-peso]"), "manca la linea del peso");
    assert.ok(svg.querySelector("[data-targa-ultimo]"), "manca la targhetta sull'ultimo punto");
  } finally { w.close(); }
});
