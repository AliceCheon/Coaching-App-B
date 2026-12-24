/* tests/319-workout-rec-bozza-logbook-cover.test.mjs — 24/12/2026
 * Quattro diagnosi verificate sul workout di Alice (screenshot 30×12):
 *  1. il PC buttava via recupero/TUT/PREP: timer sempre dal default;
 *  2. contoBozza contava e.serie, lo snapshot vero ha e.righe: bozza
 *     «vuota» senza nota, niente ripresa, e un autosalvataggio vuoto
 *     dopo la ricarica poteva cancellare quella piena;
 *  3. Logbook telefono solo dai numeri PC: la seduta salvata dal
 *     telefono spariva alla riapertura finché il PC non ripubblicava;
 *  4. cover→aperto: classe cover incollata (viewport vecchio/tastiera),
 *     banda nera, app piccola/storta, flush bozza a ogni resize.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM, VirtualConsole } from "jsdom";

import { righePerSettimana } from "../comune/prescrizione-giorno.js";
import { bozzaValidaPerRipresa, contoBozza, deveSovrascrivereBozza, etichettaBozza } from "../mobile/bozza-live.js";
import { secondiRecupero, testoRecuperoDi, intervalloRecupero } from "../mobile/sessione.js";
import { durataRecuperoSerie } from "../mobile/workout-vivo.js";
import { tempiDi } from "../mobile/live-scheda.js";
import { sedutaPropriaPerLogbook, unisciSeduteLogbook } from "../mobile/sedute.js";

const leggi = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");

/* --- 1. pubblicazione rec/tut/prep ------------------------------------- */

const SCHEDA = {
  codice: "B",
  esercizi: [
    {
      nome: "Hip thrust", distretto: "Glutei", nota: "spalle basse",
      prescrizione: {
        serie: "3", ripetizioni: "12", recupero: "2-3'", tempo: "2-0-2", prep: "1'",
        elencoSettimane: [
          { serie: "3", ripetizioni: "12", recupero: "" },
          { serie: "3", ripetizioni: "12", recupero: "90-120\"" }
        ]
      }
    },
    {
      nome: "Leg press", distretto: "Quadricipiti",
      prescrizione: { serie: "4", ripetizioni: "10", recupero: "2'", tempo: "3-1-2", elencoSettimane: [] }
    },
    {
      nome: "Senza tempi", distretto: "—",
      prescrizione: { serie: "2", ripetizioni: "8", elencoSettimane: [] }
    }
  ]
};

test("319.1 righePerSettimana pubblica rec/recupero/tut/prep veri", () => {
  const [a, b, c] = righePerSettimana(SCHEDA, 1);
  assert.equal(a.rec, "2-3'");
  assert.equal(a.recupero, "2-3'");
  assert.equal(a.tut, "2-0-2");
  assert.equal(a.prep, "1'");
  assert.equal(b.rec, "2'");
  assert.equal(b.tut, "3-1-2");
  assert.equal(b.prep, "", "PREP assente resta vuoto, non inventato");
  assert.equal(c.rec, "");
  assert.equal(c.tut, "");
  /* la settimana riscrive il recupero e vince su quello dell'esercizio */
  assert.equal(righePerSettimana(SCHEDA, 2)[0].rec, "90-120\"");
});

