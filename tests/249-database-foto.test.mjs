/* Guardia 249 (passo 106) — il Database esercizi nella forma della foto 11.
 *
 * La foto chiede sei colonne che il catalogo non ha: CODICE, ATTREZZO, SERIE,
 * ULTIMO CARICO. Qui si prova che ognuna ha la sua regola, che la regola è
 * scritta in pagina, e che la tab fa quello che la foto mostra: filtro per
 * gruppo, ricerca che trova anche per attrezzo, ordinamento, zebre, la carta
 * del gruppo con le due sagome accese, il dettaglio che si apre sulla riga.
 *
 *  249.1  il codice è del gruppo + il progressivo alfabetico, e un riordino
 *         non lo cambia (né nel modulo né in tabella)
 *  249.2  l'attrezzo si deduce dal nome; se il nome non lo dice, «non indicato»
 *  249.3  la serie è quella prescritta nella scheda (la più frequente), con la
 *         settimana e la scheda dichiarate nel titolo della cella
 *  249.4  l'ultimo carico è l'ultima seduta CON un carico, con la data accanto;
 *         una seduta senza carico più recente non lo sostituisce; senza seduta
 *         resta il trattino e mai lo zero
 *  249.5  la riga senza scheda e senza logbook: due trattini
 *  249.6  in pagina: filtro per gruppo, ricerca per attrezzo, ordinamento,
 *         zebre, conteggi
 *  249.7  la carta del gruppo: nome, sagome di comune/sagoma/, gruppo acceso;
 *         i gruppi senza forma (bicipiti, adduttori) lo dicono a parole
 *  249.8  il dettaglio si apre sulla riga (il pannello di sempre) e porta
 *         codice, attrezzo, set base e TUT che stavano nelle colonne tolte
 *  249.9  le tre regole sono scritte sotto la tabella, e la pagina non ha più
 *         le colonne vecchie (BS, Overlap, TUT/REC)
 */

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import {
  attrezzoDaNome,
  mappaCodici,
  codiceDi,
  seriePrescritta,
  ultimoCarico,
  testoCarico,
  testoData,
  giorniDa,
  indiceCarichi,
  indiceSerie,
  gruppiPresenti,
  SENZA_ATTREZZO,
  TRATTINO
} from "../comune/database-esercizi.js";
import { collegaDatabaseEsercizi } from "../comune/vista-database-esercizi.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const PAGINA = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const VISTA = readFileSync(join(radice, "comune", "vista-database-esercizi.js"), "utf8");

/* Le schede come le consegna la pagina (schede v2 normalizzate): nome, e per
 * ogni esercizio le settimane scritte. */
const SCHEDE = [
  {
    codice: "A",
    nome: "Spinta",
    esercizi: [
      {
        nome: "Croci_ai_cavi",
        prescrizione: {
          elencoSettimane: [
            { numero: 1, serie: "3", ripetizioni: "10", registrata: true },
            { numero: 2, serie: "3", ripetizioni: "10", registrata: true },
            { numero: 3, serie: "4", ripetizioni: "8", registrata: true }
          ]
        }
      },
      { nome: "Panca_piana", prescrizione: { elencoSettimane: [{ numero: 1, serie: "4", registrata: true }] } }
    ]
  },
  {
    codice: "B",
    nome: "Tirata",
    esercizi: [
      {
        nome: "Croci ai cavi",
        prescrizione: { elencoSettimane: [{ numero: 1, serie: "3", registrata: true }] }
      }
    ]
  }
];

/* Le sedute come le consegna il Logbook: data italiana, esercizi con i nomi
 * veri e le serie come [kg, rip, rpe, rir]. L'ultima ha l'esercizio ma senza
 * carico: non deve diventare «l'ultimo carico». */
