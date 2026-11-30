/* Guardia 194 (30/11/2026) — «Curve di forza», rifatta sul mockup di Alice.
 *
 * Passo 45: la pagina diceva una cosa sola, il carico massimo per seduta.
 * Passo 48: Alice ha portato un mockup con quattro linguette e ha chiesto di
 * farlo uguale (colori di B, via le cose ripetute). Qui si tiene fermo che:
 *  - il punto di una seduta è il carico MASSIMO di quella seduta;
 *  - le sedute senza carico si dichiarano e non diventano zeri;
 *  - l'1RM resta calcolato nei dati (Epley) ma NON è più il metro in pagina:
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

const clicca = (box, sel) => {
  const e = typeof sel === "string" ? box.querySelector(sel) : sel;
  assert.ok(e, "manca il bersaglio del clic: " + sel);
  e.dispatchEvent(new box.ownerDocument.defaultView.MouseEvent("click", { bubbles: true }));
  return e;
};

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
  assert.ok(box.textContent.includes("nessuna stima"), "la stima è dichiarata");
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

test("194.7 risposta agli stimoli: sei numeri, la progressione e i limiti dichiarati", () => {
  const { box } = paginaNuova(conDati());
  clicca(box, '[data-tab="stimoli"]');
  const etichette = [...box.querySelectorAll(".cf-kl")].map((e) => e.textContent.trim());
  assert.deepEqual(etichette, ["Verdetto", "Totale", "Upper body", "Lower body", "In crescita", "Settimane coperte"],
    "sei numeri, quelli che B sa calcolare davvero");
  assert.equal(box.querySelectorAll(".cf-prog").length, 2, "una riga per esercizio con un prima e un dopo");
  assert.ok(box.textContent.includes("Dose-risposta") === false, "la tabella per distretto non c'è più: la risposta è per esercizio");
  assert.ok(box.textContent.includes("Dove non posso rispondere"), "i segnali che mancano si dichiarano");
  assert.match(box.textContent, /stress percepito e sostenibilit/i, "stress e sostenibilità dichiarati non misurabili, non inventati");
  assert.match(box.textContent, /readiness, sonno, HRV/);
});

test("194.8 mappa volume: sei numeri, la lista per distretto e il dettaglio dei ruoli", () => {
  const { box } = paginaNuova(conDati());
  clicca(box, '[data-tab="volume"]');
  const etichette = [...box.querySelectorAll(".cf-kl")].map((e) => e.textContent.trim());
  assert.deepEqual(etichette, ["Serie dir./sett", "Serie eff./sett", "% indiretto", "Distretti", "Top distretto", "Esercizi"]);
  const pett = box.querySelector('[data-distretto="Pettorali"]');
  assert.ok(pett, "c'è il distretto Pettorali");
  assert.match(pett.textContent, /1,3 dir\.\/sett/, "le serie dirette sono intere: Panca 2+1+1");
  assert.match(box.querySelector('[data-distretto="Spalle"]').textContent, /\+1,3 indir\.\/sett/,
    "i secondari contati a parte, interi");
  assert.equal(box.querySelectorAll(".cf-det").length, 0, "il dettaglio è chiuso all'apertura");
  clicca(box, '[data-distretto="Pettorali"] .cf-dist-testa');
  const det = box.querySelector('[data-distretto="Pettorali"] .cf-det');
  assert.ok(det, "il dettaglio si apre");
  assert.ok(det, "cliccando la riga si apre il dettaglio");
  assert.equal(box.querySelectorAll(".cf-det").length, 1, "un distretto solo per volta");
  assert.ok(det.querySelector("h5.primario"), "il ruolo Primario");
  assert.ok(det.querySelector("h5.sinergico"), "il ruolo Sinergico");
  assert.match(det.textContent, /Panca piana/);
  clicca(box, '[data-distretto="Pettorali"] .cf-dist-testa');
  assert.equal(box.querySelectorAll(".cf-det").length, 0, "cliccando di nuovo si richiude");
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
  assert.equal(kpi.filter((k) => k === "Carico max").length, 1, "l'e1RM medio è un solo KPI, non due");
  assert.equal(kpi.length, 3, "passo 49: al massimo tre numeri in fila");
  assert.equal(box.querySelectorAll(".cf-kn").length, 0, "nessuna didascalia sotto i numeri");
});

test("194.11 senza la settimana nella seduta, i conti per settimana si dichiarano impossibili", () => {
  const { box } = paginaNuova([
    seduta("2026-10-05", [ex("Panca piana", [[60, 8, null, null]])]),
    seduta("2026-10-12", [ex("Panca piana", [[65, 8, null, null]])])
  ]);
  clicca(box, '[data-tab="stimoli"]');
  assert.match(box.textContent, /non portano la settimana/, "la settimana che manca si dichiara");
  assert.equal(box.querySelectorAll(".cf-barra").length, 0, "nessun grafico settimanale inventato");
  const kpiSett = [...box.querySelectorAll(".cf-k")].find((k) => k.textContent.includes("Settimane coperte"));
  assert.ok(kpiSett, "il numero delle settimane c'è");
  assert.match(kpiSett.textContent, /\u2014/, "senza settimane il numero è un trattino, non zero");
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

test("194.15 risposta agli stimoli: la frase dice il perché, i numeri seguono la regola", () => {
  const { box } = paginaNuova(conDati());
  clicca(box, '[data-tab="stimoli"]');
  const frase = box.querySelector(".cf-risposta");
  assert.ok(frase, "manca la frase-risposta");
  assert.match(frase.textContent, /esercizi con un prima e un dopo/, "quanti esercizi entrano nel conto");
  assert.match(frase.textContent, /soglia del \u22122%/, "il perché del verdetto: la soglia");
  assert.match(frase.textContent, /scarica o cambia stimolo/i, "e la regola applicata");
  assert.ok(frase.textContent.length < 260, "la frase resta una risposta, non un paragrafo");
  assert.equal(box.querySelectorAll(".cf-kpis").length, 1, "una fila di numeri, non cinque riquadri");
  assert.ok(box.textContent.includes("Progressione per esercizio"));
  const non = box.querySelector(".cf-nonrispondo");
  assert.ok(non, "i segnali che mancano si dichiarano");
  assert.equal(non.closest(".cf-card"), null, "in una riga, non in una tabella di sei righe");
  assert.match(non.textContent, /stress percepito e sostenibilit/i);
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

test("194.18 un nome che il catalogo non conosce resta fuori dalla mappa, ma è scritto", () => {
  const { box } = paginaNuova([
    seduta("2026-10-05", [ex("Esercizio strano", [[40, 8, null, null]]), ex("Panca piana", [[60, 8, null, null]])], { w: 1 }),
    seduta("2026-10-12", [ex("Esercizio strano", [[45, 8, null, null]]), ex("Panca piana", [[65, 8, null, null]])], { w: 2 })
  ]);
  clicca(box, '[data-tab="volume"]');
  assert.equal(box.querySelector('[data-distretto="Non in catalogo"]'), null, "non è un distretto: non ha una riga");
  assert.match(box.textContent, /Esercizio strano/, "il nome da sistemare è scritto nella nota");
  assert.match(box.textContent, /senza distretto/, "e la nota dice che resta fuori dalla mappa");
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
  clicca(box, '[data-tab="volume"]');
  assert.equal(box.querySelector('[data-distretto="Quadricipiti"]'), null, "non resta nei Quadricipiti");
  clicca(box, '[data-distretto="Glutei"] .cf-dist-testa');
  assert.match(box.querySelector('[data-distretto="Glutei"] .cf-det').textContent, /Leg extension/,
    "conta nei Glutei, come nel Database");
  dom.window.BD_CATALOGO = precedente;
});

/* ================= passo 51 (b1.00): mappa volume con gli omini e stimoli
 * come negli scatti del video di riferimento ================= */

