/* Guardia 194 \u2014 \u00abCurve di forza\u00bb, passo 53: da cruscotto a tre domande.
 *
 * Passo 45: la pagina diceva una cosa sola, il carico massimo per seduta.
 * Passo 48: quattro linguette sul mockup di Alice. Passo 53: al posto delle
 * quattro linguette, TRE domande \u2014 Sto migliorando?, Dove?, Cosa faccio? \u2014
 * ognuna con la frase-risposta come primo elemento.
 *
 * Qui si tiene fermo che:
 *  - il punto di una seduta \u00e8 il carico MASSIMO di quella seduta;
 *  - le sedute senza carico si dichiarano e non diventano zeri;
 *  - l'1RM resta calcolato nei dati ma NON compare in pagina;
 *  - le tre schede ci sono, si aprono e mostrano i numeri veri;
 *  - i numeri secondari stanno dietro \u00abDettagli\u00bb, non in prima fila;
 *  - la proposta \u00e8 UNA, segue una regola scritta in pagina ed \u00e8 dichiarata
 *    \u00abproposta, non piano deciso\u00bb;
 *  - dove il dato non c'\u00e8 (readiness, sonno, HRV, ciclo, settimana) la pagina
 *    lo DICHIARA, non lo inventa;
 *  - la mappa volume e gli omini del passo 52 sono gli stessi, solo spostati.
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

/* Quattro settimane, due esercizi: la panca sale, lo squat resta fermo. */
const palestra = (repsSquat) => {
  const r = repsSquat || 4;
  return [
    seduta("2026-10-05", [ex("Panca piana", [[60, 8], [60, 8], [60, 8]]), ex("Squat", [[100, r], [100, r], [100, r]])], { sc: "A", w: 1 }),
    seduta("2026-10-12", [ex("Panca piana", [[65, 8], [65, 8], [65, 8]]), ex("Squat", [[100, r], [100, r], [100, r]])], { sc: "A", w: 2 }),
    seduta("2026-10-19", [ex("Panca piana", [[70, 8], [70, 8], [70, 8]]), ex("Squat", [[100, r], [100, r], [100, r]])], { sc: "A", w: 3 }),
    seduta("2026-10-26", [ex("Panca piana", [[75, 8], [75, 8], [75, 8]]), ex("Squat", [[100, r], [100, r], [100, r]])], { sc: "A", w: 4 })
  ];
};

const crescita = () => [
  seduta("2026-10-05", [ex("Panca piana", [[60, 8], [60, 8], [60, 8]])], { w: 1 }),
  seduta("2026-10-12", [ex("Panca piana", [[65, 8], [65, 8], [65, 8]])], { w: 2 }),
  seduta("2026-10-19", [ex("Panca piana", [[70, 8], [70, 8], [70, 8]])], { w: 3 }),
  seduta("2026-10-26", [ex("Panca piana", [[75, 8], [75, 8], [75, 8]])], { w: 4 })
];

const clicca = (box, sel) => {
  const e = typeof sel === "string" ? box.querySelector(sel) : sel;
  assert.ok(e, "manca il bersaglio del clic: " + sel);
  e.dispatchEvent(new box.ownerDocument.defaultView.MouseEvent("click", { bubbles: true }));
  return e;
};

const conSchede = { schede: [{ codice: "A", nome: "Push", esercizi: [
  { nome: "Panca piana", prescrizione: { elencoSettimane: [
    { numero: 1, serie: "3", ripetizioni: "8", registrata: true },
    { numero: 2, serie: "3", ripetizioni: "8", registrata: true },
    { numero: 3, serie: "3", ripetizioni: "8", registrata: true }
  ] } }
] }] };

