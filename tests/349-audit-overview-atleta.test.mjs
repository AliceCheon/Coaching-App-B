/* tests/349 — audit Overview atleta (31/12/2026)
 *
 * La tab Overview atleta diventa tre blocchi (Oggi, Settimana in corso,
 * Fabbisogno), il Logbook prende la sua voce di menu, il trend dei gruppi
 * muscolari va in Riepilogo volume. Le prove, punto per punto dell'audit:
 *
 *  349.1  via il calcolo BMR in 4 passi, la tabella attività, il carico, il
 *         KPI, l'andamento peso, le ultime sedute, la sintesi e la nota finale
 *  349.2  i tre blocchi ci sono, nell'ordine, con i riquadri di Oggi
 *  349.3  Oggi si riempie solo con i dati del telefono (mai zeri finti)
 *  349.4  il peso di Oggi lo dipinge la fonte unica del peso
 *  349.5  il Logbook ha la sua sezione e la sua voce di menu, senza i due
 *         tasti spenti né la nota sulle date «Ultima»
 *  349.6  le barre dei gruppi muscolari stanno in Riepilogo volume e dicono
 *         la settimana in corso (non più «serie in S1» per forza)
 *  349.7  nessuna formula «da donna» decisa al posto di un sesso mancante
 *  349.8  etichette e testi della Diva conoscono la pagina Logbook
 *  349.9  la striscia del fabbisogno ha il tasto che porta al calcolatore
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM, VirtualConsole } from "jsdom";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const sorgente = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const divaPc = readFileSync(join(radice, "desktop", "diva-pc.js"), "utf8");
const modulo = readFileSync(join(radice, "comune", "peso-b.js"), "utf8");

const iOv = sorgente.indexOf('<section class="voce-pag" id="pag-overview-atleta">');
const iLb = sorgente.indexOf('<section class="voce-pag" id="pag-logbook">');
const iRv = sorgente.indexOf('<section class="voce-pag" id="pag-riepilogo-volume">');
const ov = sorgente.slice(iOv, iLb);
const lb = sorgente.slice(iLb, iLb + 6000);
const rv = sorgente.slice(iRv, iRv + 400000);

function pagina() {
  const html = sorgente
    .replace('<script src="../comune/peso-b.js"></script>', "<script>" + modulo + "</script>")
    .replace(/<script[^>]*\ssrc="[^"]*"[^>]*><\/script>/g, "");
  const rumori = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => { const m = String((e && e.message) || ""); if (!/Not implemented/.test(m)) rumori.push(m); });
  const dom = new JSDOM(html, { runScripts: "dangerously", url: "http://localhost/desktop/index.html", virtualConsole: vc });
  return { w: dom.window, rumori };
}
const testo = (w, sel) => String((w.document.querySelector(sel) || {}).textContent || "").trim();

test("349.1 Overview: i pezzi che l'audit ha tolto non ci sono più", () => {
  const via = ["ov-bmr", "ov-tdee-righe", "ov-bmr-ris", "ov-kpi", "ov-sint", "ov-d1",
    "ov-pesot", "ov-spark", "ov-leg", "ov-sed", "p7-note3", "Calcolo BMR",
    "Stato di sintesi", "Ultime sedute", "Andamento peso", "serie in S1",
    "Cosa non c'", "Senza quei dati il conto sarebbe inventato", "formula di Mifflin St Jeor"];
  via.forEach((v) => assert.equal(ov.includes(v), false, "resta «" + v + "» nella tab Overview"));
  assert.equal(sorgente.includes("pittaBmrOverview"), false, "resta il codice del BMR in 4 passi");
  assert.equal(sorgente.includes("pittaAttivita"), false, "resta il codice della tabella attività");
  assert.equal(sorgente.includes("p7-sint"), false, "resta il CSS della sintesi");
});

test("349.2 Overview: tre blocchi nell'ordine Oggi, Settimana in corso, Fabbisogno", () => {
  const doc = new JSDOM("<section>" + ov + "</section>").window.document;
  const h2 = [...doc.querySelectorAll(".ov-h2")].map((x) => x.textContent.trim());
  assert.deepEqual(h2, ["Oggi", "Settimana in corso", "Fabbisogno"]);
  assert.ok(ov.indexOf('id="ov-oggi"') < ov.indexOf('id="ov-settimana"'), "Oggi viene prima della Settimana");
  assert.ok(ov.indexOf('id="ov-settimana"') < ov.indexOf('id="ov-spesa"'), "la Settimana viene prima del Fabbisogno");
  assert.deepEqual([...doc.querySelectorAll("#ov-oggi .ov-o-l")].map((x) => x.textContent.trim()),
    ["Peso", "Sonno", "Passi", "Macro"]);
  assert.deepEqual([...doc.querySelectorAll(".ov-spesa .ov-s .ov-l")].map((x) => x.textContent.trim()),
    ["BMR", "TDEE", "Target"], "il Target non è più «Target Cut» fisso: la fase la dice la riga sotto");
  /* nessun vecchio riquadro della striscia a quattro posti */
  assert.equal(ov.includes('id="ov-sp-peso"'), false);
});

