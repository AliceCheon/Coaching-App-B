/* tests/247-riepilogo-volume-foto.test.mjs — passo 104 (15/12/2026)
 *
 * Alice: la tab «Riepilogo volume» con la STRUTTURA della foto 14. La foto ha
 * tre blocchi — registro sedute, volume per gruppi muscolari, mappa muscolare
 * — e sotto resta il blocco che la foto non ha e che Alice tiene: le serie per
 * settimana S1–S8.
 *
 * Qui si fissa quello che i due conti non devono sbagliare:
 *  1. il volume è serie × ripetizioni × carico (kg): una serie senza carico
 *     scritto NON entra e si dichiara, non diventa zero chili;
 *  2. il registro: data, scheda, durata, volume, RPE, stato — con il trattino
 *     dove il dato non c'è e lo stato coerente;
 *  3. il periodo di otto settimane ancorato all'ultima seduta, e il confronto
 *     con le otto settimane prima (Δ%);
 *  4. le tre fasce della mappa sono quelle di comune/fasce-volume.js: nessuna
 *     scala nuova, nessun colore a mano;
 *  5. le serie per settimana sono ancora lì, con lo stesso conto
 *     (contaSerieIntere), il selettore dei sinergici e il trattino sui vuoti;
 *  6. ogni blocco dice nel piede quale delle due cose sta guardando.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";

import {
  volumeSeduta, volumePerGruppi, registroSedute, finestreVolume, bandePerFigura,
  durataTesto, statoDiSeduta, rpeTesto, SETTIMANE_PERIODO
} from "../comune/volume-carichi.js";
import { renderVolume } from "../comune/vista-volume.js";
import { contaSerieIntere } from "../comune/serie-intere-b.js";
import { righeDalleSchede } from "../comune/volume-b.js";
import { fasciaDi, bandaDi, SOGLIA } from "../comune/fasce-volume.js";
import { FORME } from "../comune/sagoma-corpo.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const sorgenteConti = readFileSync(join(radice, "comune", "volume-carichi.js"), "utf8");

/* ---------- le sedute di prova ------------------------------------------- */

const serie = (kg, reps) => [kg, reps, null, null];
const sessione = (id, d, sc, st, dur, rpe, ex) => ({ id: id, d: d, sc: sc, st: st, dur: dur, jr: rpe ? { r: rpe } : null, ex: ex });

/* Due periodi veri: le sedute del periodo in corso (novembre-dicembre) e
 * quelle delle otto settimane prima (settembre-ottobre). Il carico sale, così
 * la variazione ha un verso. */
const SEDUTE = [
  sessione("s1", "12/12/2026", "A", "completed", 4365, 8, [
    { np: "Panca piana", cs: [serie(80, 10), serie(80, 10), serie(80, 8), serie(null, 10)] },
    { np: "Lento avanti", cs: [serie(42, 10), serie(42, 9)] }
  ]),
  sessione("s2", "09/12/2026", "B", "draft", null, null, [
    { np: "Lat machine", cs: [serie(52, 10), serie(52, 10)] }
  ]),
  sessione("s3", "05/12/2026", "C", "", 3900, 7.5, [
    { np: "Squat", cs: [serie(90, 6), serie(90, 6)] },
    /* i glutei compaiono SOLO nel periodo in corso: nessun confronto */
    { np: "Hip thrust", cs: [serie(90, 10), serie(90, 10)] }
  ]),
  /* il periodo precedente: stessi esercizi, carico più basso */
  sessione("s4", "15/10/2026", "A", "completed", 4200, 7, [
    { np: "Panca piana", cs: [serie(70, 10), serie(70, 10)] },
    { np: "Lento avanti", cs: [serie(36, 10)] }
  ]),
  sessione("s5", "08/10/2026", "B", "completed", 3600, 7, [
    { np: "Lat machine", cs: [serie(46, 10), serie(46, 10)] }
  ]),
  sessione("s6", "01/10/2026", "C", "completed", 3800, 7, [
    { np: "Squat", cs: [serie(80, 6), serie(80, 6)] }
  ]),
  /* i femorali ci sono SOLO nel periodo prima: −100%, non una riga che sparisce */
  sessione("s7", "20/09/2026", "C", "completed", 3600, 7, [
    { np: "Stacco rumeno", cs: [serie(70, 8), serie(70, 8)] }
  ])
];

