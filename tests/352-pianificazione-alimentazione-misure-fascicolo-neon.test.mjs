/* tests/352 — passo 178 (31/12/2026)
 *
 * Blocco 4 del restyling «Fascicolo Neon»: Pianificazione (pz), Alimentazione (p7),
 * Misure (mv), Monitor peso (pw), Monitor annuale (ma), Integratori (in),
 * Archivio (ar), Impostazioni (st). Un blocco CSS solo, scoped su ciascuna tab,
 * stessi token --ovf-* del passo 175, zero colori scritti a mano.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const sorgente = readFileSync(join(radice, "desktop", "index.html"), "utf8");

const iCss = sorgente.indexOf("passo 178 · Pianificazione");
const css = sorgente.slice(iCss, sorgente.indexOf("</style>", iCss));
const IDS = [
  "#pag-pianificazione", "#pag-alimentazione", "#pag-misure", "#pag-monitor-peso",
  "#pag-monitor-annuale", "#pag-integratori", "#pag-archivio", "#pag-impostazioni",
];

test("352.1 il blocco c'è e ogni regola porta la sua tab", () => {
  assert.ok(iCss > 0, "manca il blocco CSS del passo 178");
  assert.ok(css.length > 2000, "il blocco del passo 178 è vuoto");
  for (const riga of css.split("\n")) {
    if (!/\.(pz|p7|mv|pw|ma|in|ar|st|pg)-/.test(riga)) continue;
    assert.ok(IDS.some((id) => riga.includes(id)), "regola senza tab: " + riga.slice(0, 90));
  }
});

test("352.2 le otto tab ci sono tutte, con token e giro del tema chiaro", () => {
  const sel = IDS.join(",");
  assert.ok(css.includes(sel + "{--ovf-vetro:"), "manca il gruppo dei token");
  assert.ok(css.includes('body[data-theme="light"] ' + IDS[0] + ","), "manca il giro del tema chiaro");
  assert.match(css, /--ovf-serif:Georgia/);
  for (const id of IDS) assert.ok(css.includes(id + " ."), "nessuna regola per " + id);
});

test("352.3 zero colori scritti a mano", () => {
  const hex = css.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  assert.deepEqual(hex, [], "colori a mano nel blocco: " + hex.join(", "));
});

test("352.4 il serif va sui titoli delle tab", () => {
  assert.match(css, /#pag-alimentazione \.p7-head h1\{font-family:var\(--ovf-serif\)/);
  assert.match(css, /#pag-monitor-annuale \.ma-testa h1\{font-family:var\(--ovf-serif\)/);
  assert.match(css, /#pag-integratori \.in-tit\{font-family:var\(--ovf-serif\)/);
  assert.match(css, /#pag-archivio \.ar-testa h2\{font-size:46px/);
  assert.match(css, /#pag-impostazioni \.pg-top h2,#pag-impostazioni \.pg-tit\{font-family:var\(--ovf-serif\)/);
});

test("352.5 il radar volume e i blocchi precedenti restano fuori", () => {
  assert.equal(css.includes("ck-radar"), false, "il blocco 4 non deve nominare il radar volume");
  assert.equal(css.includes("#pag-overview-atleta"), false, "il blocco 4 non tocca la Overview");
  assert.equal(css.includes("#pag-dashboard"), false, "il blocco 4 non tocca la Dashboard");
  assert.equal(css.includes("#pag-programma-1"), false, "il blocco 4 non tocca Programma");
});