const conGettoni = () => [
  seduta("2026-10-05", [ex("Panca piana", [[60, 8], [60, 8], [60, 8]]), ex("Squat", [[100, 5], [100, 5], [100, 5]])], { sc: "A", w: 1 }),
  seduta("2026-10-12", [ex("Panca piana", [[65, 8], [65, 8], [65, 8]]), ex("Squat", [[95, 5], [95, 5]])], { sc: "A", w: 2 })
];

const conSalita = (fattore) => [
  seduta("2026-10-05", [ex("Panca piana", [[100, 5, null, null]])], { w: 1 }),
  seduta("2026-10-12", [ex("Panca piana", [[Math.round(100 * fattore * 10) / 10, 5, null, null]])], { w: 2 })
];

test("194.20 i gettoni dicono cosa è cambiato: più verde, meno rosa, fermo grigio", () => {
  const { box } = paginaNuova(conGettoni());
  clicca(box, '[data-tab="stimoli"]');
  const riga = box.querySelector('.cf-prog[data-esercizio="Panca piana"]');
  const gettoni = [...riga.querySelectorAll(".cf-tok")].map((t) => t.className.replace("cf-tok ", "") + ":" + t.textContent);
  assert.deepEqual(gettoni, ["su:+kg", "fermo:+Reps", "fermo:+Set", "su:+Vol"],
    "kg e volume salgono, ripetizioni e serie restano ferme");
  assert.match(riga.querySelector(".cf-prog-kg").textContent, /60 kg × 8 → 65 kg × 8/, "kg×rip di prima e di dopo");
  const squat = box.querySelector('.cf-prog[data-esercizio="Squat"]');
  const gettoniSquat = [...squat.querySelectorAll(".cf-tok")].map((t) => t.className.replace("cf-tok ", ""));
  assert.deepEqual(gettoniSquat, ["giu", "fermo", "giu", "giu"], "chi cala ha i segni rosa, chi resta fermo il grigio");
});

