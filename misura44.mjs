import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { extname, join } from "node:path";
const radice = "/tmp/bdrepo";
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2" };
const server = createServer(async (req, res) => {
  try { const u = new URL(req.url, "http://x"); let p = decodeURIComponent(u.pathname); if (p.endsWith("/")) p += "index.html";
    res.writeHead(200, { "content-type": MIME[extname(p)] || "application/octet-stream" }); res.end(await readFile(join(radice, p)));
  } catch { res.writeHead(404); res.end("no"); }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1905, height: 813 } });
await page.addInitScript({ path: join(radice, "tests", "finti", "zona-b-finta-4schede.js") });
await page.route(/gstatic\.com/, (r) => r.abort());
await page.goto("http://127.0.0.1:" + server.address().port + "/desktop/index.html", { waitUntil: "domcontentloaded" });
await page.waitForSelector("#pag-programma-1", { state: "attached", timeout: 20000 });
await page.evaluate(() => window.BDVAI("programma-1"));
await page.waitForTimeout(1200);
await page.evaluate(() => window.BDVAI("riepilogo-volume"));
await page.waitForTimeout(600);
const m = await page.evaluate(() => {
  const sc = document.scrollingElement;
  const sez = document.getElementById("pag-riepilogo-volume");
  const box = document.getElementById("rv-vivo");
  const wrap = box.firstElementChild;
  const r = (e) => { const b = e.getBoundingClientRect(); return { x: Math.round(b.x), w: Math.round(b.width) }; };
  return { scrollW: sc.scrollWidth, clientW: sc.clientWidth, sez: r(sez), cb: r(box), wrap: wrap ? r(wrap) : null,
    laterale: (document.querySelector(".rail,.lateral,.menu") || {}).className || "(nessuno)" };
});
console.log(JSON.stringify(m));
await browser.close();
await new Promise((r) => server.close(r));
