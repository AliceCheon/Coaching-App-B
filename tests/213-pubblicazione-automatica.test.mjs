/* tests/213-pubblicazione-automatica.test.mjs — passo 76.
 *
 * Il PC aggiorna il telefono da solo: otto prove, con Firestore finto, un DOM
 * minimo e un orologio finto (nessuna rete, nessun timer vero).
 *
 *   1. all'avvio, primo `onAuthStateChanged` con un account vero e dati pronti:
 *      una scrittura, e la card dice l'ora;
 *   2. senza codice del telefono non si scrive e non si protesta;
 *   3. con i numeri identici a quelli di prima non si riscrive (impronta);
 *   4. un cambio di settimana fa scattare una scrittura nuova;
 *   5. due eventi ravvicinati producono una sola scrittura (debounce 60 s);
 *   6. una scrittura fallita non interrompe l'avvio, e si riprova all'evento
 *      dopo (più un ritentativo a 5 minuti, una volta sola);
 *   7. «Ripubblica ora» continua a scrivere, dal tasto vero della card;
 *   8. la riga di stato ha una forma sola per ogni caso.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

import { RIPROVA_DOPO, OGNI_SCRITTURA, creaPubblicatore, improntaNumeri, monta, rigaStato } from "../desktop/pubblica-auto.js";
import { datiPronti, monta as montaCard } from "../desktop/prescrivi-telefono.js";

/* --- attrezzi ---------------------------------------------------------- */

function pagina() {
  return new JSDOM(
    '<button id="st-prescrivi" type="button">Pubblica sul telefono</button>' +
      '<p class="st-nota" id="st-prescrivi-nota">Aspetto la scheda…</p>' +
      '<p class="st-nota" id="st-prescrivi-auto"></p>',
    { url: "https://pc.local/" }
  );
}

async function gira(n = 6) {
  for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0));
}

/* Firestore finto: conta le scritture vere e le sole letture di numeri. */
function banco(opz) {
  const o = opz || {};
  let guasto = Boolean(o.guasto);
  const conto = {
    scritture: [],
    sonde: 0,
    numeri: o.numeri || { oggi: { iso: "2026-12-01", riga: "martedì 1 dicembre" }, peso: { ultimo: { kg: 60 } } }
  };
  async function pubblica(q) {
    if (q.soloNumeri) {
      conto.sonde += 1;
      return { ok: true, numeri: conto.numeri };
    }
    if (guasto) return { ok: false, motivo: "cloud non raggiungibile" };
    conto.scritture.push({ codice: q.codice, numeri: q.numeriPronti });
    return { ok: true, numeri: q.numeriPronti };
  }
  return {
    pubblica,
    conto,
    guasto: (v) => { guasto = v; },
    numeri: (n) => { conto.numeri = n; }
  };
}

function timer() {
  const coda = [];
  return {
    coda,
    pianifica: (fn, ms) => { coda.push({ fn, ms, morto: false }); return coda.length; },
    annulla: (h) => { if (coda[h - 1]) coda[h - 1].morto = true; }
  };
}

const dati = () => ({ scheda: "S1", settimana: 1, esercizi: [{ nome: "Panca" }] });

function auth(utente) {
  return { onAuthStateChanged(cb) { cb(utente); return () => {}; } };
}

/* --- 1. all'avvio ------------------------------------------------------ */

test("213.1 all'avvio, con un account vero e i dati pronti, si scrive una volta", async () => {
  const dom = pagina();
  const b = banco();
  const t = timer();
  monta({
    documento: dom.window.document,
    finestra: dom.window,
    auth: auth({ uid: "uid-vero-1", isAnonymous: false }),
    pubblica: b.pubblica,
    pronto: () => ({ ok: true }),
    dati: dati,
    codice: () => "ab12cd34",
    adesso: () => Date.now(),
    pianifica: t.pianifica,
    annulla: t.annulla
  });
  await gira();
  assert.equal(b.conto.scritture.length, 1, "una scrittura sola all'avvio");
  assert.equal(b.conto.scritture[0].codice, "ab12cd34");
  const riga = dom.window.document.querySelector("#st-prescrivi-auto");
  assert.match(riga.textContent, /^✓ Sincronizzato col telefono · oggi alle \d\d:\d\d$/, "la card dice l'ora: " + riga.textContent);
  assert.equal(riga.getAttribute("data-esito"), "ok");
  assert.equal(dom.window.document.querySelector("#st-prescrivi").textContent, "Ripubblica ora");
});