test("319.2 telefono accetta rec/recupero/REC e intervalli dall'estremo basso", () => {
  assert.equal(testoRecuperoDi({ recupero: "2'" }), "2'");
  assert.equal(testoRecuperoDi({ REC: "90\"" }), "90\"");
  assert.equal(secondiRecupero({ rec: "2-3'" }), 120);
  assert.equal(secondiRecupero({ recupero: "90-120\"" }), 90);
  assert.equal(secondiRecupero({ REC: "120-180" }), 120);
  assert.equal(secondiRecupero({ rec: "2-3" }), 120, "2-3 senza segni sono minuti");
  assert.equal(secondiRecupero({ rec: "1,30'" }), 90);
  assert.deepEqual(intervalloRecupero({ rec: "2-3'" }), { basso: 120, alto: 180, testo: "2-3'" });
  const d = durataRecuperoSerie({ recupero: "2-3'" });
  assert.equal(d.secondi, 120);
  assert.equal(d.daScheda, true);
  assert.equal(d.testo, "REC 2-3'", "solo l'etichetta REC, niente spiegazioni (Alice 24/12)");
  assert.equal(durataRecuperoSerie({ REC: "2'" }).testo, "REC 2'");
  assert.equal(durataRecuperoSerie({}).testo, "REC 1:30", "senza REC in scheda: solo REC e tempo");
  const vivo = leggi("mobile/workout-vivo.js");
  assert.doesNotMatch(vivo, /estremo basso \(|dalla scheda|default dichiarato|scheda senza (REC|TUT)/,
    "niente scritte che spiegano nel workout");
  const telSrc = leggi("mobile/telefono.js");
  assert.doesNotMatch(telSrc, /Serie e note di oggi sono salvate|Ogni riga dice da quale programma|Cestino = cancella|Dettagli esercizi e analisi complete|Quando il PC pubblica le sedute/,
    "niente spiegazioni bozza/logbook");
  assert.deepEqual(tempiDi({ tempo: "2-0-2", recupero: "2-3'", preparazione: "1'" }),
    [{ sigla: "TUT", valore: "2-0-2" }, { sigla: "REC", valore: "2-3'" }, { sigla: "PREP", valore: "1'" }]);
});

/* --- 2. bozza sulle righe vere ------------------------------------------ */

const OGGI = "2026-12-24";
const bozza30x12 = {
  giorno: OGGI, scheda: "B", settimana: 2, inCorso: true,
  snapshot: {
    corrente: 1,
    esercizi: [
      { indice: 1, nome: "Hip thrust", nota: "", righe: [
        { kg: "30", rip: "12", rpe: "", rir: "", fatto: true },
        { kg: "", rip: "", rpe: "", rir: "", fatto: false },
        { kg: "", rip: "", rpe: "", rir: "", fatto: false }
      ] },
      { indice: 2, nome: "Leg press", nota: "", righe: [
        { kg: "", rip: "", rpe: "", rir: "", fatto: false }
      ] }
    ]
  }
};

test("319.3 contoBozza conta le righe scritte/spuntate, anche senza nota", () => {
  assert.deepEqual(contoBozza(bozza30x12), { serie: 1, note: 0, esercizi: 2 });
  const e = bozzaValidaPerRipresa(bozza30x12, OGGI);
  assert.equal(e.ok, true, "30×12 segnato: la bozza si riprende");
  assert.equal(etichettaBozza(bozza30x12), "1 serie · scheda B · S2");
  const vuota = { giorno: OGGI, inCorso: true, snapshot: { esercizi: [{ nota: "", righe: [{ kg: "", rip: "", fatto: false }] }] } };
  assert.equal(bozzaValidaPerRipresa(vuota, OGGI).ok, false, "i segnaposto vuoti non contano");
});

test("319.4 una bozza piena di oggi non si sovrascrive con una vuota", () => {
  const vuota = { giorno: OGGI, snapshot: { esercizi: [{ nota: "", righe: [{ kg: "", rip: "", fatto: false }] }] } };
  assert.equal(deveSovrascrivereBozza(vuota, bozza30x12, OGGI), false);
  assert.equal(deveSovrascrivereBozza(bozza30x12, vuota, OGGI), true);
  assert.equal(deveSovrascrivereBozza(vuota, { ...bozza30x12, giorno: "2026-12-23" }, OGGI), true,
    "la bozza di ieri non blocca quella di oggi");
  const tel = leggi("mobile/telefono.js");
  assert.match(tel, /deveSovrascrivereBozza/, "salvaBozzaLive usa la regola");
  assert.match(tel, /caricaSeduteProprie\(\);\nsetTimeout\(\(\) => riprendiBozzaAllAvvio\(false\), 600\);/,
    "ripresa anche all'avvio/casa, non solo entrando in Workout");
  assert.doesNotMatch(tel, /addEventListener\("resize", flushBozzaLive\)/,
    "niente flush pesante a ogni resize");
});

/* --- 3. logbook: sedute proprie + dedupe -------------------------------- */

test("319.5 seduta propria normalizzata dai dati veri, bozze/cancellate fuori", () => {
  const r = sedutaPropriaPerLogbook({
    data: OGGI, sessionCode: "B", week: 2, status: "completed", fonte: "telefono",
    completedAt: "2026-12-24T18:00:00.000Z",
    exercises: [{ name: "Hip thrust", sets: [{ kg: 30, reps: 12, fatto: true }, { kg: 30, reps: 12 }] }]
  }, "2026-12-24-B");
  assert.equal(r.giorno, OGGI);
  assert.equal(r.codice, "B");
  assert.equal(r.esercizi, 1);
  assert.equal(r.serie, 2);
  assert.equal(r.volume, 720);
  assert.equal(r.durataMinuti, null, "durata assente resta assente");
  assert.equal(sedutaPropriaPerLogbook({ data: OGGI, sessionCode: "B", status: "draft", exercises: [{}] }), null);
  assert.equal(sedutaPropriaPerLogbook({ data: OGGI, sessionCode: "B", deletedAt: "2026-12-24T19:00:00Z", completedAt: "2026-12-24T18:00:00Z", exercises: [{}] }), null);
});

test("319.6 merge logbook: oggi subito, storico resta, niente doppioni", () => {
  const dalPc = [
    { giorno: "2026-12-22", codice: "A", settimana: 2, esercizi: 6, fonte: "importata" },
    { giorno: "2026-12-17", codice: "C", settimana: 1, esercizi: 7, fonte: "importata" }
  ];
  const proprie = [sedutaPropriaPerLogbook({
    data: OGGI, sessionCode: "B", week: 2, status: "completed",
    exercises: [{ name: "Hip thrust", sets: [{ kg: 30, reps: 12 }] }]
  })];
  const unite = unisciSeduteLogbook(dalPc, proprie);
  assert.deepEqual(unite.map((x) => x.giorno + x.codice), ["2026-12-24B", "2026-12-22A", "2026-12-17C"]);
  /* il PC ripubblica la stessa seduta (con durata/Garmin): una riga sola */
  const ripubblicata = unisciSeduteLogbook(
    [{ giorno: OGGI, codice: "B", settimana: 2, esercizi: 1, serie: 1, durataMinuti: 52 }, ...dalPc], proprie);
  assert.equal(ripubblicata.filter((x) => x.giorno === OGGI).length, 1);
  assert.equal(ripubblicata[0].durataMinuti, 52, "a parità vince la riga PC più completa");
});

/* --- 4. cover → aperto --------------------------------------------------- */

test("319.7 tipo schermo: cover quasi quadrata, aperto anche con tastiera", () => {
  const html = leggi("mobile/index.html");
  const tel = leggi("mobile/telefono.js");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "http://localhost/mobile/index.html", virtualConsole: new VirtualConsole(), pretendToBeVisual: true });
  dom.window.eval(tel);
  const T = dom.window.BD_TELEFONO;
  assert.equal(T.tipoSchermoDi(474, 524), "cover", "cover Z Flip7");
  assert.equal(T.tipoSchermoDi(412, 915), "aperto", "telefono aperto");
  assert.equal(T.tipoSchermoDi(412, 550), "cover", "il rapporto da solo non basta: serve l'altezza piena");
  assert.match(tel, /Math\.max\(window\.innerHeight/, "altezza piena: la tastiera non cambia tipo");
  assert.doesNotMatch(tel, /h > 0 && h <= 700/, "via la regola che scattava con la tastiera");
  for (const evento of ["resize", "orientationchange", "pageshow", "visibilitychange"]) {
    assert.match(tel, new RegExp('addEventListener\\("' + evento + '"'), "ricalcolo su " + evento);
  }
  assert.match(tel, /visualViewport\.addEventListener\("resize", programmaAggiornaTipoSchermo\)/);
  assert.match(html, /html\.schermo-aperto #telefono\{width:100%!important;height:100%!important;max-width:none!important/,
    "aperto a tutto schermo, niente banda");
  assert.match(html, /html\.schermo-cover #telefono\{width:100vw!important;height:100dvh!important;max-width:none!important/,
    "golden rule cover piena intatta");
});

