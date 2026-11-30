import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { extname, join } from "node:path";
const radice = "/tmp/bdrepo";
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2", ".svg": "image/svg+xml" };
const server = createServer(async (req, res) => {
  try { const u = new URL(req.url, "http://x"); let p = decodeURIComponent(u.pathname); if (p.endsWith("/")) p += "index.html";
    res.writeHead(200, { "content-type": MIME[extname(p)] || "application/octet-stream" }); res.end(await readFile(join(radice, p)));
  } catch (e) { res.writeHead(404); res.end("no"); }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const browser = await chromium.launch();
const url = "http://127.0.0.1:" + server.address().port + "/desktop/index.html";
for (const [tema, file, pagina] of [["light", "vol-chiaro.png", "riepilogo-volume"], ["dark", "vol-scuro.png", "riepilogo-volume"], ["light", "spec-chiaro.png", "specializzazione"], ["dark", "spec-scuro.png", "specializzazione"]]) {
  const page = await browser.newPage({ viewport: { width: 1905, height: 813 }, deviceScaleFactor: 1 });
  await page.addInitScript({ path: join(radice, "tests", "finti", "zona-b-finta-4schede.js") });
  await page.route(/gstatic\.com/, (r) => r.abort());
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#pag-programma-1", { state: "attached", timeout: 20000 });
  await page.evaluate(() => window.BDVAI("programma-1"));
  await page.waitForTimeout(1200);
  await page.mouse.move(1400, 500);
  await page.evaluate(({t, PAGINA}) => {
    document.documentElement.setAttribute("data-theme", t);
    document.body.setAttribute("data-theme", t);
    window.BDVAI(PAGINA);
  }, { t: tema, PAGINA: pagina });
  await page.waitForTimeout(900);
  await page.screenshot({ path: "/tmp/" + file, fullPage: true });
  await page.close();
}
await browser.close();
await new Promise((r) => server.close(r));
console.log("fatto");
