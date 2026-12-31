/* tests/351 — passo 177 (31/12/2026)
 *
 * Blocco 3 del restyling «Fascicolo Neon»: Programma (p8/pg), Scheletri (sk),
 * Specializzazione (sp), Progressioni (pv) e Curva di forza (cv). Un blocco
 * CSS solo, scoped su ciascuna delle cinque tab, stessi token --ovf-* del
 * passo 175, zero colori scritti a mano, serif Georgia sui titoli.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const sorgente = readFileSync(join(radice, "desktop", "index.html"), "utf8");

const iCss = sorgente.indexOf("passo 177 · Programmi, Scheletri");
const css = sorgente.slice(iCss, sorgente.indexOf("</style>", iCss));
const IDS = ["#pag-programma-1", "#pag-scheletri", "#pag-specializzazione", "#pag-progressioni", "#pag-curve-forza"];

test("351.1 il blocco c'è e ogni regola porta la sua tab", () => {
  assert.ok(iCss > 0, "manca il blocco CSS del passo 177");
  assert.ok(css.length > 800, "il blocco del passo 177 è vuoto");
  for (const riga of css.split("\n")) {
    if (!/\.(pg|p8|sk|sp|pv|cv)-/.test(riga)) continue;
    assert.ok(IDS.some((id) => riga.includes(id)), "regola senza tab: " + riga.slice(0, 90));
  }
});

test("351.2 gli stessi token del passo 175, anche nel tema chiaro", () => {
  const sel = IDS.join(",");
  assert.ok(css.includes(sel + "{--ovf-vetro:"), "manca il gruppo dei token");
  assert.ok(css.includes("body[data-theme=\"light\"] " + IDS[0] + ","), "manca il giro del tema chiaro");
  assert.match(css, /--ovf-serif:Georgia/);
  assert.match(sorgente, /passo 175 · Overview atleta/);
});

test("351.3 zero colori scritti a mano", () => {
  const hex = css.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  assert.deepEqual(hex, [], "colori a mano nel blocco: " + hex.join(", "));
});

test("351.4 il serif va sui titoli delle cinque tab", () => {
  assert.match(css, /#pag-programma-1 \.pg-tit\{font-family:var\(--ovf-serif\)/);
  assert.match(css, /#pag-scheletri \.sk-testa h2\{font-size:46px/);
  assert.match(css, /#pag-progressioni \.pv-testa h2\{font-family:var\(--ovf-serif\)/);
  assert.match(css, /#pag-curve-forza h2[^{]*\{font-family:var\(--ovf-serif\)/);
});

test("351.5 la tab Pianificazione non è toccata da questo blocco", () => {
  assert.equal(css.includes("#pag-pianificazione"), false, "il blocco 3 non deve toccare Pianificazione");
});