test("213.1b con una sessione anonima non si scrive e l'avvio non protesta", async () => {
  const dom = pagina();
  const b = banco();
  const t = timer();
  monta({
    documento: dom.window.document,
    finestra: dom.window,
    auth: auth({ uid: "anon-1", isAnonymous: true }),
    pubblica: b.pubblica,
    pronto: () => ({ ok: true }),
    dati: dati,
    codice: () => "ab12cd34",
    adesso: () => Date.now(),
    pianifica: t.pianifica,
    annulla: t.annulla
  });
  await gira();
  assert.equal(b.conto.scritture.length, 0);
  assert.equal(b.conto.sonde, 0);
});

/* --- 2. senza codice --------------------------------------------------- */

test("213.2 senza codice del telefono non si scrive: solo la riga di stato", async () => {
  const dom = pagina();
  const b = banco();
  const t = timer();
  monta({
    documento: dom.window.document,
    finestra: dom.window,
    auth: auth({ uid: "uid-vero-1", isAnonymous: false }),
    pubblica: b.pubblica,
    pronto: datiPronti,
    dati: dati,
    codice: () => "",
    adesso: () => Date.now(),
    pianifica: t.pianifica,
    annulla: t.annulla
  });
  await gira();
  assert.equal(b.conto.scritture.length, 0, "senza codice non si scrive");
  assert.equal(b.conto.sonde, 0, "e non si legge nemmeno");
  const riga = dom.window.document.querySelector("#st-prescrivi-auto");
  assert.match(riga.textContent, /^In attesa di sincronizzazione: manca il codice del telefono/);
  assert.equal(riga.getAttribute("data-esito"), "avviso");
});

/* --- 3. l'impronta ----------------------------------------------------- */

test("213.3 con i numeri identici non si riscrive (impronta, non orologio)", async () => {
  let ora = 5_000_000;
  const b = banco();
  const t = timer();
  const p = creaPubblicatore({
    pubblica: b.pubblica,
    pronto: () => ({ ok: true }),
    dati: dati,
    codice: () => "ab12cd34",
    sessione: () => ({ stato: "utente", uid: "uid-google-lungo-123456789" }),
    adesso: () => ora,
    pianifica: t.pianifica,
    annulla: t.annulla
  });
  await p.chiedi("avvio");
  assert.equal(b.conto.scritture.length, 1);
  ora += OGNI_SCRITTURA + 1000;
  p.chiedi("bd-settimana"); t.coda[t.coda.length-1].fn(); await gira();
  assert.equal(b.conto.scritture.length, 1, "stessi numeri: nessuna seconda scrittura");
  assert.equal(b.conto.sonde, 2, "la seconda volta si sono solo riletti");
  assert.equal(p.stato().esito, "ok");
  assert.equal(p.stato().identico, true);
  /* e l'impronta non guarda l'istante di scrittura */
  const a = { aggiornato: "2026-12-01", peso: { ultimo: { kg: 60 } }, oggi: { iso: "2026-12-01" } };
  const c = { aggiornato: "2026-12-02", oggi: { iso: "2026-12-01" }, peso: { ultimo: { kg: 60 } } };
  assert.equal(improntaNumeri(a), improntaNumeri(c));
});

/* --- 4. cambio di settimana ------------------------------------------- */

test("213.4 un cambio di settimana fa scattare una scrittura nuova", async () => {
  let ora = 9_000_000;
  const b = banco();
  const t = timer();
  const p = creaPubblicatore({
    pubblica: b.pubblica,
    pronto: () => ({ ok: true }),
    dati: dati,
    codice: () => "ab12cd34",
    sessione: () => ({ stato: "utente", uid: "uid-google-lungo-123456789" }),
    adesso: () => ora,
    pianifica: t.pianifica,
    annulla: t.annulla
  });
  await p.chiedi("avvio");
  b.numeri({ oggi: { iso: "2026-12-01" }, allenamento: { settimana: 2, scheda: "S1" } });
  ora += OGNI_SCRITTURA + 1000;
  p.chiedi("bd-settimana"); t.coda[t.coda.length-1].fn(); await gira();
  assert.equal(b.conto.scritture.length, 2, "la settimana nuova si scrive");
  assert.equal(b.conto.scritture[1].numeri.allenamento.settimana, 2);
});

/* --- 5. debounce ------------------------------------------------------- */

