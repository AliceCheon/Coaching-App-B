/* tests/222-nota-esercizio.test.mjs — passo 84 (gruppo 5, quarta voce).
 *
 * La nota dell'esercizio si scrive dalla Live, resta nella sessione e si
 * rivede tornando su quell'esercizio — ed è la stessa che entra nella seduta
 * salvata. La nota della scheda resta separata e in sola lettura.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { htmlLive } from "../mobile/live-scheda.js";
import * as S from "../mobile/sessione.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const esito = { stato: "letto", scheda: "C", dati: { esercizi: [{ nome: "Panca piana", serie: "2", ripetizioni: "8", nota: "schiena ferma" }] } };

test("222.01 la Live ha il campo nota e la nota scritta", () => {
  const sess = { esercizi: [{ nome: "Panca piana", nota: "gomito caldo", righe: [{ kg: "80", rip: "8" }] }] };
  const html = htmlLive({ esito: esito, sessione: sess, indice: 1 });
  assert.match(html, /data-nota-apri/);
  assert.match(html, /data-nota-campo/);
  assert.match(html, /LA TUA NOTA/);
  assert.match(html, /gomito caldo/);
  assert.match(html, /NOTA DELLA SCHEDA/, "la nota della scheda resta distinta");
  assert.match(html, /schiena ferma/);
});

test("222.02 senza nota il campo è chiuso e dice «Aggiungi nota»", () => {
  const html = htmlLive({ esito: esito, sessione: { esercizi: [{ nome: "Panca piana", nota: "" }] }, indice: 1 });
  assert.match(html, /Aggiungi nota/);
  assert.match(html, /data-nota-campo hidden/);
  assert.doesNotMatch(html, /LA TUA NOTA/);
});

test("222.03 la nota resta nella sessione: torni e la ritrovi", () => {
  S.azzera();
  S.imposta(esito);
  S.nota(1, "spalla destra da tenere bassa");
  assert.equal(S.notaDi(1), "spalla destra da tenere bassa");
  const dopo = htmlLive({ esito: esito, sessione: S.snapshot(), indice: 1 });
  assert.match(dopo, /spalla destra da tenere bassa/, "tornando sull'esercizio la nota c'è");
});

test("222.04 cambiare esercizio non porta la nota di uno sull'altro", () => {
  S.azzera();
  S.imposta({ stato: "letto", dati: { esercizi: [{ nome: "Panca", serie: "2", ripetizioni: "8" }, { nome: "Squat", serie: "2", ripetizioni: "5" }] } });
  S.nota(1, "nota della panca");
  assert.equal(S.notaDi(2), "", "l'altro esercizio non eredita la nota");
});

test("222.05 lo snapshot porta anche RPE e RIR delle serie", () => {
  S.azzera();
  S.imposta(esito);
  S.scrivi(1, 1, "rpe", "9");
  S.scrivi(1, 1, "rir", "1");
  const r = S.snapshot().esercizi[0].righe[0];
  assert.equal(r.rpe, "9");
  assert.equal(r.rir, "1");
});

test("222.06 la Live salva la nota con la sessione, non solo nello schermo", () => {
  const src = readFileSync(join(radice, "mobile", "live-scheda.js"), "utf8");
  assert.match(src, /S\.nota\(n, campoNota\.value\)/);
});
