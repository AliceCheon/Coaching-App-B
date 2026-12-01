/* tests/204-diva-consigli.test.mjs — passo 66.
 *
 * Il cervello della Diva: puro, quindi verificabile con numeri scritti a mano.
 * Ogni prova accende una regola con i suoi numeri e controlla che non si accenda
 * senza. Più le due regole di casa: le espressioni sono sempre le sette, il testo
 * non passa i 140 caratteri, le fonti non sono mai vuote, e niente si ripete
 * entro 24 ore.
 */

import test from "node:test";
import assert from "node:assert/strict";

import { consigli, segnaVisti, checkinMancanti, testoDatiMancanti } from "../comune/diva-consigli.js";
import { faccia, ESPRESSIONI_DIVA, ETICHETTE_DIVA } from "../comune/diva-facce.js";
import { creaSuonatore, SUONI, tonoDi } from "../comune/diva-suoni.js";

const ADESSO = new Date("2026-12-01T09:00:00");

function ck(giorno, valori) {
  return { giorno: giorno, valori: Object.assign({ energia: 4, sonno: 4, doms: 1, stress: 2, fame: 4 }, valori || {}) };
}

function seduta(giorno, distretto, serie) {
  return { data: giorno, distretto: distretto, esercizi: [{ nome: "Squat", serie: serie || [{ kg: 80, rip: 5 }, { kg: 80, rip: 5 }] }] };
}

/* Tre check-in buoni e due sedute normali: la base su cui accendere una regola
 * alla volta. Volume stabile (1200 + 1200), niente sonno basso, niente DOMS. */
function base(extra) {
  return Object.assign({
    adesso: ADESSO,
    checkin: [ck("2026-11-27"), ck("2026-11-28"), ck("2026-11-29")],
    sedute: [seduta("2026-11-26", "Gambe"), seduta("2026-11-19", "Gambe")],
    aderenza: { fatte: 1, previste: 3 }
  }, extra || {});
}

function conRegola(snapshot, chiave) {
  return consigli(snapshot).filter(function (c) { return c.regola === chiave; });
}

/* ---------- le regole, una per una ---------- */

test("204.1 sonno basso in 2 notti su 4 + volume in salita → «scarica» (assonnata)", () => {
  const s = base({
    checkin: [
      ck("2026-11-26", { sonno: 2 }),
      ck("2026-11-27", { sonno: 2 }),
      ck("2026-11-28", { sonno: 4 }),
      ck("2026-11-29", { sonno: 4 })
    ],
    sedute: [
      seduta("2026-11-29", "Gambe", [{ kg: 100, rip: 10 }, { kg: 100, rip: 10 }]),
      seduta("2026-11-18", "Gambe", [{ kg: 50, rip: 10 }, { kg: 50, rip: 10 }])
    ]
  });
  const trovati = conRegola(s, "scarica");
  assert.equal(trovati.length, 1);
  assert.equal(trovati[0].espressione, "assonnata");
  assert.match(trovati[0].testo, /scarica/i);
});

test("204.2 sonno basso SENZA volume in salita non dà «scarica»", () => {
  const s = base({
    checkin: [ck("2026-11-27", { sonno: 2 }), ck("2026-11-28", { sonno: 2 }), ck("2026-11-29", { sonno: 3 })],
    sedute: [seduta("2026-11-29", "Gambe"), seduta("2026-11-27", "Gambe 2")]
  });
  assert.deepEqual(conRegola(s, "scarica"), []);
});

test("204.3 DOMS alti + stesso distretto nelle 48 h → concentrata", () => {
  const s = base({
    checkin: [ck("2026-11-27"), ck("2026-11-28"), ck("2026-11-30", { doms: 5 })],
    sedute: [seduta("2026-11-29", "Gambe"), seduta("2026-11-20", "Petto")]
  });
  const trovati = conRegola(s, "doms");
  assert.equal(trovati.length, 1);
  assert.equal(trovati[0].espressione, "concentrata");
  assert.match(trovati[0].testo, /Gambe/);
});

