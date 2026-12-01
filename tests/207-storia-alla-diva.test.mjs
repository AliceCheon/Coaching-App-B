/* tests/207-storia-alla-diva.test.mjs — passo 70.
 *
 * Due difetti veri, due prove: la Diva sul PC riceve la STORIA (14 check-in,
 * 20 sedute) invece di un solo check-in, e il telefono prende scheda/settimana
 * dai numeri veri invece di restare sulla settimana 2 del mockup.
 *
 * Qui si chiamano le funzioni vere: componiNumeri, snapshotDaNumeri, consigli,
 * storicoCheckin e la pagina del telefono dentro jsdom (come la prova 197).
 */

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM, VirtualConsole } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { componiNumeri } from "../comune/numeri-telefono.js";
import { snapshotDaNumeri } from "../desktop/diva-pc.js";
import { consigli, checkinMancanti } from "../comune/diva-consigli.js";
import { storicoCheckin } from "../comune/checkin-telefono.js";
import { confrontoSettimana } from "../comune/prescrizione-giorno.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const ADESSO = new Date("2026-12-01T09:00:00");

function ck(giorno, extra) {
  return Object.assign({ giorno: giorno, energia: 4, sonno: 4, doms: 1, stress: 2, fame: 4 }, extra || {});
}

/* Seduta annidata come in zona B: {id, dati:{session:{…}}}. */
function seduta(giorno, codice, kg, rip) {
  return {
    id: "s-" + giorno,
    dati: {
      session: {
        date: giorno,
        sessionCode: codice,
        exercises: [{ nome: "Squat", sets: [{ kg: kg, reps: rip }, { kg: kg, reps: rip }] }]
      }
    }
  };
}

function dueGiorni(giorno) {
  return giorno < 10 ? "0" + giorno : String(giorno);
}

/* --- difetto 1: la Diva riceve la storia, non un check-in solo ------------- */

test("207.1 con 3 check-in veri e una seduta la Diva non dice più «mi servono»", () => {
  const numeri = componiNumeri({
    oggi: ADESSO,
    storicoCheckin: [ck("2026-11-27"), ck("2026-11-28"), ck("2026-11-29")],
    sedute: [seduta("2026-11-29", "A", 60, 8)]
  });
  const snap = snapshotDaNumeri(numeri, ADESSO);
  assert.equal(snap.checkin.length, 3, "la storia porta tre check-in, non uno");
  assert.equal(snap.sedute.length, 1, "la storia porta la seduta vera");
  assert.equal(checkinMancanti(snap), 0);
  const trovati = consigli(snap).filter((c) => c.regola === "dati-insufficienti");
  assert.equal(trovati.length, 0, "non deve più chiedere check-in che ha già");
});

test("207.2 con 2 check-in la Diva parla e dice che la tendenza non e' ancora leggibile", () => {
  const numeri = componiNumeri({
    oggi: ADESSO,
    storicoCheckin: [ck("2026-11-28"), ck("2026-11-29")],
    sedute: [seduta("2026-11-29", "A", 60, 8)]
  });
  const snap = snapshotDaNumeri(numeri, ADESSO);
  assert.equal(checkinMancanti(snap), 0, "passo 71: basta un check-in");
  const elenco = consigli(snap);
  assert.equal(elenco.length, 1);
  assert.notEqual(elenco[0].regola, "dati-insufficienti");
  assert.match(elenco[0].testo, /tendenza non ancora leggibile: 2 check-in su 3/);
});

test("207.3 storicoCheckin: massimo 14, dal più recente", () => {
  const elenco = [];
  for (let i = 1; i <= 20; i += 1) {
    elenco.push(ck("2026-11-" + dueGiorni(i), { energia: (i % 5) + 1 }));
  }
  const n = componiNumeri({ oggi: ADESSO, storicoCheckin: elenco });
  assert.equal(n.storicoCheckin.length, 14, "la storia si ferma a 14");
  assert.equal(n.storicoCheckin[0].giorno, "2026-11-20", "il primo è il più recente");
  assert.equal(n.storicoCheckin[13].giorno, "2026-11-07");
  for (let i = 1; i < n.storicoCheckin.length; i += 1) {
    assert.ok(n.storicoCheckin[i - 1].giorno > n.storicoCheckin[i].giorno, "ordine decrescente rotto");
  }
});

