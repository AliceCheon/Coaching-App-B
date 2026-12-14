/* Foto di una tab nella forma del mockup (passo 99).
 *
 * Apre la pagina VERA del desktop con il finto Firestore (i dati di prova di
 * `tests/finti/zona-b-finta-tab.js`), nasconde il velo dell'accesso e la Diva,
 * va sulla tab chiesta e salva lo scatto della sezione: non è un disegno, è la
 * pagina dell'app.
 *
 * Uso: node scripts/foto-tab-mockup.mjs <id-pagina> <file-uscita> [larghezza]
 *   node scripts/foto-tab-mockup.mjs specializzazione /tmp/spec.png 1360
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join, extname } from "node:path";
import { chromium } from "playwright";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = process.argv[2] || "specializzazione";
const uscita = process.argv[3] || "/tmp/tab-" + pagina + ".png";
const larghezza = Number(process.argv[4]) || 1360;
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript",
  ".css": "text/css", ".json": "application/json", ".png": "image/png", ".woff2": "font/woff2"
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
  try { browser = await chromium.launch(canale ? { channel: canale } : {}); break; } catch {}
}
if (!browser) { console.log("nessun browser"); process.exit(1); }

const page = await browser.newPage({ viewport: { width: larghezza, height: 1400 }, deviceScaleFactor: 2 });
page.on("pageerror", (e) => console.log("errore pagina:", String(e.message || e).slice(0, 300)));
page.on("console", (m) => { if (m.type() === "error") console.log("console:", m.text().slice(0, 200)); });
await page.route(/gstatic\.com/, (r) => r.abort());
await page.addInitScript({ path: join(radice, "tests", "finti", "zona-b-finta-tab.js") });
await page.goto(base + "/desktop/index.html", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.waitForTimeout(2500);
await page.evaluate(() => {
  const velo = document.getElementById("veloAccesso31");
  if (velo) velo.remove();
  ["bd-diva", "dv-fumetto"].forEach((id) => {
    const e = document.getElementById(id);
    if (e) e.style.setProperty("display", "none", "important");
  });
});
await page.evaluate((id) => { if (window.BDVAI) window.BDVAI(id); }, pagina);
await page.waitForTimeout(1800);
const sezione = await page.$("#pag-" + pagina);
if (!sezione) { console.log("sezione non trovata: pag-" + pagina); process.exit(2); }
await sezione.screenshot({ path: uscita });
console.log(uscita);
await browser.close();
server.close();
