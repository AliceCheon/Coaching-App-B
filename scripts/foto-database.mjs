/* Foto della tab «Database esercizi» nella forma della foto 11 (passo 106).
 *
 * Apre la pagina VERA del desktop con il finto Firestore della zona B (lo
 * stesso che usano le altre foto delle tab), nasconde il velo dell'accesso e
 * la Diva, va sulla tab e salva lo scatto.
 *
 * I DATI: le schede e le sedute del programma sono quelle di prova del finto
 * Firestore (`tests/finti/zona-b-finta-tab.js`), più le sedute che questo
 * script aggiunge per far vedere la colonna ULTIMO CARICO su più di quattro
 * righe. Sono dati di prova, dichiarati: la tab legge i veri, e in pagina
 * scrive il trattino dove i veri non ci sono.
 *
 * Uso: node scripts/foto-database.mjs <uscita.png> [larghezza] [--tutto] [--tema-chiaro] [--gruppo PETTO]
 *   node scripts/foto-database.mjs /tmp/database.png 1360 --gruppo Petto
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join, extname } from "node:path";
import { chromium } from "playwright";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const uscita = process.argv[2] || "/tmp/database.png";
const larghezza = Number(process.argv[3]) || 1360;
const tutto = process.argv.includes("--tutto");
const chiaro = process.argv.includes("--tema-chiaro");
const gruppoArg = process.argv.indexOf("--gruppo");
const gruppo = gruppoArg > 0 ? String(process.argv[gruppoArg + 1] || "") : "";
/* --riga apre il dettaglio di un esercizio (il nome come sta in data-n,
 * minuscolo): serve allo scatto del pannello. */
const rigaArg = process.argv.indexOf("--riga");
const rigaNome = rigaArg > 0 ? String(process.argv[rigaArg + 1] || "") : "";

const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript",
  ".css": "text/css", ".json": "application/json", ".png": "image/png", ".woff2": "font/woff2",
  ".jpg": "image/jpeg", ".svg": "image/svg+xml"
};

/* La scheda in più: esercizi che stanno NEL CATALOGO (il nome è la chiave,
 * quindi «Croci ai cavi» deve essere scritto così) con le serie scritte, così
 * la colonna SERIE ha qualcosa da mostrare anche fuori dalle quattro schede
 * del finto Firestore. */
const SCHEDA_E = [
  ["Croci_ai_cavi", "pettorali", 3],
  ["Chest_press", "pettorali", 4],
  ["Low_row", "centro schiena", 3],
  ["Rematore_bilanciere", "centro schiena", 4],
  ["Affondi_manubri", "quadricipiti", 3],
  ["Pressa_45°", "quadricipiti", 4],
  ["Stacco_gambe_semi_tese", "femorali", 3],
  ["Calf_raise_in_piedi", "polpacci", 3],
  ["Alzate_frontali_con_manubri_in_piedi", "spalle", 3],
  ["Curl_al_cavo_basso", "bicipiti", 3],
  ["French_press_manubri", "tricipiti", 3],
  ["Panca_piana_presa_stretta_per_tricipiti", "tricipiti", 4]
];