test("207.4 seduteRecenti: massimo 20, annidate, con giorno/codice/volume", () => {
  const sedute = [];
  for (let i = 1; i <= 25; i += 1) {
    sedute.push(seduta("2026-11-" + dueGiorni(i), "A", 60, 8));
  }
  const n = componiNumeri({ oggi: ADESSO, sedute: sedute });
  assert.equal(n.seduteRecenti.length, 20, "la storia si ferma a 20");
  assert.equal(n.seduteRecenti[0].giorno, "2026-11-25");
  assert.equal(n.seduteRecenti[0].codice, "A");
  assert.equal(n.seduteRecenti[0].volume, 960, "60 kg × 8 rip × 2 serie");
  assert.ok(n.seduteRecenti[19].giorno < n.seduteRecenti[0].giorno);
});

test("207.5 storicoCheckin legge i documenti di checkins e tiene solo i validi", () => {
  const documenti = [];
  for (let i = 1; i <= 16; i += 1) {
    const giorno = "2026-10-" + dueGiorni(i);
    documenti.push({ id: giorno, dato: { uid: "u1", data: giorno, energia: 3, sonno: 4, doms: 1, stress: 2, fame: 5 } });
  }
  documenti.push({ id: "2026-09-30", dato: { uid: "u1", data: "2026-09-30", energia: 9 } });
  const letto = storicoCheckin(documenti, 14);
  assert.equal(letto.length, 14);
  assert.equal(letto[0].giorno, "2026-10-16");
  assert.equal(letto[0].fame, 5);
  assert.ok(!letto.some((c) => c.giorno === "2026-09-30"), "un documento senza valori 1-5 non entra");
});

/* --- difetto 2: la settimana del telefono è quella pubblicata -------------- */

const html = readFileSync(join(radice, "mobile", "index.html"), "utf8");
const codice = readFileSync(join(radice, "mobile", "telefono.js"), "utf8");

function pagina() {
  const dom = new JSDOM(html, {
    runScripts: "outside-only",
    url: "http://localhost/mobile/index.html",
    virtualConsole: new VirtualConsole(),
    pretendToBeVisual: true
  });
  dom.window.eval(codice);
  return dom;
}

test("207.6 applicaNumeri scrive scheda/settimana e l'avviso non compare se coincidono", () => {
  const dom = pagina();
  const T = dom.window.BD_TELEFONO;
  const scritto = T.applicaNumeri({ allenamento: { scheda: "D", settimana: 5, settimane: 9 } });
  assert.equal(scritto, true);
  assert.equal(T.DATI.allenamento.scheda, "D");
  assert.equal(T.DATI.allenamento.settimana, 5);
  assert.equal(T.DATI.allenamento.settimane, 9);
  const confronto = confrontoSettimana(5, T.DATI.allenamento.settimana);
  assert.equal(confronto.uguale, true);
  assert.equal(confronto.testo, "", "settimana segnata uguale a quella pubblicata: nessun avviso");
});

test("207.7 senza numeri il telefono resta d'esempio e non avvisa a caso", () => {
  const dom = pagina();
  const T = dom.window.BD_TELEFONO;
  const prima = { scheda: T.DATI.allenamento.scheda, settimana: T.DATI.allenamento.settimana };
  T.applicaNumeri({});
  assert.equal(T.DATI.allenamento.scheda, prima.scheda, "senza numeri la scheda non cambia");
  assert.equal(T.DATI.allenamento.settimana, prima.settimana, "senza numeri la settimana non cambia");
  assert.equal(confrontoSettimana(null, T.DATI.allenamento.settimana).uguale, true, "nessuna settimana pubblicata, nessun avviso");
  assert.equal(confrontoSettimana(5, T.DATI.allenamento.settimana).uguale, false, "una differenza vera accende l'avviso");
});
