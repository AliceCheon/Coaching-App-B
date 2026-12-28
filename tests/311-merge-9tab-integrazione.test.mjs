/* tests/311 — integrazione del 22/12/2026: su main entrano le 9 tab del PC.
 *
 * Regola di merge: la tab Integratori è quella di Sparki (passo 114,
 * b2.44, "identica alla foto 08"), le altre otto sono del ramo
 * genny/mockup-9-tab; APK/OTA restano quelli di main (v2.45).
 */
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const leggi = (p) => readFileSync(join(radice, p), "utf8");

test("311.1 Integratori resta quello di Sparki (passo 114, foto 08)", () => {
  const pag = leggi("desktop/index.html");
  const vi = leggi("comune/vista-integratori.js");
  assert.match(pag, /\.in-icona\{width:44px/, "manca la CSS dell'icona di Sparki");
  assert.match(vi, /"in-icona"/);
  assert.match(vi, /"in-quando"/);
  assert.doesNotMatch(pag, /passo 121 · Integratori/, "non deve restare la mia CSS del passo 121");
  assert.doesNotMatch(pag, /\.in-prod-t\{/, "classi del mio passo 121 rimaste in pagina");
  assert.equal(existsSync(join(radice, "tests", "309-integratori-titolo-nota.test.mjs")), false,
    "la prova del mio Integratori non serve più: la tab è quella di Sparki");
});

test("311.2 le altre otto tab sono quelle del mio ramo", () => {
  const pag = leggi("desktop/index.html");
  const ck = leggi("desktop/checkin-telefono-pc.js");
  assert.doesNotMatch(ck, /checkin-tabella/, "tabella Dashboard morta eliminata (scelta Alice 4B, 28/12)");
  assert.match(ck, /import \{ pittaSchedaAnagrafica, aggiornaProfiloCalcoli \} from "\.\.\/comune\/vista-dati-cliente\.js"/); /* 23/12: profilo unico per i calcoli */
  assert.match(ck, /import \{ pittaSaluteRecupero \} from "\.\.\/comune\/vista-salute-recupero\.js"/);
  assert.match(leggi("desktop/app-v31.js"), /import \{ collegaMonitorAnnuale \} from "\.\.\/comune\/vista-monitor-annuale\.js"/);
  assert.match(pag, /data-dc-scheda/);
  assert.match(pag, /Scheda anagrafica atleta/); /* 23/12: il tasto di ritorno è uscito, la scheda resta */
  assert.match(pag, /data-sr-salute/);
  assert.match(pag, /Registro recupero/);
  assert.match(pag, /data-ma-monitor/);
  assert.match(pag, /passo 118 · Reset \/ Bulk \/ Cut/);
  assert.match(pag, /passo 122 · Overview atleta/);
});

test("311.3 plicometria a 4 pieghe e APK/OTA di main (v2.45)", () => {
  const mr = leggi("comune/misure-rilevazioni.js");
  const blocco = mr.match(/export const PLICHE_FOTO = \[([\s\S]*?)\];/);
  assert.ok(blocco, "manca PLICHE_FOTO");
  assert.equal((blocco[1].match(/chiave:/g) || []).length, 4);
  const v = JSON.parse(leggi("versione-android.json"));
  assert.equal(v.versionCode, 245);
  assert.equal(v.versionCodeNativoRichiesto, 245);
  assert.match(v.apkUrl, /v2\.45/);
  assert.equal(v.build, JSON.parse(JSON.stringify(leggi("app-config-b.js").match(/build: "([^"]+)"/)[1])));
});
