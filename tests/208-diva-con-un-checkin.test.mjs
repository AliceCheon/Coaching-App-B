/* tests/208-diva-con-un-checkin.test.mjs — passo 71.
 *
 * Alice ha un check-in solo in B (gli altri sono in A) e venti sedute: la Diva
 * taceva perché la soglia era tre. Qui si verifica il nuovo contratto: si parla
 * con un check-in, le tendenze aspettano la loro storia, e il consiglio dice
 * sempre cosa non può ancora vedere.
 */

import test from "node:test";
import assert from "node:assert/strict";

import { consigli, checkinMancanti, testoDatiMancanti } from "../comune/diva-consigli.js";

const ADESSO = new Date("2026-12-01T09:00:00");

function ck(giorno, extra) {
  return Object.assign({ giorno: giorno, energia: 4, sonno: 4, doms: 1, stress: 2, fame: 4 }, extra || {});
}

function seduta(giorno, distretto, serie) {
  return {
    data: giorno,
    distretto: distretto || "Gambe",
    esercizi: [{ nome: "Squat", serie: serie || [{ kg: 80, rip: 5 }, { kg: 80, rip: 5 }] }]
  };
}

function conRegola(s, chiave) {
  return consigli(s).filter(function (c) { return c.regola === chiave; });
}

test("208.1 con un check-in e una seduta la Diva parla, e dice cosa non può vedere", () => {
  const s = { adesso: ADESSO, checkin: [ck("2026-11-30")], sedute: [seduta("2026-11-29")] };
  const elenco = consigli(s);
  assert.equal(elenco.length, 1);
  assert.notEqual(elenco[0].regola, "dati-insufficienti", "con un check-in non deve più chiedere dati");
  assert.doesNotMatch(elenco[0].testo, /mi servono ancora/i);
  assert.match(elenco[0].testo, /tendenza non ancora leggibile: 1 check-in su 3/);
  assert.ok(elenco[0].fonti.indexOf("1 check-in letto") >= 0, "fonti: " + elenco[0].fonti.join(" | "));
  assert.ok(elenco[0].fonti.indexOf("1 seduta letta") >= 0, "fonti: " + elenco[0].fonti.join(" | "));
  assert.ok(elenco[0].testo.length <= 140);
});

test("208.2 con zero check-in resta il messaggio dei dati mancanti, col conteggio esatto", () => {
  const s = { adesso: ADESSO, checkin: [], sedute: [seduta("2026-11-29")] };
  const elenco = consigli(s);
  assert.equal(elenco.length, 1);
  assert.equal(elenco[0].regola, "dati-insufficienti");
  assert.equal(elenco[0].espressione, "studiosa");
  assert.equal(checkinMancanti(s), 1);
  assert.match(elenco[0].testo, /almeno 1 check-in/);
  assert.match(testoDatiMancanti(s), /almeno 1 check-in/);
  assert.ok(elenco[0].fonti.indexOf("check-in letti 0") >= 0, "fonti: " + elenco[0].fonti.join(" | "));
});

test("208.3 le tendenze non scattano sotto la loro soglia: sonno, fame, aderenza", () => {
  const sonno = {
    adesso: ADESSO,
    checkin: [ck("2026-11-27", { sonno: 2 }), ck("2026-11-28", { sonno: 2 }), ck("2026-11-29", { sonno: 4 })],
    sedute: [seduta("2026-11-29", "Gambe", [{ kg: 100, rip: 10 }, { kg: 100, rip: 10 }]), seduta("2026-11-19", "Gambe", [{ kg: 50, rip: 10 }, { kg: 50, rip: 10 }])]
  };
  assert.deepEqual(conRegola(sonno, "scarica"), [], "con 3 notti lette la tendenza sonno non si legge");

  const fame = {
    adesso: ADESSO,
    checkin: [ck("2026-11-29", { fame: 2 }), ck("2026-11-30", { fame: 2 })],
    sedute: [seduta("2026-11-29")]
  };
  assert.deepEqual(conRegola(fame, "fame"), [], "con 2 check-in la fame non si legge");

  const aderenza = {
    adesso: ADESSO,
    checkin: [ck("2026-11-27"), ck("2026-11-28"), ck("2026-11-29")],
    sedute: [seduta("2026-11-29")],
    aderenza: { fatte: 3, previste: 3 }
  };
  assert.deepEqual(conRegola(aderenza, "aderenza"), [], "con 3 check-in la settimana non si legge");
});

test("208.4 le regole di oggi scattano con un solo check-in: readiness+stress e DOMS", () => {
  const readiness = {
    adesso: ADESSO,
    checkin: [ck("2026-11-30", { energia: 2, stress: 4 })],
    sedute: [seduta("2026-11-29")]
  };
  const r = conRegola(readiness, "readiness");
  assert.equal(r.length, 1, "readiness 2 con stress 4 deve parlare subito");
  assert.match(r[0].testo, /tecnica, non carico/);

  const doms = {
    adesso: ADESSO,
    checkin: [ck("2026-11-30", { doms: 5 })],
    sedute: [seduta("2026-11-29", "Gambe")]
  };
  const d = conRegola(doms, "doms");
  assert.equal(d.length, 1, "DOMS 5 con gambe allenate ieri deve parlare subito");
  assert.match(d[0].testo, /Gambe/);
});

test("208.5 record e pausa restano validi con una sola seduta letta", () => {
  const pausa = { adesso: ADESSO, checkin: [ck("2026-11-30")], sedute: [seduta("2026-11-18")] };
  const p = conRegola(pausa, "pausa");
  assert.equal(p.length, 1, "12 giorni senza sedute si vedono anche con una seduta sola");
  assert.match(p[0].testo, /12 giorni/);

  const record = {
    adesso: ADESSO,
    checkin: [ck("2026-11-30")],
    sedute: [seduta("2026-11-29")],
    carichi: { Squat: [{ data: "2026-11-10", kg: 80 }, { data: "2026-11-28", kg: 87.5 }] }
  };
  const r = conRegola(record, "record");
  assert.equal(r.length, 1, "il record nasce dai carichi, non dal numero di sedute");
  assert.match(r[0].testo, /Squat/);
});

test("208.6 con sette check-in l'aderenza torna a leggersi", () => {
  const settimana = [];
  for (let g = 23; g <= 29; g += 1) settimana.push(ck("2026-11-" + g));
  const s = {
    adesso: ADESSO,
    checkin: settimana,
    sedute: [seduta("2026-11-29")],
    aderenza: { fatte: 3, previste: 3 }
  };
  const a = conRegola(s, "aderenza");
  assert.equal(a.length, 1, "sette check-in sono una settimana: l'aderenza si legge");
  assert.equal(a[0].espressione, "carica");
  assert.doesNotMatch(a[0].testo, /tendenza non ancora leggibile/, "a sette check-in la nota non serve");
});

test("208.7 dati sufficienti ma nessuna regola accesa: la Diva parla, non tace", () => {
  const s = { adesso: ADESSO, checkin: [ck("2026-11-30")], sedute: [seduta("2026-11-29")] };
  const elenco = consigli(s);
  assert.equal(elenco.length, 1, "il silenzio sembrava un guasto");
  assert.equal(elenco[0].regola, "tranquilla");
  assert.match(elenco[0].testo, /Ho letto 1 check-in e 1 seduta/);
  assert.match(elenco[0].testo, /tendenza non ancora leggibile: 1 check-in su 3/);
  assert.ok(elenco[0].testo.length <= 140, "testo lungo " + elenco[0].testo.length);
});