const SEDUTE = [
  { d: "01/12/2026", ex: [{ n: "Croci ai cavi", cs: [[20, 12], [20, 12]] }] },
  { d: "08/12/2026", ex: [{ n: "Croci_ai_cavi", cs: [[22.5, 10], [null, 10]] }] },
  { d: "12/12/2026", ex: [{ n: "Croci ai cavi", cs: [[null, 15]] }] },
  { d: "10/12/2026", ex: [{ n: "Panca piana", cs: [[60, 8], [65, 6]] }] }
];

function pagina() {
  const dom = new JSDOM(PAGINA, { url: "http://localhost/desktop/index.html" });
  const win = dom.window;
  const api = collegaDatabaseEsercizi(win, { schede: SCHEDE, sedute: SEDUTE, oggi: new Date(2026, 11, 15) });
  return { win, doc: win.document, api };
}

function riga(doc, nome) {
  return doc.querySelector('#db-body tr.riga[data-n="' + nome + '"]');
}

function visibili(doc) {
  return Array.from(doc.querySelectorAll("#db-body tr.riga")).filter((tr) => tr.style.display !== "none");
}

/* ------------------------------------------------------------------ 249.1 */

test("249.1 il codice è gruppo + progressivo alfabetico, e un riordino non lo cambia", () => {
  const voci = [
    { n: "Panca piana bilanciere", g: "Petto" },
    { n: "Croci ai cavi", g: "Petto" },
    { n: "Chest press", g: "Petto" },
    { n: "Squat bilanciere", g: "Quadricipiti" },
    { n: "Leg press 45°", g: "Quadricipiti" }
  ];
  const mappa = mappaCodici(voci);
  /* Dentro il gruppo l'ordine è il nome normalizzato: chest < croci < panca. */
  assert.equal(codiceDi(mappa, "Chest press", "Petto"), "BB-PET-01");
  assert.equal(codiceDi(mappa, "Croci ai cavi", "Petto"), "BB-PET-02");
  assert.equal(codiceDi(mappa, "Panca piana bilanciere", "Petto"), "BB-PET-03");
  assert.equal(codiceDi(mappa, "Leg press 45°", "Quadricipiti"), "BB-QUA-01");
  assert.equal(codiceDi(mappa, "Squat bilanciere", "Quadricipiti"), "BB-QUA-02");
  /* Un «Q» che è un adduttore ha un codice suo, non quello del quadricipite. */
  assert.equal(codiceDi(mappaCodici([{ n: "Adduttori macchinario", g: "Adduttori" }]), "Adduttori macchinario", "Adduttori"), "BB-ADU-01");

  /* Il riordino: la stessa lista al rovescio dà gli stessi codici. */
  const rovescio = mappaCodici(voci.slice().reverse());
  voci.forEach((v) => assert.equal(codiceDi(rovescio, v.n, v.g), codiceDi(mappa, v.n, v.g), "il codice è cambiato con l'ordine: " + v.n));

  /* E in tabella: si ordina per nome e i codici restano quelli di prima. */
  const { doc } = pagina();
  const prima = new Map();
  doc.querySelectorAll("#db-body tr.riga").forEach((tr) => prima.set(tr.getAttribute("data-n"), tr.querySelector("td.cod").textContent));
  doc.querySelector('.db-ord[data-ord="nm"]').click();
  doc.querySelectorAll("#db-body tr.riga").forEach((tr) => {
    assert.equal(tr.querySelector("td.cod").textContent, prima.get(tr.getAttribute("data-n")), "il codice è cambiato dopo un riordino: " + tr.getAttribute("data-n"));
  });
  /* Il codice è unico su tutto il catalogo. */
  const tutti = Array.from(doc.querySelectorAll("#db-body tr.riga")).map((tr) => tr.querySelector("td.cod").textContent);
  assert.equal(new Set(tutti).size, tutti.length, "due esercizi hanno lo stesso codice");
  assert.match(PAGINA, /BB-gruppo-numero/, "la pagina non dichiara che il codice è nostro");
});

/* ------------------------------------------------------------------ 249.2 */

