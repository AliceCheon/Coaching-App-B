/* Foto della tab «Monitor peso» nella forma della foto 07 (passo 102).
 *
 * Apre la pagina VERA del desktop, nasconde il velo dell'accesso e la Diva, va
 * sulla tab e salva lo scatto della sezione. Le pesate non sono un disegno:
 * sono lo stesso stato che la pagina disegna, con una serie di prova passata
 * alla vista (la pagina ha solo cinque pesate: troppe poche per mostrare la
 * linea come nella foto).
 *
 * Uso:
 *   node scripts/foto-monitor-peso.mjs <uscita.png> [larghezza] [--veri]
 *   --veri  -> le cinque pesate vere della scheda, senza obiettivo
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join, extname } from "node:path";
import { chromium } from "playwright";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const uscita = process.argv[2] || "/tmp/monitor-peso.png";
const larghezza = Number(process.argv[3]) || 1360;
const soloVeri = process.argv.includes("--veri");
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

const page = await browser.newPage({ viewport: { width: larghezza, height: 1500 }, deviceScaleFactor: 2 });
page.on("pageerror", (e) => console.log("errore pagina:", String(e.message || e).slice(0, 300)));
page.on("console", (m) => { if (m.type() === "error") console.log("console:", m.text().slice(0, 200)); });
await page.route(/gstatic\.com/, (r) => r.abort());
await page.addInitScript({ path: join(radice, "tests", "finti", "zona-b-finta-tab.js") });
await page.goto(base + "/desktop/index.html", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.waitForTimeout(2500);
await page.evaluate(() => {
  const velo = document.getElementById("veloAccesso31");
  if (velo) velo.remove();
  ["bd-diva", "dv-fumetto", "dv-restore"].forEach((id) => {
    const e = document.getElementById(id);
    if (e) e.style.setProperty("display", "none", "important");
  });
});
await page.evaluate(() => { if (window.BDVAI) window.BDVAI("monitor-peso"); });
await page.waitForTimeout(800);

if (!soloVeri) {
  /* Una serie di prova realistica: due pesate a settimana per una decina di
   * settimane, con l'obiettivo dichiarato. Serve a mostrare la struttura della
   * foto (linea, tratteggiata, targhette): i numeri sono di prova. */
  await page.evaluate(() => {
    const grezza = [
      ["2026-09-14", 68.4], ["2026-09-17", 68.1], ["2026-09-21", 68.2], ["2026-09-24", 67.9],
      ["2026-09-28", 68.0], ["2026-10-01", 67.6], ["2026-10-05", 67.8], ["2026-10-08", 67.4],
      ["2026-10-12", 67.5], ["2026-10-15", 67.1], ["2026-10-19", 67.3], ["2026-10-22", 66.9],
      ["2026-10-26", 67.0], ["2026-10-29", 66.7], ["2026-11-02", 66.8], ["2026-11-05", 66.4],
      ["2026-11-09", 66.5], ["2026-11-12", 66.2], ["2026-11-16", 66.3], ["2026-11-19", 65.9],
      ["2026-11-23", 66.0], ["2026-11-26", 65.7], ["2026-11-30", 65.8], ["2026-12-03", 65.5],
      ["2026-12-07", 65.6], ["2026-12-10", 65.3], ["2026-12-12", 65.4]
    ];
    window.BD_OBIETTIVO_PESO = 64.5;
    if (window.BD_MONITOR_PESO) {
      window.BD_MONITOR_PESO.pitta({
        stato: "letto",
        pesate: grezza.map(([data, kg]) => ({ data, kg, fonte: "prova" })),
        motivo: null
      });
    }
  });
  await page.waitForTimeout(700);
}

const sezione = await page.$("#pag-monitor-peso");
if (!sezione) { console.log("sezione non trovata"); process.exit(2); }
await sezione.screenshot({ path: uscita });
console.log(uscita);
await browser.close();
server.close();
