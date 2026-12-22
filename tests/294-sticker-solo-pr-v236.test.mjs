import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const leggi = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("294.1 v2.36: sticker fuori da Cosa fare, resta solo popup PR, originale resta", () => {
  assert.doesNotMatch(leggi("desktop/index.html"), /data-decisione-sticker|ck-sticker/);
  assert.doesNotMatch(leggi("desktop/decisioni-feedback-pc.js"), /markupSticker|diva-sticker/);
  const vivo = leggi("mobile/workout-vivo.js");
  assert.match(vivo, /markupSticker\("cele"\)/);
  assert.match(vivo, /botSvg\("cele"\)/);
  assert.match(leggi("app-config-b.js"), /b2\.41-workout-nota-storico-20261222/);
});