test("249.2 l'attrezzo si deduce dal nome; se il nome non lo dice, «non indicato»", () => {
  const casi = [
    ["Panca piana bilanciere", "Bilanciere"],
    ["Croci ai cavi", "Cavi"],
    ["Curl manubri alternato", "Manubri"],
    ["Lat machine avanti", "Macchina"],
    ["Leg press 45°", "Macchina"],
    ["Trazioni alla sbarra", "Peso corporeo"],
    ["Push Up", "Peso corporeo"],
    ["Stretching dorsali con banda elastica", "Elastico"],
    ["Kettlebell swing", "Kettlebell"],
    /* La parola che si impugna vince sulla macchina: «shoulder press» è una
     * macchina, ma qui il nome dice manubri. */
    ["Shoulder press manubri", "Manubri"],
    /* Nel nome ci sono due attrezzi: vince quello più a sinistra. */
    ["Curl cavo basso con bilancere piccolo", "Cavi"],
    /* Il nome non dice niente: non si indovina. */
    ["Squat", "Non indicato"],
    ["Alzate laterali", "Non indicato"],
    ["Crunch classici", "Peso corporeo"]
  ];
  casi.forEach(([nome, atteso]) => assert.equal(attrezzoDaNome(nome), atteso, "attrezzo sbagliato per «" + nome + "»"));
  assert.equal(SENZA_ATTREZZO, "Non indicato");

  /* In tabella: «Croci ai cavi» dice Cavi e «Alzate laterali» dice Non indicato. */
  const { doc } = pagina();
  assert.equal(riga(doc, "croci ai cavi").querySelector("td.attr").textContent, "Cavi");
  assert.equal(riga(doc, "alzate laterali").querySelector("td.attr").textContent, "Non indicato");
});

/* ------------------------------------------------------------------ 249.3 */

test("249.3 la serie è quella prescritta nella scheda, la più frequente", () => {
  /* Croci ai cavi: 3 serie in due settimane della scheda A e una della B, 4
   * serie in una sola → vince 3, e la settimana più recente con 3 è la 2. */
  const s = seriePrescritta(SCHEDE, "Croci ai cavi");
  assert.equal(s.serie, 3);
  assert.equal(s.settimana, 2);
  assert.equal(s.scheda, "A");
  assert.equal(s.volte, 3);
  assert.equal(s.totale, 4);
  assert.deepEqual(s.schede.slice().sort(), ["A", "B"], "l'esercizio compare in due schede e la pagina lo deve sapere");

  /* Il nome con l'underscore è lo stesso esercizio. */
  assert.equal(seriePrescritta(SCHEDE, "Croci_ai_cavi").serie, 3);

  /* Un esercizio che non sta in nessuna scheda: niente, non uno zero. */
  assert.equal(seriePrescritta(SCHEDE, "Alzate laterali"), null);

  /* A parità di frequenza vince la settimana più recente. */
  const pari = [{ codice: "A", esercizi: [{ nome: "X", prescrizione: { elencoSettimane: [
    { numero: 1, serie: "4", registrata: true },
    { numero: 5, serie: "2", registrata: true }
  ] } }] }];
  assert.equal(seriePrescritta(pari, "X").serie, 2, "a parità deve vincere la settimana più recente");

  /* In tabella: la cella dice 3 e il titolo dice da dove viene. */
  const { doc } = pagina();
  const cella = riga(doc, "croci ai cavi").querySelector("td.serie");
  assert.equal(cella.textContent, "3");
  assert.match(cella.getAttribute("title") || "", /scheda A/);
  assert.match(cella.getAttribute("title") || "", /3 settimane su 4/);
  assert.equal(riga(doc, "alzate laterali").querySelector("td.serie").textContent, TRATTINO);

  /* L'indice fa lo stesso lavoro di una passata sola. */
  assert.equal(indiceSerie(SCHEDE)["croci ai cavi"].serie, 3);
});

/* ------------------------------------------------------------------ 249.4 */

