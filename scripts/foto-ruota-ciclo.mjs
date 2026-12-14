/* Foto della card del ciclo con la ruota (passo 98).
 *
 * Apre la pagina VERA del desktop, nasconde il velo dell'accesso e dipinge la
 * card con il codice vero (`BD_CICLO_PC.pittaCiclo`), poi salva lo scatto
 * della card così com'è: non è un disegno, è la card dell'app.
 *
 * Uso: node scripts/foto-ruota-ciclo.mjs [cartella-uscita]
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join, extname } from "node:path";
import { chromium } from "playwright";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const uscita = process.argv[2] || "/tmp/foto-ruota";
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript",
  ".css": "text/css", ".json": "application/json", ".png": "image/png", ".woff2": "font/woff2" };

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

const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });
page.on("pageerror", (e) => console.log("errore pagina:", String(e.message || e).slice(0, 200)));
await page.route(/gstatic\.com/, (r) => r.abort());
await page.addInitScript({ path: join(radice, "tests", "finti", "zona-b-finta-browser.js") });
await page.goto(base + "/desktop/index.html", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.waitForSelector("[data-ciclo-card]", { state: "attached", timeout: 20000 });
await page.waitForTimeout(1600);
await page.evaluate(() => {
  const velo = document.getElementById("veloAccesso31");
  if (velo) velo.remove();
  const diva = document.getElementById("bd-diva");
  if (diva) diva.style.setProperty("display", "none", "important");
  const fumetto = document.getElementById("dv-fumetto");
  if (fumetto) fumetto.style.setProperty("display", "none", "important");
  /* Il modulo si è già riletto da solo e ha lasciato la card vuota (nessun
   * codice in questa pagina): qui si dipinge con il codice vero, come se i
   * documenti del telefono fossero arrivati. */
  window.BD_CICLO_PC.pittaCiclo(document, { inizio: "2026-12-11", durata: 28 }, "2026-12-14");
});

const tema = await page.evaluate(() => document.body.getAttribute("data-theme") || "(nessuno)");
console.log("tema della pagina:", tema);
await page.evaluate(() => window.BDVAI("dashboard"));
await page.waitForTimeout(500);
await page.evaluate(() => window.BD_CICLO_PC.pittaCiclo(document, { inizio: "2026-12-11", durata: 28 }, "2026-12-14"));

async function scatto(nome, selettore) {
  const nodo = await page.$(selettore);
  if (!nodo) { console.log("manca " + selettore); return; }
  await nodo.screenshot({ path: join(uscita, nome + ".png") });
  console.log("salvata " + join(uscita, nome + ".png"));
}

await scatto("card-ciclo", "[data-ciclo-card]");
await scatto("card-ciclo-ruota", "[data-ciclo-card] .ck-ciclo");

/* Gli altri stati, per guardarli insieme: durata 30, ovulazione, fuori ciclo,
 * data nel futuro. */
const stati = [
  ["durata-30", { inizio: "2026-12-11", durata: 30 }, "2026-12-15"],
  ["ovulazione", { inizio: "2026-12-11", durata: 28 }, "2026-12-24"],
  ["fuori-ciclo", { inizio: "2026-12-11", durata: 28 }, "2027-01-08"],
  ["futuro", { inizio: "2026-12-20", durata: 28 }, "2026-12-14"]
];
for (const [nome, salvato, oggi] of stati) {
  await page.evaluate(([s, o]) => window.BD_CICLO_PC.pittaCiclo(document, s, o), [salvato, oggi]);
  await page.waitForTimeout(250);
  await scatto("card-" + nome, "[data-ciclo-card]");
}

/* Sotto i 560 px: ruota e legenda una sopra l'altra. */
await page.setViewportSize({ width: 520, height: 900 });
await page.waitForTimeout(600);
await page.evaluate(() => window.BD_CICLO_PC.pittaCiclo(document, { inizio: "2026-12-11", durata: 28 }, "2026-12-14"));
await scatto("card-stretta", "[data-ciclo-card]");

/* Il telefono: la stessa ruota nella card dove si scrive il primo giorno. */
const telefono = await browser.newPage({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2 });
telefono.on("pageerror", (e) => console.log("errore telefono:", String(e.message || e).slice(0, 200)));
await telefono.route(/gstatic\.com/, (r) => r.abort());
await telefono.addInitScript(() => {
  try { localStorage.setItem("bd.ciclo.v1", JSON.stringify({ inizio: "2026-12-11", durata: 28 })); } catch (e) {}
});
await telefono.goto(base + "/mobile/index.html", { waitUntil: "domcontentloaded", timeout: 30000 });
await telefono.waitForTimeout(2200);
const cardTel = await telefono.$("[data-ciclo-card]");
if (cardTel) {
  await cardTel.scrollIntoViewIfNeeded();
  await telefono.waitForTimeout(300);
  await cardTel.screenshot({ path: join(uscita, "card-telefono.png") });
  console.log("salvata " + join(uscita, "card-telefono.png"));
} else {
  console.log("telefono: card del ciclo non trovata");
}

await browser.close();
server.close();
process.exit(0);
