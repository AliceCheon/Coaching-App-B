import test from "node:test"; import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { scaricaBundle, sha256Hex, hashBundleDi, urlConCacheBust, URL_MANIFEST } from "../mobile/aggiornamento.js";
const leggi = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

/* Caso Alice 22/12/2026: telefono b2.37, «Controlla ora» -> «byte diversi
 * per comune/checkin-telefono.js». Manifest letto dalla cache CDN ancora
 * b2.42 (checkin 27076 byte) mentre su Pages il file era già quello b2.43
 * di Sparki (27494 byte): deploy misto, non un conflitto che cancella
 * lavoro. Main e Pages a regime sono coerenti (manifest = file). */
test("304.1 manifest/versione si leggono con cache-bust", () => {
  assert.equal(urlConCacheBust(URL_MANIFEST, 123), URL_MANIFEST + "?cb=123");
  assert.equal(urlConCacheBust("https://x/y.js?v=b1", 9), "https://x/y.js?v=b1&cb=9");
  const src = leggi("mobile/aggiornamento.js");
  assert.match(src, /fetch\(urlConCacheBust\(URL_MANIFEST\)/);
  assert.match(src, /fetch\(urlConCacheBust\(URL_VERSIONE\)/);
  /* Errore visibile sul controllo manuale: mai «non succede niente». */
  assert.match(src, /Aggiornamento non arrivato: /);
});

async function manifestFinto() {
  const contenuti = {
    "index.html": "<html>intro</html>",
    "mobile/index.html": "<html>telefono</html>",
    "app-config-b.js": "build b2.43",
    "comune/checkin-telefono.js": "x".repeat(27494),
  };
  for (let i = 0; i < 8; i++) contenuti["comune/riempitivo-" + i + ".js"] = "// " + i;
  const file = [];
  for (const [path, testo] of Object.entries(contenuti)) {
    const bytes = new TextEncoder().encode(testo);
    file.push({ path, url: path === "index.html" ? "ota-intro.html" : path,
      sha256: await sha256Hex(bytes), bytes: bytes.length });
  }
  return { contenuti, manifest: { schema: 1, build: "b2.43-passo113-integratori-20261222",
    versionCodeNativoMinimo: 237, hashBundle: await hashBundleDi(file), file } };
}
const pluginFinto = () => ({ scritti: [],
  async inizia() {}, async scrivi(a) { this.scritti.push(a.path); },
  async completa() {}, async annulla() { this.annullato = true; } });

test("304.2 file misto al primo colpo, giusto al secondo con cb", async () => {
  const { contenuti, manifest } = await manifestFinto();
  const urls = [];
  const fetchFn = async (url) => {
    urls.push(url);
    const path = url.split("/Coaching-App-B/")[1].split("?")[0];
    const vero = path === "ota-intro.html" ? contenuti["index.html"] : contenuti[path];
    /* Primo giro senza cb: checkin ancora vecchio (27076), come il 22/12. */
    const testo = path === "comune/checkin-telefono.js" && !url.includes("&cb=")
      ? "x".repeat(27076) : vero;
    return { ok: true, arrayBuffer: async () => new TextEncoder().encode(testo).buffer };
  };
  const plugin = pluginFinto();
  const esito = await scaricaBundle({ manifest, fetchFn, plugin });
  assert.equal(esito.ok, true);
  assert.ok(urls.some((u) => u.includes("checkin-telefono.js?v=") && u.includes("&cb=")));
  assert.equal(plugin.scritti.length, 12);
});

test("304.3 se non torna nemmeno al secondo, errore con attesi/arrivati", async () => {
  const { contenuti, manifest } = await manifestFinto();
  const fetchFn = async (url) => {
    const path = url.split("/Coaching-App-B/")[1].split("?")[0];
    const vero = path === "ota-intro.html" ? contenuti["index.html"] : contenuti[path];
    const testo = path === "comune/checkin-telefono.js" ? "x".repeat(27076) : vero;
    return { ok: true, arrayBuffer: async () => new TextEncoder().encode(testo).buffer };
  };
  const plugin = pluginFinto();
  const esito = await scaricaBundle({ manifest, fetchFn, plugin });
  assert.equal(esito.ok, false);
  assert.match(esito.motivo, /byte diversi per comune\/checkin-telefono\.js \(attesi 27494, arrivati 27076\)/);
  assert.equal(plugin.annullato, true);
});
