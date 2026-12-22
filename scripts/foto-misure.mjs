/* Foto della tab «Misure & plicometria» nella forma della foto 04 (passo 105).
 *
 * Apre la pagina VERA del desktop con il finto Firestore della zona B, mette
 * nell'archivio della tab le rilevazioni (le stesse che scrive il ponte del
 * telefono: `circ` + `pl7`), nasconde il velo dell'accesso e la Diva, va sulla
 * tab e salva lo scatto.
 *
 * I numeri: le CIRCONFERENZE sono quelle vere del telefono (i documenti
 * `checkins` dal 13/03/2026 al 02/12/2026, letti dalla raccolta vera), le
 * PLICHE sono di prova perché nel backup non ce ne sono ancora. La pagina è
 * quella vera.
 *
 * Uso: node scripts/foto-misure.mjs <uscita.png> [larghezza] [--tema-chiaro] [--tutto] [--clic CODICE]
 *   node scripts/foto-misure.mjs /tmp/misure.png 1360
 *   con --tutto si fotografa la sezione intera; con --clic A si clicca la zona
 *   della sagoma di quel distretto prima dello scatto (passo 127: per far
 *   vedere la riga che si evidenzia), e si fotografa solo la tab.
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join, extname } from "node:path";
import { chromium } from "playwright";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const uscita = process.argv[2] || "/tmp/misure.png";
const larghezza = Number(process.argv[3]) || 1360;
const chiaro = process.argv.includes("--tema-chiaro");
const tutto = process.argv.includes("--tutto");
const clic = (() => {
  const i = process.argv.indexOf("--clic");
  return i > 0 && process.argv[i + 1] ? String(process.argv[i + 1]).trim() : "";
})();
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript",
  ".css": "text/css", ".json": "application/json", ".png": "image/png", ".woff2": "font/woff2",
  ".jpg": "image/jpeg", ".svg": "image/svg+xml"
};

/* Le rilevazioni: circonferenze vere del telefono, pliche di prova (tre prese
 * per sito, la mediana è il valore). */
const CIRCONFERENZE = [
  ["2026-03-13", { collo: 33, spalle: 43, torace: 87, braccioRil: 30, braccioCon: 32, avambraccio: 24, polso: 15, vita: 78, fianchi: 105, radiceDx: 62, caviglia: 22, polpacci: 37 }],
  ["2026-05-05", { collo: 34, spalle: 46, torace: 93, braccioRil: 31, braccioCon: 32, avambraccio: 24, polso: 15.5, vita: 80, fianchi: 105, radiceDx: 60, caviglia: 22, polpacci: 37 }],
  ["2026-06-12", { collo: 33, spalle: 46, torace: 87, braccioRil: 31, braccioCon: 32, avambraccio: 24, polso: 15, vita: 76, fianchi: 103, radiceDx: 55, caviglia: 22, polpacci: 36 }],
  ["2026-07-11", { collo: 35, spalle: 46, torace: 99, braccioRil: 31, braccioCon: 32, avambraccio: 25, polso: 16, vita: 75, fianchi: 103, radiceDx: 60, caviglia: 22, polpacci: 37 }],
  ["2026-10-27", { collo: 35, spalle: 47, torace: 90, braccioRil: 31, braccioCon: 32, avambraccio: 24, polso: 14, vita: 76, fianchi: 101, radiceDx: 61, caviglia: 23, polpacci: 38 }],
  ["2026-12-02", { collo: 35, spalle: 53, torace: 89, braccioRil: 31, braccioCon: 32.5, avambraccio: 24, polso: 14, vita: 76, fianchi: 104, radiceDx: 64, caviglia: 23, polpacci: 39 }]
];
const PLICHE = [
  ["2026-03-13", { petto: 12, ascella: 11, tricipite: 15, subscapolare: 14, addome: 20, soprailiaca: 13, coscia: 18 }],
  ["2026-05-05", { petto: 11, ascella: 10, tricipite: 14, subscapolare: 13, addome: 19, soprailiaca: 12, coscia: 17 }],
  ["2026-06-12", { petto: 10, ascella: 10, tricipite: 13, subscapolare: 12, addome: 18, soprailiaca: 12, coscia: 17 }],
  ["2026-07-11", { petto: 10, ascella: 9, tricipite: 12, subscapolare: 12, addome: 17, soprailiaca: 11, coscia: 16 }],
  ["2026-10-27", { petto: 9, ascella: 9, tricipite: 12, subscapolare: 11, addome: 16, soprailiaca: 11, coscia: 16 }],
  ["2026-12-02", { petto: 9, ascella: 8, tricipite: 11, subscapolare: 10, addome: 15, soprailiaca: 10, coscia: 15 }]
];

