/* tests/219-copia-serie.test.mjs — passo 81 (gruppo 5, prima voce).
 *
 * «Copia serie»: accanto a ogni serie c'è un tasto che porta kg e ripetizioni
 * nella serie successiva. L'ultima non ce l'ha (non ha una successiva), e una
 * serie vuota non copia niente: meglio niente che uno zero inventato.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { rigaSerieHtml, bloccoSerie, copiaSerie } from "../mobile/live-scheda.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");

test("219.01 ogni serie ha il tasto copia tranne l'ultima", () => {
  const blocchi = bloccoSerie({
    righe: [
      { kg: "80", rip: "8" },
      { kg: "", rip: "" },
      { kg: "", rip: "" }
    ]
  });
  assert.equal((blocchi.match(/data-copia="\d+"/g) || []).length, 2, "tre serie, due tasti");
  assert.ok(blocchi.indexOf('data-copia="1"') < blocchi.indexOf('data-copia="2"'), "l'ordine è quello delle serie");
});

test("219.02 il tasto dice cosa fa anche senza vederlo", () => {
  const html = rigaSerieHtml(1, { kg: "", rip: "" }, false);
  assert.match(html, /aria-label="Copia la serie 1 nella successiva"/);
  assert.match(html, /type="button"/, "non deve inviare niente da solo");
});

test("219.03 copiaSerie porta i valori nella serie dopo", () => {
  const c = copiaSerie([{ kg: "82,5", rip: "6" }, { kg: "", rip: "" }], 1, 2);
  assert.deepEqual(c, { verso: 2, kg: "82,5", rip: "6" });
});

test("219.04 l'ultima serie non copia e una serie vuota non scrive niente", () => {
  assert.equal(copiaSerie([{ kg: "80", rip: "8" }, { kg: "", rip: "" }], 2, 2), null, "ultima");
  assert.equal(copiaSerie([{ kg: "", rip: "" }, { kg: "", rip: "" }], 1, 2), null, "vuota");
  assert.equal(copiaSerie([], 1, 0), null, "nessuna serie");
});

test("219.05 il tasto copia chiama scrivi per la riga dopo, non per l'ultima", () => {
  const src = readFileSync(join(radice, "mobile", "live-scheda.js"), "utf8");
  assert.match(src, /S\.scrivi\(indiceBlocco, c\.verso, "kg", c\.kg\)/);
  assert.match(src, /S\.scrivi\(indiceBlocco, c\.verso, "rip", c\.rip\)/);
  assert.match(src, /querySelectorAll\("\[data-copia\]"\)/);
});

test("219.06 il gesto indietro ha una presa nella pagina", async () => {
  const src = readFileSync(join(radice, "mobile", "telefono.js"), "utf8");
  assert.match(src, /window\.BD_INDIETRO = function/);
  assert.match(src, /if \(vista && vista !== "casa"\)/);
});
