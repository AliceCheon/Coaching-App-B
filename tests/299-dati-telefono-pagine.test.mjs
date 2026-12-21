/* Guardia 299 — le pagine leggono i dati del telefono, e dicono quando mancano.
 *
 * Alice, 21/12/2026: «Pianificazione: ha dati a cazzo di cane inventati»,
 * «Overview atleta: non legge i dati dal telefono», «Tutta la zona Alimentazione
 * (PC): non legge i dati del telefono», «Dashboard PC: ci sono zone che non
 * prendono i dati del telefono». E il vincolo di casa: quello che non arriva si
 * dichiara mancante, mai un numero di riempimento.
 *
 * Qui si tiene fermo che:
 *  1. il carico della settimana e il trend per distretto si contano dal Logbook
 *     (telefono compreso), sui CARICHI, e senza sedute non mostrano numeri;
 *  2. i riquadri «Sonno & passi» dicono i valori veri o che non sono arrivati;
 *  3. la card «Come ti senti dopo mangiato» legge il documento del giorno in
 *     entrambe le forme (campo col punto nel nome e mappa annidata);
 *  4. la Pianificazione dichiara quante sedute arrivano dal telefono;
 *  5. il ponte delle sedute non resta bloccato dopo una lettura fallita.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { datiCurve } from "../comune/curve-forza-dati.js";
import { caricoSettimana, lineaCarico, trendDistretti, pittaCarico, pittaTrend, pittaSonnoPassi, pittaDistrettiSpecializzazione } from "../comune/vista-dashboard-dati.js";
import { schermateDaDocumenti } from "../comune/checkin-telefono.js";
import { pittaNutrizione } from "../desktop/checkin-telefono-pc.js";
import { riepilogoSettimana } from "../comune/pianificazione-settimana.js";
import { renderPianificazione } from "../comune/vista-pianificazione.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const vistaPian = readFileSync(join(radice, "comune", "vista-pianificazione.js"), "utf8");
const sorgenteSedute = readFileSync(join(radice, "desktop", "sedute-telefono-pc.js"), "utf8");

const paginaDom = () => new JSDOM(pagina, { url: "https://alicecheon.github.io/Coaching-App-B/desktop/" }).window.document;
const seduta = (d, esercizi, extra) => Object.assign({ d, ex: esercizi }, extra || {});
const ex = (nome, serie) => ({ n: nome, np: nome, cs: serie });
const sett = () => [{ lettera: "A", esercizi: [] }];

test("299.1 il carico della settimana si conta dal Logbook, settimana per settimana", () => {
  const curve = datiCurve([
    seduta("2026-12-01", [ex("Panca piana", [[60, 10], [60, 10], [60, 10]])], { w: 1 }),
    seduta("2026-12-08", [ex("Panca piana", [[62.5, 10], [62.5, 10]])], { w: 2 }),
    seduta("2026-12-15", [ex("Panca piana", [[65, 8], [65, 8]])], { w: 3 })
  ]);
  const c = caricoSettimana(curve);
  assert.equal(c.calcolato, true);
  assert.equal(c.settimana, 3);
  assert.equal(c.kg, 65 * 8 * 2, "il carico dell'ultima settimana è kg × ripetizioni");
  assert.deepEqual(c.punti.map((p) => p.settimana), [1, 2, 3]);
  assert.equal(lineaCarico(c.punti, 170, 34).split(" ").length, 3);
});

test("299.2 senza sedute il carico non è zero: è dichiarato", () => {
  const c = caricoSettimana(datiCurve([]));
  assert.equal(c.calcolato, false);
  assert.match(c.motivo, /nessuna seduta con carichi/);
  assert.match(c.motivo, /telefono/, "deve dire da dove arriverebbero i kg");
  assert.equal(lineaCarico(c.punti, 170, 34), "");
});

test("299.3 il trend si legge sui carichi, per distretto, e dice chi sale", () => {
  const curve = datiCurve([
    seduta("2026-12-01", [ex("Panca piana", [[60, 8]])], { w: 1 }),
    seduta("2026-12-15", [ex("Panca piana", [[70, 8]])], { w: 3 })
  ]);
  const t = trendDistretti(curve);
  assert.equal(t.calcolato, true);
  const petto = t.righe.filter((r) => /Pettorali/i.test(r.nome))[0];
  assert.ok(petto, "il distretto della panca non c'è: " + JSON.stringify(t.righe));
  assert.ok(petto.pct > 10, "il carico è salito da 60 a 70: " + petto.pct);
  assert.ok(t.migliore && /Pettorali/i.test(t.migliore.nome));
});

test("299.4 la Dashboard non mostra più i numeri scritti a mano", () => {
  const doc = paginaDom();
  assert.ok(doc.querySelector('[data-ck-met="carico"]'), "il riquadro del carico non ha il suo identificatore");
  assert.equal(pagina.indexOf("14321"), -1, "il carico inventato è ancora nel foglio");
  assert.equal(pagina.indexOf("Petto 100%"), -1, "la pillola inventata del trend è ancora nel foglio");
  assert.equal(pagina.indexOf("+100%"), -1, "le righe finte del trend (+100%, +40%…) sono ancora nel foglio");
  assert.equal(pagina.indexOf("settimana 44"), -1, "il carico di «settimana 44» è ancora nel foglio");

  const conto = caricoSettimana(datiCurve([seduta("2026-12-15", [ex("Panca piana", [[65, 8]])], { w: 1 })]));
  pittaCarico(doc, conto);
  const riquadro = doc.querySelector('[data-ck-met="carico"]');
  assert.equal(riquadro.querySelector(".ck-met-v").textContent, "520", "65 kg × 8 ripetizioni, una serie");
  assert.match(riquadro.querySelector(".ck-met-n").textContent, /settimana 1/);

  pittaCarico(doc, caricoSettimana(datiCurve([])));
  assert.equal(riquadro.querySelector(".ck-met-v").textContent, "—", "senza sedute il riquadro deve stare a trattino");
  assert.match(riquadro.querySelector(".ck-met-n").textContent, /nessuna seduta con carichi/);
  assert.equal(riquadro.getAttribute("data-ck-carico"), "non-calcolato");
});

test("299.5 il trend senza carichi lo dice, e senza valori inventati", () => {
  const doc = paginaDom();
  pittaTrend(doc, trendDistretti(datiCurve([])));
  assert.equal(doc.querySelectorAll("[data-trend-distretto]").length, 0);
  assert.match(doc.querySelector("[data-ck-trend-pill]").textContent, /non calcolabile/);
  assert.match(doc.querySelector("[data-ck-vol-spec]").textContent, /non si calcola/);
  assert.match(doc.querySelector("[data-ck-trend-piede]").textContent, /Senza sedute con carichi/);
});

test("299.6 Sonno & passi: i valori veri, o la frase che dice che non sono arrivati", () => {
  const doc = paginaDom();
  const vuoto = pittaSonnoPassi(doc, null);
  assert.equal(vuoto.pieno, false);
  assert.match(doc.querySelector("[data-ck-sonnopassi]").textContent, /non sono ancora arrivati dal telefono/);

  const schermate = schermateDaDocumenti([{
    id: "2026-12-20",
    dato: {
      data: "2026-12-20", uid: "u1",
      "dettagli.passi": 8421,
      "dettagli.oreSonno": 7.5,
      "dettagli.sonno": 4
    }
  }]);
  assert.equal(pittaSonnoPassi(doc, schermate).pieno, true);
  const testo = doc.querySelector("[data-ck-sonnopassi]").textContent;
  assert.match(testo, /8\.421 passi/);
  assert.match(testo, /7,5 h di sonno/);
  assert.match(testo, /Dal telefono/);
});

test("299.7 «Come ti senti dopo mangiato» legge il documento del giorno, in tutte e due le forme", () => {
  const doc = paginaDom();
  const elencoPunto = [{
    id: "2026-12-19",
    dato: {
      data: "2026-12-19", uid: "u1",
      "dettagli.nutrizione": { data: "2026-12-19", fame: 6, gonfiore: 3, nota: "pane a cena" },
      "dettagli.questionario": { data: "2026-12-19", compliancePasti: 80 }
    }
  }];
  const elencoAnnidato = [{
    id: "2026-12-19",
    dato: { data: "2026-12-19", uid: "u1", dettagli: { nutrizione: { data: "2026-12-19", fame: 6 } } }
  }];
  [elencoPunto, elencoAnnidato].forEach((elenco) => {
    pittaNutrizione(doc, elenco);
    assert.equal(doc.querySelector("[data-nut-corpo]").hidden, false, "il corpo della card è rimasto nascosto");
    assert.equal(doc.querySelector('[data-nut-val="fame"]').textContent, "6");
    assert.match(doc.querySelector("[data-nut-frase]").textContent, /Dal telefono/);
  });
  /* Le voci che il telefono non ha non diventano zero. */
  assert.equal(doc.querySelector('[data-nut-val="voglie"]').textContent, "—");

  pittaNutrizione(doc, []);
  assert.equal(doc.querySelector("[data-nut-corpo]").hidden, true);
  assert.match(doc.querySelector("[data-nut-frase]").textContent, /Nessuna risposta dal telefono/);
});

