/* Guardia 194 (30/11/2026) — «Curve di forza», rifatta sul mockup di Alice.
 *
 * Passo 45: la pagina diceva una cosa sola, il carico massimo per seduta.
 * Passo 48: Alice ha portato un mockup con quattro linguette e ha chiesto di
 * farlo uguale (colori di B, via le cose ripetute). Qui si tiene fermo che:
 *  - il punto di una seduta è il carico MASSIMO di quella seduta;
 *  - le sedute senza carico si dichiarano e non diventano zeri;
 *  - l'1RM è una stima e si calcola solo fra 1 e 12 ripetizioni;
 *  - le quattro linguette esistono, si aprono e mostrano numeri veri;
 *  - dove il dato non c'è (readiness, sonno, HRV, ciclo, note per esercizio)
 *    la pagina lo DICHIARA, non lo inventa.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { curveDaiSedute, renderCurvaForza } from "../comune/vista-curva-forza.js";
import { datiCurve, zonaDi } from "../comune/curve-forza-dati.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");

const seduta = (d, esercizi, extra) => Object.assign({ d, ex: esercizi }, extra || {});
const ex = (nome, serie) => ({ n: nome, np: nome, cs: serie });

const conDati = () => [
  seduta("2026-10-05", [ex("Panca piana", [[60, 8, null, null], [65, 6, null, null]]), ex("Squat", [[100, 5, null, null]])], { sc: "A", w: 1 }),
  seduta("2026-10-12", [ex("Panca piana", [[65, 8, null, null]]), ex("Squat", [[105, 5, null, null]])], { sc: "A", w: 2 }),
  seduta("2026-10-19", [ex("Panca piana", [[70, 6, null, null]]), ex("Squat", [[110, 5, null, null]])], { sc: "B", w: 3 })
];

const conSchede = { schede: [{ codice: "A", nome: "Push", esercizi: [
  { nome: "Panca piana", prescrizione: { elencoSettimane: [
    { numero: 1, serie: "4", ripetizioni: "8", registrata: true },
    { numero: 2, serie: "4", ripetizioni: "8", registrata: true },
    { numero: 3, serie: "5", ripetizioni: "6", registrata: true }
  ] } }
] }] };

function paginaNuova(sedute, opzioni) {
  const dom = new JSDOM(pagina);
  const doc = dom.window.document;
  const box = doc.getElementById("cv-real");
  assert.ok(box, "la pagina ha il posto della curva");
  renderCurvaForza(doc, box, sedute, opzioni || {});
  return { doc, box };
}

test("194.1 un punto per seduta, col carico massimo di quella seduta", () => {
  const c = curveDaiSedute([
    seduta("2026-10-05", [ex("Panca piana", [[60, 8, null, null], [65, 6, null, null]])]),
    seduta("2026-10-12", [ex("Panca piana", [[70, 5, null, null]])])
  ]);
  assert.equal(c.esercizi.length, 1);
  const p = c.esercizi[0];
  assert.deepEqual(p.punti.map((x) => [x.data, x.kg]), [["2026-10-05", 65], ["2026-10-12", 70]]);
  assert.equal(p.prima.kg, 65);
  assert.equal(p.ultima.kg, 70);
  assert.equal(p.delta, 5, "la differenza è la salita fra prima e ultima");
});

test("194.2 sedute senza carico: dichiarate, non zeri", () => {
  const c = curveDaiSedute([
    seduta("2026-10-05", [ex("Trazioni", [[null, 8, null, null]])]),
    seduta("2026-10-12", [ex("Panca piana", [[60, 8, null, null]])])
  ]);
  assert.equal(c.esercizi.length, 1, "solo l'esercizio col carico ha una curva");
  assert.equal(c.esercizi[0].nome, "Panca piana");
  assert.equal(c.seduteSenza, 1, "la seduta senza carico si conta a parte");
  assert.equal(c.seduteConCarico, 1);
  assert.equal(c.seriesenzaCarico, 1);
});

test("194.3 l'1RM è una stima (Epley) e solo fra 1 e 12 ripetizioni", () => {
  const c = curveDaiSedute([seduta("2026-10-05", [ex("Squat", [[100, 5, null, null], [80, 20, null, null]])])]);
  const punto = c.esercizi[0].ultima;
  assert.equal(punto.kg, 100, "il punto è il massimo, non la serie più pesante in assoluto");
  assert.equal(punto.e1rm, 116.7, "Epley su 100×5: 100 × (1 + 5/30)");
  const fuori = curveDaiSedute([seduta("2026-10-05", [ex("Curl", [[20, 20, null, null]])])]);
  assert.equal(fuori.esercizi[0].ultima.e1rm, null, "oltre 12 ripetizioni la stima non si fa");
});

test("194.4 la pagina vuota lo dice invece di mostrare un grafico finto", () => {
  const { box } = paginaNuova([], {});
  assert.match(box.textContent, /Nessuna seduta nel Logbook/);
  assert.equal(box.querySelector(".cf-grafico"), null, "senza dati non si disegna una linea");
});

test("194.5 con i dati la curva si disegna, con legenda e tabella delle sedute", () => {
  const { box } = paginaNuova(conDati());
  assert.ok(box.querySelector(".cf-grafico"), "manca il grafico");
  assert.equal(box.querySelectorAll(".cf-grafico circle").length, 6, "tre punti per Panca, tre per Squat");
  const legenda = [...box.querySelectorAll(".cf-lg")].map((b) => b.getAttribute("data-serie"));
  assert.deepEqual(legenda.sort(), ["Panca piana", "Squat"], "la legenda elenca gli esercizi con carico");
  const righe = box.querySelectorAll("table.cf-tabella tbody tr");
  assert.equal(righe.length, 3, "la tabella ha una riga per seduta (le ultime otto)");
  assert.ok(box.textContent.includes("L'e1RM è una stima"), "la stima è dichiarata");
});

test("194.6 le linguette sono quattro e si aprono", () => {
  const { doc, box } = paginaNuova(conDati(), conSchede);
  const tabs = [...box.querySelectorAll(".cf-tab")].map((b) => b.getAttribute("data-tab"));
  assert.deepEqual(tabs, ["storica", "stimoli", "volume", "atleta"]);
  assert.equal(box.getAttribute("data-linguetta"), "storica");
  box.querySelector('[data-tab="stimoli"]').click();
  assert.equal(box.getAttribute("data-linguetta"), "stimoli");
  assert.ok(box.querySelector(".cf-tab.on").textContent.includes("Risposta"), "la linguetta accesa è quella aperta");
  assert.ok(doc.getElementById("cv-real") === box, "la pagina non viene ricostruita da zero");
});

test("194.7 risposta agli stimoli: serie per settimana, distretti e i limiti dichiarati", () => {
  const { box } = paginaNuova(conDati());
  box.querySelector('[data-tab="stimoli"]').click();
  assert.equal(box.querySelectorAll(".cf-barra").length, 3, "una barra per settimana");
  assert.ok(box.querySelectorAll(".cf-punto-e1rm").length >= 3, "un punto e1RM per settimana");
  assert.ok(box.textContent.includes("Dose-risposta per distretto"));
  assert.ok(box.textContent.includes("Dove non posso rispondere"), "i segnali che mancano si dichiarano");
  assert.ok(box.textContent.includes("Readiness"));
  assert.ok(box.textContent.includes("Sensibilità"), "la sensibilità è dichiarata come modello, non come dato");
});

test("194.8 mappa volume: bolle, zona accesa, riga cliccabile e riquadro dell'esercizio", () => {
  const { box } = paginaNuova(conDati());
  box.querySelector('[data-tab="volume"]').click();
  const bolle = box.querySelectorAll("[data-bolla]");
  assert.equal(bolle.length, 2, "una bolla per esercizio con ripetizioni e carico");
  box.querySelector('[data-bolla="Squat"]').dispatchEvent(new box.ownerDocument.defaultView.MouseEvent("click", { bubbles: true }));
  assert.ok(box.querySelector(".cf-info").textContent.includes("Squat"), "cliccando la bolla si accende l'esercizio");
  assert.ok(box.querySelector(".cf-info").textContent.includes("110 kg"), "il riquadro mostra il carico vero");
  const riga = box.querySelector('tr[data-esercizio="Panca piana"]');
  assert.ok(riga, "la tabella fa da selettore (una lista sola, non due)");
  box.querySelector('[data-zona="forza"]').click();
  assert.equal(box.querySelector('[data-zona="forza"]').className, "cf-chip on");
});

test("194.9 vista atleta: prescritto dalla scheda, fatto dal Logbook, nota una volta sola", () => {
  const { box } = paginaNuova(conDati(), conSchede);
  box.querySelector('[data-tab="atleta"]').click();
  assert.ok(box.textContent.includes("Scheda A"), "c'è il selettore delle schede");
  assert.ok(box.textContent.includes("Panca piana"), "l'esercizio della scheda");
  assert.ok(box.querySelector(".cf-riga-sett"), "la riga del prescritto settimana per settimana");
  assert.ok(box.textContent.includes("Fatto nell'ultima seduta"), "e quello che il Logbook ha registrato");
  assert.equal(box.querySelectorAll(".cf-ultima").length, 1, "la seduta si racconta una volta, non sotto ogni esercizio");
  const sett = [...box.querySelectorAll(".cf-sett")].map((b) => b.getAttribute("data-settimana"));
  assert.equal(sett[0], "0");
  assert.ok(sett.length >= 8, "almeno otto settimane, come il mockup");
  box.querySelector('[data-settimana="2"]').click();
  assert.ok(box.querySelector(".cf-riga-sett u.now"), "la settimana scelta si accende");
});

test("194.10 niente cose ripetute: i numeri del mockup stanno una volta sola", () => {
  const { box } = paginaNuova(conDati());
  assert.ok(!box.textContent.includes("Confronto periodi"), "il confronto periodi ripeteva i tre KPI: non c'è");
  assert.ok(!box.textContent.includes("Seleziona esercizi"), "la lista degli esercizi è fusa con la tabella");
  assert.ok(!box.textContent.includes("Progressione\n"), "la tabella «Progressione» del mockup è dentro l'unica tabella");
  const kpi = [...box.querySelectorAll(".cf-kl")].map((e) => e.textContent.trim());
  assert.equal(kpi.filter((k) => k === "e1RM medio").length, 1, "l'e1RM medio è un solo KPI, non due");
});

test("194.11 senza la settimana nella seduta, i conti per settimana si dichiarano impossibili", () => {
  const { box } = paginaNuova([
    seduta("2026-10-05", [ex("Panca piana", [[60, 8, null, null]])]),
    seduta("2026-10-12", [ex("Panca piana", [[65, 8, null, null]])])
  ]);
  box.querySelector('[data-tab="stimoli"]').click();
  assert.match(box.textContent, /non portano la settimana/);
  assert.equal(box.querySelectorAll(".cf-barra").length, 0, "nessuna barra inventata");
});

test("194.12 le zone hanno confini espliciti: 1-6 forza, 7-12 ipertrofia, 13+ resistenza", () => {
  assert.equal(zonaDi(1), "forza");
  assert.equal(zonaDi(6), "forza");
  assert.equal(zonaDi(7), "ipertrofia");
  assert.equal(zonaDi(12), "ipertrofia");
  assert.equal(zonaDi(13), "resistenza");
  const d = datiCurve(conDati());
  assert.equal(d.conteggi.settimaneCoperte, 3, "tre settimane scritte nelle sedute");
  assert.equal(d.settimane[0].set, 3, "Panca 2 serie + Squat 1 nella S1");
});