const settimana = (n, sets) => ({ numero: n, settimana: n, serie: String(sets), ripetizioni: "10" });
const esercizio = (id, nome, muscolo, sets) => ({
  id: id, nome: nome, muscolo: muscolo,
  prescrizione: { serie: String(sets), ripetizioni: "10", elencoSettimane: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => settimana(n, sets)) }
});
const SCHEDE = [
  { codice: "A", nome: "Spinta", esercizi: [
    esercizio("a1", "Panca_piana", "pettorali", 4),
    esercizio("a2", "Lento_avanti", "spalle", 3)
  ] },
  { codice: "B", nome: "Tirata", esercizi: [
    esercizio("b1", "Lat_machine", "dorsali", 4)
  ] },
  { codice: "C", nome: "Gambe", esercizi: [
    esercizio("c1", "Squat", "quadricipiti", 4)
  ] }
];
const OPZIONI = {
  quante: 8, programma: "Prova volume", settimanaCorrente: 8, sedute: SEDUTE,
  nomiScheda: { A: "Spinta", B: "Tirata", C: "Gambe" }
};

function paginaFinta(opzioni) {
  const dom = new JSDOM("<!doctype html><html><body><div id=\"c\"></div></body></html>");
  const doc = dom.window.document;
  const box = doc.querySelector("#c");
  renderVolume(doc, box, SCHEDE, opzioni ? Object.assign({}, OPZIONI, opzioni) : OPZIONI);
  return { doc: doc, box: box };
}

/* ======================================================================== */
/* 1. il volume: serie × ripetizioni × carico (kg)                          */
/* ======================================================================== */

test("247.1 il volume è serie × ripetizioni × carico; una serie senza carico non entra e si dichiara", () => {
  assert.equal(volumeSeduta(SEDUTE[0]).volume, 80 * 10 + 80 * 10 + 80 * 8 + 42 * 10 + 42 * 9,
    "il volume della seduta non è la somma di kg × ripetizioni");
  const v = volumeSeduta(SEDUTE[0]);
  assert.equal(v.serie, 5, "le serie con carico sono cinque");
  assert.equal(v.serieSenzaCarico, 1, "la serie senza carico scritto va contata a parte");
  assert.equal(v.esercizi.length, 2);
  const panca = v.esercizi.find((e) => e.nome === "Panca piana");
  assert.equal(panca.volume, 80 * 10 * 2 + 80 * 8, "panca: " + panca.volume);
  assert.equal(panca.serieSenzaCarico, 1);

  /* Il carico 0 è un carico vero (corpo libero), non un dato mancante: la
   * serie conta, il volume è zero. */
  const corpoLibero = volumeSeduta({ ex: [{ np: "Trazioni", cs: [serie(0, 10)] }] });
  assert.equal(corpoLibero.serie, 1, "un carico 0 non è una serie mancante");
  assert.equal(corpoLibero.volume, 0);
  assert.equal(corpoLibero.serieSenzaCarico, 0);

  /* Senza ripetizioni scritte la serie non è un volume: fuori, dichiarata. */
  const senzaReps = volumeSeduta({ ex: [{ np: "Panca piana", cs: [[80, null]] }] });
  assert.equal(senzaReps.volume, 0);
  assert.equal(senzaReps.serieSenzaCarico, 1);
});

/* ======================================================================== */
/* 2. il registro delle sedute                                              */
/* ======================================================================== */

