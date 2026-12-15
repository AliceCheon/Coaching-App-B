/* Foto della tab «Pianificazione» nella forma della foto 10 (passo 103).
 *
 * Apre la pagina VERA del desktop con il finto Firestore della zona B, nasconde
 * il velo dell'accesso e la Diva, va sulla tab e salva lo scatto della sezione.
 * L'orologio è fermo a giovedì 17/12/2026, dentro la settimana 14–20 dicembre
 * del programma di prova: così la tabella mostra i tre stati veri (lunedì 14
 * con la seduta, martedì e mercoledì passati senza, giovedì oggi).
 *
 * Uso: node scripts/foto-pianificazione.mjs <uscita.png> [larghezza] [--tema-chiaro]
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join, extname } from "node:path";
import { chromium } from "playwright";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const uscita = process.argv[2] || "/tmp/pianificazione.png";
const larghezza = Number(process.argv[3]) || 1360;
const chiaro = process.argv.includes("--tema-chiaro");
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript",
  ".css": "text/css", ".json": "application/json", ".png": "image/png", ".woff2": "font/woff2",
  ".jpg": "image/jpeg", ".svg": "image/svg+xml"
};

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

const page = await browser.newPage({ viewport: { width: larghezza, height: 1400 }, deviceScaleFactor: 2 });
page.on("pageerror", (e) => console.log("errore pagina:", String(e.message || e).slice(0, 300)));
page.on("console", (m) => { if (m.type() === "error") console.log("console:", m.text().slice(0, 200)); if (m.type() === "log") console.log("log:", m.text().slice(0, 200)); });
await page.route(/gstatic\.com/, (r) => r.abort());
/* Le foto dei passi precedenti usano questa zona: per la Pianificazione serve
 * la seduta del 14/12 e i focus scritti nelle schede. */
await page.addInitScript({ path: join(radice, "tests", "finti", "zona-b-finta-pianificazione.js") });
await page.clock.setFixedTime(new Date("2026-12-17T10:00:00+01:00"));
await page.goto(base + "/desktop/index.html", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.waitForTimeout(2800);
await page.evaluate((tema) => {
  const velo = document.getElementById("veloAccesso31");
  if (velo) velo.remove();
  ["bd-diva", "dv-fumetto", "dv-restore"].forEach((id) => {
    const e = document.getElementById(id);
    if (e) e.style.setProperty("display", "none", "important");
  });
  try {
    if (tema) localStorage.setItem("bd-b.tema", "light");
  } catch (e) { /* niente */ }
}, chiaro);
if (chiaro) {
  await page.evaluate(() => {
    document.body.setAttribute("data-theme", "light");
    const sel = document.querySelector("#tema-chiaro, [data-tema='chiaro'], [data-theme-tasto]");
    if (sel) sel.click();
  });
  await page.waitForTimeout(500);
}
await page.evaluate(() => { if (window.BDVAI) window.BDVAI("pianificazione"); });
await page.waitForTimeout(900);

const sezione = await page.$("#pag-pianificazione");
if (!sezione) { console.log("sezione non trovata"); process.exit(2); }
await page.evaluate(() => {
  const s = document.querySelector("#pag-pianificazione");
  if (!s || !s.offsetHeight) console.log("sezione vuota:", s ? s.innerHTML.length : "assente");
});
await sezione.screenshot({ path: uscita });
console.log(uscita);
await browser.close();
server.close();
