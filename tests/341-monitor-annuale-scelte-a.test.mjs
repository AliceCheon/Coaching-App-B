/* tests/341 — Monitor annuale, scelte A di Alice (29/12/2026)
 *
 * 1A frecce anno (2026 raggiungibile anche nel 2027) · 2A settimane di
 * fila · 3A un rosa solo · 4A Diva parla di allenamenti · 5A pesate
 * scheda nei dati veri prima di uscire dal codice (controllo condizionato,
 * niente rimozione non verificata) · 6A icone distinte · 7A via le frasi
 * di spiegazione. Extra: bozze fuori e storico senza stato dentro, «/ N»
 * stabile anche col programma disegnato dopo, via il vecchio Monitor
 * spento if(false) e i suoi riferimenti morti.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";
import {
  sedutaContata, sedutePerGiorno, settimaneDiFila, contiMonitorAnnuale,
  collegaMonitorAnnuale, giorniSettimanaDaPagina
} from "../comune/vista-monitor-annuale.js";
import { suggerimentiDiPagina } from "../comune/diva-tab-suggerimenti.js";
import { datiDaFinestra } from "../desktop/diva-pc.js";
import { pittaPesoTelefono } from "../desktop/checkin-telefono-pc.js";
import "../comune/peso-b.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const vistaPeso = readFileSync(join(radice, "comune", "vista-monitor-peso.js"), "utf8");

const iS = pagina.indexOf('<section class="voce-pag" id="pag-monitor-annuale">');
const jS = pagina.indexOf('<section class="voce-pag" id="pag-monitor-peso">');
const sezione = pagina.slice(iS, jS);

const SED = [
  { d: "05/10/2026" }, { d: "12/10/2026" }, { d: "19/10/2026" },
  { d: "28/12/2026" }, { d: "04/01/2027" }
];

function finestra(opzioni) {
  const o = opzioni || {};
  const programma = o.programma === false ? "" :
    '<div id="programma-attivo"><div class="pr-f"><span class="pr-lab">gg/sett</span>' +
    '<select><option value="3">3</option><option value="4" selected>4</option></select></div></div>';
  const dom = new JSDOM("<!doctype html><body>" + programma + sezione + "</body>",
    { url: "http://localhost/desktop/index.html" });
  const w = dom.window;
  w.BD_LB = { fonte: "prova", sedute: o.sedute || SED, tutto() { return null; } };
  if (o.overview) w.__BDOV_ULTIMO = o.overview;
  return w;
}

test("341.1 frecce anno: nel 2027 il 2026 resta raggiungibile e i conti lo seguono (1A)", () => {
  const w = finestra();
  const agg = collegaMonitorAnnuale(w, { oggi: new Date(2027, 0, 4) });
  const doc = w.document;
  const val = (k) => doc.querySelector('[data-ma-k="' + k + '"] [data-ma-val]').textContent;
  assert.equal(agg.anno(), 2027);
  assert.equal(doc.querySelector("[data-ma-anno-val]").textContent, "2027");
  assert.equal(doc.querySelector("[data-ma-griglia-vivo]").getAttribute("data-anno"), "2027");
  assert.equal(val("anno"), "1", "sedute del 2027");
  assert.equal(doc.querySelector("[data-ma-anno-succ]").disabled, true, "oltre l'anno corrente non si va");

  doc.querySelector("[data-ma-anno-prec]").click();
  assert.equal(agg.anno(), 2026);
  assert.equal(doc.querySelector("[data-ma-anno-val]").textContent, "2026");
  assert.equal(doc.querySelector("[data-ma-griglia-vivo]").getAttribute("data-anno"), "2026");
  assert.equal(val("anno"), "4", "sedute del 2026");
  assert.equal(val("migliore"), "ott");
  assert.match(doc.querySelector("[data-ma-anno-label]").textContent, /Sedute nel 2026/);
  assert.equal(doc.querySelector("[data-ma-anno-succ]").disabled, false);

  doc.querySelector("[data-ma-anno-succ]").click();
  assert.equal(agg.anno(), 2027);
  assert.equal(val("anno"), "1");
});

test("341.2 bozze e cancellate fuori, storico senza stato dentro", () => {
  const sedute = [
    { d: "05/10/2026", st: "bozza" },
    { d: "06/10/2026", status: "cancelled" },
    { d: "07/10/2026", stato: "annullata" },
    { d: "08/10/2026", done: false },
    { d: "09/10/2026", deletedAt: "2026-10-10T10:00:00Z" },
    { d: "12/10/2026" },
    { d: "13/10/2026", st: "completed" },
    { d: "14/10/2026", done: true },
    { d: "15/10/2026", st: "" }
  ];
  const per = sedutePerGiorno(sedute);
  assert.deepEqual(Object.keys(per).sort(),
    ["2026-10-12", "2026-10-13", "2026-10-14", "2026-10-15"]);
  assert.equal(sedutaContata({ d: "12/10/2026" }), true, "senza stato lo storico resta");
  assert.equal(sedutaContata({ d: "05/10/2026", st: "draft" }), false);
  const c = contiMonitorAnnuale({ sedute, anno: 2026, oggi: new Date(2026, 11, 29) });
  assert.equal(c.annoSedute, 4);
});

test("341.3 settimane di fila a cavallo di lunedì e di anno (2A)", () => {
  /* Lunedì 04/01/2027, settimana corrente ancora vuota: contano la settimana
   * del 28/12 e quella del 21/12, i riposi non rompono niente. */
  const sedute = [{ d: "28/12/2026" }, { d: "30/12/2026" }, { d: "23/12/2026" }];
  assert.equal(settimaneDiFila(sedute, new Date(2027, 0, 4)), 2);
  /* Una settimana intera vuota chiude la serie. */
  assert.equal(settimaneDiFila([{ d: "07/12/2026" }], new Date(2027, 0, 4)), 0);
  /* Seduta oggi, lunedì: la settimana corrente conta. */
  assert.equal(settimaneDiFila(
    [{ d: "04/01/2027" }, { d: "28/12/2026" }], new Date(2027, 0, 4)), 2);
});

