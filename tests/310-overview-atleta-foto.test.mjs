/* tests/310 — passo 175 (31/12/2026)
 *
 * Overview atleta in stile «Fascicolo Neon» (la proposta D scelta da Alice):
 * titolo serif (Georgia) con «atleta» in corsivo, la striscia del fabbisogno
 * dentro il vetro (Peso, BMR, TDEE, Target), sei sezioni numerate 00–05 con i
 * filetti, le ciambelle del carico e dell'aderenza, la tabella del livello di
 * attività (che si tocca), i cinque numeri di oggi, le barre, la linea del peso
 * e il Logbook. I numeri sono quelli del calcolatore di Reset / Bulk / Cut.
 * Via il calcolo del BMR in 4 passi: il BMR resta nella striscia, la formula
 * spiegata no.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM, VirtualConsole } from "jsdom";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const sorgente = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const modulo = readFileSync(join(radice, "comune", "peso-b.js"), "utf8");

const iS = sorgente.indexOf('<section class="voce-pag" id="pag-overview-atleta">');
const jS = sorgente.indexOf('<section class="voce-pag" id="pag-pianificazione">');
const sezione = sorgente.slice(iS, jS);

function pagina(profiloFinto) {
  let html = sorgente
    .replace('<script src="../comune/peso-b.js"></script>', "<script>" + modulo + "</script>")
    .replace(/<script[^>]*\ssrc="[^"]*"[^>]*><\/script>/g, "");
  if (profiloFinto) {
    html = html.replace("<script>" + modulo + "</script>",
      "<script>" + modulo + "\nwindow.BDPesoB.leggiProfilo = function(){ return " +
      JSON.stringify(profiloFinto) + "; };</script>");
  }
  const rumori = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => { const m = String((e && e.message) || ""); if (!/Not implemented/.test(m)) rumori.push(m); });
  const dom = new JSDOM(html, { runScripts: "dangerously", url: "http://localhost/desktop/index.html", virtualConsole: vc });
  return { w: dom.window, rumori };
}
const testo = (w, sel) => String((w.document.querySelector(sel) || {}).textContent || "").trim();
const CONF = { confermato: true, altezza: 165, eta: 31, sesso: "d", mancanti: [] };

test("310.1 la tab ha il titolo serif, la striscia in vetro e le sei sezioni numerate 00–05", () => {
  const doc = new JSDOM("<section>" + sezione + "</section>").window.document;
  assert.match(String(doc.querySelector("h1").textContent), /Overview atleta/i);
  assert.ok(doc.querySelector("h1.ovf-h1 em"), "«atleta» sta in corsivo (em)");
  assert.equal(String(doc.querySelector("h1.ovf-h1 em").textContent).trim(), "atleta");
  assert.ok(doc.querySelector(".ovf-occhiello i"), "l'occhiello ha il pallino neon");
  /* la striscia: quattro cifre dentro il vetro, con le etichette nuove */
  const l = [...doc.querySelectorAll(".ovf-cif .ovf-l")].map((x) => x.textContent.trim());
  assert.deepEqual(l, ["Peso", "BMR", "TDEE", "Target"]);
  const spesa = doc.querySelector("#ov-spesa");
  assert.ok(spesa, "manca la striscia #ov-spesa");
  assert.ok(doc.querySelector("#ov-spesa .ovf-cifre.ovf-vetro"), "la striscia sta dentro il vetro");
  ["ov-sp-peso", "ov-sp-bmr", "ov-sp-tdee", "ov-sp-target", "ov-sp-fase", "ov-sp-bmr-n", "ov-sp-tdee-n", "ov-sp-nota"].forEach((id) => {
    assert.ok(spesa.querySelector('[id="' + id + '"]'), "manca " + id + " nella striscia");
  });
  /* le sezioni numerate: 00 striscia, 01 settimana, 02 livello, 03 numeri di oggi, 04 andamento, 05 sedute */
  assert.deepEqual([...doc.querySelectorAll(".ovf-sez .ovf-num")].map((x) => x.textContent.trim()),
    ["00", "01", "02", "03", "04", "05"]);
  assert.deepEqual([...doc.querySelectorAll(".ovf-sez .ovf-tit")].map((x) => x.textContent.trim()),
    ["Settimana in corso", "Livello di attività e fattore TDEE", "I numeri di oggi", "Andamento", "Sedute e logbook"]);
  const th = [...doc.querySelectorAll(".ov-att thead th")].map((x) => x.textContent.trim()).filter(Boolean);
  assert.deepEqual(th, ["Livello di attività", "Descrizione", "Fattore"]);
  /* tutte le prese che il codice riempie ci sono ancora */
  ["ov-sint", "ov-c1", "ov-n1", "ov-p1", "ov-c2", "ov-n2", "ov-p2", "ov-tdee-righe", "ov-kpi",
   "ov-bars", "ov-barsn", "ov-pesot", "ov-spark", "ov-leg", "ov-sed", "lb-wrap", "lb-lista"].forEach((id) => {
    assert.ok(sezione.includes('id="' + id + '"'), "manca #" + id);
  });
});