test("249.4 l'ultimo carico è l'ultima seduta CON un carico, con la data accanto", () => {
  const c = ultimoCarico(SEDUTE, "Croci ai cavi");
  assert.equal(c.kg, 22.5, "deve essere il carico più alto della seduta dell'08/12, non la seduta del 12/12 che non ha carico");
  assert.equal(c.data, "08/12/2026");
  assert.equal(testoCarico(c), "22,5 kg");
  assert.equal(testoData(c.data), "08/12/2026");
  assert.equal(giorniDa(c, "15/12/2026"), 7);

  /* La panca ha due serie: vale la più pesante. */
  const p = ultimoCarico(SEDUTE, "Panca piana");
  assert.equal(p.kg, 65);
  assert.equal(testoCarico(p), "65,0 kg");

  /* Nessuna seduta: niente, e la cella non scrive zero. */
  assert.equal(ultimoCarico(SEDUTE, "Alzate laterali"), null);
  assert.equal(testoCarico(null), TRATTINO);
  assert.equal(testoCarico({ kg: 0 }), "0,0 kg", "uno zero scritto è un carico vero (corpo libero)");

  /* In tabella: due righe, il carico e la sua data. */
  const { doc } = pagina();
  const cella = riga(doc, "croci ai cavi").querySelector("td.carico");
  assert.equal(cella.querySelector(".db-carico-v").textContent, "22,5 kg");
  assert.equal(cella.querySelector(".db-carico-d").textContent, "08/12/2026");
  assert.equal(riga(doc, "alzate laterali").querySelector("td.carico").textContent, TRATTINO);
  assert.doesNotMatch(riga(doc, "alzate laterali").querySelector("td.carico").textContent, /0/);

  /* L'indice è lo stesso di una passata sola. */
  assert.equal(indiceCarichi(SEDUTE)["croci ai cavi"].kg, 22.5);
});

/* ------------------------------------------------------------------ 249.5 */

test("249.5 la riga senza scheda e senza logbook: due trattini", () => {
  const { doc } = pagina();
  const tr = riga(doc, "alzate laterali");
  assert.equal(tr.querySelector("td.serie").textContent, TRATTINO);
  assert.equal(tr.querySelector("td.carico").textContent, TRATTINO);
  assert.ok(tr.querySelector("td.serie").classList.contains("vuoto"));
  assert.ok(tr.querySelector("td.carico").classList.contains("vuoto"));
  /* Ma il codice e l'attrezzo ci sono lo stesso: quelli non dipendono dai dati. */
  assert.match(tr.querySelector("td.cod").textContent, /^BB-SPA-\d\d$/);
});

/* ------------------------------------------------------------------ 249.6 */

