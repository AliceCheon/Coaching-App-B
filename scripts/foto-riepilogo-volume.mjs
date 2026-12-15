/* Foto della tab «Riepilogo volume» nella forma della foto 14 (passo 104).
 *
 * Apre la pagina VERA del desktop con il finto Firestore della zona B, nasconde
 * il velo dell'accesso e la Diva, va sulla tab e salva lo scatto della sezione.
 * La zona di prova ha sedici settimane di sedute vere (kg, ripetizioni, durate,
 * stati, RPE): così il registro ha qualcosa da mostrare, la colonna Δ% ha il
 * periodo precedente da confrontare e la mappa ha gruppi sopra e sotto la
 * media. I numeri sono di prova, la pagina è quella vera.
 *
 * Uso: node scripts/foto-riepilogo-volume.mjs <uscita.png> [larghezza] [--tema-chiaro]
 *   node scripts/foto-riepilogo-volume.mjs /tmp/riepilogo-volume.png 1360
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join, extname } from "node:path";
import { chromium } from "playwright";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const uscita = process.argv[2] || "/tmp/riepilogo-volume.png";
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
page.on("console", (m) => { if (m.type() === "error") console.log("console:", m.text().slice(0, 200)); });
await page.route(/gstatic\.com/, (r) => r.abort());
await page.addInitScript({ path: join(radice, "tests", "finti", "zona-b-finta-volume.js") });
await page.clock.setFixedTime(new Date("2026-12-15T10:00:00+01:00"));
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
await page.evaluate(() => { if (window.BDVAI) window.BDVAI("riepilogo-volume"); });
await page.waitForTimeout(1200);

const sezione = await page.$("#pag-riepilogo-volume");
if (!sezione) { console.log("sezione non trovata"); process.exit(2); }
const righe = await page.evaluate(() => {
  const s = document.querySelector("#pag-riepilogo-volume");
  const conta = (sel) => document.querySelectorAll(sel).length;
  return {
    altezza: s ? s.offsetHeight : 0,
    registro: conta("[data-seduta]"),
    gruppi: conta("[data-gruppo]"),
    muscoli: conta(".sg-m[src]"),
    serie: conta("[data-col]")
  };
});
console.log(JSON.stringify(righe));
await sezione.screenshot({ path: uscita });
console.log(uscita);
await browser.close();
server.close();