test("349.3 Oggi si riempie solo con i dati del telefono, e senza dati dice che non sono arrivati", () => {
  const { w, rumori } = pagina();
  try {
    ["sonno", "passi", "macro"].forEach((k) => {
      assert.ok(w.document.querySelector("#ov-o-" + k).classList.contains("nd"), "senza telefono " + k + " deve restare spento");
      assert.match(testo(w, "#ov-o-" + k + "-f"), /non arriv/);
      assert.equal(testo(w, "#ov-o-" + k + "-v"), "—");
    });
    w.BD_TELEFONO = {
      pesate: [{ data: "2026-12-30", kg: 66.4 }],
      sonno: { data: "2026-12-30", oreSonno: 7.5, qualita: 4 },
      passi: { data: "2026-12-30", passi: 9200 },
      alimentazione: { data: "2026-12-30", mangiate: 1850, proteine: 120 },
      macro: { kcal: 1900 }
    };
    w.dispatchEvent(new w.Event("bd-schermate-telefono"));
    assert.equal(testo(w, "#ov-o-sonno-v"), "7,5");
    assert.match(testo(w, "#ov-o-sonno-f"), /30\/12 · dal telefono · qualità 4\/5/);
    assert.equal(w.document.querySelector("#ov-o-sonno").classList.contains("nd"), false);
    assert.match(testo(w, "#ov-o-passi-v"), /9[.,]?200/);
    assert.match(testo(w, "#ov-o-passi-f"), /30\/12 · dal telefono\/orologio/);
    assert.match(testo(w, "#ov-o-macro-v"), /1[.,]?850/);
    assert.match(testo(w, "#ov-o-macro-f"), /proteine 120,0 g · target 1900/);
        assert.deepEqual(rumori.filter((m) => /pittaOverview|bd-schermate/.test(m)), []);
  } finally { w.close(); }
});

test("349.4 il peso di Oggi lo dipinge la fonte unica del peso, non le pesate della scheda", () => {
  const { w } = pagina();
  try {
    const box = w.document.querySelector("#ov-o-peso");
    assert.ok(box, "manca il riquadro Peso in Oggi");
    w.BDPESO_PITTA(w.BDPesoB.leggiPeso({ pesate: [{ data: "2026-12-29", kg: 66.1, fonte: "telefono" }] }));
    assert.equal(testo(w, "#ov-o-peso-v"), "66,1");
    assert.match(testo(w, "#ov-o-peso-f"), /29\/12 · dal Monitor peso/);
    assert.equal(box.classList.contains("nd"), false);
    w.BDPESO_PITTA(w.BDPesoB.leggiPeso({ pesate: [] }));
    assert.equal(testo(w, "#ov-o-peso-v"), "—");
    assert.match(testo(w, "#ov-o-peso-f"), /nessuna pesata registrata/);
    assert.ok(box.classList.contains("nd"));
    /* e in pittaOverview il peso non si tocca: lo fa solo il pittore */
    assert.equal(/pesate\s*:\s*\[\]|BD_PESO_PESATE/.test(ov), false);
  } finally { w.close(); }
});