test("249.6 in pagina: filtro per gruppo, ricerca per attrezzo, ordinamento, zebre", () => {
  const { doc } = pagina();
  /* I gruppi sono quelli del catalogo, con quante voci hanno. */
  const chips = Array.from(doc.querySelectorAll("#db-chips .db-chip"));
  assert.equal(chips.length, gruppiPresenti(
    Array.from(doc.querySelectorAll("#db-body tr.riga")).map((tr) => ({ g: tr.getAttribute("data-g") }))
  ).length + 1, "manca la pillola «Tutti» o un gruppo");
  assert.equal(chips[0].textContent, "Tutti");

  /* Filtro per gruppo: restano solo i suoi esercizi, e la pillola è accesa. */
  const petto = chips.find((b) => b.getAttribute("data-gruppo") === "Petto");
  petto.click();
  const visti = visibili(doc);
  assert.ok(visti.length > 5, "il filtro non ha lasciato niente");
  assert.ok(visti.every((tr) => tr.getAttribute("data-g") === "Petto"), "col filtro Petto è rimasto un altro gruppo");
  assert.equal(petto.classList.contains("on"), true, "la pillola scelta non è accesa");
  assert.match(doc.querySelector("#db-conta").textContent, /di 547 esercizi/, "il conteggio filtro non dice quanti sono");
  assert.match(doc.querySelector("#db-leg").textContent, /gruppo Petto/);

  /* La zebra si conta sulle righe VISIBILI. */
  const zebre = visti.map((tr) => tr.classList.contains("db-alt"));
  assert.equal(zebre[0], false, "la prima riga visibile non è la striscia chiara");
  assert.ok(zebre.some((z, i) => i > 0 && z !== zebre[i - 1]), "le strisce non si alternano");

  /* Ricerca che trova anche per attrezzo: «cavi» non è nel nome di tutte le
   * righe che escono, ma è l'attrezzo. */
  doc.querySelector("#db-azzera").click();
  const cerca = doc.querySelector("#db-cerca");
  cerca.value = "cavi";
  cerca.dispatchEvent(new doc.defaultView.Event("input"));
  const trovate = visibili(doc);
  assert.ok(trovate.length >= 2, "la ricerca per attrezzo non trova niente");
  assert.ok(trovate.every((tr) => {
    const testo = (tr.getAttribute("data-n") + " " + tr.getAttribute("data-g") + " " + tr.querySelector("td.attr").textContent).toLowerCase();
    return testo.indexOf("cavi") > -1 || testo.indexOf("cavo") > -1;
  }), "la ricerca ha pescato una riga che non c'entra");
  assert.ok(trovate.some((tr) => tr.querySelector("td.attr").textContent === "Cavi" && tr.getAttribute("data-n").indexOf("cavi") === -1),
    "tutte le righe trovate hanno «cavi» nel nome: la ricerca non guarda l'attrezzo");

  /* «Azzera i filtri» riporta tutto. */
  doc.querySelector("#db-azzera").click();
  assert.equal(visibili(doc).length, 547);
  assert.equal(doc.querySelector("#db-chips .db-chip.on").getAttribute("data-gruppo"), "");

  /* Le frecce: ordine per nome, in su e in giù. */
  const tasto = doc.querySelector('.db-ord[data-ord="nm"]');
  tasto.click();
  const su = visibili(doc).map((tr) => tr.querySelector("td.nm").textContent);
  const primo = su[0];
  tasto.click();
  const giu = visibili(doc).map((tr) => tr.querySelector("td.nm").textContent);
  assert.equal(giu[giu.length - 1], primo, "il secondo tocco sulla stessa colonna non ha girato l'ordine");
  assert.equal(tasto.getAttribute("data-verso"), "giu");
  assert.equal(tasto.classList.contains("on"), true);

  /* Filtri avanzati: si aprono e filtrano per attrezzo. */
  const filtri = doc.querySelector("#db-filtri");
  filtri.click();
  assert.equal(doc.querySelector("#db-filtri-panello").hasAttribute("hidden"), false, "i filtri avanzati non si aprono");
  const tendina = doc.querySelector("#db-filtro-attrezzo");
  assert.ok(tendina.querySelectorAll("option").length >= 8, "la tendina degli attrezzi è vuota");
  tendina.value = "Cavi";
  tendina.dispatchEvent(new doc.defaultView.Event("change"));
  assert.ok(visibili(doc).length > 0);
  assert.ok(visibili(doc).every((tr) => tr.querySelector("td.attr").textContent === "Cavi"));

  /* E «solo con serie in scheda» / «solo con un carico». */
  doc.querySelector("#db-azzera").click();
  const soloSerie = doc.querySelector("#db-filtro-serie");
  soloSerie.checked = true;
  soloSerie.dispatchEvent(new doc.defaultView.Event("change"));
  const conSerie = visibili(doc);
  assert.ok(conSerie.length > 0 && conSerie.length < 547, "il filtro «solo con serie» non filtra");
  assert.ok(conSerie.every((tr) => tr.querySelector("td.serie").textContent !== TRATTINO));
  doc.querySelector("#db-azzera").click();
  const soloCarico = doc.querySelector("#db-filtro-carico");
  soloCarico.checked = true;
  soloCarico.dispatchEvent(new doc.defaultView.Event("change"));
  const conCarico = visibili(doc);
  assert.ok(conCarico.length > 0 && conCarico.length < 547, "il filtro «solo con un carico» non filtra");
  assert.ok(conCarico.every((tr) => tr.querySelector("td.carico").textContent !== TRATTINO));
});

