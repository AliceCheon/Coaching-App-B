/* Guardia 192 (30 novembre 2026) — le serie a settimana, intere.
 *
 * Alice: «dentro riepilogo volume non mi piace che escono numeri assurdi, io
 * voglio solo le serie a settimana non calcoli strani». I numeri assurdi erano
 * i mezzi punti (22,5 · 7,5 · 25). Le due pagine (Riepilogo volume e
 * Specializzazione) contano adesso SERIE INTERE, una volta, sul distretto
 * principale dell'esercizio; i secondari si contano a parte, interi.
 *
 * La prova deve restare rossa sul codice del passo 42: li' i totali uscivano
 * con i mezzi punti e il nome della scheda non c'era.
 *
 * Lo STRESS non c'entra: resta sul conto vecchio (1 / 0,5), con i numeri che
 * Alice ha gia' confermato. L'ultima prova lo blocca.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

import { contaSerieIntere, etichettaSchede, schedeScelte, testoMedia } from "../comune/serie-intere-b.js";
import { contaVolume } from "../comune/volume-b.js";
import { renderVolume } from "../comune/vista-volume.js";
import { calcolaSpecializzazioneSerie, renderSpecializzazione } from "../comune/vista-specializzazione.js";
import { stressArticolazioni } from "../comune/articolazioni-b.js";

/* Quattro esercizi su due settimane. Panca: 3+4 = 7 serie sul petto, tricipiti
 * secondari. Lat: 3+3 = 6 sui dorsali, bicipiti secondari. Alzate: 3+3 = 6
 * sulle spalle, nessun secondario. Hip: 4+5 = 9 sui glutei, femorali secondari.
 * Totale serie intere: 7+6+6+9 = 28 (i secondari NON entrano). */
const RIGHE = [
  { id: "panca", nome: "Panca piana", primari: ["Pettorali"], secondari: ["Tricipiti"], settimane: [{ numero: 1, serie: 3 }, { numero: 2, serie: 4 }] },
  { id: "lat", nome: "Lat machine", primari: ["Dorsali"], secondari: ["Bicipiti"], settimane: [{ numero: 1, serie: 3 }, { numero: 2, serie: 3 }] },
  { id: "alzate", nome: "Alzate laterali", primari: ["Spalle"], secondari: [], settimane: [{ numero: 1, serie: 3 }, { numero: 2, serie: 3 }] },
  { id: "hip", nome: "Hip thrust", primari: ["Glutei"], secondari: ["Femorali"], settimane: [{ numero: 1, serie: 4 }, { numero: 2, serie: 5 }] }
];

const documento = () => new JSDOM("<div id=\"c\"></div>").window.document;

/* Le schede come le legge la pagina: forma normalizzata di schede-v2.js. */
const scheda = (codice, nome, esercizi) => ({ codice: codice, nome: nome, esercizi: esercizi });
const esercizio = (id, nome, muscolo, serie) => ({
  id: id, nome: nome, muscolo: muscolo,
  prescrizione: {
    serie: String(serie),
    ripetizioni: "8",
    elencoSettimane: [{ numero: 1, settimana: 1, serie: String(serie), ripetizioni: "8" }]
  }
});

/* ======================================================================== */
/* 1. niente decimali nei totali (tranne la media)                           */
/* ======================================================================== */

test("192.1 i totali sono serie intere: niente decimali, niente mezzi punti", () => {
  const c = contaSerieIntere(RIGHE, { quante: 2 });
  assert.equal(c.totale.serie, 28, "totale serie: " + c.totale.serie);
  c.distretti.forEach((d) => assert.equal(Number.isInteger(d.serie), true, "distretto con decimale: " + d.distretto + " " + d.serie));
  c.settimane.forEach((s) => assert.equal(Number.isInteger(s.serie), true, "settimana con decimale: " + s.numero + " " + s.serie));
  c.secondari.forEach((s) => assert.equal(Number.isInteger(s.serie), true, "secondario con decimale: " + s.distretto + " " + s.serie));
  Object.keys(c.perDistrettoSettimana).forEach((d) => {
    c.perDistrettoSettimana[d].forEach((x) => assert.equal(Number.isInteger(x.serie), true, "cella con decimale: " + d + " S" + x.numero + " " + x.serie));
  });
  /* La media e' l'unico numero derivato, e sta con un decimale: 28 / 2 = 14. */
  assert.equal(c.mediaSettimana, 14, "media settimana: " + c.mediaSettimana);
  assert.equal(testoMedia(3.5), "3,5", "la media con decimale si scrive con la virgola");
  assert.equal(testoMedia(14), "14", "la media intera non porta ,0");
});

