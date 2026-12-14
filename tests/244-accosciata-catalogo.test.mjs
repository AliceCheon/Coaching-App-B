/* tests/244-accosciata-catalogo.test.mjs — passo 101 (14/12/2026)
 *
 * Alice, 14/12: «poi perchè non compaiono gli split squat? Anche loro allenano
 * i glutei, sono un esercizio nuovo quindi non compare ancora nel logbook».
 *
 * Il difetto era vero e in due pezzi:
 *  - lo split squat arriva dal CATALOGO (non dalla mappa di Alice), e la regola
 *    dell'accosciata — quella del 13/11 — si applicava solo alle voci di
 *    mappa: l'esercizio restava solo quadricipiti e i glutei non lo vedevano;
 *  - «Split squat manubri» non si riconosceva affatto: due nomi dentro un nome
 *    e il resolver si fermava. Adesso vince il piu' lungo quando le parole in
 *    piu' sono solo l'attrezzo — e resta ambiguo quando cambiano l'esercizio
 *    («Trazioni neutre supine»).
 *
 * Qui si fissa che:
 *  - la regola vale per OGNI accosciata, catalogo compreso, e sta in un posto
 *    solo;
 *  - le varianti con l'attrezzo si riconoscono;
 *  - i femorali non sono mai secondari in un'accosciata, e chi ha «glutei» nel
 *    nome comanda il gluteo;
 *  - il pannello del distretto e il Riepilogo volume vedono lo split squat
 *    come sinergico dei glutei, con la scheda in cui sta.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";

import { muscoliEsercizio, regolaAccosciata } from "../comune/muscoli-b.js";
import { risolviEsercizio } from "../comune/riconoscimento-esercizio.js";
import { righeDalleSchede } from "../comune/volume-b.js";
import { contaSerieIntere } from "../comune/serie-intere-b.js";
import { renderVolume } from "../comune/vista-volume.js";
import { eserciziDelDistretto } from "../comune/distretto-pannello.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");

/* ======================================================================== */
/* 1. la regola, per il catalogo come per la mappa                           */
/* ======================================================================== */

test("244.1 split squat: quadricipiti primari, glutei secondari (dal catalogo)", () => {
  const split = muscoliEsercizio("Split squat");
  assert.deepEqual(split.primari, ["Quadricipiti"]);
  assert.deepEqual(split.secondari, ["Glutei"], "i glutei non arrivano: " + JSON.stringify(split));
  const bulgaro = muscoliEsercizio("Bulgarian split squat");
  assert.deepEqual(bulgaro.primari, ["Quadricipiti"]);
  assert.deepEqual(bulgaro.secondari, ["Glutei"], "bulgarian: " + JSON.stringify(bulgaro));
  /* la regola da sola diceva gia' cosi': era la funzione a non applicarla */
  assert.deepEqual(regolaAccosciata("Split squat", ["Quadricipiti"], []), { primari: ["Quadricipiti"], secondari: ["Glutei"] });
});

test("244.2 una variante con l'attrezzo si riconosce sull'esercizio giusto", () => {
  ["Split squat manubri", "split squat con manubri", "Split squat con elastico", "Split Squat al cavo"].forEach((nome) => {
    const m = muscoliEsercizio(nome);
    assert.ok(m, nome + ": non riconosciuto");
    assert.equal(m.completo !== false, true);
    assert.deepEqual(m.primari, ["Quadricipiti"], nome + ": " + JSON.stringify(m));
    assert.deepEqual(m.secondari, ["Glutei"], nome + ": " + JSON.stringify(m));
  });
  const r = risolviEsercizio("Split squat manubri");
  assert.equal(r.catalogo || r.chiave, "Split squat", "la variante deve cadere sull'esercizio giusto: " + JSON.stringify(r));
  /* il nome che contiene parole che CAMBIANO l'esercizio resta ambiguo */
  const ambiguo = risolviEsercizio("Trazioni neutre supine");
  assert.equal(ambiguo.come, "ambiguo", "«supine» non e' un manubrio: non si indovina");
  assert.equal(ambiguo.chiave, null);
});

test("244.3 l'accosciata con «glutei» nel nome comanda il gluteo, e i femorali non sono mai secondari", () => {
  const glutei = muscoliEsercizio("Bulgaro focus glutei");
  assert.deepEqual(glutei.primari, ["Glutei"]);
  assert.equal(glutei.secondari.indexOf("Femorali"), -1, "femorali secondari in un'accosciata: " + JSON.stringify(glutei));
  ["Squat", "Pressa", "Leg press 45", "Split squat manubri", "Affondo con rotazione busto triset"].forEach((nome) => {
    const m = muscoliEsercizio(nome);
    if (!m) return;
    if (m.primari.indexOf("Femorali") === -1) {
      assert.equal(m.secondari.indexOf("Femorali"), -1, nome + ": femorali secondari in accosciata");
    }
  });
});