test("310.2 il calcolo del BMR in 4 passi non c'è più: resta solo la cifra nella striscia", () => {
  const doc = new JSDOM("<section>" + sezione + "</section>").window.document;
  assert.equal(doc.querySelector("#ov-bmr"), null, "#ov-bmr è ancora in pagina");
  assert.equal(sezione.includes("ov-step"), false, "gli scalini del BMR sono ancora in pagina");
  assert.doesNotMatch(sezione, /Calcolo BMR/, "il blocco «Calcolo BMR» è ancora in pagina");
  assert.doesNotMatch(sezione, /Mifflin St Jeor/, "la formula spiegata è ancora in pagina");
});

test("310.3 con il profilo confermato le cifre sono quelle del calcolatore, con le loro note", () => {
  const { w } = pagina(CONF);
  try {
    /* Mifflin donna: 10×67,7 + 6,25×165 − 5×31 − 161 = 1.392,25 → 1.392; ×1,55 = 2.158 */
    assert.equal(testo(w, "#ov-sp-peso"), "67,7");
    assert.equal(testo(w, "#ov-sp-bmr"), "1392");
    assert.equal(testo(w, "#ov-sp-tdee"), "2158");
    assert.equal(testo(w, "#ov-sp-target"), "2158");
    assert.equal(testo(w, "#ov-sp-fase"), "mantenimento");
    assert.equal(testo(w, "#ov-sp-bmr-n"), "Mifflin · donna");
    assert.equal(testo(w, "#ov-sp-tdee-n"), "livello 1,550");
    assert.match(testo(w, "#ov-sp-nota"), /Calcolati in Reset \/ Bulk \/ Cut con i tuoi dati: peso 67,7 kg, altezza 165 cm, 31 anni, donna\./);
    assert.match(testo(w, "#ov-sint"), /Settimana del blocco non registrata/);
  } finally { w.close(); }
});

test("310.4 la tabella TDEE ha i quattro livelli e il tocco cambia livello e TDEE", () => {
  const { w } = pagina(CONF);
  try {
    const righe = [...w.document.querySelectorAll("#ov-tdee-righe tr")];
    assert.equal(righe.length, 4);
    assert.deepEqual(righe.map((r) => r.querySelector(".ov-att-n").textContent.trim()),
      ["SEDENTARIO", "LEGGERMENTE ATTIVO", "MODERATAMENTE ATTIVO", "MOLTO ATTIVO"]);
    assert.deepEqual(righe.map((r) => r.querySelector(".ov-att-f").textContent.trim()), ["1,200", "1,375", "1,550", "1,725"]);
    assert.ok(righe[2].classList.contains("on"), "di partenza è selezionato Moderatamente attivo (1,550)");
    assert.ok(righe[2].querySelector(".ov-radio.on"));
    righe[0].dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
    const dopo = [...w.document.querySelectorAll("#ov-tdee-righe tr")];
    assert.ok(dopo[0].classList.contains("on"), "il tocco seleziona il livello");
    assert.equal(testo(w, "#ov-sp-tdee"), "1671", "1.392,25 × 1,2 = 1.671");
    assert.equal(testo(w, "#ov-sp-tdee-n"), "livello 1,200");
  } finally { w.close(); }
});

test("310.5 senza profilo le cifre sono trattini col motivo, e i livelli restano in tabella", () => {
  const { w } = pagina();
  try {
    assert.equal(testo(w, "#ov-sp-bmr"), "—");
    assert.equal(testo(w, "#ov-sp-tdee"), "—");
    assert.equal(testo(w, "#ov-sp-target"), "—");
    assert.match(testo(w, "#ov-sp-nota"), /mancano altezza, età/);
    assert.equal(w.document.querySelectorAll("#ov-tdee-righe tr").length, 4, "i livelli restano in tabella");
    assert.equal(w.document.querySelectorAll("#ov-tdee-righe tr.on").length, 0, "nessun livello inventato come scelto");
    assert.equal(testo(w, "#ov-sp-bmr-n"), "", "senza dati la nota non inventa «Mifflin»");
    assert.equal(testo(w, "#ov-sp-tdee-n"), "");
  } finally { w.close(); }
});

test("310.6 lo stile nuovo non scrive colori a mano e il serif è Georgia", () => {
  const i = sorgente.indexOf("passo 175 · Overview atleta");
  assert.ok(i > 0, "manca il blocco di stile del passo 175");
  const blocco = sorgente.slice(i, sorgente.indexOf("passo 119 · Monitor annuale", i));
  const hex = blocco.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  assert.deepEqual(hex, [], "colori scritti a mano: " + hex.join(", "));
  assert.match(blocco, /var\(--pink\)/);
  assert.match(blocco, /--ovf-serif:Georgia/);
  assert.match(blocco, /#pag-overview-atleta h1\.ovf-h1\{font-family:var\(--ovf-serif\)/);
});