/* Un JSDOM solo per tutto il file: la pagina di B \u00e8 grossa e venti copie
 * sfondavano il tetto di memoria di node. Ogni prova ridisegna dentro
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
    seduta("2026-10-05", [ex("Panca piana", [[60, 8], [65, 6]])]),
    seduta("2026-10-12", [ex("Panca piana", [[70, 5]])])
  ]);
  assert.equal(c.esercizi.length, 1);
  const p = c.esercizi[0];
  assert.deepEqual(p.punti.map((x) => [x.data, x.kg]), [["2026-10-05", 65], ["2026-10-12", 70]]);
  assert.equal(p.delta, 5, "la differenza è la salita fra prima e ultima");
});

test("194.2 sedute senza carico: dichiarate, non zeri", () => {
  const c = curveDaiSedute([
    seduta("2026-10-05", [ex("Trazioni", [[null, 8]])]),
    seduta("2026-10-12", [ex("Panca piana", [[60, 8]])])
  ]);
  assert.equal(c.esercizi.length, 1, "solo l'esercizio col carico ha una curva");
  assert.equal(c.seduteSenza, 1, "la seduta senza carico si conta a parte");
  assert.equal(c.seriesenzaCarico, 1);
});

test("194.3 l'1RM resta calcolato (Epley, solo 1-12 rip) ma non \u00e8 il metro in pagina", () => {
  const c = curveDaiSedute([seduta("2026-10-05", [ex("Squat", [[100, 5], [80, 20]])])]);
  const punto = c.esercizi[0].ultima;
  assert.equal(punto.kg, 100, "il punto \u00e8 il massimo, non la serie pi\u00f9 pesante in assoluto");
  assert.equal(punto.e1rm, 116.7, "Epley su 100\u00d75: resta nei dati");
  const fuori = curveDaiSedute([seduta("2026-10-05", [ex("Curl", [[20, 20]])])]);
  assert.equal(fuori.esercizi[0].ultima.e1rm, null, "oltre 12 ripetizioni la stima non si fa");
});

test("194.4 la pagina vuota lo dice invece di mostrare un grafico finto", () => {
  const { box } = paginaNuova([], {});
  assert.match(box.textContent, /Nessuna seduta nel Logbook/);
  assert.equal(box.querySelector(".cf-grafico"), null, "senza dati non si disegna una linea");
});

test("194.5 tre schede, ognuna con la domanda come titolo", () => {
  const { box } = paginaNuova(palestra(), conSchede);
  const tabs = [...box.querySelectorAll(".cf-tab")];
  assert.deepEqual(tabs.map((b) => b.getAttribute("data-tab")), ["miglioro", "dove", "faccio"]);
  assert.deepEqual(tabs.map((b) => b.textContent.trim()), ["Sto migliorando?", "Dove?", "Cosa faccio?"]);
  assert.equal(box.getAttribute("data-linguetta"), "miglioro", "si apre sulla prima domanda");
  clicca(box, '[data-tab="dove"]');
  assert.equal(box.getAttribute("data-linguetta"), "dove");
  assert.ok(box.querySelector(".cf-tab.on").textContent.includes("Dove"));
  clicca(box, '[data-tab="faccio"]');
  assert.equal(box.getAttribute("data-linguetta"), "faccio");
  assert.equal(box.querySelectorAll(".cf-tab").length, 3, "le linguette sono tre, non quattro");
});

test("194.6 \u00abSto migliorando?\u00bb: la frase prima di tutto, una curva sola, due numeri", () => {
  const { box } = paginaNuova(palestra());
  const wrap = box.querySelector(".cf-wrap");
  assert.ok(wrap, "manca il corpo della scheda");
  assert.ok(wrap.firstElementChild.classList.contains("cf-risposta"),
    "il primo elemento \u00e8 la frase-risposta, non un numero");
  const frase = wrap.firstElementChild.textContent;
  assert.match(frase, /^S\u00ec/, "la risposta comincia con un s\u00ec, in chiaro");
  assert.match(frase, /4 settimane/, "quante settimane copre");
  /* Passo 108 — il verdetto si fa sui carichi: la frase lo dice e non usa il
   * volume come metro (il volume resta dichiarato come numero in pi\u00f9). */
  assert.match(frase, /carico \u00e8 salito su 1 esercizio su 2/, "su quante prove il carico \u00e8 salito");
  assert.match(frase, /chili/, "la frase dice su cosa si basa");
  assert.match(frase, /Il volume \u00e8 cambiato di/, "il volume resta dichiarato, non usato per il verdetto");

  /* Passo 99b — la foto 16 mette nella stessa scheda anche la stima 1RM (un
   * grafico suo): la curva del LAVORO resta una sola. */
  const grafici = box.querySelectorAll('.cf-grafico:not([data-grafico="rm"])');
  assert.equal(grafici.length, 1, "una sola curva del lavoro: niente grafici multipli");
  assert.equal(grafici[0].querySelectorAll("circle").length, 4, "un punto per settimana");

  const kpis = [...box.querySelectorAll(".cf-kpis .cf-k")];
  assert.equal(kpis.length, 2, "due numeri, non sei");
  const etichette = kpis.map((k) => k.querySelector(".cf-kl").textContent.trim());
  assert.deepEqual(etichette, ["Lavoro in pi\u00f9", "Esercizi migliorati"]);
  kpis.forEach((k) => assert.ok(k.querySelector(".cf-kn"), "sotto ogni numero la riga che lo spiega"));
  assert.match(kpis[0].textContent, /\+13,6%/, "la panca \u00e8 passata da 60 a 75 kg");
  assert.match(kpis[0].querySelector(".cf-kn").textContent, /prima e ultima seduta/);
  assert.match(kpis[1].textContent, /1 su 2/);
  assert.ok(!/distrett/i.test(kpis.map((k) => k.textContent).join(" ")), "niente percentuali sui distretti qui");
});