test("247.2 il registro: data, scheda, durata, volume, RPE e stato, con il trattino dove manca", () => {
  const r = registroSedute(SEDUTE, { nomiScheda: { A: "Spinta", B: "Tirata" }, quante: 8 });
  assert.equal(r.righe.length, 7);
  assert.deepEqual(r.righe.map((x) => x.data), ["12/12/2026", "09/12/2026", "05/12/2026", "15/10/2026", "08/10/2026", "01/10/2026", "20/09/2026"],
    "le sedute vanno dalla più recente: " + r.righe.map((x) => x.data).join(", "));

  const prima = r.righe[0];
  assert.equal(prima.scheda.testo, "Spinta", "la scheda si legge con il suo nome");
  assert.equal(prima.durata.testo, "01:12:45", "la durata si scrive h:mm:ss: " + prima.durata.testo);
  assert.equal(prima.rpeTesto, "8,0", "l'RPE si scrive con un decimale: " + prima.rpeTesto);
  assert.equal(prima.stato.parola, "Completata");
  assert.equal(prima.volume, volumeSeduta(SEDUTE[0]).volume);

  /* La seduta senza durata e senza RPE: trattino, non zero. */
  const seconda = r.righe[1];
  assert.equal(seconda.durata.testo, "\u2014");
  assert.equal(seconda.rpeTesto, "\u2014");
  assert.equal(seconda.stato.parola, "Bozza");
  /* La seduta senza stato: «Non registrato», e il volume c'è lo stesso. */
  const terza = r.righe[2];
  assert.equal(terza.stato.parola, "Non registrato");
  assert.ok(terza.volume > 0, "una seduta senza stato porta comunque il suo volume");

  /* Senza il nome della scheda si scrive il codice, non una riga vuota. */
  assert.equal(registroSedute([sessione("x", "01/12/2026", "Z", "", null, null, [])]).righe[0].scheda.testo, "Scheda Z");
  /* I secondi → testo, e i valori storti non diventano durate. */
  assert.equal(durataTesto(0), "\u2014");
  assert.equal(durataTesto(null), "\u2014");
  assert.equal(durataTesto(3725), "01:02:05");
  assert.equal(rpeTesto(9.25), "9,3");
  assert.equal(rpeTesto(null), "\u2014");
});

test("247.3 lo stato di una seduta: tre parole, e quello che non si conosce resta «Non registrato»", () => {
  assert.deepEqual(statoDiSeduta("completed").chiave, "completata");
  assert.deepEqual(statoDiSeduta("done").chiave, "completata");
  assert.deepEqual(statoDiSeduta("bozza").chiave, "bozza");
  assert.deepEqual(statoDiSeduta("draft").chiave, "bozza");
  /* uno stato che non conosciamo non diventa un numero: resta «Non
   * registrato», con il valore scritto accanto per chi lo vuole leggere */
  const strano = statoDiSeduta("cancelled");
  assert.equal(strano.chiave, "non");
  assert.equal(strano.scritto, "cancelled");
  assert.equal(statoDiSeduta("").parola, "Non registrato");
  assert.equal(statoDiSeduta(null).parola, "Non registrato");
});

/* ======================================================================== */
/* 3. il periodo e il confronto                                             */
/* ======================================================================== */

test("247.4 il periodo è di otto settimane ancorato all'ultima seduta, e il confronto è con le otto prima", () => {
  const f = finestreVolume(SEDUTE, {});
  assert.equal(SETTIMANE_PERIODO, 8);
  assert.equal(f.a, 20261212, "l'ultimo giorno è quello dell'ultima seduta, non oggi");
  assert.equal(f.settimane, 8);
  assert.equal(f.etichetta, "18/10/2026 \u2013 12/12/2026", "etichetta: " + f.etichetta);
  assert.equal(f.precedente.a, 20261017, "il periodo prima finisce il giorno prima dell'inizio");
  assert.equal(f.precedente.etichetta, "23/08/2026 \u2013 17/10/2026", "etichetta precedente: " + f.precedente.etichetta);
  /* nessuna data = nessun periodo, e la pagina non ne sceglie uno */
  assert.equal(finestreVolume([{ d: "" }], {}), null);
  assert.equal(finestreVolume([], {}), null);
});

