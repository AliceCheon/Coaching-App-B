/* Foto della tab «Progressioni» nella forma della foto 13 (passo 107).
 *
 * Apre la pagina VERA del desktop con il finto Firestore della zona B, nasconde
 * il velo dell'accesso e la Diva, va sulla tab e salva lo scatto della sezione.
 * La zona di prova ha tre programmi (due chiusi e quello in corso) con otto
 * settimane di ripetizioni che scendono e serie che salgono: così la linea dei
 * blocchi ha i suoi confini e i suoi mesi, le barre hanno qualcosa da mostrare e
 * la linea dell'intensità scende e sale in RM. I numeri sono di prova, la pagina
 * è quella vera.
 *
 * Uso: node scripts/foto-progressioni.mjs <uscita.png> [larghezza] [--tema-chiaro]
 *   node scripts/foto-progressioni.mjs /tmp/progressioni.png 1360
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
await page.addInitScript({ path: join(radice, "tests", "finti", "zona-b-finta-progressioni.js") });
await page.clock.setFixedTime(new Date("2026-12-21T10:00:00+01:00"));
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
await page.evaluate(() => { if (window.BDVAI) window.BDVAI("progressioni"); });
await page.waitForTimeout(1200);

const sezione = await page.$("#pv-vivo");
if (!sezione) { console.log("sezione non trovata"); process.exit(2); }
const righe = await page.evaluate(() => {
  const s = document.querySelector("#pv-vivo");
  const conta = (sel) => s.querySelectorAll(sel).length;
  return {
    altezza: s ? s.offsetHeight : 0,
    blocchi: conta("[data-blocco]"),
    separatori: conta("[data-separatore]"),
    mesi: conta("[data-mese]"),
    settimane: conta("[data-col]"),
    tratti: conta("[data-linea]"),
    punti: conta("[data-punto]"),
    senzaCarico: conta("[data-settimane-senza-carico]"), ignoto: conta("[data-non-riconosciuto]"),
    vuoto: conta("[data-pagina-vuota]")
  };
});
console.log(JSON.stringify(righe));
await sezione.screenshot({ path: uscita });
console.log(uscita);
await browser.close();
server.close();