test("244.4 la regola e' una sola: la chiamata sta in un punto", () => {
  const sorgente = readFileSync(join(radice, "comune", "muscoli-b.js"), "utf8");
  const chiamate = (sorgente.match(/regolaAccosciata\(/g) || []).length;
  /* definizione + costruzione della mappa + il punto unico di `muscoliEsercizio` */
  assert.equal(chiamate, 3, "la regola dell'accosciata e' chiamata in " + chiamate + " punti");
  assert.match(sorgente, /function conRegolaAccosciata\(/,
    "manca il punto unico dove la regola si applica a mappa e catalogo");
});

/* ======================================================================== */
/* 2. i conteggi: il pannello e il Riepilogo volume vedono lo split squat     */
/* ======================================================================== */

const settimana = (n, sets, reps) => ({ numero: n, settimana: n, serie: String(sets), ripetizioni: reps });
const ESERCIZIO = (id, nome, muscolo, sets) => ({
  id: id, nome: nome, muscolo: muscolo,
  prescrizione: { serie: String(sets), ripetizioni: "10", elencoSettimane: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => settimana(n, sets, "10")) }
});
const SCHEDE = [{
  codice: "A", nome: "Gambe",
  esercizi: [
    ESERCIZIO("s1", "Split_squat", "quadricipiti", 4),
    ESERCIZIO("s2", "Hip_thrust", "glutei", 4)
  ]
}];

test("244.5 il Riepilogo volume conta lo split squat fra i sinergici dei glutei", () => {
  const righe = righeDalleSchede(SCHEDE, {});
  const conto = contaSerieIntere(righe, { quante: 8 });
  const glutei = conto.distretti.find((d) => d.distretto === "Glutei");
  assert.ok(glutei, "i glutei devono stare in classifica");
  assert.equal(glutei.serie, 32, "hip thrust: 4 serie x 8 settimane = 32, non 64 (lo split squat non si conta due volte)");
  const sin = conto.secondari.find((d) => d.distretto === "Glutei");
  assert.ok(sin, "manca il conto sinergico dei glutei: " + JSON.stringify(conto.secondari.map((d) => d.distretto)));
  assert.equal(sin.serie, 32, "lo split squat porta 4 serie x 8 settimane ai glutei: " + sin.serie);
  assert.ok(sin.esercizi.map((x) => String(x).toLowerCase()).some((x) => x.indexOf("split") !== -1),
    "l'esercizio che porta le serie: " + sin.esercizi.join(", "));

  /* e la pagina del volume mostra lo stesso numero, non un secondo conto */
  const dom = new JSDOM("<!doctype html><body><div id=\"v\"></div></body>");
  const doc = dom.window.document;
  const box = doc.getElementById("v");
  renderVolume(doc, box, SCHEDE, { quante: 8, programma: "Prova" });
  const riga = box.querySelector('[data-distretto="Glutei"]');
  assert.ok(riga, "manca la riga dei glutei nel Riepilogo volume");
  assert.equal(riga.querySelector('[data-tcol="totale"]').textContent.trim(), "32",
    "il totale dei glutei nel volume non e' 32");
});

test("244.6 il pannello dei glutei elenca lo split squat fra i sinergici, con la scheda", () => {
  const righe = eserciziDelDistretto(SCHEDE, "Glutei", { settimana: 8, rotazione: ["A"] });
  const split = righe.find((r) => /split/i.test(r.nome));
  assert.ok(split, "lo split squat non compare fra gli esercizi dei glutei: " + righe.map((r) => r.nome).join(", "));
  assert.equal(split.ruolo, "secondario", "lo split squat e' un sinergico dei glutei, non un principale");
  assert.equal(split.scheda.codice, "A", "manca la scheda in cui sta");
  assert.equal(split.scheda.giorno, 1);
  assert.equal(split.prescrizione.testo, "4 \u00d7 10", "la prescrizione come sta scritta: " + split.prescrizione.testo);
  /* e l'hip thrust resta il principale */
  const hip = righe.find((r) => /hip/i.test(r.nome));
  assert.equal(hip.ruolo, "diretto");
});