test("192.2 una serie su un distretto secondario non dimezza: conta intera e a parte", () => {
  const c = contaSerieIntere(RIGHE, { quante: 2 });
  const secondari = Object.fromEntries(c.secondari.map((s) => [s.distretto, s.serie]));
  assert.equal(secondari.Tricipiti, 7, "tricipiti: 7 serie in cui compare, non 3,5");
  assert.equal(secondari.Bicipiti, 6, "bicipiti: 6 serie intere, non 3");
  assert.equal(secondari.Femorali, 9, "femorali: 9 serie intere, non 4,5");
  const per = Object.fromEntries(c.distretti.map((d) => [d.distretto, d.serie]));
  assert.deepEqual(per, { Glutei: 9, Pettorali: 7, Dorsali: 6, Spalle: 6 }, "i principali: " + JSON.stringify(per));
  /* Il conto VECCHIO resta com'era: e' la prova che le due pagine non lo usano
   * piu' ma Stress si'. */
  const vecchio = contaVolume(RIGHE, { quante: 2 });
  const tri = vecchio.distretti.filter((d) => d.distretto === "Tricipiti")[0];
  assert.equal(tri.indirette, 3.5, "contaVolume deve ancora dimezzare: " + tri.indirette);
});

/* ======================================================================== */
/* 2. il conto per scheda sceglie la scheda giusta                           */
/* ======================================================================== */

test("192.3 il selettore conta la scheda scelta, e solo quella", () => {
  const schede = [
    scheda("A", "Dorsali e braccia", [esercizio("a1", "Lat machine", "dorsali", 4)]),
    scheda("B", "Petto e spalle", [esercizio("b1", "Panca piana", "pettorali", 6)])
  ];
  assert.equal(schedeScelte(schede, "").length, 2, "senza scelta si contano tutte");
  assert.equal(schedeScelte(schede, "B").length, 1, "con la scelta B si conta una scheda");
  assert.equal(schedeScelte(schede, "B")[0].codice, "B", "ha scelto la scheda sbagliata");
  assert.equal(schedeScelte(schede, "Z").length, 2, "una scheda che non esiste non deve svuotare il conto");

  const doc = documento();
  const box = doc.getElementById("c");
  renderVolume(doc, box, schede, { quante: 1, programma: "Prova" });
  assert.match(box.textContent, /Dorsali/);
  assert.match(box.textContent, /Pettorali/);
  const tastoB = [...box.querySelectorAll("[data-scelta-scheda] button")].filter((b) => b.getAttribute("data-scheda") === "B")[0];
  assert.ok(tastoB, "manca il tasto «Scheda B»");
  tastoB.click();
  const dopo = box.textContent;
  assert.match(dopo, /scheda B/, "dopo il tocco non si legge più quale scheda conta: " + dopo.slice(0, 160));
  assert.equal(/Dorsali/.test(dopo), false, "con la B accesa conta ancora la A");
  const numero = box.querySelector('[data-numero="settimana"] .rv-cifra');
  assert.ok(numero, "manca il numero delle serie della settimana");
  assert.equal(String(numero.textContent || "").trim(), "6",
    "la scheda B deve contare 6 serie nella settimana: " + String(numero.textContent || ""));
});

/* ======================================================================== */
/* 3. il nome della scheda compare nelle due pagine                          */
/* ======================================================================== */

test("192.4 le due pagine dicono su cosa contano: programma, schede, scheda scelta", () => {
  const due = etichettaSchede({ programma: "Intensità", schede: [{ codice: "A", nome: "Dorsali" }, { codice: "B", nome: "Petto" }] });
  assert.equal(due.testo, "Programma \u00abIntensità\u00bb \u00b7 schede A, B", "due schede: " + due.testo);
  const una = etichettaSchede({ programma: "Intensità", schede: [{ codice: "A", nome: "Dorsali e braccia" }] });
  assert.equal(una.testo, "Programma \u00abIntensità\u00bb \u00b7 scheda A \u00b7 Dorsali e braccia", "una scheda: " + una.testo);
  const scelta = etichettaSchede({ programma: "Intensità", schede: [{ codice: "A", nome: "Dorsali" }, { codice: "B", nome: "Petto" }], scelta: "B" });
  assert.match(scelta.testo, /scheda B \u00b7 Petto$/, "scheda scelta: " + scelta.testo);

  const schede = [
    scheda("A", "Dorsali e braccia", [esercizio("a1", "Lat machine", "dorsali", 4)]),
    scheda("B", "Petto e spalle", [esercizio("b1", "Panca piana", "pettorali", 6)])
  ];
  const doc = documento();
  const volume = doc.getElementById("c");
  renderVolume(doc, volume, schede, { quante: 1, programma: "Intensità ottobre-dicembre" });
  const testoVolume = volume.textContent;
  assert.match(testoVolume, /Programma \u00abIntensità ottobre-dicembre\u00bb/, "manca il nome del programma: " + testoVolume.slice(0, 160));
  assert.match(testoVolume, /schede A, B/, "manca l'elenco delle schede: " + testoVolume.slice(0, 160));

  const spec = doc.createElement("div");
  renderSpecializzazione(doc, spec, schede, { quante: 1, programma: "Intensità ottobre-dicembre" });
  assert.match(spec.textContent, /Programma \u00abIntensità ottobre-dicembre\u00bb/, "la Specializzazione non dice il programma");
  assert.match(spec.textContent, /schede A, B/, "la Specializzazione non dice le schede");

  /* Con una scheda sola niente selettore, ma il nome della scheda c'e'. */
  const doc2 = documento();
  const unaSola = doc2.getElementById("c");
  renderVolume(doc2, unaSola, [schede[0]], { quante: 1, programma: "Prova" });
  assert.equal(unaSola.querySelectorAll("[data-scelta-scheda]").length, 0, "con una scheda sola il selettore non serve");
  assert.match(unaSola.textContent, /scheda A \u00b7 Dorsali e braccia/, "con una scheda sola manca il suo nome: " + unaSola.textContent.slice(0, 160));
});

