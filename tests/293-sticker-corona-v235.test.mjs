import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { markupSticker, ESPRESSIONI_STICKER } from "../comune/diva-sticker.js";
import { markupFigura } from "../comune/diva-volto.js";

const leggi = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("293.1 sticker corona: tutte le espressioni dell'originale, corona e contorno", () => {
  assert.deepEqual([...ESPRESSIONI_STICKER], ["idle", "happy", "focus", "tired", "worried", "cele"]);
  for (const e of ESPRESSIONI_STICKER) {
    const svg = markupSticker(e);
    assert.match(svg, new RegExp('data-sticker-espressione="' + e + '"'));
    assert.match(svg, /#ffc93c/); // corona dorata
    assert.match(svg, /#17121f/); // visiera nera
  }
  assert.notEqual(markupSticker("happy"), markupSticker("tired"));
  assert.match(markupSticker("boh"), /data-sticker-espressione="idle"/);
});

test("293.2 originale intatta e sticker solo aggiunta nel popup PR (v2.36: via dalla card Cosa fare)", () => {
  assert.match(markupFigura("cele"), /<svg/); // diva-volto non toccata
  const vivo = leggi("mobile/workout-vivo.js");
  assert.match(vivo, /botSvg\("cele"\)/); // originale nel fumetto PR
  assert.match(vivo, /markupSticker\("cele"\)/); // sticker sigillo
  const dec = leggi("desktop/decisioni-feedback-pc.js");
  assert.doesNotMatch(dec, /data-decisione-sticker|markupSticker/);
  assert.doesNotMatch(leggi("desktop/index.html"), /data-decisione-sticker|ck-sticker/);
});
