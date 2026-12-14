/* Foto delle fasce di volume (passo 101).
 *
 * Apre la pagina VERA del desktop con il finto Firestore, va sulla tab
 * Specializzazione e salva tre scatti:
 *  1. la figura con le tre fasce (rosa sopra, verde in linea, giallo sotto);
 *  2. il pannello di un gruppo che prima era spento (femorali);
 *  3. la tabella con «Scheda A» scelta, e i tasti delle schede ancora in vista.
 *
 * Uso: node scripts/foto-fasce-specializzazione.mjs <cartella-uscita> [larghezza]
 */
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join, extname } from "node:path";
import { chromium } from "playwright";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const uscita = process.argv[2] || "/tmp/fasce";
const larghezza = Number(process.argv[3]) || 1360;
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript",
  ".css": "text/css", ".json": "application/json", ".png": "image/png", ".woff2": "font/woff2"
};

await mkdir(uscita, { recursive: true });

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

const page = await browser.newPage({ viewport: { width: larghezza, height: 1080 }, deviceScaleFactor: 2 });
page.on("pageerror", (e) => console.log("errore pagina:", String(e.message || e).slice(0, 300)));
await page.route(/gstatic\.com/, (r) => r.abort());
await page.addInitScript({ path: join(radice, "tests", "finti", "zona-b-finta-tab.js") });
await page.goto(base + "/desktop/index.html", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.waitForTimeout(2600);
await page.evaluate(() => {
  const velo = document.getElementById("veloAccesso31");
  if (velo) velo.remove();
  ["bd-diva", "dv-fumetto"].forEach((id) => {
    const e = document.getElementById(id);
    if (e) e.style.setProperty("display", "none", "important");
  });
});
await page.evaluate(() => { if (window.BDVAI) window.BDVAI("specializzazione"); });
await page.waitForTimeout(1800);

/* 1. la figura con le tre fasce: si nasconde la tabella? No — la foto e' la
 * pagina intera, con la figura a destra che mostra le fasce. */
await page.screenshot({ path: join(uscita, "1-figura-tre-fasce.png") });
console.log("1: figura con le tre fasce");

/* 1b. la tabella da sola: i nomi allineati sulla stessa verticale (passo 101). */
const tabella = await page.$("#pag-specializzazione .mk-card");
if (tabella) {
  await tabella.screenshot({ path: join(uscita, "2-tabella-nomi-allineati.png") });
  console.log("2: tabella con i nomi allineati");
}

/* 2. il pannello di un gruppo che prima era spento: i femorali. */
await page.evaluate(() => {
  const r = Array.from(document.querySelectorAll("#pag-specializzazione .sg-riga"))
    .find((x) => x.getAttribute("data-distretto") === "Femorali");
  if (r) r.click();
});
await page.waitForTimeout(600);
await page.screenshot({ path: join(uscita, "3-pannello-femorali.png") });
console.log("3: pannello dei femorali");
await page.evaluate(() => { const x = document.querySelector(".dp-x"); if (x) x.click(); });
await page.waitForTimeout(300);

/* 3. «Scheda A» scelta: i tasti delle schede restano in vista. */
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll("#pag-specializzazione [data-scelta-scheda] button"))
    .find((x) => x.getAttribute("data-scheda") === "A");
  if (b) b.click();
});
await page.waitForTimeout(600);
await page.screenshot({ path: join(uscita, "4-scheda-a-tasti.png") });
console.log("4: Scheda A con i tasti in vista");

await browser.close();
server.close();
