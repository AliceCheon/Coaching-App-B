/* tests/251-serie-senza-gruppo.test.mjs — passo 109 (21/12/2026)
 *
 * Alice, dopo la prima pubblicazione delle Progressioni: «le prime otto
 * settimane sono a zero». La causa era in `contaSerieIntere`: una riga senza un
 * distretto primario riconosciuto veniva BUTTATA (`senzaDistretto += 1;
 * return;`), quindi la sua settimana restava senza serie — mentre le
 * ripetizioni si leggevano lo stesso, ed è per questo che la linea c'era e le
 * barre no.
 *
 * Qui si fissa la regola nuova: quelle serie non si buttano. Finiscono in un
 * insieme DICHIARATO («gruppo non riconosciuto») che entra nella settimana e nel
 * totale, e in nessun distretto: il gruppo non si mette a occhio. Il Riepilogo
 * volume le mostra come riga sua, con la nota.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

import { contaSerieIntere } from "../comune/serie-intere-b.js";
import { righeDalleSchede } from "../comune/volume-b.js";
import { datiTabellaVolume, renderVolume } from "../comune/vista-volume.js";

/* Due esercizi riconosciuti e uno che non lo è (nome inventato, nessun
 * muscolo scritto): è il caso di Alice. */
const scheda = {
  codice: "A",
  nome: "Spinta",
  esercizi: [
    { n: "Panca piana", muscolo: "pettorali", settimane: [
      { settimana: 1, serie: 4, ripetizioni: "10" }, { settimana: 2, serie: 4, ripetizioni: "10" }
    ] },
    { n: "Lento avanti", muscolo: "spalle", settimane: [
      { settimana: 1, serie: 3, ripetizioni: "10" }, { settimana: 2, serie: 3, ripetizioni: "10" }
    ] },
    { n: "Movimento senza gruppo", muscolo: "", settimane: [
      { settimana: 1, serie: 5, ripetizioni: "8" }, { settimana: 2, serie: 2, ripetizioni: "8" }
    ] },
    /* Una riga senza nemmeno il nome: quella resta fuori, dichiarata. */
    { n: "", muscolo: "", settimane: [{ settimana: 1, serie: 9, ripetizioni: "10" }] }
  ]
};

test("251.1 le serie di una riga senza gruppo riconosciuto non si buttano: vanno nella settimana e nel secchio", () => {
  const righe = righeDalleSchede([scheda]);
  const conto = contaSerieIntere(righe, { quante: 2 });

  /* Le settimane portano il lavoro: 4+3+5 = 12 in S1, 4+3+2 = 9 in S2. Prima
   * qui c'erano 7 e 7, e la barra della Progressioni restava bassa. */
  assert.deepEqual(conto.settimane.map((s) => s.serie), [12, 9], "le serie della settimana non comprendono il secchio");
  assert.equal(conto.totale.serie, 21, "il totale non comprende le serie senza gruppo");
  assert.equal(conto.mediaSettimana, 10.5, "la media per settimana non conta il secchio");

  /* Il secchio è dichiarato: quante serie, in quali settimane, di quali esercizi. */
  assert.ok(conto.nonRiconosciuto, "manca l'insieme dichiarato delle serie senza gruppo");
  assert.equal(conto.nonRiconosciuto.serie, 7, "il secchio non ha le serie giuste: " + conto.nonRiconosciuto.serie);
  assert.deepEqual(conto.nonRiconosciuto.settimane, [{ numero: 1, serie: 5 }, { numero: 2, serie: 2 }]);
  assert.deepEqual(conto.nonRiconosciuto.esercizi, ["Movimento senza gruppo"], "gli esercizi del secchio non sono nominati");

  /* In nessun distretto: il gruppo non si inventa. */
  assert.deepEqual(conto.distretti.map((d) => d.distretto).sort(), ["Pettorali", "Spalle"]);
  assert.equal(Object.keys(conto.perDistrettoSettimana).length, 2, "il secchio non deve diventare un distretto");
  assert.equal(conto.perDistrettoSettimana.Pettorali[0].serie, 4, "le serie di un distretto sono cambiate");
  assert.equal(conto.righeSenzaDistretto, 1, "la riga senza gruppo si conta, non sparisce dal conteggio");

  /* La riga senza nome, invece, resta fuori — ma si dichiara. */
  assert.equal(conto.righeSenzaNome, 1, "la riga senza nome non è dichiarata");
  assert.equal(conto.nonRiconosciuto.esercizi.indexOf(""), -1, "una riga senza nome non entra nel secchio");
});