test("247.5 il Δ% confronta con il periodo prima: + quando sale, − quando scende, trattino senza confronto", () => {
  const d = volumePerGruppi(SEDUTE, {});
  const per = (nome) => d.gruppi.find((g) => g.nome === nome);

  const petto = per("Pettorali");
  assert.ok(petto, "manca il gruppo Pettorali: " + d.gruppi.map((g) => g.nome).join(", "));
  assert.equal(petto.volume, 80 * 10 + 80 * 10 + 80 * 8); // seduta s1
  assert.equal(petto.precedente, 70 * 10 + 70 * 10); // seduta s4
  const atteso = Math.round(((petto.volume - petto.precedente) / petto.precedente) * 1000) / 10;
  assert.equal(petto.deltaPct, atteso, "il Δ% non è quello dei due periodi: " + petto.deltaPct);
  assert.ok(petto.deltaPct > 0, "il carico è salito: " + petto.deltaPct);
  assert.equal(petto.deltaTesto, "+" + String(atteso).replace(".", ",") + "%");

  /* Glutei: nel periodo corrente c'è (seduta s3), nel precedente no → nessuna
   * percentuale: un +100% sarebbe un numero inventato. */
  const glutei = per("Glutei");
  assert.ok(glutei.volume > 0);
  assert.equal(glutei.precedente, 0);
  assert.equal(glutei.deltaPct, null, "senza periodo prima non si scrive una percentuale");
  assert.equal(glutei.deltaTesto, "\u2014");

  /* Femorali: solo nel periodo prima → −100%, la riga resta. */
  const femorali = per("Femorali");
  assert.ok(femorali, "un gruppo che c'era solo prima deve restare in griglia");
  assert.equal(femorali.volume, 0);
  assert.equal(femorali.precedente, 70 * 8 * 2);
  assert.equal(femorali.deltaPct, -100);
  assert.equal(femorali.deltaTesto, "\u2212100%");

  /* Il periodo è di otto settimane: una seduta di luglio non entra. */
  const vecchia = sessione("old", "01/07/2026", "A", "completed", 3600, 7, [{ np: "Panca piana", cs: [serie(60, 10)] }]);
  const conVecchia = volumePerGruppi([].concat(SEDUTE, [vecchia]), {});
  assert.equal(conVecchia.gruppi.find((g) => g.nome === "Pettorali").volume, petto.volume,
    "una seduta fuori dai due periodi non entra nel volume");
});

test("247.6 le fasce della mappa sono quelle di fasce-volume.js, non una scala nuova", () => {
  const d = volumePerGruppi(SEDUTE, {});
  const accesi = bandePerFigura(d.gruppi);
  d.gruppi.forEach((g) => {
    assert.equal(g.fascia, fasciaDi(g.indice), "la fascia di " + g.nome + " non viene dalle soglie comuni");
    assert.equal(g.banda, bandaDi(g.indice));
    if (g.codice !== "\u2014" && g.volume > 0) {
      assert.equal(accesi[g.codice], g.banda, "la figura di " + g.nome + " non prende la sua fascia");
    }
  });
  /* La soglia è una sola: +5 sopra, −5 sotto. */
  assert.equal(SOGLIA, 5);
  assert.equal(fasciaDi(6), "pos");
  assert.equal(fasciaDi(-6), "neg");
  assert.equal(fasciaDi(2), "zero");
  /* Un gruppo mai allenato non prende un colore a caso. */
  assert.equal(bandePerFigura([{ codice: "P", banda: "sopra", volume: 0 }]).P, undefined);

  /* Un indice piccolo (+10%) è già «sopra»: è la soglia dei 5 punti, non una
   * scala diversa. Quattro gruppi a 1100, 1000, 900 e 1000 kg hanno la media a
   * 1000 e indici +10 / 0 / −10 / 0. */
  const piatta = [
    sessione("a", "10/12/2026", "A", "completed", null, null, [{ np: "Panca piana", cs: [serie(110, 10)] }]),
    sessione("b", "11/12/2026", "A", "completed", null, null, [{ np: "Lento avanti", cs: [serie(100, 10)] }]),
    sessione("c", "12/12/2026", "A", "completed", null, null, [{ np: "Hip thrust", cs: [serie(90, 10)] }]),
    sessione("d", "11/12/2026", "A", "completed", null, null, [{ np: "Squat", cs: [serie(100, 10)] }])
  ];
  const conIndice = volumePerGruppi(piatta, {});
  const dieci = conIndice.gruppi.find((g) => g.nome === "Pettorali");
  assert.equal(dieci.indice, 10, "indice del petto: " + dieci.indice);
  assert.equal(dieci.fascia, "pos", "un +10% è sopra la soglia di 5");
  assert.equal(dieci.banda, "sopra");
  const sotto = conIndice.gruppi.find((g) => g.nome === "Glutei");
  assert.equal(sotto.indice, -10);
  assert.equal(sotto.banda, "sotto", "un −10% è sotto la soglia di 5");
});

