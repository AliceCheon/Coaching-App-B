/* tests/243-fasce-volume.test.mjs — passo 101 (14/12/2026)
 *
 * Alice, 14/12: «magari anzichè farli spenti si possono colorare di un altro
 * colore i gruppi muscolari che hanno meno volume, facciamo rosa quelli che
 * hanno più volume, verdi chi sta nel mezzo e giallini chi ne ha di meno».
 * E poi: «i nomi dei gruppi muscolari devono stare in colonna» e «cliccando
 * Scheda A i tasti di scelta scompaiono [...] non c'è più modo di tornare
 * all'insieme di tutte le schede».
 *
 * Qui si fissa:
 *  - tre fasce, una soglia sola (+5 / −5), scritte in un modulo solo;
 *  - tre colori, tutti dai nostri token: nessuna tinta nuova;
 *  - nessun gruppo spento: la figura prende la fascia del distretto;
 *  - un distretto senza forma non prende un colore a caso (e la nota nomina
 *    solo quelli che restano senza);
 *  - il pannello del distretto ha il colore della sua fascia;
 *  - i tasti delle schede restano sempre in vista, «Tutte» compresa, e
 *    ricliccare la scheda scelta riporta all'insieme;
 *  - la colonna dell'icona ha una misura sola (nomi allineati).
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";

import { renderSpecializzazione } from "../comune/vista-specializzazione.js";
import { SOGLIA, FASCE, fasciaDi, bandaDi, testoFascia } from "../comune/fasce-volume.js";
import { FORME, SENZA_FORMA, formaDi } from "../comune/sagoma-corpo.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");

const settimana = (n, sets) => ({ numero: n, settimana: n, serie: String(sets), ripetizioni: "10" });
const esercizio = (id, nome, muscolo, sets) => ({
  id: id, nome: nome, muscolo: muscolo,
  prescrizione: {
    serie: String(sets), ripetizioni: "10",
    elencoSettimane: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => settimana(n, sets))
  }
});

/* Sette distretti, 28 serie a settimana: media 4. Pettorali 9 (+125%: sopra),
 * quadricipiti 4 (0%: in linea), glutei 3 (−25%: sotto). Cosi' la figura ha
 * tutte e tre le fasce da mostrare. */
const SCHEDE = [
  { codice: "A", nome: "Spinta", esercizi: [
    esercizio("a1", "Panca_piana", "pettorali", 9),
    esercizio("a2", "Alzate_laterali", "spalle", 6),
    esercizio("a3", "Curl_manubri", "bicipiti", 2),
    esercizio("a4", "Crunch", "addominali", 2)
  ] },
  { codice: "B", nome: "Gambe", esercizi: [
    esercizio("b1", "Squat", "quadricipiti", 4),
    esercizio("b2", "Hip_thrust", "glutei", 3),
    esercizio("b3", "Leg_curl", "femorali", 2)
  ] }
];

const OPZIONI = { quante: 8, programma: "Prova", settimanaCorrente: 8, rotazione: ["A", "B"], giorniSettimana: 4 };

function paginaFinta(opzioni) {
  const dom = new JSDOM("<!doctype html><html><body><div id=\"p\"></div></body></html>");
  const doc = dom.window.document;
  const box = doc.querySelector("#p");
  renderSpecializzazione(doc, box, SCHEDE, opzioni || OPZIONI);
  return { dom, doc, box };
}

const riga = (box, nome) => Array.from(box.querySelectorAll(".sg-riga")).find((x) => x.getAttribute("data-distretto") === nome);
const bottone = (box, chiave) => Array.from(box.querySelectorAll("[data-scelta-scheda] button"))
  .find((b) => b.getAttribute("data-scheda") === chiave);

/* ======================================================================== */
/* 1. le tre fasce e la soglia                                               */
/* ======================================================================== */

test("243.1 tre fasce, una soglia sola: +5 sopra, −5 sotto, in mezzo in linea", () => {
  assert.equal(SOGLIA, 5);
  assert.deepEqual(FASCE.map((f) => f.chiave), ["pos", "zero", "neg"]);
  assert.deepEqual(FASCE.map((f) => f.banda), ["sopra", "linea", "sotto"]);
  assert.equal(fasciaDi(6), "pos");
  assert.equal(fasciaDi(5), "pos");
  assert.equal(fasciaDi(4.9), "zero");
  assert.equal(fasciaDi(0), "zero");
  assert.equal(fasciaDi(-4.9), "zero");
  assert.equal(fasciaDi(-5), "neg");
  assert.equal(fasciaDi(-40), "neg");
  assert.equal(fasciaDi(null), "zero", "senza indice non si inventa una fascia");
  assert.equal(bandaDi(12), "sopra");
  assert.equal(bandaDi(0), "linea");
  assert.equal(bandaDi(-12), "sotto");
  assert.equal(testoFascia("neg"), "indietro");
});

