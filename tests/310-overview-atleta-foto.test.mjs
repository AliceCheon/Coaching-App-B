/* tests/310 — passo 122 (22/12/2026), rifatto con l'audit del 31/12/2026
 *
 * Overview atleta in tre blocchi: Oggi (peso, sonno, passi, macro — solo
 * dal telefono), Settimana in corso (aderenza 7 giorni), Fabbisogno (BMR,
 * TDEE, Target del calcolatore di Reset / Bulk / Cut: qui si leggono, non
 * si rifanno). Via il calcolo BMR in 4 passi e la tabella del livello di
 * attività: l'audit li ha tolti perché non portavano nessun dato in più.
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
const jS = sorgente.indexOf("</section>", iS);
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

test("310.1 la pagina ha titolo, i tre blocchi, i quattro riquadri di oggi e la striscia del fabbisogno", () => {
  const doc = new JSDOM("<section>" + sezione + "</section>").window.document;
  assert.match(String(doc.querySelector("h1").textContent), /Overview atleta/i);
  assert.deepEqual([...doc.querySelectorAll(".ov-h2")].map((x) => x.textContent.trim()),
    ["Oggi", "Settimana in corso", "Fabbisogno"]);
  assert.deepEqual([...doc.querySelectorAll("#ov-oggi .ov-o .ov-o-l")].map((x) => x.textContent.trim()),
    ["Peso", "Sonno", "Passi", "Macro"]);
  ["peso", "sonno", "passi", "macro"].forEach((k) => {
    assert.ok(doc.querySelector("#ov-o-" + k + " .ov-o-v b#ov-o-" + k + "-v"), "manca il valore di " + k);
    assert.ok(doc.querySelector("#ov-o-" + k + "-f"), "manca la riga di " + k);
  });
  /* la striscia del fabbisogno: tre riquadri con la loro icona */
  const l = [...doc.querySelectorAll(".ov-spesa .ov-s .ov-l")].map((x) => x.textContent.trim());
  assert.deepEqual(l, ["BMR", "TDEE", "Target"]);
  assert.equal(doc.querySelectorAll(".ov-spesa .ov-s .ov-ic svg").length, 3, "ogni riquadro ha la sua icona");
  assert.ok(doc.querySelector("#ov-vai-rbc"), "manca il tasto che porta a Reset / Bulk / Cut");
  /* l'aderenza ha la sua ciambella */
  assert.ok(doc.querySelector("#ov-d2 #ov-c2"), "manca la ciambella dell'aderenza");
  assert.ok(doc.querySelector("#ov-n2") && doc.querySelector("#ov-p2"), "manca il numero e il perché dell'aderenza");
});

test("310.2 con il profilo confermato BMR, TDEE e target si vedono e sono quelli del calcolatore", () => {
  const { w } = pagina(CONF);
  try {
    /* Mifflin donna: 10×67,7 + 6,25×165 − 5×31 − 161 = 1.392,25 → 1.392 */
    assert.equal(testo(w, "#ov-sp-bmr"), "1392");
    /* TDEE di partenza: livello 1,550 → 2.158 */
    assert.equal(testo(w, "#ov-sp-tdee"), "2158");
    assert.equal(testo(w, "#ov-sp-target"), "2158", "di partenza la fase è Mantenimento: il target è il TDEE");
    assert.equal(testo(w, "#ov-sp-fase"), "mantenimento");
    assert.match(testo(w, "#ov-sp-nota"), /Stessi numeri di Reset \/ Bulk \/ Cut/);
    assert.match(testo(w, "#ov-sp-nota"), /67,7 kg · altezza 165 cm · 31 anni · donna/);
  } finally { w.close(); }
});

test("310.3 il livello di attività si sceglie in Reset / Bulk / Cut e la striscia di Overview lo segue", () => {
  const { w } = pagina(CONF);
  try {
    const righe = [...w.document.querySelectorAll("#tb-att [data-a]")];
    assert.ok(righe.length >= 4, "mancano i livelli di attività del calcolatore");
    assert.ok(righe.find((r) => r.getAttribute("data-a") === "1.55").classList.contains("on"),
      "di partenza è selezionato Moderatamente attivo (1,55)");
    righe.find((r) => r.getAttribute("data-a") === "1.2").dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
    assert.equal(testo(w, "#ov-sp-tdee"), "1671", "1.392,25 × 1,2 = 1.671");
    assert.equal(testo(w, "#ov-sp-target"), "1671");
    /* e la fase: Cut porta il target a −20% del TDEE */
    const cut = w.document.querySelector('#tb-fase [data-fase="cut"]');
    assert.ok(cut, "manca il tasto Cut nel calcolatore");
    cut.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
    assert.equal(testo(w, "#ov-sp-target"), "1337", "1.671,3 × 0,8 = 1.337");
    assert.match(testo(w, "#ov-sp-fase"), /definizione −20%/);
  } finally { w.close(); }
});

test("310.4 senza i dati del profilo la striscia resta a trattino e dice cosa fare", () => {
  const { w } = pagina();
  try {
    assert.equal(testo(w, "#ov-sp-bmr"), "—");
    assert.equal(testo(w, "#ov-sp-tdee"), "—");
    assert.equal(testo(w, "#ov-sp-target"), "—");
    assert.equal(testo(w, "#ov-sp-fase"), "non calcolabile");
    assert.equal(testo(w, "#ov-sp-nota"), "Completa altezza, età e sesso in Dati cliente.");
    /* nessuna formula «da donna» decisa al posto tuo */
    assert.equal(testo(w, "#pag-overview-atleta").includes("Per donne"), false);
    assert.equal(testo(w, "#pag-overview-atleta").includes("− 161"), false);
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