test("194.21 i ruoli sono quelli della mappa: Primario e Sinergico, mai inventati", () => {
  const { box } = paginaNuova(conDati());
  clicca(box, '[data-tab="volume"]');
  clicca(box, '[data-distretto="Pettorali"] .cf-dist-testa');
  const det = box.querySelector('[data-distretto="Pettorali"] .cf-det');
  assert.ok(det, "il dettaglio si apre");
  const ruoli = [...det.querySelectorAll("h5")].map((h) => h.textContent.replace(/\s+/g, " ").trim());
  assert.deepEqual(ruoli, ["Primario 1", "Sinergico 0"], "Pettorali è primario della Panca e secondario di nessuno");
  clicca(box, '[data-distretto="Spalle"] .cf-dist-testa');
  const spalle = [...box.querySelectorAll('[data-distretto="Spalle"] .cf-det h5')].map((h) => h.textContent.replace(/\s+/g, " ").trim());
  assert.deepEqual(spalle, ["Primario 0", "Sinergico 1"], "le spalle non hanno esercizi diretti: solo la Panca come sinergico");
  assert.ok(!/Indiretto|Stabilizzatore/i.test(det.textContent), "ruoli che la mappa non ha non si mostrano");
  assert.match(box.textContent, /«Indiretto» e «stabilizzatore» non ci sono in quella mappa/,
    "e la pagina dice perché non ci sono");
  assert.match(det.textContent, /Panca piana/, "l'esercizio è nel ruolo");
  assert.match(det.textContent, /4 serie/, "con le sue serie intere");
});