function archivio() {
  const perData = {};
  CIRCONFERENZE.forEach(([data, circ]) => { perData[data] = { data, fonte: "telefono", circ, pl7: {} }; });
  PLICHE.forEach(([data, pliche]) => {
    if (!perData[data]) perData[data] = { data, fonte: "telefono", circ: {}, pl7: {} };
    const s = perData[data];
    Object.keys(pliche).forEach((k) => {
      const v = pliche[k];
      s.pl7[k] = [v + 1, v, v - 1];
    });
  });
  const date = Object.keys(perData).sort();
  return {
    v: "bd.misure/1",
    config: { altezza: null, sesso: null, eta: null },
    sessioni: date.map((d) => perData[d]),
    sync: { quando: new Date().toISOString(), accettate: date.length, aggiornate: 0, scartate: 0, fonte: "telefono" }
  };
}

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

const page = await browser.newPage({ viewport: { width: larghezza, height: 1400 }, deviceScaleFactor: 2 });
page.on("pageerror", (e) => console.log("errore pagina:", String(e.message || e).slice(0, 300)));
page.on("console", (m) => { if (m.type() === "error") console.log("console:", m.text().slice(0, 200)); });
await page.route(/gstatic\.com/, (r) => r.abort());
await page.addInitScript({ path: join(radice, "tests", "finti", "zona-b-finta-tab.js") });
await page.addInitScript((dati) => {
  try { window.localStorage.setItem("bd.misure.v1", JSON.stringify(dati)); } catch (e) { /* niente */ }
  if (dati.__temaChiaro) { try { window.localStorage.setItem("bd-b.tema", "light"); } catch (e) { /* niente */ } }
}, Object.assign(archivio(), { __temaChiaro: chiaro }));
await page.clock.setFixedTime(new Date("2026-12-15T10:00:00+01:00"));
await page.goto(base + "/desktop/index.html", { waitUntil: "domcontentloaded", timeout: 30000 });
/* Passo 127 — da quando il blocco «registra / importa / storico» è via, il
 * ponte del telefono è l'unico che scrive nell'archivio: con il finto Firestore
 * della zona B porterebbe dentro i suoi due giorni di prova e coprirebbe le sei
 * rilevazioni vere di questo scatto. Qui il ponte si spegne (solo in questa
 * foto) e l'archivio resta quello scritto qui sopra: la pagina è quella vera,
 * i numeri sono quelli del telefono dal 13/03 al 02/12. */
await page.evaluate(() => {
  if (window.BDM && typeof window.BDM.daTelefono === "function") {
    window.BDM.daTelefono = () => ({ accettate: [], aggiornate: [], scartate: [], ponte: "spento per la foto" });
  }
});
await page.waitForTimeout(2600);
await page.evaluate((tema) => {
  const velo = document.getElementById("veloAccesso31");
  if (velo) velo.remove();
  ["bd-diva", "dv-fumetto", "dv-restore"].forEach((id) => {
    const e = document.getElementById(id);
    if (e) e.style.setProperty("display", "none", "important");
  });
  if (tema) document.body.setAttribute("data-theme", "light");
}, chiaro);
await page.evaluate(() => { if (window.BDVAI) window.BDVAI("misure"); });
await page.waitForTimeout(1400);
if (clic) {
  /* Il clic vero su una zona della sagoma (passo 127). */
  const zona = page.locator('#mv-vivo [data-sagome] .sg-m[data-cod="' + clic + '"]');
  await zona.click({ force: true });
  await page.waitForTimeout(400);
  const scelto = await page.evaluate(() => {
    const r = document.querySelector("#mv-vivo [data-distretto][data-scelta-riga]");
    return r ? r.getAttribute("data-distretto") : null;
  });
  console.log("riga scelta dal clic: " + scelto);
}

const conta = await page.evaluate(() => {
  const c = (sel) => document.querySelectorAll("#mv-vivo " + sel).length;
  return {
    rilevazioni: document.querySelector("#mv-vivo") ? document.querySelector("#mv-vivo").getAttribute("data-rilevazioni") : null,
    distretti: c("[data-distretto]"),
    pieghe: c("[data-piega]"),
    accesi: c("[data-sagome] .sg-m[src]"),
    tendenze: c("[data-tendenza]")
  };
});
console.log(JSON.stringify(conta));

const sel = tutto && !clic ? "#pag-misure" : "#mv-vivo";
const nodo = await page.$(sel);
if (!nodo) { console.log("sezione non trovata"); process.exit(2); }
await nodo.screenshot({ path: uscita });
console.log(uscita);
await browser.close();
server.close();