test("251.2 senza righe da secchio il conto resta com'era", () => {
  const solo = righeDalleSchede([{ codice: "A", esercizi: [scheda.esercizi[0], scheda.esercizi[1]] }]);
  const conto = contaSerieIntere(solo, { quante: 2 });
  assert.equal(conto.nonRiconosciuto.serie, 0, "senza righe del secchio il secchio deve restare vuoto");
  assert.deepEqual(conto.nonRiconosciuto.esercizi, []);
  assert.deepEqual(conto.settimane.map((s) => s.serie), [7, 7]);
  assert.equal(conto.totale.serie, 14);
});

test("251.3 la tabella del Riepilogo volume ha la riga «Gruppo non riconosciuto» e i conti tornano", () => {
  const conto = contaSerieIntere(righeDalleSchede([scheda]), { quante: 2 });
  const dati = datiTabellaVolume(conto, { quante: 2, modo: "principali" });
  const ignota = dati.righe.find((r) => r.nonRiconosciuto);
  assert.ok(ignota, "manca la riga del gruppo non riconosciuto");
  assert.equal(ignota.distretto, "Gruppo non riconosciuto");
  assert.deepEqual(ignota.celle.map((c) => c.serie), [5, 2], "le serie della riga non sono quelle vere");
  assert.equal(ignota.totale, 7);
  /* La riga sta in fondo: non è un distretto e non si ordina con loro. */
  assert.equal(dati.righe[dati.righe.length - 1].nonRiconosciuto, true, "la riga del secchio non sta in fondo");
  /* La somma delle celle dei distretti più il secchio fa il totale della colonna. */
  const somma = dati.righe.reduce((a, r) => a + r.celle[0].serie, 0);
  assert.equal(somma, dati.totali.celle[0].serie, "le righe non fanno il totale della settimana 1");
  assert.equal(dati.totali.celle[0].serie, 12);
  /* Nel modo «solo sinergici» il secchio non c'entra: non è un contributo indiretto. */
  const solo = datiTabellaVolume(conto, { quante: 2, modo: "solo" });
  assert.equal(solo.righe.filter((r) => r.nonRiconosciuto).length, 0, "il secchio entra anche nel modo «solo sinergici»");
});

test("251.4 la pagina del Riepilogo volume scrive la riga e la nota con i nomi", () => {
  const dom = new JSDOM("<!doctype html><html><body><div id=\"c\"></div></body></html>");
  const doc = dom.window.document;
  const box = doc.getElementById("c");
  renderVolume(doc, box, [scheda], { quante: 2 });
  const riga = box.querySelector('[data-distretto="non-riconosciuto"]');
  assert.ok(riga, "la tabella non ha la riga del gruppo non riconosciuto");
  assert.match(String(riga.textContent), /Gruppo non riconosciuto/);
  assert.match(String(riga.textContent), /5/, "la riga non porta le serie della settimana");
  const nota = box.querySelector("[data-non-riconosciuto]");
  assert.ok(nota, "manca la nota che dice quante serie e di quali esercizi");
  assert.match(String(nota.textContent), /Movimento senza gruppo/);
  assert.match(String(nota.textContent), /non in un distretto|non si inventa/i);
});