test("349.5 il Logbook ha la sua sezione e la sua voce di menu, senza tasti spenti", () => {
  const doc = new JSDOM(sorgente).window.document;
  const sez = doc.querySelector("#pag-logbook");
  assert.ok(sez, "manca la sezione #pag-logbook");
  assert.ok(sez.querySelector(".lb-wrap#lb-wrap"), "manca la carta del Logbook");
  assert.ok(sez.querySelector("#lb-lista"), "manca l'elenco delle sedute");
  assert.ok(sez.querySelector("#lb-nota-b"), "manca la riga di dichiarazione");
  assert.equal(sez.querySelector("#lb-importa"), null, "resta il tasto spento Importa backup");
  assert.equal(sez.querySelector("#lb-dimentica"), null, "resta il tasto spento Dimentica");
  assert.equal(sez.querySelector("#lb-file"), null, "resta l'input del file");
  assert.equal(sorgente.includes("Le date vengono dalla colonna"), false, "resta la nota sulle date «Ultima»");
  const voce = doc.querySelector('.voce[data-vista="logbook"]');
  assert.ok(voce, "manca la voce Logbook nel menu");
  assert.match(voce.textContent, /Logbook/);
  /* la voce sta subito dopo Overview atleta, nelle stesse voci */
  const voci = [...doc.querySelectorAll(".voce[data-vista]")].map((v) => v.getAttribute("data-vista"));
  assert.equal(voci[voci.indexOf("overview-atleta") + 1], "logbook", "la voce Logbook deve stare dopo Overview atleta");
  /* e il Logbook non è più dentro Overview */
  assert.equal(ov.includes('id="lb-wrap"'), false, "il Logbook è ancora dentro Overview atleta");
  assert.equal(ov.includes('id="ov-sed"'), false, "le ultime sedute sono ancora in Overview");
});

test("349.6 le barre dei gruppi muscolari stanno in Riepilogo volume e seguono la settimana in corso", () => {
  assert.ok(rv.includes('id="ov-bars"'), "manca il grafico a barre in Riepilogo volume");
  assert.ok(rv.includes('id="ov-barsn"'), "manca la riga che spiega le barre in Riepilogo volume");
  assert.ok(rv.includes('id="ov-barst"'), "manca il titolo delle barre");
  assert.ok(rv.indexOf('id="ov-bars"') < rv.indexOf('<style>'), "le barre stanno in cima a Riepilogo volume");
  assert.equal(ov.includes('id="ov-bars"'), false, "le barre sono ancora in Overview atleta");
  assert.match(sorgente, /var SBAR = \(carE && carE\.settimana\) \? carE\.settimana : 1;/);
  assert.match(sorgente, /'Trend gruppi muscolari · serie in S' \+ SBAR/);
  assert.match(sorgente, /var v = Array\.isArray\(r\.serie\) \? r\.serie\[SBAR - 1\] : null;/);
  assert.equal(sorgente.includes("serie totali in S1"), false, "resta la frase fissa «serie in S1»");
});

test("349.7 nessuna formula «da donna» decisa al posto di un sesso mancante", () => {
  assert.equal(sorgente.includes("Per donne:"), false, "resta l'etichetta «Per donne:» fissa");
  assert.equal(sorgente.includes("formula di Mifflin St Jeor (donne)"), false, "resta il titolo con «(donne)»");
  assert.equal(sorgente.includes("'− 161'"), false, "resta la costante −161 come ripiego");
  /* la formula una volta sola, nel calcolatore, e solo con il sesso dichiarato */
  assert.match(sorgente, /SESSO === 'd' \? -161 : 5/);
  assert.equal(sorgente.includes("Completa altezza, età e sesso in Dati cliente."), true);
});

test("349.8 etichette e testi della Diva conoscono la pagina Logbook", () => {
  assert.match(sorgente, /"pag-logbook":"Logbook"/);
  assert.match(sorgente, /"logbook":\["Logbook"/);
  assert.match(divaPc, /logbook: "Logbook"/);
});

test("349.9 la striscia del fabbisogno porta al calcolatore con un tasto solo", () => {
  const doc = new JSDOM("<section>" + ov + "</section>").window.document;
  const cta = doc.querySelector("#ov-vai-rbc");
  assert.ok(cta, "manca il tasto che porta a Reset / Bulk / Cut");
  assert.equal(cta.getAttribute("onclick"), "BDVAI('reset-bulk-cut',this)");
  assert.match(cta.textContent, /Reset \/ Bulk \/ Cut/);
});
