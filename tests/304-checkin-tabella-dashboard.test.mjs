/* tests/304 — passo 114, poi audit Salute 28/12/2026 (scelta Alice 4B).
 *
 * La tabella «Questionari di check-in» in Dashboard era un doppione del
 * Registro recupero di Salute e recupero: contenitore già tolto nel
 * restyling Dashboard, ora via anche chiamata, import, CSS e modulo
 * (comune/checkin-tabella.js eliminato). Resta UNA tabella dei check-in,
 * completa, in Salute. Al bump va rigenerato ota-manifest.json.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const pc = readFileSync(join(radice, "desktop", "checkin-telefono-pc.js"), "utf8");

test("304.1 la tabella doppione in Dashboard non c'è più, in nessuna forma", () => {
  assert.ok(!pagina.includes("data-qk-checkin"), "contenitore tabella Dashboard tornato");
  assert.ok(!pagina.includes("qk-tab"), "CSS della tabella morta tornato");
  assert.ok(!pc.includes("renderTabellaCheckin"), "chiamata alla tabella morta tornata");
  assert.ok(!pc.includes("checkin-tabella"), "import della tabella morta tornato");
  assert.equal(existsSync(join(radice, "comune", "checkin-tabella.js")), false,
    "il modulo morto è tornato: se serve, va ridiscusso con Alice (4B)");
});

test("304.2 l'unica tabella dei check-in è il Registro recupero in Salute", () => {
  const iS = pagina.indexOf('id="pag-salute-recupero"');
  const jS = pagina.indexOf('id="pag-misure"');
  const salute = pagina.slice(iS, jS);
  assert.ok(salute.includes("Registro recupero"));
  assert.ok(salute.includes("data-sr-reg-righe"));
  for (const colonna of ["Energia (1-5)", "Sonno (voto)", "Sonno (h)", "Stress (1-5)",
    "DOMS (1-5)", "Fame (1-5)", "Mobilità (1-5)", "Nota"]) {
    assert.ok(salute.includes(colonna), "manca la colonna " + colonna);
  }
  assert.ok(!salute.includes("Dolori articolari"), "il DOMS si chiama DOMS");
});