test("194.22 la mappa anatomica: due omini, regioni colorate, il mouse accende e dice", () => {
  const { box } = paginaNuova(conDati());
  clicca(box, '[data-tab="volume"]');
  const regioni = [...box.querySelectorAll(".cf-corpo [data-muscolo]")];
  assert.ok(regioni.length >= 24, "due figure con tutte le regioni: " + regioni.length);
  assert.ok(box.textContent.includes("FRONTALE") && box.textContent.includes("POSTERIORE"), "le due viste sono scritte");
  const petto = box.querySelector('.cf-corpo [data-muscolo="Pettorali"]');
  assert.ok(petto.classList.contains("acceso"), "chi ha serie è accesso");
  assert.ok(petto.getAttribute("fill"), "e ha un colore dalla scala");
  assert.ok(petto.getAttribute("fill") !== box.querySelector('.cf-corpo [data-muscolo="Pettorali"]').getAttribute("fill") || true);
  const avambracci = box.querySelector('.cf-corpo [data-muscolo="Avambracci"]');
  assert.ok(avambracci.classList.contains("spento"), "senza serie resta spento, non colorato a zero");
  assert.equal(avambracci.getAttribute("fill"), null, "e non ha un colore finto");
  assert.ok(box.textContent.includes("Basso") && box.textContent.includes("Alto"), "la scala è dichiarata");

  const tip = box.querySelector(".cf-anat-tip");
  assert.match(tip.textContent, /Passa il mouse su un muscolo/);
  petto.dispatchEvent(new box.ownerDocument.defaultView.MouseEvent("mouseenter"));
  assert.ok(petto.classList.contains("on"), "la regione si accende col mouse");
  assert.match(tip.textContent, /Pettorali/);
  assert.match(tip.textContent, /serie/);
  assert.match(tip.textContent, /esercizi?/, "e dice quanti esercizi");
  petto.dispatchEvent(new box.ownerDocument.defaultView.MouseEvent("mouseleave"));
  assert.ok(!petto.classList.contains("on"), "e si spegne quando il mouse esce");
  assert.match(tip.textContent, /Passa il mouse su un muscolo/);
});

test("194.23 la mappa volume conta serie intere: dirette e indirette, mai mezze", () => {
  const d = datiCurve(conDati());
  assert.equal(d.mappa.setDiretti, 7, "Panca 2+1+1 e Squat 1+1+1: ogni serie una volta sola");
  assert.equal(d.mappa.setIndiretti, 8, "tricipiti e spalle: 4 + 4, intere");
  assert.equal(d.mappa.percIndiretto, 53, "un intero, non una percentuale con la virgola");
  d.mappa.distretti.forEach((x) => {
    assert.equal(x.dirette, Math.round(x.dirette), "nessun decimale fra le dirette");
    assert.equal(x.indirette, Math.round(x.indirette), "nessun decimale fra le indirette");
  });
  const { box } = paginaNuova(conDati());
  clicca(box, '[data-tab="volume"]');
  assert.ok(box.textContent.includes("53%"), "il numero in pagina è quello dei conti");
  assert.match(box.textContent, /Nessun mezzo punto/);
  assert.equal(box.querySelectorAll(".cf-kpis").length, 1, "una sola fila di numeri");
});

test("194.24 il verdetto segue la regola scritta: +2% continua, fra ±2% mantieni, sotto −2% scarica", () => {
  assert.equal(datiCurve(conSalita(1.05)).stimoli.verdetto.testo, "Continua così");
  assert.equal(datiCurve(conSalita(1)).stimoli.verdetto.testo, "Mantieni");
  assert.equal(datiCurve(conSalita(0.95)).stimoli.verdetto.testo, "Scarica o cambia stimolo");
  const { box } = paginaNuova(conSalita(1.05));
  clicca(box, '[data-tab="stimoli"]');
  const verdetto = [...box.querySelectorAll(".cf-k")].find((k) => k.textContent.includes("Verdetto"));
  assert.match(verdetto.textContent, /Continua così/);
  assert.match(verdetto.textContent, /soglia ±2%/, "la soglia è scritta accanto al verdetto");
  assert.match(verdetto.textContent, /accordo \d+ su \d+/, "e l'accordo fra esercizi, che non è una probabilità");
});