test("299.8 la Pianificazione dichiara le sedute del telefono", () => {
  const r = riepilogoSettimana({
    programma: "Blocco", inizio: "2026-12-14", durata: 8, giorni: 4,
    schede: [{ codice: "A", nome: "Spinta", esercizi: [] }], rotazione: ["A"],
    sedute: [{ dateInput: "2026-12-15", sessionCode: "A" }], daTelefono: 1,
    oggi: "2026-12-16"
  });
  assert.equal(r.daTelefono, 1);
  const dom = new JSDOM("<!doctype html><html><body><div id='p'></div></body></html>");
  renderPianificazione(dom.window.document, dom.window.document.getElementById("p"), r);
  assert.match(dom.window.document.body.textContent, /arriva dal telefono/);

  const r0 = riepilogoSettimana({
    programma: "Blocco", inizio: "2026-12-14", durata: 8, giorni: 4,
    schede: [{ codice: "A", nome: "Spinta", esercizi: [] }], rotazione: ["A"],
    sedute: [], daTelefono: 0, oggi: "2026-12-16"
  });
  const dom0 = new JSDOM("<!doctype html><html><body><div id='p'></div></body></html>");
  renderPianificazione(dom0.window.document, dom0.window.document.getElementById("p"), r0);
  assert.match(dom0.window.document.body.textContent, /Nessuna seduta dal telefono/);
});

test("299.9 il ponte delle sedute riprova dopo un errore e ascolta il codice nuovo", () => {
  assert.match(sorgenteSedute, /if \(!esitoLetto \|\| esitoLetto\.stato === "errore"\) letturaFatta = "";/,
    "una lettura fallita blocca il ponte per sempre");
  assert.ok(sorgenteSedute.indexOf('"bd-codice-telefono"') !== -1, "il ponte non riparte quando si salva un codice nuovo");
  assert.ok(sorgenteSedute.indexOf("export function sintesiSedute") !== -1, "manca la sintesi per le pagine");
  assert.ok(vistaPian.indexOf("Nessuna seduta dal telefono") !== -1, "la Pianificazione non parla del ponte del telefono");
});

test("299.10 i distretti sotto il Rischio strutturale non sono più scritti a mano", () => {
  assert.equal(pagina.indexOf("Spalle, Quadricipiti, Femorali"), -1);
  const doc = paginaDom();
  pittaDistrettiSpecializzazione(doc, null);
  assert.match(doc.querySelector("[data-ck-spec-distretti]").textContent, /non calcolato da questa carta/);
});
