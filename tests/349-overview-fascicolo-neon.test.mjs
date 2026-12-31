/* tests/349 — passo 175 (31/12/2026)
 *
 * Audit della Overview atleta in stile «Fascicolo Neon» (proposta D scelta da
 * Alice il 31/12): il restyling tocca SOLO la tab #pag-overview-atleta, le
 * regole nuove sono scoped dentro di lei, via il calcolo del BMR in 4 passi
 * (niente #ov-bmr appeso al codice), il serif è Georgia di sistema e il radar
 * volume della Dashboard resta com'era.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const sorgente = readFileSync(join(radice, "desktop", "index.html"), "utf8");

const iOv = sorgente.indexOf('<section class="voce-pag" id="pag-overview-atleta">');
const jOv = sorgente.indexOf('<section class="voce-pag" id="pag-pianificazione">');
const sezione = sorgente.slice(iOv, jOv);
const iCss = sorgente.indexOf("passo 175 · Overview atleta");
const css = sorgente.slice(iCss, sorgente.indexOf("passo 119 · Monitor annuale", iCss));

test("349.1 il restyling sta in un blocco solo, scoped su #pag-overview-atleta", () => {
  assert.ok(iCss > 0, "manca il blocco CSS del passo 175");
  assert.ok(iCss > iOv, "il blocco CSS deve stare negli stili, non nella pagina");
  /* nessuna regola nuova di classe condivisa (.p7-, .ov-att, .lb-) scritta senza lo scope */
  for (const riga of css.split("\n")) {
    if (!/\.p7-|\.ov-att|\.lb-/.test(riga)) continue;
    assert.match(riga, /#pag-overview-atleta/, "regola non scoped: " + riga.slice(0, 90));
  }
  assert.match(css, /body\[data-theme="light"\] #pag-overview-atleta/, "manca il giro del tema chiaro");
});

test("349.2 zero colori scritti a mano: solo token e rgba", () => {
  const hex = (tailwind) => tailwind.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  assert.deepEqual(hex(css), [], "colori a mano nel CSS: " + hex(css).join(", "));
  assert.deepEqual(hex(sezione), [], "colori a mano nella tab: " + hex(sezione).join(", "));
  assert.match(css, /--ovf-serif:Georgia/);
  assert.match(css, /linear-gradient\(95deg,var\(--pink\),var\(--lav\)\)/);
});

test("349.3 il calcolo del BMR in 4 passi è sparito da pagina e da codice", () => {
  assert.equal(sezione.includes("ov-bmr"), false, "la sezione nomina ancora il blocco del BMR");
  assert.equal(sorgente.includes("ov-bmr"), false, "il codice è ancora appeso a #ov-bmr");
  assert.equal(sorgente.includes("pittaBmrOverview"), false, "la funzione del vecchio blocco è rimasta");
  assert.equal(sezione.includes("Mifflin St Jeor"), false);
});

test("349.4 tutte le prese del codice sono ancora in pagina", () => {
  const prese = ["ov-spesa", "ov-sp-peso", "ov-sp-bmr", "ov-sp-tdee", "ov-sp-target", "ov-sp-fase",
    "ov-sp-bmr-n", "ov-sp-tdee-n", "ov-sp-nota", "ov-sint", "ov-d1", "ov-c1", "ov-n1", "ov-p1",
    "ov-d2", "ov-c2", "ov-n2", "ov-p2", "ov-tdee-righe", "ov-kpi", "ov-bars", "ov-barsn",
    "ov-pesot", "ov-spark", "ov-leg", "ov-sed", "lb-wrap", "lb-lista", "lb-fonte", "lb-fprog",
    "lb-fmese", "lb-fese", "lb-fmostra", "lb-ffonte", "lb-conteggio", "lb-nota-b", "lb-importa",
    "lb-dimentica", "lb-file"];
  const mancanti = prese.filter((id) => !sezione.includes('id="' + id + '"'));
  assert.deepEqual(mancanti, [], "mancano in pagina: " + mancanti.join(", "));
});

test("349.5 il resto dell'app è rimasto com'era (radar volume in testa)", () => {
  assert.match(sorgente, /id="pag-dashboard"/);
  assert.ok(sorgente.includes("ck-radar"), "il radar volume della Dashboard è sparito");
  assert.ok(sorgente.includes("ck-area"), "le aree del radar sono sparite");
  assert.ok(sorgente.includes("ck-etichette"), "le etichette del radar sono sparite");
  /* una sola formula del BMR in tutta la pagina: quella di Reset / Bulk / Cut */
  const mifflin = sorgente.match(/10\*w \+ 6\.25\*H - 5\*ETA/g) || [];
  assert.equal(mifflin.length, 1, "la formula del BMR compare " + mifflin.length + " volte");
});