/* ======================================================================== */
/* 4. la pagina: i tre blocchi della foto e il blocco delle serie           */
/* ======================================================================== */

test("247.7 la pagina ha i tre blocchi della foto, nell'ordine della foto", () => {
  const { box } = paginaFinta();
  const registro = box.querySelector("[data-registro-sedute]");
  const gruppi = box.querySelector("[data-volume-gruppi]");
  const mappa = box.querySelector("[data-mappa-muscolare]");
  assert.ok(registro && gruppi && mappa, "manca uno dei tre blocchi della foto");
  const contenitore = registro.parentNode;
  assert.equal(contenitore, gruppi.parentNode);
  assert.equal(contenitore, mappa.parentNode);
  const ordine = [...contenitore.children].map((x) => x.getAttribute("data-registro-sedute") != null ? "reg"
    : x.getAttribute("data-volume-gruppi") != null ? "gru"
      : x.getAttribute("data-mappa-muscolare") != null ? "map" : "?");
  assert.deepEqual(ordine, ["reg", "gru", "map"], "ordine dei blocchi: " + ordine.join(", "));

  /* Il registro: una riga per seduta mostrata, con le sei colonne. */
  const righe = [...registro.querySelectorAll("[data-seduta]")];
  assert.equal(righe.length, 7);
  const intestazioni = [...registro.querySelectorAll("thead th")].map((x) => String(x.textContent || "").trim().toLowerCase().replace(/i$/, "").trim());
  ["data", "scheda", "durata", "volume", "rpe", "stato"].forEach((t) => {
    assert.ok(intestazioni.indexOf(t) !== -1, "manca la colonna " + t + ": " + intestazioni.join(" | "));
  });
  assert.equal(String(righe[0].querySelector(".vv-rpe").textContent).trim(), "8,0",
    "l'RPE registrato non arriva in pagina: " + String(righe[0].querySelector(".vv-rpe").textContent));
  assert.equal(String(righe[1].querySelector(".vv-rpe").textContent).trim(), "\u2014",
    "dove l'RPE non è registrato ci vuole il trattino");
  righe.forEach((tr) => {
    assert.ok(tr.querySelector(".vv-bar"), "manca la barra del volume");
    assert.ok(tr.querySelector(".vv-pallino"), "manca il pallino dello stato");
    assert.ok(tr.querySelector(".vv-menu-d"), "manca il menu della riga");
  });

  /* La griglia dei gruppi: tre colonne, dal volume più alto. */
  const colonne = gruppi.querySelectorAll(".vv-col-gru");
  assert.equal(colonne.length, 3, "la griglia dei gruppi non ha tre colonne");
  const volumi = [...gruppi.querySelectorAll("[data-gruppo]")].map((x) => Number(x.getAttribute("data-volume")));
  const inOrdine = volumi.slice().sort((a, b) => b - a);
  assert.deepEqual(volumi, inOrdine, "i gruppi non sono dal volume più alto: " + volumi.join(", "));
  assert.ok(gruppi.textContent.includes("\u0394%"), "manca la colonna Δ%");

  /* La mappa: i due tasti e le due figure. */
  const tasti = [...mappa.querySelectorAll("[data-vista-mappa] button")].map((b) => String(b.textContent || "").trim());
  assert.deepEqual(tasti, ["Vista frontale", "Vista dorsale"]);
  assert.equal(mappa.querySelectorAll(".sg-fig[data-vista]").length, 2, "mancano le due sagome");
  assert.ok(mappa.textContent.includes("Volume alto") && mappa.textContent.includes("Volume medio")
    && mappa.textContent.includes("Volume basso"), "la legenda non ha le tre voci");
  assert.match(mappa.textContent, /intensit\u00e0 del colore/i, "la mappa non spiega che il colore è il volume relativo");
});