/* ------------------------------------------------------------------ 249.7 */

test("249.7 la carta del gruppo: il nome, le sagome e il gruppo acceso", () => {
  const { doc } = pagina();
  /* Di partenza: nessun gruppo scelto, figure spente. */
  const carta = doc.querySelector("#db-carta");
  assert.match(carta.textContent, /Gruppo muscolare selezionato/);
  assert.match(carta.textContent, /Nessun gruppo scelto/);
  assert.equal(carta.querySelectorAll(".db-sagome .sg-m[src]").length, 0, "senza gruppo la figura deve essere spenta");

  /* Scelto Petto: il nome in maiuscolo, le due sagome e i pettorali accesi. */
  const petto = Array.from(doc.querySelectorAll("#db-chips .db-chip")).find((b) => b.getAttribute("data-gruppo") === "Petto");
  petto.click();
  assert.equal(carta.getAttribute("data-gruppo"), "Petto");
  assert.match(carta.querySelector(".db-carta-nome").textContent, /Petto/);
  const figure = carta.querySelectorAll(".db-sagome .sg-col");
  assert.equal(figure.length, 2, "mancano le due sagome");
  assert.deepEqual(Array.from(carta.querySelectorAll(".db-sagome .sg-vista")).map((e) => e.textContent), ["FRONTE", "RETRO"]);
  const accesi = carta.querySelectorAll(".db-sagome .sg-m[src]");
  assert.equal(accesi.length, 1, "il gruppo scelto deve accendere un pezzo, uno solo");
  assert.equal(accesi[0].getAttribute("data-cod"), "P");
  assert.match(accesi[0].getAttribute("src"), /comune\/sagoma\/fronte-pettorali-sopra\.png/, "la sagoma non è quella di comune/sagoma/");
  assert.match(carta.textContent, /\d+ esercizi nel catalogo/);
  assert.match(carta.textContent, /Seleziona un esercizio dalla lista/, "manca il suggerimento in fondo alla carta");

  /* Un gruppo senza forma lo dice a parole invece di accendere il muscolo
   * sbagliato: i bicipiti non hanno un pezzo nel disegno. */
  const bic = Array.from(doc.querySelectorAll("#db-chips .db-chip")).find((b) => b.getAttribute("data-gruppo") === "Bicipiti");
  bic.click();
  assert.equal(carta.querySelectorAll(".db-sagome .sg-m[src]").length, 0, "i bicipiti non hanno un pezzo: la figura deve restare spenta");
  assert.match(carta.textContent, /deltoide copre tutto il braccio/);
  /* E l'adduttore non accende la coscia (che nel disegno è del quadricipite). */
  const adu = Array.from(doc.querySelectorAll("#db-chips .db-chip")).find((b) => b.getAttribute("data-gruppo") === "Adduttori");
  if (adu) {
    adu.click();
    assert.equal(carta.querySelectorAll(".db-sagome .sg-m[src]").length, 0, "l'adduttore non deve accendere la coscia");
    assert.match(carta.textContent, /coscia è del quadricipite/);
  }

  /* Cliccando una riga la carta accende il gruppo di quella riga, senza
   * cambiare il filtro. */
  doc.querySelector("#db-azzera").click();
  riga(doc, "croci ai cavi").click();
  assert.equal(carta.getAttribute("data-gruppo"), "Petto");
  assert.equal(visibili(doc).length, 547, "il clic sulla riga non deve filtrare la tabella");
});

/* ------------------------------------------------------------------ 249.8 */