test("341.4 un rosa solo, icone distinte, frasi di spiegazione via (3A, 6A, 7A)", () => {
  const w = finestra({ sedute: [{ d: "07/12/2026" }, { d: "07/12/2026" }] });
  collegaMonitorAnnuale(w, { oggi: new Date(2026, 11, 29) });
  const doc = w.document;
  assert.equal(doc.querySelectorAll(".ma-c.l1").length, 1);
  assert.equal(doc.querySelectorAll(".ma-c.l2").length, 0);
  assert.match(doc.querySelector('[data-data="2026-12-07"]').title, /2 sedute/);
  assert.doesNotMatch(pagina, /\.ma-c\.l2\{/);
  assert.match(pagina, /data-vista="monitor-annuale"[^>]*><span class="ic emo">📅<\/span>/);
  assert.match(pagina, /data-vista="monitor-peso"[^>]*><span class="ic emo">⚖️<\/span>/);
  for (const frase of [
    "Panoramica delle tue sedute di allenamento durante l'anno",
    "Ogni colonna è una settimana",
    "Da dove vengono i numeri",
    "I pesi stanno nella tab"
  ]) assert.ok(!pagina.includes(frase), "frase ancora in pagina: " + frase);
  assert.ok(!sezione.includes("p7-sub"), "sottotitolo ancora nella sezione");
  for (const frase of [
    "L'andamento del peso medio a sette giorni e il confronto con l'obiettivo",
    "Le medie sono calcolate sugli ultimi 7 giorni"
  ]) assert.ok(!vistaPeso.includes(frase), "frase ancora in Monitor peso: " + frase);
});

test("341.5 la Diva su Monitor annuale parla di allenamenti, non di peso (4A)", () => {
  const out = suggerimentiDiPagina("monitor-annuale", {
    adesso: new Date(2026, 11, 29),
    monitorAnnuale: { sedute: SED, anno: 2026 },
    peso: { pesate: [{ data: "2026-10-27", kg: 67.7 }] }
  });
  assert.equal(out.length, 1);
  assert.match(out[0].testo, /Nel 2026 hai fatto 4 sedute/);
  assert.match(out[0].testo, /ottobre è stato il tuo mese più pieno, con 3 allenamenti/);
  assert.doesNotMatch(out[0].testo, /kg|peso|pesata/i);
  assert.ok(out[0].fonti.some((f) => /Logbook · 4 sedute nel 2026/.test(f)));
  /* Senza logbook intero la Diva tace su questa tab, non ripiega sul peso. */
  assert.deepEqual(suggerimentiDiPagina("monitor-annuale", {
    peso: { pesate: [{ data: "2026-10-27", kg: 67.7 }] }
  }), []);
  /* Il cablaggio vero: datiDaFinestra porta Logbook e anno scelto. */
  const dati = datiDaFinestra({
    BD_LB: { fonte: "prova", sedute: SED },
    BD_MONITOR_ANNUALE: { anno: () => 2026 }
  }, new Date(2026, 11, 29));
  assert.deepEqual(dati.monitorAnnuale, { sedute: SED, anno: 2026 });
});

test("341.6 il «/ N» c'è anche col programma disegnato dopo il Monitor", () => {
  /* Ordine invertito: niente fotografia Overview, solo il selettore vivo. */
  const w = finestra({ sedute: [{ d: "28/12/2026" }] });
  assert.equal(giorniSettimanaDaPagina(w), 4);
  collegaMonitorAnnuale(w, { oggi: new Date(2026, 11, 29) });
  const val = () => w.document.querySelector('[data-ma-k="settimana"] [data-ma-val]').textContent;
  assert.equal(val(), "1 / 4");
  /* Quando l'Overview aggiorna i giorni, la ridipintura li segue. */
  w.__BDOV_ULTIMO = { programma: { giorni: 5 } };
  w.BD_MONITOR_ANNUALE.pitta();
  assert.equal(val(), "1 / 5");
  assert.match(pagina, /window\.BD_MONITOR_ANNUALE\.pitta\(\)/,
    "pittaOverview non ridipinge il Monitor dopo aver aggiornato i giorni");
});

test("341.7 pesate scheda: via dal codice solo dopo il controllo nei dati veri (5A)", () => {
  const P = globalThis.BDPesoB;
  assert.equal(P.PESATE_SCHEDA.length, 5, "non verificate nei dati veri: restano, non spariscono");
  assert.equal(P.schedaGiaNeiDati([]), false);
  assert.equal(P.schedaGiaNeiDati(P.PESATE_SCHEDA.slice(0, 4)), false, "quattro su cinque non basta");
  assert.equal(P.schedaGiaNeiDati(P.PESATE_SCHEDA), true);
  assert.equal(P.schedaGiaNeiDati(
    P.PESATE_SCHEDA.map((x) => ({ data: x.data, kg: x.kg + 1 }))), false, "kg diversi: non è la stessa pesata");

  const documenti = (pesate) => pesate.map((x) => ({
    id: x.data, dato: { data: x.data, dettagli: { peso: { kg: x.kg, data: x.data } } }
  }));
  const w1 = finestra({ programma: false });
  w1.BDPesoB = P;
  const senza = pittaPesoTelefono(w1.document, documenti([{ data: "2026-12-01", kg: 66.9 }]), w1);
  assert.equal(senza.schedaNeiDati, false);
  assert.equal(senza.pesate, 6, "finché non sono nei dati veri, le cinque restano visibili");

  const w2 = finestra({ programma: false });
  w2.BDPesoB = P;
  const con = pittaPesoTelefono(w2.document, documenti(P.PESATE_SCHEDA), w2);
  assert.equal(con.schedaNeiDati, true);
  assert.equal(con.pesate, 5, "già nei dati veri: le copie del codice non entrano più");
  assert.ok(w2.BD_PESO_PESATE.every((x) => x.fonte === "telefono"));
});

test("341.8 via il vecchio Monitor spento e i riferimenti morti", () => {
  assert.ok(!pagina.includes("if(false){"), "blocco if(false) ancora in pagina");
  for (const morto of ["#ma-kpi", "#ma-year", "#ma-line", "#ma-leg", "el('ma-kpi')", "el('ma-year')"]) {
    assert.ok(!pagina.includes(morto), "riferimento morto ancora in pagina: " + morto);
  }
  assert.ok(pagina.includes('id="pag-monitor-annuale"'));
  assert.ok(pagina.includes('id="pag-monitor-peso"'));
});
