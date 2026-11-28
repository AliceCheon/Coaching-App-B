/* Il tasto «Esporta esercizi» scarica un file leggibile? */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, join, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".png": "image/png" };
const server = createServer(async (req, res) => {
  try { const u = new URL(req.url, "http://x"); let p = decodeURIComponent(u.pathname); if (p.endsWith("/")) p += "index.html";
    res.writeHead(200, { "content-type": MIME[extname(p)] || "application/octet-stream" }); res.end(await readFile(join(radice, p)));
  } catch { res.writeHead(404); res.end("no"); }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = "http://127.0.0.1:" + server.address().port;
let browser = null;
for (const c of ["chrome", "msedge", null]) { try { browser = await chromium.launch(c ? { channel: c } : {}); break; } catch {} }
const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, acceptDownloads: true });
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("ERRORE:", String(e.message).slice(0, 140)));
await page.route(/gstatic\.com/, (r) => r.abort());
await page.addInitScript({ path: join(radice, "tests", "finti", "zona-b-finta-browser.js") });
await page.goto(base + "/desktop/index.html");
await page.waitForTimeout(3000);
await page.evaluate(() => window.BDVAI && window.BDVAI("programma-1"));
await page.waitForTimeout(1500);
const tasto = await page.evaluate(() => {
  const b = [...document.querySelectorAll("button")].find((x) => /esporta esercizi/i.test(x.textContent || ""));
  if (!b) return "tasto non trovato";
  const padre = b.parentElement;
  return { testo: (b.textContent || "").trim(), spento: b.disabled, dove: padre ? String(padre.className || padre.tagName) : "" };
});
console.log("tasto:", JSON.stringify(tasto));
if (tasto !== "tasto non trovato") {
  const dl = page.waitForEvent("download", { timeout: 10000 }).catch(() => null);
  await page.locator("button", { hasText: /esporta esercizi/i }).first().click();
  const file = await dl;
  if (file) {
    const percorso = await file.path();
    const testo = await readFile(percorso, "utf8");
    const dati = JSON.parse(testo);
    console.log("chiavi del file:", Object.keys(dati).join(", "));
    const ese = dati.esercizi || [];
    console.log("file:", file.suggestedFilename(), "| programma:", JSON.stringify(dati.programma).slice(0, 120));
    console.log("esercizi:", ese.length, "| schede:", [...new Set(ese.map((e) => e.scheda))].join(","), "| primo:", JSON.stringify(ese[0]).slice(0, 220));
  } else {
    console.log("nessun download");
  }
}
await browser.close(); server.close(); process.exit(0);