/* Le sedute in più: una per settimana circa, con carichi verosimili. */
const SEDUTE_IN_PIU = [
  ["2026-10-21", "A", [["Croci_manubri", 16, 10], ["Panca_inclinata", 30, 10], ["Lento_avanti", 32, 10], ["Alzate_laterali", 9, 12], ["Croci_ai_cavi", 15, 12], ["Chest_press", 40, 10]]],
  ["2026-10-23", "B", [["Lat_machine", 45, 10], ["Pulley_basso", 45, 10], ["Curl_bilanciere", 22.5, 10], ["Curl_manubri", 10, 12], ["Low_row", 50, 10], ["Rematore_bilanciere", 45, 8]]],
  ["2026-10-26", "C", [["Squat", 62.5, 8], ["Pressa_45°", 120, 10], ["Hip_thrust", 70, 10], ["Affondi_manubri", 16, 10], ["Calf_raise_in_piedi", 50, 12], ["Stacco_gambe_semi_tese", 60, 8]]],
  ["2026-11-04", "A", [["Croci_manubri", 16, 10], ["Panca_inclinata", 32, 10], ["Lento_avanti", 34, 9], ["Alzate_laterali", 10, 12], ["Alzate_frontali_con_manubri_in_piedi", 10, 12], ["French_press_manubri", 18, 10]]],
  ["2026-11-11", "B", [["Lat_machine", 47.5, 10], ["Pulley_basso", 47.5, 9], ["Curl_bilanciere", 25, 9], ["Curl_manubri", 12, 10], ["Curl_al_cavo_basso", 20, 12], ["Low_row", 52.5, 9]]],
  ["2026-11-18", "C", [["Squat", 65, 8], ["Pressa_45°", 130, 9], ["Hip_thrust", 75, 9], ["Affondi_manubri", 18, 10], ["Calf_raise_in_piedi", 55, 12], ["Stacco_gambe_semi_tese", 65, 8]]],
  ["2026-11-25", "A", [["Croci_manubri", 18, 9], ["Panca_inclinata", 34, 9], ["Lento_avanti", 36, 8], ["Alzate_laterali", 10, 12], ["Croci_ai_cavi", 17.5, 12], ["Chest_press", 45, 9]]],
  ["2026-12-02", "B", [["Lat_machine", 50, 9], ["Pulley_basso", 50, 8], ["Curl_bilanciere", 27.5, 8], ["Curl_manubri", 12, 10], ["Rematore_bilanciere", 50, 8], ["Panca_piana_presa_stretta_per_tricipiti", 40, 8]]],
  ["2026-12-04", "C", [["Squat", 70, 7], ["Pressa_45°", 140, 8], ["Hip_thrust", 80, 8], ["Affondi_manubri", 20, 9], ["Calf_raise_in_piedi", 60, 12], ["Stacco_gambe_semi_tese", 70, 7]]],
  ["2026-12-09", "A", [["Croci_manubri", 18, 10], ["Panca_inclinata", 36, 8], ["Lento_avanti", 38, 8], ["Alzate_laterali", 11, 12], ["Alzate_frontali_con_manubri_in_piedi", 12, 12], ["French_press_manubri", 20, 10]]],
  ["2026-12-11", "B", [["Lat_machine", 52.5, 8], ["Pulley_basso", 52.5, 8], ["Curl_bilanciere", 27.5, 9], ["Curl_manubri", 13, 10], ["Curl_al_cavo_basso", 22.5, 10], ["Low_row", 55, 8]]]
];

