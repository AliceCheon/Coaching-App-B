import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decisioneSettimana, storicoDecisioni, vociFeedback, rpeSeduta } from "../desktop/decisioni-feedback-pc.js";

const sedute = [
  { d: "18/12/2026", sc: "D", feedback: { rpe: 8, energia: 4, pump: 4 }, notaSeduta: "buona", ex: [] },
  { d: "17/12/2026", sc: "C", jr: { r: 9, e: 3 }, ex: [] },
  { d: "15/12/2026", sc: "B", ex: [{ n: "Panca", cs: [[60, 8, 7, 2], [60, 8, 8, 1]] }] },
  { d: "08/12/2026", sc: "A", feedback: { rpe: 9.5 }, ex: [] }
];

test("v2.32 feedback vero: telefono, journal e serie", () => {
  const voci = vociFeedback(sedute);
  assert.equal(voci.length, 4);
  assert.equal(voci[0].rpe, 8);
  assert.equal(voci[2].rpe, 7.5);
  assert.equal(rpeSeduta(sedute[1]).fonte, "journal");
});

test("v2.32 decisione onesta dai segnali", () => {
  const bassa = decisioneSettimana(sedute, [{ dato: { data: "2026-12-19", energia: 2, stress: 4, doms: 3 } }], "2026-12-19");
  assert.equal(bassa.titolo, "Oggi più leggera");
  assert.equal(bassa.confidenza, "alta");
  const vuota = decisioneSettimana([], [], "2026-12-19");
  assert.equal(vuota.titolo, "Mi mancano i tuoi segnali");
  const avanti = decisioneSettimana(sedute, [{ dato: { data: "2026-12-19", energia: 5, stress: 1, doms: 1 } }], "2026-12-19");
  assert.equal(avanti.titolo, "Continua così");
});

test("v2.32 storico ricostruito per settimana", () => {
  const st = storicoDecisioni(sedute);
  assert.equal(st.length, 2);
  assert.equal(st[0].sedute, 3);
  assert.ok(st[0].rpeMedio > 8);
});

test("v2.32 card agganciate e build", () => {
  const html = readFileSync(new URL("../desktop/index.html", import.meta.url), "utf8");
  assert.match(html, /data-decisione-titolo/);
  assert.match(html, /data-storico-decisioni/);
  assert.match(html, /decisioni-feedback-pc\.js\?v=b2\.35-sticker-corona-20261220/);
  const cfg = readFileSync(new URL("../app-config-b.js", import.meta.url), "utf8");
  assert.match(cfg, /b2\.35-sticker-corona-20261220/);
});