test("204.4 readiness ≤2 con stress ≥4 → studiosa, «tecnica»", () => {
  const s = base({
    checkin: [ck("2026-11-27"), ck("2026-11-28"), ck("2026-11-30", { energia: 2, stress: 5 })],
    readiness: 2
  });
  const trovati = conRegola(s, "readiness");
  assert.equal(trovati.length, 1);
  assert.equal(trovati[0].espressione, "studiosa");
  assert.match(trovati[0].testo, /tecnica/i);
});

test("204.5 fame ≤2 su tre giorni di fila → triste", () => {
  const s = base({
    checkin: [ck("2026-11-27", { fame: 2 }), ck("2026-11-28", { fame: 2 }), ck("2026-11-29", { fame: 1 })]
  });
  const trovati = conRegola(s, "fame");
  assert.equal(trovati.length, 1);
  assert.equal(trovati[0].espressione, "triste");
  assert.match(trovati[0].testo, /introito|forza/i);
});

test("204.6 un esercizio salito di ≥2,5 kg in due settimane → felice", () => {
  const s = base({
    carichi: { Squat: [{ data: "2026-11-10", kg: 80 }, { data: "2026-11-28", kg: 83 }] }
  });
  const trovati = conRegola(s, "record");
  assert.equal(trovati.length, 1);
  assert.equal(trovati[0].espressione, "felice");
  assert.match(trovati[0].testo, /83/);
});

test("204.6b un salto di 1 kg non è un record", () => {
  const s = base({ carichi: { Squat: [{ data: "2026-11-10", kg: 80 }, { data: "2026-11-28", kg: 81 }] } });
  assert.deepEqual(conRegola(s, "record"), []);
});

