/* tests/310 — passo 122 (22/12/2026)
 *
 * Overview atleta nella forma della foto 09: titolo, i quattro riquadri con
 * le icone (Peso, BMR, TDEE, Target Cut), il calcolo del BMR con la formula di
 * Mifflin St Jeor in quattro riquadri numerati e la tabella del livello di
 * attività col fattore TDEE. I numeri sono quelli del calcolatore (Reset /
 * Bulk / Cut): qui si leggono, e senza dati restano col motivo.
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
const jS = sorgente.indexOf('<div class="p7-sint">', iS);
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

test("310.1 la pagina ha il titolo, i quattro riquadri con le icone, il BMR in 4 passi e la tabella TDEE", () => {
  const doc = new JSDOM("<section>" + sezione + "</section>").window.document;
  assert.match(String(doc.querySelector("h1").textContent), /Overview atleta/i);
  const l = [...doc.querySelectorAll(".ov-s .ov-l")].map((x) => x.textContent.trim());
  assert.deepEqual(l, ["Peso", "BMR", "TDEE", "Target Cut"]);
  assert.equal(doc.querySelectorAll(".ov-s .ov-ic svg").length, 4, "ogni riquadro ha la sua icona");
  assert.equal(doc.querySelectorAll(".ov-bmr .ov-step").length, 4);
  assert.deepEqual([...doc.querySelectorAll(".ov-bmr .ov-num")].map((x) => x.textContent.trim()), ["1", "2", "3", "4"]);
  assert.deepEqual([...doc.querySelectorAll(".ov-bmr .ov-snome")].map((x) => x.textContent.trim()),
    ["Input", "Costante Mifflin", "Calcolo", "Risultato"]);
  assert.equal(doc.querySelectorAll(".ov-freccia").length, 3, "le tre frecce fra i riquadri");
  assert.match(document_title(doc, "#ov-bmr"), /Calcolo BMR/);
  assert.match(document_title(doc, "#ov-bmr"), /Mifflin St Jeor/);
  const th = [...doc.querySelectorAll(".ov-att thead th")].map((x) => x.textContent.trim()).filter(Boolean);
  assert.deepEqual(th, ["Livello di attività", "Descrizione", "Fattore"]);
});

function document_title(doc, sel) { return String((doc.querySelector(sel + " h2") || {}).textContent || ""); }

test("310.2 con il profilo confermato il BMR si vede con i suoi numeri veri", () => {
  const { w } = pagina(CONF);
  try {
    /* Mifflin donna: 10×67,7 + 6,25×165 − 5×31 − 161 = 1.392,25 → 1.392 */
    assert.equal(testo(w, "#ov-bmr-peso"), "67,7 kg");
    assert.equal(testo(w, "#ov-bmr-altezza"), "165 cm");
    assert.equal(testo(w, "#ov-bmr-eta"), "31 anni");
    assert.match(testo(w, "#ov-bmr-tit"), /\(donne\)/);
    assert.equal(testo(w, "#ov-bmr-cost-nome"), "Per donne:");
    assert.equal(testo(w, "#ov-bmr-cost-val"), "− 161");
    assert.equal(testo(w, "#ov-bmr-ris"), "1392");
    assert.match(testo(w, "#ov-bmr-sost"), /\(10 × 67,7\) \+ \(6,25 × 165\) − \(5 × 31\) − 161 = 1392 kcal/);
    assert.equal(testo(w, "#ov-bmr-nota"), "");
    /* la striscia in cima legge gli stessi numeri del calcolatore */
    assert.equal(testo(w, "#ov-sp-bmr"), "1392");
    assert.equal(testo(w, "#ov-sp-peso"), "67,7");
  } finally { w.close(); }
});

test("310.3 la tabella TDEE ha i quattro livelli e il tocco cambia livello e TDEE", () => {
  const { w } = pagina(CONF);
  try {
    const righe = [...w.document.querySelectorAll("#ov-tdee-righe tr")];
    assert.equal(righe.length, 4);
    assert.deepEqual(righe.map((r) => r.querySelector(".ov-att-n").textContent.trim()),
      ["SEDENTARIO", "LEGGERMENTE ATTIVO", "MODERATAMENTE ATTIVO", "MOLTO ATTIVO"]);
    assert.deepEqual(righe.map((r) => r.querySelector(".ov-att-f").textContent.trim()), ["1,200", "1,375", "1,550", "1,725"]);
    assert.ok(righe[2].classList.contains("on"), "di partenza è selezionato Moderatamente attivo (1,550)");
    assert.ok(righe[2].querySelector(".ov-radio.on"));
    /* 1.392,25 × 1,55 = 2.158 */
    assert.equal(testo(w, "#ov-sp-tdee"), "2158");
    righe[0].dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
    const dopo = [...w.document.querySelectorAll("#ov-tdee-righe tr")];
    assert.ok(dopo[0].classList.contains("on"), "il tocco seleziona il livello");
    assert.equal(testo(w, "#ov-sp-tdee"), "1671", "1.392,25 × 1,2 = 1.671");
  } finally { w.close(); }
});

test("310.4 senza profilo le sezioni ci sono, ma i numeri sono trattini col motivo", () => {
  const { w } = pagina();
  try {
    assert.equal(testo(w, "#ov-bmr-ris"), "—");
    assert.equal(testo(w, "#ov-bmr-sost"), "—");
    assert.match(testo(w, "#ov-bmr-nota"), /mancano altezza, età, sesso/);
    assert.match(testo(w, "#ov-bmr-tit"), /sesso non registrato/);
    assert.equal(w.document.querySelectorAll("#ov-tdee-righe tr").length, 4, "i livelli restano in tabella");
    assert.equal(w.document.querySelectorAll("#ov-tdee-righe tr.on").length, 0, "nessun livello inventato come scelto");
  } finally { w.close(); }
});

test("310.5 lo stile nuovo non scrive colori a mano", () => {
  const i = sorgente.indexOf("passo 122 · Overview atleta");
  assert.ok(i > 0);
  const blocco = sorgente.slice(i, sorgente.indexOf("passo 119 · Monitor annuale", i));
  const hex = blocco.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  assert.deepEqual(hex, []);
  assert.match(blocco, /var\(--pink\)/);
  assert.match(blocco, /\.ov-testa h1\{text-transform:uppercase/);
});
