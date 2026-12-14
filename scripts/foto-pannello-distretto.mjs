/* Foto del pannello di un distretto (passo 100).
 *
 * Apre la pagina VERA del desktop con il finto Firestore, va sulla tab
 * Specializzazione, apre il pannello di un distretto CON figura (clic sul
 * muscolo) e quello di un distretto SENZA figura (clic sulla riga), e salva i
 * due scatti: non sono disegni, sono la pagina dell'app.
 *
 * Uso: node scripts/foto-pannello-distretto.mjs <cartella-uscita> [larghezza]
 *   node scripts/foto-pannello-distretto.mjs /tmp/pannello 1360
 */
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join, extname } from "node:path";
import { chromium } from "playwright";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const uscita = process.argv[2] || "/tmp/pannello";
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
page.on("console", (m) => { if (m.type() === "error") console.log("console:", m.text().slice(0, 200)); });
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

/* Il distretto CON figura: si clicca il muscolo acceso. Si sceglie il primo
 * pezzo acceso che ha una forma, così lo scatto non dipende dai numeri. */
const acceso = await page.evaluate(() => {
  const pezzi = Array.from(document.querySelectorAll("#pag-specializzazione .sg-m.on[data-cod]"));
  if (!pezzi.length) return null;
  return { codice: pezzi[0].getAttribute("data-cod"), nome: pezzi[0].getAttribute("data-nome") };
});
if (!acceso) { console.log("nessun muscolo acceso: la pagina non ha numeri?"); process.exit(2); }
/* Il clic si fa sull'elemento: i pezzi dei muscoli si sovrappongono di poco e
 * un clic "al centro" puo' cadere sul vicino. Un dito vero cade dove tocca. */
await page.evaluate((codice) => {
  const el = document.querySelector('#pag-specializzazione .sg-m.on[data-cod="' + codice + '"]');
  if (el) el.click();
}, acceso.codice);
await page.waitForTimeout(500);
await page.screenshot({ path: join(uscita, "1-pannello-muscolo.png") });
console.log("distretto con figura:", acceso.nome);

/* Si chiude e si apre un distretto SENZA figura dalla sua riga nell'elenco. */
await page.evaluate(() => { const x = document.querySelector(".dp-x"); if (x) x.click(); });
await page.waitForTimeout(300);
const senza = await page.evaluate(() => {
  /* I distretti che il disegno non sa accendere: sono loro, non un'ipotesi. */
  const senzaForma = ["Femorali", "Bicipiti", "Tricipiti", "Addominali"];
  const righe = Array.from(document.querySelectorAll("#pag-specializzazione .sg-riga[data-distretto]"));
  const scelta = righe.find((r) => senzaForma.indexOf(r.getAttribute("data-distretto")) !== -1);
  return scelta ? scelta.getAttribute("data-distretto") : null;
});
if (!senza) { console.log("nessuna riga senza figura (i distretti senza forma non hanno serie?)"); process.exit(3); }
await page.evaluate((nome) => {
  const el = Array.from(document.querySelectorAll("#pag-specializzazione .sg-riga[data-distretto]"))
    .find((x) => x.getAttribute("data-distretto") === nome);
  if (el) el.click();
}, senza);
await page.waitForTimeout(500);
await page.screenshot({ path: join(uscita, "2-pannello-riga-senza-figura.png") });
console.log("distretto senza figura:", senza);

await browser.close();
server.close();