const server = createServer(async (req, res) => {
  try {
    const u = new URL(req.url, "http://x");
    let p = decodeURIComponent(u.pathname);
    if (p.endsWith("/")) p += "index.html";
    res.writeHead(200, { "content-type": MIME[extname(p)] || "application/octet-stream" });
    res.end(await readFile(join(radice, p)));
  } catch { res.writeHead(404); res.end("no"); }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = "http://127.0.0.1:" + server.address().port;

let browser = null;
for (const canale of ["chrome", "msedge", null]) {
  try { browser = await chromium.launch(canale ? { channel: canale } : {}); break; } catch { /* riprova */ }
}
if (!browser) { console.log("nessun browser"); process.exit(1); }

const page = await browser.newPage({ viewport: { width: larghezza, height: 1000 }, deviceScaleFactor: 2 });
page.on("pageerror", (e) => console.log("errore pagina:", String(e.message || e).slice(0, 300)));
page.on("console", (m) => { if (m.type() === "error") console.log("console:", m.text().slice(0, 200)); });
await page.route(/gstatic\.com/, (r) => r.abort());
await page.addInitScript({ path: join(radice, "tests", "finti", "zona-b-finta-tab.js") });
/* Le sedute in più entrano nella zona finta prima che la pagina la legga. */
await page.addInitScript((dati) => {
  const finto = window.__zonaB;
  if (!finto || !finto.dati) return;
  const elenco = finto.dati.sedute || [];
  dati.sedute.forEach(([data, codice, esercizi], i) => {
    elenco.push({
      id: "foto-sed-" + (i + 1),
      dati: {
        session: {
          id: "foto-sed-" + (i + 1),
          dateInput: data,
          sessionCode: codice,
          week: 1 + (i % 8),
          status: "completed",
          exercises: esercizi.map(([nome, kg, reps]) => ({ name: nome, sets: [{ kg: kg, reps: reps }, { kg: kg, reps: reps }, { kg: kg, reps: reps - 1 }] }))
        }
      }
    });
  });
  finto.dati.sedute = elenco;
  /* La scheda E: dodici esercizi del catalogo con le serie scritte. */
  const settimane = (serie) => {
    const out = [];
    for (let w = 1; w <= 8; w += 1) out.push({ week: w, sets: serie, reps: "10", rest: { seconds: 90 }, type: "normal", note: "", source: "manual" });
    return out;
  };
  finto.dati.schede = (finto.dati.schede || []).concat([{
    id: "program-v2-sheet-prg-tab__sh-E",
    dati: {
      programId: "prg-tab", sheetId: "sh-E", kind: "sheet", versione: 1,
      sheet: {
        id: "sh-E", code: "E", name: "Richiamo 2", updatedAt: "2026-12-01T18:12:00.000Z",
        exercises: dati.scheda.map(([nome, muscolo, serie], i) => ({
          id: "e" + (i + 1), name: nome, muscle: muscolo,
          prescription: { rest: "90 sec" },
          progression: { weeks: settimane(serie) }
        }))
      }
    }
  }]);
}, { sedute: SEDUTE_IN_PIU, scheda: SCHEDA_E });
await page.addInitScript((tema) => {
  if (tema) { try { window.localStorage.setItem("bd-b.tema", "light"); } catch (e) { /* niente */ } }
}, chiaro);
await page.clock.setFixedTime(new Date("2026-12-15T10:00:00+01:00"));
await page.goto(base + "/desktop/index.html", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.waitForTimeout(3200);
await page.evaluate((tema) => {
  const velo = document.getElementById("veloAccesso31");
  if (velo) velo.remove();
  ["bd-diva", "dv-fumetto", "dv-restore", "bd-tema"].forEach((id) => {
    const e = document.getElementById(id);
    if (e) e.style.setProperty("display", "none", "important");
  });
  if (tema) document.body.setAttribute("data-theme", "light");
}, chiaro);
await page.evaluate(() => { if (window.BDVAI) window.BDVAI("database-esercizi"); });
await page.waitForTimeout(900);

/* La carta di destra: se è chiesto un gruppo si tocca la sua pillola (come
 * farebbe Alice); senza, resta «nessun gruppo scelto». */
if (gruppo) {
  const toccato = await page.evaluate((g) => {
    const b = [...document.querySelectorAll("#db-chips .db-chip")].find((x) => (x.getAttribute("data-gruppo") || "") === g);
    if (!b) return false;
    b.click();
    return true;
  }, gruppo);
  if (!toccato) console.log("gruppo non trovato:", gruppo);
  await page.waitForTimeout(400);
}

if (rigaNome) {
  const aperta = await page.evaluate((nome) => {
    const tr = document.querySelector('#db-body tr.riga[data-n="' + nome + '"]');
    if (!tr) return false;
    tr.click();
    return true;
  }, rigaNome);
  if (!aperta) console.log("riga non trovata:", rigaNome);
  await page.waitForTimeout(300);
}

const conta = await page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const qa = (s) => [...document.querySelectorAll(s)];
  return {
    righe: qa("#db-body tr.riga").length,
    visibili: qa("#db-body tr.riga").filter((t) => t.style.display !== "none").length,
    codici: qa("#db-body tr.riga td.cod").filter((c) => c.textContent).length,
    serie: qa("#db-body tr.riga td.serie").filter((c) => c.textContent !== "—").length,
    carichi: qa("#db-body tr.riga td.carico").filter((c) => c.textContent !== "—").length,
    chips: qa("#db-chips .db-chip").length,
    accesi: qa("#db-carta .sg-m[src]").length,
    gruppo: q("#db-carta") ? q("#db-carta").getAttribute("data-gruppo") : null,
    sotto: q("#db-sotto") ? q("#db-sotto").textContent : null,
    conta: q("#db-conta") ? q("#db-conta").textContent : null
  };
});
console.log(JSON.stringify(conta));

const sel = tutto ? "#pag-database-esercizi" : "#db-vivo";
const nodo = await page.$(sel);
if (!nodo) { console.log("sezione non trovata"); process.exit(2); }
await nodo.screenshot({ path: uscita });
console.log(uscita);
await browser.close();
server.close();