test("243.2 i tre colori sono i nostri token: niente tinte nuove", () => {
  assert.deepEqual(FASCE.map((f) => f.token), ["--pink", "--verde", "--giallo"]);
  const fasce = readFileSync(join(radice, "comune", "fasce-volume.js"), "utf8");
  const esadecimali = fasce.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  assert.deepEqual(esadecimali, [], "colori scritti a mano nel modulo delle fasce: " + esadecimali.join(", "));
  /* il giallo esiste come token e vale il giallo della foto, senza una seconda tinta */
  assert.match(pagina, /--giallo:var\(--core\)/, "il giallo non e' il token --core");
  assert.match(pagina, /--core:#FFE066/, "il valore del giallo non e' #FFE066");
  /* il blocco delle sagome e quello del pannello non scrivono colori a mano */
  ["passo 99 · sagome del corpo", "passo 100 · il pannello di un distretto"].forEach((titolo) => {
    const inizio = pagina.indexOf(titolo);
    assert.ok(inizio > 0, "manca il blocco " + titolo);
    const blocco = pagina.slice(inizio, pagina.indexOf("</style>", inizio));
    const hex = blocco.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
    assert.deepEqual(hex, [], "colori a mano in «" + titolo + "»: " + hex.join(", "));
  });
});

/* ======================================================================== */
/* 2. la figura prende la fascia, e nessuno resta spento                     */
/* ======================================================================== */

test("243.3 la figura colora ogni gruppo con la sua fascia (sopra/linea/sotto)", () => {
  const { doc, box } = paginaFinta();
  const pezzo = (cod) => doc.querySelector('.sg-m[data-cod="' + cod + '"]');
  assert.match(pezzo("P").getAttribute("src"), /fronte-pettorali-sopra\.png$/, "i pettorali sono sopra la media: rosa");
  assert.match(pezzo("Q").getAttribute("src"), /fronte-quadricipiti-linea\.png$/, "i quadricipiti sono in linea: verde");
  assert.match(pezzo("G").getAttribute("src"), /retro-glutei-sotto\.png$/, "i glutei sono sotto: giallo");
  assert.match(pezzo("E").getAttribute("src"), /retro-femorali-(sopra|linea|sotto)\.png$/,
    "i femorali adesso hanno la loro forma (passo 101)");
  assert.match(pezzo("A").getAttribute("src"), /fronte-addominali-(sopra|linea|sotto)\.png$/,
    "gli addominali adesso hanno la loro forma (passo 101)");
  /* ogni muscolo acceso ha una delle tre classi, e nessuna quarta; e la
   * classe e' quella del suo indice in tabella (figura e numero dicono la
   * stessa cosa) */
  const indici = {};
  Array.from(box.querySelectorAll(".sg-riga")).forEach((r) => {
    indici[r.getAttribute("data-banda")] = true;
  });
  assert.deepEqual(Object.keys(indici).sort(), ["linea", "sopra", "sotto"],
    "la tabella non ha tutte e tre le fasce: " + Object.keys(indici).join(", "));
  Array.from(box.querySelectorAll(".sg-m.on")).forEach((m) => {
    const bande = ["sopra", "linea", "sotto"].filter((b) => m.classList.contains(b));
    assert.equal(bande.length, 1, "il muscolo " + m.getAttribute("data-cod") + " ha " + bande.length + " fasce");
    const rigaDelMuscolo = Array.from(box.querySelectorAll(".sg-riga"))
      .find((r) => r.querySelector('[data-icona="' + m.getAttribute("data-cod") + '"]'));
    if (rigaDelMuscolo) {
      assert.equal(bande[0], rigaDelMuscolo.getAttribute("data-banda"),
        "figura e tabella non dicono la stessa fascia per " + m.getAttribute("data-cod"));
    }
  });
  /* la legenda ha tre voci */
  const voci = Array.from(box.querySelectorAll(".sg-legenda .sg-voce")).map((v) => v.getAttribute("data-banda"));
  assert.deepEqual(voci, ["sopra", "linea", "sotto"], "la legenda non ha tre voci: " + voci.join(", "));
});

test("243.4 un distretto senza forma non prende un colore a caso", () => {
  const { doc, box } = paginaFinta();
  assert.equal(doc.querySelector('.sg-m[data-cod="B"]'), null, "i bicipiti non hanno un pezzo nella figura");
  assert.equal(doc.querySelector('.sg-m[data-cod="T"]'), null, "i tricipiti non hanno un pezzo nella figura");
  /* la loro riga c'e' lo stesso, con il cerchio vuoto della stessa misura */
  const b = riga(box, "Bicipiti");
  assert.ok(b, "manca la riga dei bicipiti");
  assert.ok(b.querySelector(".sg-ic.vuoto"), "la riga dei bicipiti non ha il cerchio vuoto al posto dell'icona");
  assert.equal(b.getAttribute("data-banda"), "sotto", "la riga dei bicipiti ha comunque la sua fascia");
  /* e la nota nomina solo quelli che restano senza figura */
  const nota = box.querySelector("[data-nota-senza-figura]");
  assert.ok(nota, "manca la nota dei gruppi senza figura");
  assert.match(nota.textContent, /bicipiti/i);
  assert.match(nota.textContent, /tricipiti/i);
  assert.equal(/femorali|addominali/i.test(nota.textContent), false,
    "la nota nomina gruppi che adesso hanno la figura: " + nota.textContent);
  assert.deepEqual(SENZA_FORMA.slice().sort(), ["B", "T"]);
  assert.deepEqual(Object.keys(FORME).sort(), ["A", "CS", "D", "E", "G", "P", "Q", "S", "Z"]);
});

test("243.5 il pannello del distretto prende il colore della sua fascia", () => {
  const { doc, box } = paginaFinta();
  const chiudi = () => doc.dispatchEvent(new doc.defaultView.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

  riga(box, "Pettorali").onclick();
  const sopra = doc.querySelector("[data-pannello]");
  assert.equal(sopra.getAttribute("data-fascia"), "pos");
  assert.ok(sopra.classList.contains("dp-fascia-pos"), "il pannello non ha la classe della fascia");
  assert.match(sopra.textContent, /spinge/, "il pannello non dice la fascia");
  chiudi();

  riga(box, "Quadricipiti").onclick();
  const linea = doc.querySelector("[data-pannello]");
  assert.equal(linea.getAttribute("data-fascia"), "zero", "i quadricipiti sono in linea");
  assert.ok(linea.classList.contains("dp-fascia-zero"));
  assert.match(linea.textContent, /in linea/);
  chiudi();

  riga(box, "Glutei").onclick();
  const sotto = doc.querySelector("[data-pannello]");
  assert.equal(sotto.getAttribute("data-fascia"), "neg");
  assert.ok(sotto.classList.contains("dp-fascia-neg"));
  assert.match(sotto.textContent, /indietro/);
  chiudi();

  /* e la classe ha un colore: quello del token della fascia, non un colore a mano */
  assert.match(pagina, /\.dp-fascia-pos\{border-color:rgba\(255,79,163/, "manca il colore rosa del pannello");
  assert.match(pagina, /\.dp-fascia-zero\{border-color:rgba\(123,224,168/, "manca il verde");
  assert.match(pagina, /\.dp-fascia-neg\{border-color:rgba\(255,224,102/, "manca il giallo");
});

/* ======================================================================== */
/* 3. i tasti delle schede: sempre in vista, «Tutte» compresa                 */
/* ======================================================================== */

test("243.6 i tasti delle schede restano sempre in vista, e «Tutte» e' la vista d'insieme", () => {
  const { box } = paginaFinta();
  const tasti = () => Array.from(box.querySelectorAll("[data-scelta-scheda] button")).map((b) => b.textContent);
  assert.deepEqual(tasti(), ["Tutte", "Scheda A", "Scheda B"], "i tasti: " + tasti().join(", "));
  assert.equal(bottone(box, "tutte").getAttribute("aria-pressed"), "true", "«Tutte» non e' accesa all'inizio");

  const totale = box.querySelector("[data-filtro-scheda]").textContent;

  /* scelgo la scheda A: i tasti restano, e la riga sotto dice cosa si conta */
  bottone(box, "A").onclick();
  assert.deepEqual(tasti(), ["Tutte", "Scheda A", "Scheda B"], "scegliendo una scheda i tasti sono spariti");
  assert.equal(bottone(box, "A").getAttribute("aria-pressed"), "true");
  assert.equal(bottone(box, "tutte").getAttribute("aria-pressed"), "false");
  const filtro = box.querySelector("[data-filtro-scheda]");
  assert.equal(filtro.getAttribute("data-filtro-scheda"), "A");
  assert.match(filtro.textContent, /scheda A/);
  assert.match(filtro.textContent, /Prova/, "la riga non dice il programma: " + filtro.textContent);
  assert.match(filtro.textContent, /\d+ serie/, "la riga non dice quante serie");
  assert.notEqual(filtro.textContent, totale, "filtrando, la riga dice numeri diversi");

  /* riclic sulla scheda gia' scelta: si torna a «Tutte», e i numeri tornano */
  const parziale = filtro.textContent;
  bottone(box, "A").onclick();
  assert.equal(bottone(box, "tutte").getAttribute("aria-pressed"), "true", "riclic non e' tornato a «Tutte»");
  assert.equal(box.querySelector("[data-filtro-scheda]").getAttribute("data-filtro-scheda"), "tutte");
  assert.equal(box.querySelector("[data-filtro-scheda]").textContent, totale, "i numeri non sono tornati quelli d'insieme");
  assert.notEqual(totalE(box), parziale);
});

/* Il totale scritto nella riga di filtro, dentro le prove. */
function totalE(box) {
  return box.querySelector("[data-filtro-scheda]").textContent;
}

test("243.7 la colonna dell'icona ha una misura sola: i nomi stanno in colonna", () => {
  const { box } = paginaFinta();
  const slot = Array.from(box.querySelectorAll(".sg-riga .sg-icona"));
  assert.ok(slot.length >= 4, "le righe non hanno la colonna dell'icona");
  assert.equal(slot.length, box.querySelectorAll(".sg-riga").length, "una riga senza la colonna dell'icona");
  /* una misura sola, scritta nel foglio: e' quella che tiene allineati i nomi */
  assert.match(pagina, /\.sg-icona\{width:30px;height:30px/, "la colonna dell'icona non ha una misura fissa");
  assert.match(pagina, /\.sg-ic\.vuoto\{width:26px;height:26px/, "il cerchio vuoto non ha la misura dell'icona");
  /* ogni riga ha lo slot, con o senza icona dentro */
  Array.from(box.querySelectorAll(".sg-riga")).forEach((r) => {
    const cella = r.querySelector(".sg-icona");
    assert.ok(cella, "riga senza colonna icona: " + r.getAttribute("data-distretto"));
    assert.ok(cella.querySelector("img") || cella.querySelector(".sg-ic.vuoto"),
      "colonna icona vuota: " + r.getAttribute("data-distretto"));
  });
});

/* 243.8 — il codice sbagliato non basta: il nome deve essere quello della
 * forma. «Q» lo portano quadricipiti e adduttori, ma nel disegno c'e' solo la
 * coscia: un adduttore non deve accendere il quadricipite. */
test("243.8 un distretto con il codice di un altro non prende la forma sbagliata", () => {
  assert.deepEqual(formaDi("Q", "Quadricipiti"), FORME.Q);
  assert.equal(formaDi("Q", "Adduttori"), null, "l'adduttore accenderebbe il quadricipite");
  assert.equal(formaDi("Q", ""), null);
  assert.equal(formaDi("B", "Bicipiti"), null, "i bicipiti non hanno una forma");
  /* e nella pagina: la figura resta senza colore per l'adduttore */
  const dom = new JSDOM("<!doctype html><html><body><div id=\"p\"></div></body></html>");
  const doc = dom.window.document;
  const box = doc.querySelector("#p");
  renderSpecializzazione(doc, box, [
    { codice: "A", nome: "Gambe", esercizi: [
      esercizio("x1", "Adductor", "adduttori", 6),
      esercizio("x2", "Squat", "quadricipiti", 6)
    ] }
  ], OPZIONI);
  const rigaAdd = riga(box, "Adduttori");
  assert.ok(rigaAdd, "manca la riga degli adduttori");
  assert.ok(rigaAdd.querySelector(".sg-ic.vuoto"), "l'adduttore non deve avere un'icona: prenderebbe la coscia");
  const pezzo = doc.querySelector('.sg-m[data-cod="Q"]');
  const src = pezzo && pezzo.getAttribute("src");
  assert.ok(!src || /quadricipiti/.test(src), "il pezzo della coscia non deve prendere il colore dell'adduttore");
});