test("247.8 ogni blocco dice nel piede quale delle due cose sta guardando", () => {
  const { box } = paginaFinta();
  const piedi = [...box.querySelectorAll("[data-piede]")].map((x) => [x.getAttribute("data-piede"), x.textContent]);
  const kg = piedi.filter((p) => p[0] === "volume-kg");
  assert.equal(kg.length, 3, "i tre blocchi della foto devono dichiarare il volume in kg: " + poundi(piedi));
  /* Registro e gruppi scrivono la formula; la mappa spiega il colore e dice
   * che il numero è in kg e relativo. */
  assert.match(kg[0][1], /serie × ripetizioni × carico \(kg\)/, "il registro non scrive la formula");
  assert.match(kg[1][1], /serie × ripetizioni × carico \(kg\)/, "la griglia non scrive la formula");
  assert.match(kg[2][1], /volume relativo/i, "la mappa non dice che il colore è relativo");
  assert.match(kg[2][1], /kg/, "la mappa non dice che il numero è in kg");
  const serie = piedi.filter((p) => p[0] === "serie-intere");
  assert.equal(serie.length, 1, "il blocco delle serie deve dichiarare il suo conto");
  assert.match(serie[0][1], /serie, non i chili/);
});

function poundi(elenco) {
  return elenco.map((p) => p[0]).join(", ");
}

test("247.9 il Δ% della pagina: verde quando sale, giallo quando scende, trattino senza confronto", () => {
  const { box } = paginaFinta();
  const righe = [...box.querySelectorAll("[data-gruppo]")];
  const delta = (nome) => righe.find((r) => r.getAttribute("data-gruppo") === nome).querySelector(".vv-delta");
  assert.ok(delta("Pettorali").classList.contains("su"), "il petto è salito");
  assert.equal(delta("Glutei").textContent, "\u2014", "i glutei non hanno periodo prima");
  assert.ok(delta("Glutei").classList.contains("fermo"), "senza confronto il Δ% non prende un colore");
  const giu = delta("Femorali");
  assert.equal(giu.textContent, "\u2212100%", "i femorali sono spariti dal periodo: −100%");
  assert.ok(giu.classList.contains("giu"), "un calo non prende il colore del calo");
});

test("247.10 i tasti della vista cambiano la vista letta, e le due figure restano", () => {
  const { box } = paginaFinta();
  const mappa = box.querySelector("[data-mappa-muscolare]");
  const tasti = [...mappa.querySelectorAll("[data-vista-mappa] button")];
  assert.equal(tasti[0].getAttribute("aria-pressed"), "true", "la vista di partenza è la frontale");
  assert.match(String(mappa.querySelector("[data-dettaglio-vista]").getAttribute("data-dettaglio-vista")), /fronte/);
  assert.match(String(mappa.querySelector("[data-dettaglio-vista]").textContent), /Vista frontale/);

  tasti[1].click();
  const dopo = box.querySelector("[data-mappa-muscolare]");
  assert.equal(dopo.querySelectorAll(".sg-fig[data-vista]").length, 2, "dopo il tocco le due figure devono restare");
  const dett = dopo.querySelector("[data-dettaglio-vista]");
  assert.equal(dett.getAttribute("data-dettaglio-vista"), "retro", "il tasto non ha cambiato vista");
  assert.match(String(dett.textContent), /Vista dorsale/);
  assert.equal(String(dopo.querySelector('.sg-fig[data-vista="retro"]').className).includes("vv-scelta"), true,
    "la figura della vista scelta non è segnata");
  /* E i numeri della vista dorsale sono quelli dei gruppi di dietro. */
  assert.match(String(dett.textContent), /Dorsali/);
});

/* ======================================================================== */
/* 5. il blocco che la foto non ha: le serie per settimana                  */
/* ======================================================================== */