test("194.7 \u00abDove?\u00bb: l'interruttore a due voci, per esercizio di partenza", () => {
  const { box } = paginaNuova(palestra());
  clicca(box, '[data-tab="dove"]');
  const voci = [...box.querySelectorAll(".cf-sw")];
  assert.deepEqual(voci.map((b) => b.textContent.trim()), ["Per esercizio", "Per distretto"]);
  assert.ok(box.querySelector(".cf-sw.on").textContent.includes("Per esercizio"), "predefinito: per esercizio");
  assert.ok(box.querySelector(".cf-risposta"), "anche qui la frase-risposta viene prima");

  const righe = [...box.querySelectorAll(".cf-dove")];
  assert.equal(righe.length, 2, "una riga per esercizio");
  const panca = box.querySelector('.cf-dove[data-esercizio="Panca piana"]');
  assert.match(panca.querySelector(".cf-dove-dist").textContent, /Pettorali/, "il distretto \u00e8 scritto");
  assert.match(panca.querySelector(".cf-dove-kg").textContent, /60 kg \u00d7 8/, "il prima");
  assert.match(panca.querySelector(".cf-dove-kg").textContent, /\u2192/, "la freccia");
  assert.match(panca.querySelector(".cf-dove-kg").textContent, /75 kg \u00d7 8/, "il dopo");
  assert.match(panca.querySelector(".cf-dove-migl").textContent, /il tuo meglio in 8\u201310 rip: 60 kg \u2192 75 kg/,
    "il meglio nella fascia pi\u00f9 usata, in kg");
  assert.ok(panca.querySelector(".cf-gauge i").style.width, "la barra \u00e8 lunga quanto il miglioramento");
  const gettoni = [...panca.querySelectorAll(".cf-tok")].map((t) => t.getAttribute("data-gettone"));
  assert.deepEqual(gettoni, ["kg", "Reps", "Set", "Vol"], "solo +kg, +rep, +serie, +vol");
  const squat = box.querySelector('.cf-dove[data-esercizio="Squat"]');
  assert.match(squat.textContent, /0%|fermo/, "chi non sale non riceve una barra piena");
});

