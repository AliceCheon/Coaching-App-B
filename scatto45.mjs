import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { extname, join } from "node:path";
const radice = "/tmp/bdrepo";
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2" };
const server = createServer(async (req, res) => {
  try { const u = new URL(req.url, "http://x"); let p = decodeURIComponent(u.pathname); if (p.endsWith("/")) p += "index.html";
    res.writeHead(200, { "content-type": MIME[extname(p)] || "application/octet-stream" }); res.end(await readFile(join(radice, p)));
  } catch { res.writeHead(404); res.end("no"); }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1905, height: 900 } });
await page.addInitScript({ path: join(radice, "tests", "finti", "zona-b-finta-curve.js") });
await page.route(/gstatic\.com/, (r) => r.abort());
await page.goto("http://127.0.0.1:" + server.address().port + "/desktop/index.html", { waitUntil: "domcontentloaded" });
await page.waitForSelector("#pag-programma-1", { state: "attached", timeout: 20000 });
await page.evaluate(() => window.BDVAI("programma-1"));
await page.waitForTimeout(1200);
await page.mouse.move(1500, 700);
await page.evaluate(() => window.BDVAI("curve-forza"));
await page.waitForTimeout(500);
console.log(await page.evaluate(() => String((document.getElementById("cv-real") || {}).textContent || "").slice(0, 220)));
await page.screenshot({ path: "/tmp/curve-forza.png", fullPage: true });
await browser.close();
await new Promise((r) => server.close(r));
