/* Guardia 190 (29 novembre 2026) — la scheda A nella PAGINA VERA.
 *
 * Alice, 29/11: «se faccio una modifica qualunque dentro la scheda (per esempio
 * aggiungere una progressione) mi apporta la modifica ma il sito mi porta la
 * pagina in alto e nella scheda A... Vale per tutte le schede tranne la A, dove
 * le modifiche non avvengono».
 *
 * Il difetto vero: nella sua zona B la scheda A sta in DUE documenti, e uno è
 * una copia vecchia con la versione più alta. La scrittura cercava il programma
 * con l'id del DOCUMENTO mentre le schede portano quello del META: il confronto
 * non trovava mai nessuno, si ripiegava sulla versione più alta e si scriveva
 * sulla copia vecchia. La pagina diceva «applicata» e la tabella non cambiava.
 *
 * Qui si preme il tasto vero sulla pagina vera, con la scheda A doppia.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, extname, join } from "node:path";
import { chromium } from "playwright";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript",
  ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2", ".svg": "image/svg+xml" };

test("190.1 con la scheda A doppia la modifica si vede nella tabella e resta sulla scheda", async () => {
  const server = createServer(async (req, res) => {
    try {
      const u = new URL(req.url, "http://x");
      let p = decodeURIComponent(u.pathname);
      if (p.endsWith("/")) p += "index.html";
      res.writeHead(200, { "content-type": MIME[extname(p)] || "application/octet-stream" });
      res.end(await readFile(join(radice, p)));
    } catch (e) { res.writeHead(404); res.end("no"); }
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  let browser = null;
  let ultimo = null;
  for (const canale of ["chrome", "msedge", null]) {
    try { browser = await chromium.launch(canale ? { channel: canale } : {}); break; } catch (e) { ultimo = e; }
  }
  assert.ok(browser, "nessun browser per Playwright: " + (ultimo && ultimo.message));

  const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
  const errori = [];
  page.on("pageerror", (e) => errori.push(String((e && e.message) || e)));
  await page.addInitScript({ path: join(radice, "tests", "finti", "zona-b-finta-doppia.js") });
  await page.route(/gstatic\.com/, (r) => r.abort());

  const rigaVisibile = () => page.evaluate(() => {
    const pane = [...document.querySelectorAll("#programma-attivo .pr-pannello")].find((p) => p.classList.contains("on"));
    const tr = pane ? pane.querySelector(".p8-r") : null;
    return tr ? [...tr.querySelectorAll("td.c-ser span")].slice(0, 3).map((x) => (x.textContent || "").trim()) : [];
  });
  const schedaAccesa = () => page.evaluate(() => {
    const on = document.querySelector("#programma-attivo .pr-ntab.on");
    return on ? on.textContent.trim() : "";
  });

  try {
    await page.goto("http://127.0.0.1:" + server.address().port + "/desktop/index.html",
      { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForSelector("#pag-programma-1", { state: "attached", timeout: 20000 });
    await page.evaluate(() => window.BDVAI("programma-1"));
    await page.waitForTimeout(1500);

    assert.deepEqual(await rigaVisibile(), ["4", "4", "4"], "la scheda A non parte da 4 serie");

    /* «Applica progressione» sulla prima riga della scheda A. */
    await page.evaluate(() => {
      const pane = [...document.querySelectorAll("#programma-attivo .pr-pannello")].find((p) => p.classList.contains("on"));
      pane.querySelector(".p8-r").querySelector('button[data-b-progressione="true"]').__bdApriProgressioni();
    });
    await page.waitForTimeout(400);
    const scelto = await page.evaluate(() => {
      const p = [...document.querySelectorAll(".prog-panel.prog-ricco")].pop();
      const b = p && [...p.querySelectorAll(".prog-item")].find((x) => /Mia 5x5/.test(x.textContent || ""));
      if (b) { b.click(); return true; }
      return false;
    });
    assert.equal(scelto, true, "la progressione custom non è nell'elenco");

    const cambiata = await page.waitForFunction(() => {
      const pane = [...document.querySelectorAll("#programma-attivo .pr-pannello")].find((p) => p.classList.contains("on"));
      const tr = pane && pane.querySelector(".p8-r");
      const s = tr ? [...tr.querySelectorAll("td.c-ser span")].slice(0, 3).map((x) => (x.textContent || "").trim()) : [];
      return s.join(",") === "5,5,5";
    }, null, { timeout: 15000 }).then(() => true).catch(() => false);
    assert.ok(cambiata, "la tabella non mostra la modifica: " + (await rigaVisibile()).join(","));

    /* Il documento scelto è quello del programma aperto, non la copia vecchia:
     * la pagina lo dice lei stessa nella riga di stato. */
    const stato = String(await page.evaluate(() => (document.querySelector("[data-tono]") || {}).textContent || ""));
    assert.match(stato, /ho scritto su program-v2-sheet-prg-intensita__sh-A/,
      "la scrittura non è andata alla scheda del programma: " + stato.slice(0, 200));
    assert.equal(/prg-vecchio/.test(stato), false, "ha scritto sulla copia vecchia: " + stato.slice(0, 200));

    /* E la pagina resta sulla scheda su cui stava lavorando. */
    assert.equal(await schedaAccesa(), "Scheda A6", "dopo la modifica la pagina è tornata indietro di scheda");
    assert.deepEqual(errori, [], "errori di pagina: " + errori.join(" | ").slice(0, 200));
  } finally {
    await page.close();
    await browser.close();
    await new Promise((r) => server.close(r));
  }
});