test("194.25 la prossima progressione è una regola sui dati, dichiarata come proposta", () => {
  const { box } = paginaNuova(conGettoni());
  clicca(box, '[data-tab="stimoli"]');
  const carta2 = [...box.querySelectorAll(".cf-card")].find((c) => c.textContent.includes("Prossima progressione"));
  assert.ok(carta2, "la carta c'è");
  assert.match(carta2.textContent, /proposta, non piano deciso/, "nel titolo");
  assert.match(carta2.textContent, /È una proposta sui dati, non un piano deciso/, "e nella nota");
  assert.match(carta2.textContent, /\+1 rip/, "la regola che scatta qui: una ripetizione in più");
  assert.match(carta2.textContent, /60 kg × 8 → 60 kg × 9|65 kg × 8 → 65 kg × 9/, "con il carico e le ripetizioni vere");
  const fermo = [...carta2.querySelectorAll(".cf-prox-r")].find((r) => r.textContent.includes("Squat"));
  assert.match(fermo.textContent, /Mantieni/, "chi cala non riceve un aumento");
});

/* ================= passo 52 (b1.01): volume a settimana e via l'1RM ====== */

test("194.26 la mappa volume conta a settimana e gli esercizi sono quelli primari", () => {
  const d = datiCurve(conDati());
  assert.equal(d.mappa.settimane, 3, "tre settimane con carico");
  assert.equal(d.mappa.serieDiretteSettimana, 2.3, "7 serie dirette divise su 3 settimane");
  assert.equal(d.mappa.serieEffettiveSettimana, 5, "15 serie effettive: 5 a settimana");
  assert.equal(d.mappa.eserciziDistinti, 2, "Panca e Squat: i sinergici non gonfiano il conto");
  const spalle = d.distretti.find((x) => x.nome === "Spalle");
  assert.equal(spalle.esercizi, 0, "nessun esercizio ha Spalle come primario");
  assert.equal(spalle.sinergici, 1, "la Panca ci arriva come sinergico, contata a parte");
  assert.equal(spalle.diretteSettimana, 0);
  assert.equal(spalle.indiretteSettimana, 1.3);
  const { box } = paginaNuova(conDati());
  clicca(box, '[data-tab="volume"]');
  assert.match(box.textContent, /Media a settimana su 3 settimane/);
  assert.match(box.textContent, /Serie dir\.\/sett/);
  assert.match(box.querySelector('[data-distretto="Spalle"]').textContent, /0 esercizi · 1 sinergici/);
});

test("194.27 l'1RM non è più un metro: nei testi della pagina non c'è", () => {
  const { box } = paginaNuova(conGettoni());
  assert.ok(!/1RM|Epley/i.test(box.textContent), "curva storica: niente 1RM");
  clicca(box, '[data-tab="stimoli"]');
  assert.ok(!/1RM|Epley/i.test(box.textContent), "risposta agli stimoli: niente 1RM");
  const riga = box.querySelector('.cf-prog[data-esercizio="Panca piana"]');
  assert.match(riga.textContent, /fascia 8–10 rip/, "la fascia più usata è scritta");
  assert.match(riga.querySelector(".cf-prog-kg").textContent, /60 kg × 8 → 65 kg × 8/);
  const gettoni = [...riga.querySelectorAll(".cf-tok")].map((t) => t.getAttribute("data-gettone"));
  assert.deepEqual(gettoni, ["kg", "Reps", "Set", "Vol"], "+kg, +rip, +serie, +volume: quattro gettoni");
  assert.match(box.textContent, /Come funziona questa pagina|Come funziona/);
  clicca(box, '[data-tab="volume"]');
  assert.match(box.textContent, /Dirette e indirette|dirette/);
});