test("194.8 \u00abDove?\u00bb per distretto: la mappa del passo 52, spostata com'\u00e8", () => {
  const { box } = paginaNuova(palestra());
  clicca(box, '[data-tab="dove"]');
  clicca(box, '[data-dove="distretto"]');
  assert.ok(box.querySelector(".cf-sw.on").textContent.includes("Per distretto"));
  assert.equal(box.querySelectorAll(".cf-dove").length, 0, "la lista per esercizio lascia il posto alla mappa");

  const regioni = [...box.querySelectorAll(".cf-corpo [data-muscolo]")];
  assert.ok(regioni.length >= 24, "i due omini sono quelli di prima: " + regioni.length + " regioni");
  assert.ok(box.textContent.includes("FRONTALE") && box.textContent.includes("POSTERIORE"), "vista frontale e posteriore");
  assert.ok(box.querySelector('[data-distretto="Pettorali"]'), "le barre per distretto");
  assert.match(box.querySelector('[data-distretto="Pettorali"]').textContent, /dir\.\/sett/, "serie a settimana");

  const primo = box.querySelector(".cf-primario");
  assert.ok(primo, "un numero in prima fila");
  assert.match(primo.textContent, /serie a settimana/);
  assert.match(primo.querySelector(".cf-primario-spiega").textContent, /[\d,]+ dirette \+ [\d,]+ dove il muscolo aiuta/,
    "e sotto la riga che lo spiega in parole");
});

test("194.9 i numeri secondari stanno dietro \u00abDettagli\u00bb, non in prima fila", () => {
  const { box } = paginaNuova(palestra());
  clicca(box, '[data-tab="dove"]');
  clicca(box, '[data-dove="distretto"]');
  assert.ok(!box.textContent.includes("% indiretto"), "la percentuale indiretta non \u00e8 in vista");
  assert.equal(box.querySelector('.cf-chips [data-vista="ruoli"]'), null, "e nemmeno i ruoli muscolari");
  clicca(box, '[data-dettagli="chiusi"]');
  assert.ok(box.querySelector(".cf-dettagli"), "cliccando Dettagli si apre il pannello");
  const etichette = [...box.querySelectorAll(".cf-dettagli .cf-kl")].map((e) => e.textContent.trim());
  assert.deepEqual(etichette, ["Serie dir./sett", "Serie eff./sett", "% indiretto", "Distretti", "Top distretto", "Esercizi"]);
  assert.ok(box.textContent.includes("% indiretto"), "aperto, il numero c'\u00e8 ed \u00e8 dichiarato");
  assert.ok(box.querySelector('[data-vista="ruoli"]'), "e dentro ci sono anche i ruoli");
});

test("194.10 niente gergo in vista: e1RM, % indiretto, dose-risposta non ci sono", () => {
  const { box } = paginaNuova(palestra());
  /* Passo 99b — la carta della stima 1RM e' quella che Alice ha chiesto con la
   * foto 16, e li' la parola Epley e' la fonte del numero, dichiarata: fuori da
   * quella carta il gergo non entra. */
  const cartaRm = box.querySelector(".cf-rm-leg");
  assert.ok(cartaRm, "manca la carta della stima 1RM (foto 16)");
  const fuoriDallaCarta = () => box.textContent.replace(cartaRm.closest(".cf-card").textContent, "");
  assert.ok(!/e1RM|Epley/i.test(fuoriDallaCarta()), "scheda 1: stima del massimale fuori dalla sua carta");
  clicca(box, '[data-tab="dove"]');
  assert.ok(!/e1RM|Epley|% indiretto/i.test(fuoriDallaCarta()), "scheda 2 chiusa: niente gergo");
  clicca(box, '[data-tab="faccio"]');
  assert.ok(!/e1RM|Epley|% indiretto|dose-risposta/i.test(fuoriDallaCarta()), "scheda 3: nemmeno dietro la scheda atleta");
});