test("213.5 due eventi ravvicinati producono una sola scrittura (2,5 s)", async () => {
  let ora = 1_000_000;
  const b = banco();
  const t = timer();
  const p = creaPubblicatore({
    pubblica: b.pubblica,
    pronto: () => ({ ok: true }),
    dati: dati,
    codice: () => "ab12cd34",
    sessione: () => ({ stato: "utente", uid: "uid-google-lungo-123456789" }),
    adesso: () => ora,
    pianifica: t.pianifica,
    annulla: t.annulla
  });
  await p.chiedi("avvio");
  ora += 1000;
  p.chiedi("bd-checkin");
  ora += 500;
  p.chiedi("bd-sedute");
  assert.equal(b.conto.scritture.length, 1, "durante il debounce non si scrive");
  assert.equal(t.coda.filter(x=>!x.morto && x.ms===OGNI_SCRITTURA).length, 1, "una sola richiesta in coda (watchdog a parte)");
  assert.equal(t.coda[t.coda.length-1].ms, OGNI_SCRITTURA);
  ora += OGNI_SCRITTURA;
  t.coda[t.coda.length-1].fn();
  await gira();
  assert.equal(b.conto.scritture.length, 1, "e alla fine i numeri erano gli stessi");
});

/* --- 6. fallimento ---------------------------------------------------- */

test("213.6 una scrittura fallita non ferma l'avvio e si riprova dopo", async () => {
  let ora = 2_000_000;
  const b = banco({ guasto: true });
  const t = timer();
  const p = creaPubblicatore({
    pubblica: b.pubblica,
    pronto: () => ({ ok: true }),
    dati: dati,
    codice: () => "ab12cd34",
    sessione: () => ({ stato: "utente", uid: "uid-google-lungo-123456789" }),
    adesso: () => ora,
    pianifica: t.pianifica,
    annulla: t.annulla
  });
  const primo = await p.chiedi("avvio");
  assert.equal(primo.esito, "errore");
  assert.match(rigaStato(primo), /^⚠ Non sincronizzato: cloud non raggiungibile · riprovo da solo tra poco$/);
  assert.equal(t.coda.filter(x=>x.ms===RIPROVA_DOPO).length, 1, "un solo ritentativo in coda (watchdog a parte)");
  /* la pagina è viva: il cambio successivo riprova davvero */
  b.guasto(false);
  ora += OGNI_SCRITTURA + 1000;
  p.chiedi("bd-settimana"); t.coda[t.coda.length-1].fn(); await gira();
  assert.equal(p.stato().esito, "ok");
  assert.equal(b.conto.scritture.length, 1, "ora la scrittura è passata");
});

/* --- 7. il tasto ------------------------------------------------------ */

test("213.7 «Ripubblica ora» continua a scrivere, dal tasto della card", async () => {
  const dom = pagina();
  dom.window.localStorage.setItem("bd-b.v1.codiceTelefono", "ab12cd34");
  dom.window.BD_SETTIMANA = {
    scheda: "S1", settimana: 2, settimane: 8,
    esercizi: [{ nome: "Panca piana", serie: 3, rip: "8", ripetizioni: "8", kg: 60, settimane: 8, distretto: "petto", nota: "" }]
  };
  const scritte = [];
  const db = {
    collection: (c) => ({ doc: (id) => ({ set: async (doc) => { scritte.push({ c, id, doc }); } }) })
  };
  const sdk = {
    apps: [{ name: "B", firestore: () => db, auth: () => ({ currentUser: null, onAuthStateChanged: (cb) => { cb(null); return () => {}; } }) }],
    firestore: { FieldValue: { serverTimestamp: () => "SENTINELLA" } }
  };
  montaCard({ documento: dom.window.document, finestra: dom.window, sdk, uid: "uid-google-lungo-123456789" });
  dom.window.document.querySelector("#st-prescrivi").click();
  await gira(10);
  assert.equal(scritte.length, 1, "il tasto scrive una volta");
  assert.equal(scritte[0].c, "prescrizioniTelefono");
  assert.equal(scritte[0].id, "uid-google-lungo-123456789");
  assert.ok(scritte[0].doc.numeri, "con i numeri dentro");
  assert.equal(dom.window.document.querySelector("#st-prescrivi").textContent, "Ripubblica ora");
});

/* --- 8. la riga di stato --------------------------------------------- */

test("213.8 la riga di stato dice una cosa sola per ogni caso", () => {
  assert.equal(rigaStato({ esito: "ok", ora: "07:05" }), "✓ Sincronizzato col telefono · alle 07:05");
  assert.equal(rigaStato({ esito: "errore", motivo: "rete giù" }), "⚠ Non sincronizzato: rete giù · riprovo da solo tra poco");
  assert.equal(rigaStato({ esito: "attesa", motivo: "aspetto l'account del PC" }), "In attesa di sincronizzazione: aspetto l'account del PC");
  assert.equal(rigaStato({}), "aspetto la scheda del programma…");
});