test("204.7 nessuna seduta da 10 giorni → triste, «mezz'ora»", () => {
  const s = base({
    sedute: [seduta("2026-11-15", "Gambe")],
    checkin: [ck("2026-11-27"), ck("2026-11-28"), ck("2026-11-29")]
  });
  const trovati = conRegola(s, "pausa");
  assert.equal(trovati.length, 1);
  assert.equal(trovati[0].espressione, "triste");
  assert.match(trovati[0].testo, /mezz'ora/i);
});

test("204.8 dolore articolare + esercizi che caricano il distretto → arrabbiata", () => {
  const s = base({
    dolori: [{ distretto: "Spalla" }],
    sedute: [seduta("2026-11-29", "Spalla", [{ kg: 40, rip: 10 }])]
  });
  const trovati = conRegola(s, "dolore");
  assert.equal(trovati.length, 1);
  assert.equal(trovati[0].espressione, "arrabbiata");
  assert.equal(trovati[0].gravita, "stop");
  assert.match(trovati[0].testo, /sostituiamo/);
});

test("204.8b dolore senza esercizi che lo caricano non accende niente", () => {
  const s = base({ dolori: [{ distretto: "Caviglia" }] });
  assert.deepEqual(conRegola(s, "dolore"), []);
});

test("204.9 aderenza 100% → carica (con una settimana di check-in, passo 71)", () => {
  const settimana = [];
  for (let g = 23; g <= 29; g += 1) settimana.push(ck("2026-11-" + g));
  const s = base({ checkin: settimana, aderenza: { fatte: 3, previste: 3 } });
  const trovati = conRegola(s, "aderenza");
  assert.equal(trovati.length, 1);
  assert.equal(trovati[0].espressione, "carica");
});

test("204.10 dati insufficienti (zero check-in, passo 71): un consiglio solo, studiosa, nessun numero inventato", () => {
  const s = { adesso: ADESSO, checkin: [], sedute: [seduta("2026-11-29", "Gambe")] };
  const elenco = consigli(s);
  assert.equal(elenco.length, 1);
  assert.equal(elenco[0].espressione, "studiosa");
  assert.match(elenco[0].testo, /check-in/);
  assert.equal(checkinMancanti(s), 1);
  assert.match(testoDatiMancanti(s), /almeno 1 check-in/);
  assert.deepEqual(conRegola(s, "record"), []);
});

test("204.11 nessuna seduta: la Diva lo dice e non inventa un allenamento", () => {
  const s = base({ sedute: [] });
  const elenco = consigli(s);
  assert.equal(elenco.length, 1);
  assert.equal(elenco[0].espressione, "studiosa");
  assert.match(elenco[0].testo, /seduta/i);
});

/* ---------- le regole di forma, su tutti i casi ---------- */

test("204.12 ogni consiglio usa una delle sette espressioni, testo ≤140, fonti mai vuote", () => {
  const casi = [
    base(),
    base({ aderenza: { fatte: 3, previste: 3 } }),
    base({ carichi: { Squat: [{ data: "2026-11-10", kg: 80 }, { data: "2026-11-28", kg: 90 }] } }),
    base({ dolori: [{ distretto: "Gambe" }] }),
    base({ sedute: [seduta("2026-11-10", "Gambe")], checkin: [ck("2026-11-27"), ck("2026-11-28"), ck("2026-11-29")] }),
    { adesso: ADESSO, checkin: [], sedute: [] }
  ];
  casi.forEach(function (s) {
    const elenco = consigli(s);
    assert.ok(elenco.length <= 3, "più di tre consigli");
    elenco.forEach(function (c) {
      assert.ok(ESPRESSIONI_DIVA.indexOf(c.espressione) >= 0, "espressione fuori dalle sette: " + c.espressione);
      assert.ok(c.testo.length <= 140, "testo troppo lungo (" + c.testo.length + "): " + c.testo);
      assert.ok(Array.isArray(c.fonti) && c.fonti.length > 0, "fonti vuote");
      assert.ok(["info", "attenzione", "stop"].indexOf(c.gravita) >= 0, "gravità sconosciuta");
    });
  });
});

test("204.13 nessun consiglio ripetuto entro 24 ore", () => {
  const s = base({ carichi: { Squat: [{ data: "2026-11-10", kg: 80 }, { data: "2026-11-28", kg: 90 }] } });
  const primo = consigli(s);
  assert.ok(primo.length > 0);
  const visti = segnaVisti(primo, {}, ADESSO);
  const dopo = consigli(Object.assign({}, s, { visti: visti }));
  const chiavi = dopo.map(function (c) { return c.chiave; });
  primo.forEach(function (c) {
    assert.ok(chiavi.indexOf(c.chiave) < 0, "consiglio ripetuto entro 24 ore: " + c.chiave);
  });
  /* passate le 24 ore torna: la memoria non è un silenzio permanente */
  const domani = new Date(ADESSO.getTime() + 25 * 3600000);
  const dopo24 = consigli(Object.assign({}, s, { adesso: domani, visti: visti }));
  assert.ok(dopo24.length > 0);
});

/* ---------- facce e suoni ---------- */

test("204.14 faccia() conosce le sette espressioni e rifiuta un nome inventato", () => {
  ESPRESSIONI_DIVA.forEach(function (nome) {
    const svg = faccia(nome);
    assert.match(svg, /^<svg /);
    assert.ok(svg.indexOf('data-espressione="' + nome + '"') > 0, "manca data-espressione per " + nome);
    assert.ok(ETICHETTE_DIVA[nome], "manca l'etichetta di " + nome);
  });
  assert.equal(ESPRESSIONI_DIVA.length, 7);
  assert.throws(function () { faccia("innamorata"); }, /espressione sconosciuta/);
  assert.throws(function () { faccia(""); }, /espressione sconosciuta/);
});

test("204.15 la Diva non apre l'AudioContext senza un gesto dell'utente", () => {
  let costruiti = 0;
  const finesta = {
    document: { addEventListener: function () {} },
    matchMedia: function () { return { matches: false }; },
    localStorage: { getItem: function () { return null; }, setItem: function () {} },
    AudioContext: function () { costruiti += 1; }
  };
  const suonatore = creaSuonatore(finesta, {});
  assert.equal(suonatore.suona("felice"), false, "ha suonato senza gesto");
  assert.equal(costruiti, 0, "ha creato l'AudioContext senza gesto");
  suonatore.sblocca();
  assert.equal(suonatore.suona("carica"), true);
  assert.equal(costruiti, 1);
});

test("204.16 ogni espressione ha un tono, e chi non ce l'ha ricade su felice", () => {
  ESPRESSIONI_DIVA.forEach(function (nome) {
    assert.ok(SUONI[nome], "manca il tono di " + nome);
  });
  assert.equal(tonoDi("inventata"), SUONI.felice);
});