test("194.11 \u00abCosa faccio?\u00bb: la scheda della settimana e UNA proposta in fondo", () => {
  const { box } = paginaNuova(palestra(), conSchede);
  clicca(box, '[data-tab="faccio"]');
  assert.ok(box.querySelector(".cf-risposta"), "la frase-risposta apre la scheda");
  assert.ok(box.querySelector(".cf-riga-sett"), "il prescritto della settimana");
  assert.ok(box.textContent.includes("Fatto nell'ultima seduta"), "e quello che il Logbook ha registrato");
  assert.ok(box.textContent.includes("Scheda A"), "si pu\u00f2 scegliere la scheda");
  const sett = [...box.querySelectorAll(".cf-sett")];
  assert.ok(sett.length >= 8, "almeno otto settimane");
  clicca(box, '[data-settimana="2"]');
  assert.ok(box.querySelector(".cf-riga-sett u.now"), "la settimana scelta si accende");

  const card = box.querySelector(".cf-proposta");
  assert.ok(card, "la proposta \u00e8 una carta sola, in fondo");
  assert.equal(box.querySelectorAll(".cf-proposta").length, 1, "una sola proposta, non una lista");
  assert.match(card.textContent, /proposta, non piano deciso/, "dichiarata nel sottotitolo");
  assert.match(card.textContent, /La regola, scritta/, "e la regola \u00e8 scritta in pagina");
  assert.match(card.textContent, /non un piano deciso/, "ripetuto nella nota");
  assert.equal(card.nextElementSibling, null, "sta davvero in fondo alla scheda");
});

test("194.12 la proposta segue la regola: fermo \u2192 una serie in pi\u00f9", () => {
  const { box } = paginaNuova(palestra(4), conSchede);
  clicca(box, '[data-tab="faccio"]');
  const card = box.querySelector(".cf-proposta");
  assert.match(card.querySelector(".cf-proposta-h").textContent, /Squat/, "lo squat \u00e8 l'esercizio fermo");
  assert.match(card.querySelector(".cf-proposta-h").textContent, /\+1 serie/);
  assert.match(card.querySelector(".cf-proposta-testo").textContent, /Aggiungi 1 serie a settimana per due settimane/);
  assert.match(card.querySelector(".cf-proposta-perche").textContent, /3 settimane di fila senza un nuovo carico massimo/);
  assert.match(card.querySelector(".cf-proposta-regola").textContent, /\+2,5 kg/, "la regola dice anche l'altro caso");
});

test("194.13 se le ripetizioni sono al limite alto della fascia, la proposta \u00e8 +2,5 kg", () => {
  const { box } = paginaNuova(palestra(5), conSchede);
  clicca(box, '[data-tab="faccio"]');
  const card = box.querySelector(".cf-proposta");
  assert.match(card.querySelector(".cf-proposta-h").textContent, /\+2,5 kg/);
  assert.match(card.querySelector(".cf-proposta-testo").textContent, /da 100 kg a 102,5 kg/);
  assert.match(card.querySelector(".cf-proposta-testo").textContent, /5 ripetizioni/);
});

