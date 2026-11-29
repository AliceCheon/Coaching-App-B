/* Guardia 189 (29 novembre 2026) — «il tasto elimina continua a non esserci».
 *
 * Il tasto c'era nel DOM ma, nel tema chiaro, i pulsanti pericolosi prendevano
 * il rosa chiaro del tema (#FFC9E4 / --pink-soft) su una carta bianca: si
 * leggevano come se non ci fossero. Qui si tiene fermo che, in chiaro,
 * «Elimina» abbia inchiostro scuro su fondo chiaro e che nella carta custom i
 * tre tasti ci stiano davvero (la nota va a capo, non li spinge fuori).
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");

function luminanza(hex) {
  const h = hex.replace("#", "");
  const canali = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
  return 0.2126 * canali[0] + 0.7152 * canali[1] + 0.0722 * canali[2];
}
function contrasto(a, b) {
  const la = luminanza(a);
  const lb = luminanza(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

test("189.1 in chiaro «Elimina» è leggibile su fondo chiaro", () => {
  const regole = [...pagina.matchAll(/body\[data-theme="light"\][^{]*\.(prog-btn|prog-act)\.danger\s*\{\s*color:(#[0-9a-fA-F]{6})[^}]*\}/g)];
  assert.ok(regole.length >= 2, "mancano le regole del chiaro per i tasti pericolosi delle progressioni");
  regole.forEach((m) => {
    const inchiostro = m[2];
    assert.ok(contrasto(inchiostro, "#fdEEf5".toLowerCase()) >= 4.5,
      "«Elimina» in chiaro troppo debole: " + inchiostro + " su #FDEEF5");
  });
});

test("189.2 i tasti pericolosi non usano più il rosa chiaro del tema", () => {
  const sezione = pagina.slice(pagina.indexOf('TEMA CHIARO'), pagina.indexOf('TEMA SCURO') > 0 ? pagina.indexOf('TEMA SCURO') : pagina.length);
  assert.equal(/\.(prog-btn|prog-act)\.danger\s*\{[^}]*#FFC9E4/i.test(sezione), false,
    "resta un «Elimina» col rosa chiaro del tema dentro il chiaro");
});

test("189.3 la nota della carta va a capo e non spinge fuori i tasti", () => {
  assert.match(pagina, /#pag-progressioni \.pr-card \.pr-cfoot\{[^}]*flex-wrap:wrap/,
    "la riga dei tasti deve poter andare a capo");
  assert.match(pagina, /#pag-progressioni \.pr-card \.pr-cmeta\{[^}]*flex:1 0 100%/,
    "la nota deve stare su una riga sua");
});
