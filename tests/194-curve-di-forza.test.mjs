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

/* Un JSDOM solo per tutto il file: la pagina di B è grossa e diciassette
 * copie sfondavano il tetto di memoria di node. Ogni prova ridisegna dentro
 * `#cv-real` con uno stato nuovo, quindi le prove restano indipendenti. */
let domCondiviso = null;
function paginaNuova(sedute, opzioni) {
  if (!domCondiviso) domCondiviso = new JSDOM(pagina);
  const doc = domCondiviso.window.document;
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
  assert.match(box.textContent, /sensibilità/i, "la sensibilità è dichiarata come modello, non come dato");
});

test("194.8 mappa volume: bolle, esercizio già acceso, riga cliccabile e zona", () => {
  const { box } = paginaNuova(conDati());
  box.querySelector('[data-tab="volume"]').click();
  const bolle = box.querySelectorAll("[data-bolla]");
  assert.equal(bolle.length, 2, "una bolla per esercizio con ripetizioni e carico");
  /* Passo 49 — all'apertura si accende da sola l'esercizio con più serie:
   * la carta non deve sembrare vuota con «Nessun esercizio scelto». */
  assert.ok(!box.textContent.includes("Nessun esercizio scelto"), "la mappa non si apre vuota");
  assert.ok(box.querySelector(".cf-info").textContent.includes("Squat"), "parte acceso l'esercizio con più serie");
  assert.ok(box.querySelector(".cf-info").textContent.includes("110 kg"), "il riquadro mostra il carico vero");
  box.querySelector('[data-bolla="Panca piana"]').dispatchEvent(new box.ownerDocument.defaultView.MouseEvent("click", { bubbles: true }));
  assert.ok(box.querySelector(".cf-info").textContent.includes("Panca piana"), "cliccando un'altra bolla si cambia esercizio");
  assert.ok(box.querySelector('tr[data-esercizio="Panca piana"]'), "la tabella fa da selettore (una lista sola, non due)");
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
  assert.equal(kpi.length, 3, "passo 49: al massimo tre numeri in fila");
  assert.equal(box.querySelectorAll(".cf-kn").length, 0, "nessuna didascalia sotto i numeri");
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

/* ---------------- passo 49: meno numeri, una risposta per linguetta ------- */

test("194.13 curva storica: la frase-risposta viene prima dei numeri", () => {
  const { box } = paginaNuova(conDati());
  const frase = box.querySelector(".cf-risposta");
  assert.ok(frase, "manca la risposta in chiaro");
  assert.match(frase.textContent, /Dal 05\/10 al 19\/10/, "le due date del periodo");
  assert.match(frase.textContent, /\+/, "la variazione in percentuale");
  assert.match(frase.textContent, /kg/, "i due valori in chili");
  /* la frase sta sopra il grafico e sopra i numeri */
  const ordine = [...box.querySelectorAll(".cf-risposta, .cf-grafico, .cf-kpis")];
  assert.deepEqual(ordine.map((e) => (e.getAttribute("class") || "").split(" ")[0]),
    ["cf-risposta", "cf-grafico", "cf-kpis"]);
  /* etichette corte: «e1RM medio» va bene (dice che è una media), una
   * didascalia no. */
  const etichette = [...box.querySelectorAll(".cf-kl")].map((e) => e.textContent.trim());
  etichette.forEach((l) => assert.ok(l.length <= 12 && l.split(/\s+/).length <= 2,
    "etichetta troppo lunga: " + l));
});

test("194.14 le due file di tasti Periodo/Metrica sono sparite, resta un tasto solo", () => {
  const { box } = paginaNuova(conDati());
  assert.equal(box.querySelectorAll('[data-metrica]').length, 0, "la metrica non è più un controllo");
  const periodi = [...box.querySelectorAll("[data-periodo]")];
  assert.equal(periodi.length, 1, "un solo tasto per il periodo, accanto al titolo del grafico");
  assert.equal(periodi[0].getAttribute("data-periodo"), "0", "parte da tutto il periodo");
  assert.ok(periodi[0].closest(".cf-card"), "il tasto sta nella carta del grafico");
  assert.ok(!box.textContent.includes("PERIODO"), "la fila con l'etichetta PERIODO non c'è");
  periodi[0].click();
  const dopo = box.querySelector("[data-periodo]");
  assert.equal(dopo.getAttribute("data-periodo"), "8", "cliccando si passa alle ultime 8 settimane");
  assert.match(dopo.textContent, /Periodo: 8 settimane/);
});

test("194.15 risposta agli stimoli: una frase e un grafico, non cinque riquadri", () => {
  const { box } = paginaNuova(conDati());
  box.querySelector('[data-tab="stimoli"]').click();
  const frase = box.querySelector(".cf-risposta");
  assert.ok(frase, "manca la frase-risposta");
  assert.match(frase.textContent, /serie sono passate da/, "i numeri di serie stanno nella frase");
  assert.match(frase.textContent, /1RM medio della settimana è passato/, "e quelli della forza pure");
  assert.equal(box.querySelectorAll(".cf-kpis").length, 0, "la fila dei cinque KPI è stata tolta");
  assert.ok(box.querySelector(".cf-grafico"), "il grafico resta");
  assert.ok(box.textContent.includes("Dose-risposta per distretto"), "la tabella per distretto resta");
  const non = box.querySelector(".cf-nonrispondo");
  assert.ok(non, "i segnali che mancano si dichiarano");
  assert.equal(non.closest(".cf-card"), null, "in una riga, non in una tabella di sei righe");
  assert.match(non.textContent, /Readiness, sonno, HRV/);
  assert.match(non.textContent, /sensibilità/i);
});

test("194.16 la Lettura non ripete i numeri della frase e dei riquadri", () => {
  const { box } = paginaNuova(conDati());
  const frase = box.querySelector(".cf-risposta").textContent;
  const kpi = [...box.querySelectorAll(".cf-kv")].map((e) => e.textContent.trim());
  const punti = [...box.querySelectorAll(".cf-coach li")].slice(0, 3).map((e) => e.textContent);
  assert.ok(punti.length <= 3, "la Lettura ha al massimo tre punti");
  assert.equal(new Set(punti).size, punti.length, "i tre punti dicono cose diverse");
  const sopra = (frase.match(/\d+(?:,\d+)? kg|\d+(?:,\d+)?%/g) || []).concat(kpi);
  punti.forEach((p) => {
    sopra.forEach((v) => {
      assert.ok(!p.includes(v), "il punto ripete «" + v + "», che è già scritto sopra: " + p);
    });
  });
  assert.ok(box.querySelector(".cf-verdetto"), "il verdetto resta");
});

test("194.17 il fumetto della Diva si riposiziona dopo il disegno e a ogni linguetta", () => {
  const dom = new JSDOM(pagina);
  const doc = dom.window.document;
  let chiamate = 0;
  dom.window.BDDIVA = { sistema: () => { chiamate += 1; } };
  renderCurvaForza(doc, doc.getElementById("cv-real"), conDati(), {});
  assert.ok(chiamate >= 1, "dopo il primo disegno la Diva ricalcola il posto");
  const box = doc.getElementById("cv-real");
  box.querySelector('[data-tab="stimoli"]').click();
  assert.ok(chiamate >= 2, "e a ogni cambio di linguetta");
  assert.match(pagina, /window\.BDDIVA=\{parla:parla,el:d,sistema:sistema\}/,
    "la pagina espone `sistema` (senza, il fumetto non si può spostare)");
});

test("194.18 un nome che il catalogo non conosce va in fondo, spiegato, non in cima", () => {
  const { box } = paginaNuova([
    seduta("2026-10-05", [ex("Esercizio strano", [[40, 8, null, null]]), ex("Panca piana", [[60, 8, null, null]])], { w: 1 }),
    seduta("2026-10-12", [ex("Esercizio strano", [[45, 8, null, null]]), ex("Panca piana", [[65, 8, null, null]])], { w: 2 })
  ]);
  box.querySelector('[data-tab="stimoli"]').click();
  const righe = [...box.querySelectorAll(".cf-tabella tbody tr")];
  assert.ok(righe.length >= 2, "la tabella dei distretti ha le righe");
  const ultima = righe[righe.length - 1];
  assert.match(ultima.textContent, /Non in catalogo/, "il gruppo senza distretto sta in fondo e si chiama così");
  assert.match(ultima.textContent, /non calcolabile/, "e non finge un verdetto");
  assert.match(box.textContent, /Esercizio strano/, "il nome da sistemare è scritto nella nota");
});

test("194.19 il catalogo vivo comanda: una categoria cambiata a mano vale anche qui", () => {
  /* «Leg extension» è Quadricipiti nella mappa dei muscoli; Alice l'ha
   * spostata in Glutei nel Database, e la curva deve seguire il Database. */
  const dom = domCondiviso || (domCondiviso = new JSDOM(pagina));
  const precedente = dom.window.BD_CATALOGO;
  dom.window.BD_CATALOGO = [
    { n: "Leg extension", g: "Glutei" },
    { n: "Panca piana", g: "Pettorali" }
  ];
  const box = dom.window.document.getElementById("cv-real");
  renderCurvaForza(dom.window.document, box, [
    seduta("2026-10-05", [ex("Leg extension", [[40, 10, null, null]]), ex("Panca piana", [[60, 8, null, null]])], { w: 1 }),
    seduta("2026-10-12", [ex("Leg extension", [[45, 10, null, null]]), ex("Panca piana", [[65, 8, null, null]])], { w: 2 })
  ], {});
  box.querySelector('[data-tab="stimoli"]').click();
  const nomi = [...box.querySelectorAll(".cf-tabella tbody tr td.en")].map((e) => e.textContent.trim());
  assert.ok(nomi.indexOf("Glutei") > -1, "Leg extension conta nei Glutei, come nel Database: " + nomi.join(" · "));
  assert.equal(nomi.indexOf("Quadricipiti"), -1, "non resta nei Quadricipiti");
  dom.window.BD_CATALOGO = precedente;
});