test("194.14 niente da proporre: la pagina lo dice invece di inventare", () => {
  const { box } = paginaNuova(crescita(), conSchede);
  clicca(box, '[data-tab="faccio"]');
  const card = box.querySelector(".cf-proposta");
  assert.match(card.textContent, /tutto in crescita, mantieni/i);
  assert.match(card.textContent, /non c'\u00e8 niente da cambiare/);
  assert.ok(!card.querySelector(".cf-proposta-h"), "nessun esercizio inventato");
});

test("194.15 senza la settimana nelle sedute, la curva va per seduta e lo dice", () => {
  const { box } = paginaNuova([
    seduta("2026-10-05", [ex("Panca piana", [[60, 8]])]),
    seduta("2026-10-12", [ex("Panca piana", [[65, 8]])])
  ]);
  assert.equal(box.querySelectorAll('.cf-grafico:not([data-grafico="rm"]) circle').length, 2, "un punto per seduta");
  assert.match(box.textContent, /non portano la settimana/, "la settimana che manca si dichiara");
  assert.match(box.textContent, /Lavoro a seduta/, "e la carta cambia nome, non inventa settimane");
});

test("194.16 la mappa volume conta a settimana, con le serie intere (passo 52)", () => {
  const d = datiCurve(palestra());
  assert.equal(d.mappa.settimane, 4, "quattro settimane con carico");
  assert.equal(d.mappa.setDiretti, 24, "panca e squat, 3 serie a settimana per 4 settimane");
  assert.equal(d.mappa.serieDiretteSettimana, 6, "24 serie dirette divise su 4 settimane");
  assert.equal(d.mappa.eserciziDistinti, 2, "i sinergici non gonfiano il conto");
  const spalle = d.distretti.find((x) => x.nome === "Spalle");
  assert.equal(spalle.esercizi, 0, "nessun esercizio ha Spalle come primario");
  assert.ok(spalle.sinergici >= 1, "la panca ci arriva come sinergico");
  assert.equal(spalle.diretteSettimana, 0);
  d.mappa.distretti.forEach((x) => {
    assert.equal(x.dirette, Math.round(x.dirette), "nessun decimale fra le dirette");
    assert.equal(x.indirette, Math.round(x.indirette), "nessun decimale fra le indirette");
  });
});

test("194.17 gli omini sono quelli del passo 51: regioni accese, mouse, scala", () => {
  const { box } = paginaNuova(palestra());
  clicca(box, '[data-tab="dove"]');
  clicca(box, '[data-dove="distretto"]');
  const petto = box.querySelector('.cf-corpo [data-muscolo="Pettorali"]');
  assert.ok(petto.classList.contains("acceso"), "chi ha serie \u00e8 acceso");
  assert.ok(petto.getAttribute("fill"), "e ha un colore dalla scala");
  const avambracci = box.querySelector('.cf-corpo [data-muscolo="Avambracci"]');
  assert.ok(avambracci.classList.contains("spento"), "senza serie resta spento, non colorato a zero");
  assert.equal(avambracci.getAttribute("fill"), null, "e non ha un colore finto");
  const tip = box.querySelector(".cf-anat-tip");
  assert.match(tip.textContent, /Passa il mouse su un muscolo/);
  petto.dispatchEvent(new box.ownerDocument.defaultView.MouseEvent("mouseenter"));
  assert.ok(petto.classList.contains("on"), "la regione si accende col mouse");
  assert.match(tip.textContent, /Pettorali/);
});

test("194.18 il catalogo vivo comanda: una categoria cambiata a mano vale anche qui", () => {
  const dom = domCondiviso || (domCondiviso = new JSDOM(pagina));
  const precedente = dom.window.BD_CATALOGO;
  dom.window.BD_CATALOGO = [{ n: "Leg extension", g: "Glutei" }, { n: "Panca piana", g: "Pettorali" }];
  const box = dom.window.document.getElementById("cv-real");
  renderCurvaForza(dom.window.document, box, [
    seduta("2026-10-05", [ex("Leg extension", [[40, 10]]), ex("Panca piana", [[60, 8]])], { w: 1 }),
    seduta("2026-10-12", [ex("Leg extension", [[45, 10]]), ex("Panca piana", [[65, 8]])], { w: 2 })
  ], {});
  clicca(box, '[data-tab="dove"]');
  clicca(box, '[data-dove="distretto"]');
  assert.equal(box.querySelector('[data-distretto="Quadricipiti"]'), null, "non resta nei Quadricipiti");
  clicca(box, '[data-distretto="Glutei"] .cf-dist-testa');
  assert.match(box.querySelector('[data-distretto="Glutei"] .cf-det').textContent, /Leg extension/,
    "conta nei Glutei, come nel Database");
  dom.window.BD_CATALOGO = precedente;
});

test("194.19 la guida \u00e8 riscritta per le tre schede, con i limiti dichiarati", () => {
  const { box } = paginaNuova(palestra());
  const guida = box.querySelector(".cf-guida");
  assert.ok(guida, "il tasto \u00abCome funziona\u00bb c'\u00e8 ancora");
  const punti = [...guida.querySelectorAll("p")];
  assert.equal(punti.length, 4, "tre punti (uno per scheda) + cosa la pagina non pu\u00f2 dire");
  assert.match(punti[0].textContent, /Sto migliorando\?/);
  assert.match(punti[1].textContent, /Dove\?/);
  assert.match(punti[2].textContent, /Cosa faccio\?/);
  assert.match(punti[3].textContent, /Readiness, sonno, HRV, ciclo, stress/);
});

test("194.20 le zone hanno confini espliciti: 1-6 forza, 7-12 ipertrofia, 13+ resistenza", () => {
  assert.equal(zonaDi(1), "forza");
  assert.equal(zonaDi(6), "forza");
  assert.equal(zonaDi(7), "ipertrofia");
  assert.equal(zonaDi(12), "ipertrofia");
  assert.equal(zonaDi(13), "resistenza");
  const d = datiCurve(palestra());
  assert.equal(d.conteggi.settimaneCoperte, 4, "quattro settimane scritte nelle sedute");
  assert.equal(d.settimane[0].set, 6, "Panca 3 serie + Squat 3 nella S1");
  assert.equal(d.settimane[0].volume, 60 * 8 * 3 + 100 * 4 * 3, "il lavoro della settimana \u00e8 kg \u00d7 rip");
});

test("194.21 il fumetto della Diva si riposiziona dopo il disegno e a ogni scheda", () => {
  const dom = new JSDOM(pagina);
  const doc = dom.window.document;
  let chiamate = 0;
  dom.window.BDDIVA = { sistema: () => { chiamate += 1; } };
  renderCurvaForza(doc, doc.getElementById("cv-real"), palestra(), {});
  assert.ok(chiamate >= 1, "dopo il primo disegno la Diva ricalcola il posto");
  const box = doc.getElementById("cv-real");
  box.querySelector('[data-tab="dove"]').click();
  assert.ok(chiamate >= 2, "e a ogni cambio di scheda");
  assert.match(pagina, /window\.BDDIVA=\{parla:parla,el:d,sistema:sistema\}/,
    "la pagina espone `sistema` (senza, il fumetto non si pu\u00f2 spostare)");
});

/* ================= passo 54 (b1.03): «Nomi da sistemare» ================= */

const fuoriCatalogo = () => [
  seduta("2026-10-05", [ex("Mystery press", [[40, 8], [40, 8]]), ex("Panca piana", [[60, 8]])], { w: 1 }),
  seduta("2026-10-12", [ex("Mystery press", [[45, 8], [45, 8]]), ex("Panca piana", [[65, 8]])], { w: 2 })
];

const apriDistretti = (box) => {
  clicca(box, '[data-tab="dove"]');
  clicca(box, '[data-dove="distretto"]');
};

test("194.22 un nome fuori catalogo con la categoria assegnata finisce nel distretto giusto", () => {
  const d = datiCurve(fuoriCatalogo(), { categorie: { "mystery press": "Dorsali" } });
  const strano = d.esercizi.find((e) => e.nome === "Mystery press");
  assert.equal(strano.distretto, "Dorsali", "la categoria assegnata vince sulla mappa dei muscoli");
  assert.deepEqual(d.nonRiconosciuti, [], "e non resta fra i non riconosciuti");
  assert.equal(d.distretti.find((x) => x.nome === "Dorsali").dirette, 4, "porta le sue 4 serie");

  const { box } = paginaNuova(fuoriCatalogo(), { categorie: { "mystery press": "Dorsali" } });
  apriDistretti(box);
  assert.equal(box.querySelector(".cf-nomi"), null, "senza nomi da sistemare il pannello non c'è");
  clicca(box, '[data-distretto="Dorsali"] .cf-dist-testa');
  assert.match(box.querySelector('[data-distretto="Dorsali"] .cf-det').textContent, /Mystery press/,
    "e in pagina sta nel distretto scelto");
});

test("194.23 senza assegnazione il nome resta in \u00abNon in catalogo\u00bb e il pannello lo elenca", () => {
  const { box } = paginaNuova(fuoriCatalogo());
  apriDistretti(box);
  assert.equal(box.querySelector('[data-distretto="Dorsali"]'), null, "senza categoria non finisce nei Dorsali");
  const testa = box.querySelector(".cf-nomi-testa");
  assert.ok(testa, "il pannello c'è");
  assert.match(testa.textContent, /Nomi da sistemare \(1\)/, "e dice quanti nomi mancano");
  assert.equal(box.querySelectorAll(".cf-nome-r").length, 0, "chiuso di partenza: nessuna riga finché non si apre");
  clicca(box, '[data-nomi="chiusi"]');
  const riga = box.querySelector('.cf-nome-r[data-nome="Mystery press"]');
  assert.ok(riga, "aperto, la riga del nome c'è");
  assert.match(riga.textContent, /4 serie registrate/, "con quante serie porta");
  const opzioni = [...riga.querySelectorAll("option")].map((o) => o.value);
  assert.equal(opzioni.length, 13, "la voce vuota + i dodici distretti di casa");
  ["Pettorali", "Dorsali", "Centro schiena", "Spalle", "Bicipiti", "Tricipiti",
    "Quadricipiti", "Femorali", "Glutei", "Polpacci", "Adduttori", "Addominali"].forEach((x) => {
    assert.ok(opzioni.indexOf(x) !== -1, "manca il distretto " + x);
  });
  assert.ok(riga.querySelector('[data-salva="Mystery press"]'), "e il tasto Salva");
  assert.match(box.textContent, /Se \u00e8 un esercizio nuovo, aggiungilo dal Database esercizi/);
  assert.ok(box.querySelector('[data-vai="database-esercizi"]'), "il tasto che apre il Database esercizi");
});

test("194.24 dopo l'assegnazione l'elenco si svuota e il nome compare nel distretto", async () => {
  const salvati = [];
  const { box } = paginaNuova(fuoriCatalogo(), {
    salvaDistretto: (nome, distretto) => {
      salvati.push([nome, distretto]);
      return Promise.resolve({ ok: true, versione: 4 });
    }
  });
  apriDistretti(box);
  clicca(box, '[data-nomi="chiusi"]');
  const riga = box.querySelector('.cf-nome-r[data-nome="Mystery press"]');
  const sel = riga.querySelector("select");
  sel.value = "Dorsali";
  clicca(box, riga.querySelector('[data-salva="Mystery press"]'));
  await new Promise((r) => setTimeout(r, 0));

  assert.deepEqual(salvati, [["Mystery press", "Dorsali"]], "salva il nome con il distretto scelto");
  assert.equal(box.querySelector(".cf-nomi"), null, "l'elenco si svuota: il pannello sparisce");
  assert.ok(box.querySelector('[data-distretto="Dorsali"]'), "e il distretto compare");
  clicca(box, '[data-distretto="Dorsali"] .cf-dist-testa');
  assert.match(box.querySelector('[data-distretto="Dorsali"] .cf-det').textContent, /Mystery press/,
    "con il nome dentro, non più fuori");
});

test("194.25 se il salvataggio non riesce, il nome resta e la pagina lo dice", async () => {
  const { box } = paginaNuova(fuoriCatalogo(), {
    salvaDistretto: () => Promise.reject(new Error("la progressione è cambiata nel frattempo"))
  });
  apriDistretti(box);
  clicca(box, '[data-nomi="chiusi"]');
  const riga = box.querySelector('.cf-nome-r[data-nome="Mystery press"]');
  riga.querySelector("select").value = "Glutei";
  clicca(box, riga.querySelector('[data-salva="Mystery press"]'));
  await new Promise((r) => setTimeout(r, 0));
  assert.match(box.querySelector(".cf-nomi-msg").textContent, /Non ho salvato/, "l'errore si vede in pagina");
  assert.ok(box.querySelector('.cf-nome-r[data-nome="Mystery press"]'), "e il nome resta da sistemare");
});