test("249.8 il dettaglio si apre sulla riga e porta i dati nuovi", () => {
  const { doc } = pagina();
  const tr = riga(doc, "croci ai cavi");
  tr.click();
  const det = doc.querySelector("#db-body tr.det");
  assert.ok(det, "il dettaglio non si è aperto");
  assert.equal(det.previousElementSibling, tr, "il dettaglio non sta sotto la riga scelta");
  assert.equal(det.querySelector("td").getAttribute("colspan"), "6", "il pannello deve prendere tutte e sei le colonne");
  assert.match(det.textContent, /Croci ai cavi/);
  const piede = det.querySelector(".db-dett-piede").textContent;
  assert.match(piede, /Codice BB-PET-\d\d/);
  assert.match(piede, /Attrezzo Cavi/);
  assert.match(piede, /Serie in scheda 3/);
  assert.match(piede, /Ultimo carico 22,5 kg del 08\/12\/2026/);
  /* Il secondo tocco chiude. */
  tr.click();
  assert.equal(doc.querySelector("#db-body tr.det"), null, "il secondo tocco non ha chiuso il dettaglio");
  /* Un altro clic su un'altra riga chiude il primo e apre il secondo. */
  tr.click();
  riga(doc, "panca piana").click();
  const dett = doc.querySelectorAll("#db-body tr.det");
  assert.equal(dett.length, 1, "restano due dettagli aperti");
  assert.match(dett[0].textContent, /Panca piana/);
});

/* ------------------------------------------------------------------ 249.9 */

test("249.9 le tre regole sono scritte in pagina, e le colonne vecchie sono uscite", () => {
  const { doc } = pagina();
  const regole = doc.querySelectorAll("#pag-database-esercizi .db-regola");
  assert.equal(regole.length, 3, "le regole scritte sotto la tabella devono essere tre");
  const testo = Array.from(regole).map((p) => p.textContent).join(" ");
  assert.match(testo, /codice è nostro/i, "manca la dichiarazione che il codice è nostro");
  assert.match(testo, /BB-gruppo-numero/);
  assert.match(testo, /ordine alfabetico/);
  assert.match(testo, /attrezzo/i);
  assert.match(testo, /bilanciere/i);
  assert.match(testo, /non indicato/i);
  assert.match(testo, /serie prescritte|prescritte nella scheda/i);
  assert.match(testo, /Logbook/);
  assert.match(testo, /trattino e non zero/i);
  assert.match(testo, /corpo libero/i, "manca la dichiarazione che uno zero è un carico vero");

  /* Le sei intestazioni della foto, con le frecce. */
  const th = Array.from(doc.querySelectorAll("#db-tabella thead th")).map((e) => e.textContent.trim().toLowerCase());
  assert.deepEqual(th, ["codice", "nome esercizio", "gruppo muscolare", "attrezzo", "serie", "ultimo carico"]);
  assert.equal(doc.querySelectorAll("#db-tabella thead .db-ord").length, 6, "mancano le frecce di ordinamento");
  /* Le colonne del v31 non ci sono più. */
  const sezione = PAGINA.slice(PAGINA.indexOf('id="pag-database-esercizi"'), PAGINA.indexOf('id="pag-progressioni"'));
  assert.equal(sezione.includes("db-ov"), false, "resta la colonna Overlap");
  assert.equal(sezione.includes("db-let"), false, "restano le lettere dell'overlap");
  assert.equal(/TUT \/ REC<\/th>/.test(sezione), false, "resta la colonna TUT/REC");
  /* Ma i loro valori non si sono persi: stanno sulla riga e il dettaglio li legge. */
  const tr = doc.querySelector('#db-body tr.riga[data-n="curl cavo basso con bilancere piccolo"]');
  assert.equal(tr.getAttribute("data-bs"), "3");
  assert.match(tr.getAttribute("data-tut") || "", /2'/);
  tr.click();
  assert.match(doc.querySelector("#db-body tr.det").textContent, /Set base 3/);
  assert.match(doc.querySelector("#db-body tr.det").textContent, /TUT \/ REC/);
});
