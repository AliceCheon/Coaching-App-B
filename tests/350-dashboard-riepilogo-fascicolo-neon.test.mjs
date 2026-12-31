/* tests/350 — passo 176 (31/12/2026)
 *
 * Dashboard e Riepilogo volume in stile «Fascicolo Neon» (blocco 2 del
 * restyling, dopo la Overview del passo 175): un blocco CSS solo, scoped su
 * #pag-dashboard e #pag-riepilogo-volume, stessi token --ovf-* del passo 175,
 * zero colori scritti a mano, serif Georgia sui titoli. Il radar volume non
 * si tocca: nessuna regola del blocco lo nomina.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const sorgente = readFileSync(join(radice, "desktop", "index.html"), "utf8");

const iCss = sorgente.indexOf("passo 176 · Dashboard e Riepilogo volume");
const css = sorgente.slice(iCss, sorgente.indexOf("</style>", iCss));

test("350.1 il blocco c'è e ogni regola è scoped sulla sua tab", () => {
  assert.ok(iCss > 0, "manca il blocco CSS del passo 176");
  assert.ok(css.length > 1000, "il blocco del passo 176 è vuoto");
  for (const riga of css.split("\n")) {
    if (riga.includes(".ck-")) assert.match(riga, /#pag-dashboard/, "regola ck non scoped: " + riga.slice(0, 90));
    if (riga.includes(".rv-")) assert.match(riga, /#pag-riepilogo-volume/, "regola rv non scoped: " + riga.slice(0, 90));
  }
});

test("350.2 stessi token del passo 175, anche nel tema chiaro", () => {
  assert.match(css, /#pag-dashboard,#pag-riepilogo-volume\{--ovf-vetro:/);
  assert.match(css, /body\[data-theme="light"\] #pag-dashboard,body\[data-theme="light"\] #pag-riepilogo-volume\{/);
  assert.match(css, /--ovf-serif:Georgia/);
  assert.match(sorgente, /passo 175 · Overview atleta/, "i token del passo 175 devono restare dov'erano");
});

test("350.3 zero colori scritti a mano", () => {
  const hex = css.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  assert.deepEqual(hex, [], "colori a mano nel blocco: " + hex.join(", "));
});

test("350.4 il radar volume resta fuori dal restyling", () => {
  for (const nome of ["ck-radar", "ck-area", "ck-etichette", "ck-rete", "ck-assi"]) {
    assert.equal(css.includes(nome), false, "il blocco nomina " + nome);
  }
  /* il radar è ancora in pagina, con le sue classi */
  assert.ok(sorgente.includes('class="ck-radar"'));
  assert.ok(sorgente.includes("ck-area"));
  assert.ok(sorgente.includes("ck-etichette"));
});

test("350.5 il serif va sui titoli, non sui corpi delle tabelle", () => {
  assert.match(css, /#pag-dashboard \.ck-testa h2\{font-family:var\(--ovf-serif\)/);
  assert.match(css, /#pag-dashboard \.ck-sez\{[^}]*font-family:var\(--ovf-serif\)/, "le sezioni della Dashboard prendono il serif");
  assert.match(css, /#pag-riepilogo-volume \.rv-testa h2\{font-family:var\(--ovf-serif\)/);
  /* le sezioni della Dashboard sono numerate da un contatore: 01, 02, 03… */
  assert.match(css, /#pag-dashboard \.ck\{counter-reset:cksez\}/);
  assert.match(css, /#pag-dashboard \.ck-sez::before\{[^}]*content:counter\(cksez,decimal-leading-zero\)/);
});