/* Passo 99 (14/12/2026) — cambia la FORMA, non il conto. Alice ha chiesto le
 * tab con la struttura delle foto del mockup, e la foto 15 scrive accanto a
 * ogni distretto un indice in percentuale: quanto sta sopra o sotto la media
 * del corpo. Non e' la vecchia «quota sul volume» che il passo 43 aveva
 * tolto — quella divideva le serie per il totale. Questa e' una posizione, e
 * si legge uguale a come la legge la foto. Il conto resta quello a serie
 * intere: qui si controlla che i due numeri vengano da lì e non da altro. */
test("192.5 la Specializzazione usa lo stesso conto a serie intere; l'indice e' la posizione, non una quota", () => {
  const c = calcolaSpecializzazioneSerie(RIGHE, { quante: 2 });
  assert.equal(c.vuoto, false);
  assert.equal(c.somma, 28, "totale serie: " + c.somma);
  assert.deepEqual(c.classifica.map((d) => d.distretto), ["Glutei", "Pettorali", "Dorsali", "Spalle"]);
  assert.deepEqual(c.classifica.map((d) => d.serie), [9, 7, 6, 6]);
  assert.equal(c.serieSecondarie, 22, "secondari: 7+6+9 = 22");
  assert.equal(c.leaders[0].serie, 4, "S1: glutei 4");
  assert.equal(c.leaders[1].serie, 5, "S2: glutei 5");

  /* Due distretti, 6 e 4 serie: media 5, quindi +20% e -20%. */
  const doc = documento();
  const box = doc.getElementById("c");
  renderSpecializzazione(doc, box, [
    scheda("A", "Dorsali", [esercizio("a1", "Lat machine", "dorsali", 6)]),
    scheda("B", "Petto", [esercizio("b1", "Panca piana", "pettorali", 4)])
  ], { quante: 1, programma: "Prova" });
  const indici = [...box.querySelectorAll(".sg-indice")].map((x) => x.textContent);
  assert.ok(indici.includes("+20%"), "manca l'indice del distretto sopra la media: " + indici.join(" | "));
  assert.ok(indici.includes("\u221220%"), "manca l'indice del distretto sotto la media: " + indici.join(" | "));
  /* nessuna riga dice quanto pesa un distretto sul totale: quella era la
   * quota tolta dal passo 43, e non deve tornare dalla finestra. */
  assert.equal(/quota|% del volume|% sul totale/i.test(box.textContent), false,
    "e' tornata la quota sul volume: " + box.textContent.slice(0, 200));
});

/* ======================================================================== */
/* 4. lo stress non e' cambiato                                              */
/* ======================================================================== */

test("192.6 Stress e articolazioni restano sul conto vecchio, con i numeri confermati", () => {
  /* Curl manubri: 3 serie -> gomito 3, polso 1,5 (mezzo punto). Il numero che
   * Alice ha gia' visto non deve cambiare con il passo 43. */
  const schedaStress = {
    codice: "A",
    esercizi: [{
      id: "c1", nome: "Curl manubri", muscolo: "bicipiti",
      prescrizione: { elencoSettimane: [{ week: 1, settimana: 1, serie: 3, ripetizioni: "10" }] }
    }]
  };
  const stress = stressArticolazioni(schedaStress);
  const polso = stress.articolazioni.filter((a) => a.articolazione === "polso")[0];
  assert.ok(polso, "manca il polso nel conto dello stress");
  assert.equal(polso.totale, 1.5, "il polso deve restare 1,5 (0,5 a serie): " + polso.totale);
  assert.equal(stress.righeContate, 1, "la riga conta una volta");

  /* E il conto delle due pagine non tocca lo stress: nessun import incrociato. */
  assert.equal(typeof contaSerieIntere, "function");
});