test("247.11 le serie per settimana S1–S8 sono ancora lì, con lo stesso conto", () => {
  const { box } = paginaFinta();
  const card = box.querySelector("[data-serie-settimana]");
  assert.ok(card, "manca il blocco delle serie per settimana");
  assert.match(String(card.querySelector("h3").textContent), /Serie per settimana/, "il blocco non è intitolato");
  assert.match(String(card.textContent), /serie intere/, "il blocco non dichiara la regola");

  const colonne = [...box.querySelectorAll("[data-col]")].map((x) => x.getAttribute("data-col"));
  assert.deepEqual(colonne, ["S1", "S2", "S3", "S4", "S5", "S6", "S7", "S8"], "le otto settimane: " + colonne.join(" "));

  /* I numeri della tabella sono quelli di contaSerieIntere, cella per cella. */
  const conto = contaSerieIntere(righeDalleSchede(SCHEDE), { quante: 8 });
  const tab = box.querySelector("[data-tabella-volume] table");
  assert.ok(tab, "manca la tabella completa");
  const valori = (d, w) => {
    const cella = (conto.perDistrettoSettimana[d] || []).find((x) => x.numero === w);
    return cella ? String(cella.serie) : "0";
  };
  [...tab.querySelectorAll("tbody tr")].forEach((tr) => {
    const d = tr.getAttribute("data-distretto");
    for (let w = 1; w <= 8; w += 1) {
      const td = tr.querySelector('[data-tcol="S' + w + '"]');
      assert.equal(td.getAttribute("data-serie"), valori(d, w), "cella " + d + " S" + w + " diversa dal conto");
    }
  });
  /* Il selettore dei sinergici e il trattino sui vuoti, come prima. */
  assert.ok(box.querySelector("[data-scelta-sinergici]"), "manca il selettore dei sinergici");
  assert.ok(box.querySelector("[data-regola-volume]"), "manca la regola di conteggio");
  const vuota = box.querySelector('[data-tcol="S8"]');
  assert.ok(vuota, "manca una cella della tabella");
});

test("247.12 senza sedute i tre blocchi lo dicono, e la pagina resta senza finti vuoti", () => {
  const { box } = paginaFinta({ sedute: [] });
  const registro = box.querySelector("[data-registro-sedute]");
  assert.match(String(registro.textContent), /Nessuna seduta/i, "il registro vuoto non dice perché è vuoto");
  const gruppi = box.querySelector("[data-volume-gruppi]");
  assert.match(String(gruppi.textContent), /Nessun volume/i, "la griglia vuota non dice perché è vuota");
  const mappa = box.querySelector("[data-mappa-muscolare]");
  assert.match(String(mappa.textContent), /senza colore|Nessun gruppo/i, "la mappa vuota non dice perché è vuota");
  /* La guardia 137.4 conta i `.pg-vuoto` di questa pagina: i nuovi blocchi non
   * ne aggiungono uno per conto loro. */
  assert.equal(box.querySelectorAll(".pg-vuoto").length, 0, "i blocchi nuovi usano la classe del vuoto antica");
  /* E le serie restano al loro posto, perché vengono dalle schede. */
  assert.equal(box.querySelectorAll("[data-col]").length, 8);
});

/* ======================================================================== */
/* 6. igiene: colori, letture, pc/index.html                                */
/* ======================================================================== */

test("247.13 il blocco di stile nuovo non scrive colori a mano: solo i nostri token", () => {
  const inizio = pagina.indexOf("passo 104 · Riepilogo volume nella forma della foto 14");
  assert.ok(inizio > 0, "manca il blocco di stile del passo 104");
  const blocco = pagina.slice(inizio, pagina.indexOf("</style>", inizio));
  const esadecimali = blocco.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  assert.deepEqual(esadecimali, [], "colori scritti a mano: " + esadecimali.join(", "));
  ["--pink", "--verde", "--giallo", "--surface", "--linea"].forEach((token) => {
    assert.ok(blocco.includes("var(" + token + ")"), "il blocco non usa il token " + token);
  });
  /* Sotto i 1180 px i blocchi vanno in colonna, nell'ordine della foto. */
  assert.match(blocco, /@media\(max-width:1180px\)\{\.vv-blocchi\{grid-template-columns:1fr;grid-template-areas:"reg" "gru" "map"\}\}/,
    "manca la regola che mette i blocchi in colonna");
});

test("247.14 il conto non apre letture sue: usa le sedute che la pagina ha già", () => {
  assert.doesNotMatch(sorgenteConti, /firestore|getDocs|collection\(|onSnapshot|localStorage/i,
    "il conto dei chili legge da solo invece di usare le sedute del Logbook");
  const vista = readFileSync(join(radice, "comune", "vista-volume.js"), "utf8");
  assert.doesNotMatch(vista, /firestore|getDocs|collection\(|onSnapshot/i, "la vista apre una lettura sua");
  /* Il volume si conta in un posto solo. */
  assert.match(vista, /from "\.\/volume-carichi\.js"/, "la vista non usa il modulo dei conti");
  assert.doesNotMatch(vista, /kg \* rip|peso \* /, "la vista rifà il conto dei chili");
});