test("319.8 logbook telefono: seduta propria visibile subito dopo riapertura", () => {
  const html = leggi("mobile/index.html");
  const tel = leggi("mobile/telefono.js");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "http://localhost/mobile/index.html", virtualConsole: new VirtualConsole(), pretendToBeVisual: true });
  dom.window.eval(tel);
  const T = dom.window.BD_TELEFONO;
  /* numeri PC vecchi (senza la seduta di oggi) + seduta propria dal cloud */
  T.applicaNumeri({ logbookTelefono: { sedute: [
    { giorno: "2026-12-22", codice: "A", settimana: 2, esercizi: 6, fonte: "importata" }
  ], totale: 1, pubblicate: 1, troncato: false, ultima: "2026-12-22" } });
  T.applicaSeduteProprie([
    { id: "2026-12-24-B", giorno: "2026-12-24", codice: "B", settimana: 2, esercizi: 1, serie: 1, volume: 360, fonte: "telefono" }
  ]);
  assert.deepEqual(T.DATI.sedute.map((x) => x.giornoISO + x.codice), ["2026-12-24B", "2026-12-22A"]);
  T.vai("logbook");
  const testo = dom.window.document.getElementById("telefono").textContent;
  assert.match(testo, /Scheda B · S2/);
  assert.match(testo, /Scheda A · S2/, "lo storico vecchio resta");
});
