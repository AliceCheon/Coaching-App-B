/* Passo 127 (22/12/2026) — le quattro cose di Alice sulla tab PC «Misure &
 * plicometria» (messaggio 24197831, scatto 24197831:0).
 *
 *  1. IL BICIPITE RILASSATO E CONTRATTO. La tabella mostrava «Braccio DX» e
 *     «Braccio SX», sempre col trattino, perché il telefono registra la misura
 *     senza lato. Ora le righe sono «Braccio rilassato» e «Braccio contratto»
 *     coi suoi numeri, e lo stesso vale per avambraccio, coscia e polpaccio:
 *     una riga sola per misura.
 *  2. LE RIGHE VUOTE VIA. Una misura che non ha nessun valore in TUTTO lo
 *     storico non sta in tabella. Il filtro guarda lo storico intero, non la
 *     data scelta: una misura che c'è a marzo e manca oggi resta, col trattino.
 *  3. LA FIGURA SI CLICCA. Un clic (o Tab + Invio) su una zona accesa seleziona
 *     e mette in vista la riga della tabella che le corrisponde, e la zona resta
 *     segnata. Le zone senza una misura in quella rilevazione non sono tasti, e
 *     i distretti senza pezzo nel disegno (collo, braccia, avambraccio, polso,
 *     caviglia) non diventano bottoni.
 *  4. IL BLOCCO «REGISTRA / IMPORTA / STORICO» NON C'È PIÙ. L'archivio della
 *     pagina resta (è la fonte della vista) e il ponte del telefono continua a
 *     riempirlo, ma la tab non ha più il modulo sotto.
 *
 * Regole di sempre: nessun numero inventato, un campo che non c'è resta
 * assente, e le prove non devono inventare dati: usano quelli veri del ponte.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM, VirtualConsole } from "jsdom";

import { DISTRETTI, distrettiPresenti, righeDiForma, rilevazioni } from "../comune/misure-rilevazioni.js";
import { renderMisure, collegaMisure } from "../comune/vista-misure.js";
import { FORME } from "../comune/sagoma-corpo.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const HTML = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const PONTE = readFileSync(join(radice, "desktop", "misure-telefono-pc.js"), "utf8");

/* Le misure come le manda il telefono (chiavi di Corpo › Misure, senza lato),
 * più le due che la foto divide in DX/SX solo dove l'archivio le ha davvero. */
const OGGI = {
  data: "2026-12-02",
  circ: { collo: 35, spalle: 53, torace: 89, braccioRil: 31, braccioCon: 32.5, avambraccio: 24, polso: 14, vita: 76, fianchi: 104, coscia: 58, radiceDx: 64, radiceSx: 63, caviglia: 23, polpacci: 39 },
  pl7: { petto: [9, 9, 10], addome: [15, 16, 15] }
};
const PRIMA = {
  data: "2026-10-27",
  circ: { collo: 35, spalle: 47, torace: 90, braccioRil: 31, braccioCon: 32, avambraccio: 24, polso: 14, vita: 76, fianchi: 101, coscia: 57, radiceDx: 61, radiceSx: 60, caviglia: 22, polpacci: 38 }
};

function documento() {
  const dom = new JSDOM("<!doctype html><html><body><div id='mv-vivo'></div></body></html>", { url: "http://localhost/" });
  return { doc: dom.window.document, win: dom.window };
}

/* La pagina vera: l'HTML del desktop e lo script della tab, così la vista legge
 * l'archivio VERO (lo stesso che riempie il ponte del telefono). */
function paginaMisure() {
  const inizio = HTML.indexOf('var KEY="bd.misure.v1"');
  assert.ok(inizio > 0, "lo script delle Misure non si trova");
  const apre = HTML.lastIndexOf("<script>", inizio);
  const chiude = HTML.indexOf("</script>", inizio);
  const dom = new JSDOM(HTML, { runScripts: "outside-only", url: "http://localhost/desktop/index.html", virtualConsole: new VirtualConsole() });
  dom.window.eval(HTML.slice(apre + "<script>".length, chiude));
  return dom.window;
}

const righe = (cont) => Array.from(cont.querySelectorAll("[data-distretto]")).map((r) => r.getAttribute("data-distretto"));
const testo = (cont, chiave) => {
  const tr = cont.querySelector('[data-distretto="' + chiave + '"]');
  return tr ? String(tr.textContent).replace(/\s+/g, " ").trim() : null;
};
const zona = (cont, codice) => cont.querySelector('[data-sagome] .sg-m[data-cod="' + codice + '"]');

/* ---------- 313.1 · il bicipite rilassato e contratto, coi suoi numeri ---- */
test("313.1 «Braccio rilassato» e «Braccio contratto» hanno la loro riga coi numeri veri", () => {
  const { doc } = documento();
  renderMisure(doc, doc.querySelector("#mv-vivo"), { sessioni: [PRIMA, OGGI] }, {});
  const cont = doc.querySelector("#mv-vivo");

  assert.ok(righe(cont).indexOf("braccioRil") >= 0, "manca la riga del braccio rilassato");
  assert.ok(righe(cont).indexOf("braccioCon") >= 0, "manca la riga del braccio contratto");
  assert.match(testo(cont, "braccioRil"), /Braccio rilassato/, "l'etichetta non è quella della misura");
  assert.match(testo(cont, "braccioCon"), /Braccio contratto/);
  /* I numeri sono quelli del telefono, con la virgola: 31 cm e 32,5 cm. */
  assert.equal(cont.querySelector('[data-distretto="braccioRil"] .mv-val').textContent, "31,0");
  assert.equal(cont.querySelector('[data-distretto="braccioCon"] .mv-val').textContent, "32,5");
  /* E il delta rispetto alla rilevazione prima: 32,5 − 32,0. */
  assert.match(cont.querySelector('[data-distretto="braccioCon"] .mv-delta').textContent, /0,5/);

  /* Le altre misure senza lato: una riga sola per misura, non DX/SX. */
  ["avambraccio", "coscia", "polpacci"].forEach((k) => {
    assert.ok(righe(cont).indexOf(k) >= 0, "manca la riga " + k);
    const nome = DISTRETTI.find((d) => d.chiave === k).nome;
    assert.match(testo(cont, k), new RegExp(nome));
  });
  assert.equal(righe(cont).indexOf("braccioDx"), -1, "«Braccio DX» non ha mai un dato: non sta in tabella");
  assert.equal(righe(cont).indexOf("braccioSx"), -1);
  assert.equal(righe(cont).indexOf("avambraccioDx"), -1);
  /* La radice coscia invece l'archivio ce l'ha divisa: DX e SX restano. */
  assert.ok(righe(cont).indexOf("radiceDx") >= 0 && righe(cont).indexOf("radiceSx") >= 0,
    "la radice coscia arriva divisa in DX e SX: le due righe restano");
  assert.equal(cont.querySelector('[data-distretto="radiceDx"] .mv-val').textContent, "64,0");
});

/* ---------- 313.2 · le righe vuote non stanno in tabella ----------------- */
test("313.2 una riga senza nessun valore in tutto lo storico non sta in tabella", () => {
  const { doc } = documento();
  /* Il braccio rilassato c'è a ottobre e non a dicembre; le spalle non ci sono
   * mai; la vita solo a dicembre. */
  const sessioni = [
    { data: "2026-10-27", circ: { collo: 35, braccioRil: 31 } },
    { data: "2026-12-02", circ: { collo: 35, vita: 76 } }
  ];
  renderMisure(doc, doc.querySelector("#mv-vivo"), { sessioni }, {});
  const cont = doc.querySelector("#mv-vivo");

  /* «vuota» = nessun dato in TUTTO lo storico: il braccio rilassato resta,
   * perché a ottobre c'era — oggi è un trattino, non una riga vuota. */
  assert.deepEqual(righe(cont), ["collo", "braccioRil", "vita"], "le righe sono solo le misure che hanno un dato nello storico");
  assert.equal(cont.querySelector('[data-distretto="braccioRil"] .mv-val').textContent, "\u2014",
    "nella data scelta il braccio rilassato non c'è: trattino, non zero");
  assert.equal(cont.querySelector('[data-distretto="braccioRil"] .mv-val').classList.contains("vuoto"), true);
  assert.equal(cont.querySelector('[data-distretto="braccioCon"]'), null, "il braccio contratto non ha mai un dato: nessuna riga");
  assert.equal(cont.querySelector('[data-distretto="glutei"]'), null, "i glutei non sono mai stati misurati: nessuna riga");

  /* Il filtro è dichiarato e riusabile anche senza disegnare. */
  const presenti = distrettiPresenti(rilevazioni(sessioni)).map((d) => d.chiave);
  assert.deepEqual(presenti, ["collo", "braccioRil", "vita"]);

  /* Una rilevazione con le sole pliche: niente tabella di trattini, e il perché
   * si legge nella card. */
  const soloPliche = documento();
  renderMisure(soloPliche.doc, soloPliche.doc.querySelector("#mv-vivo"), {
    sessioni: [{ data: "2026-12-02", pl7: { petto: [9, 9, 10] } }]
  }, {});
  const cont2 = soloPliche.doc.querySelector("#mv-vivo");
  assert.equal(righe(cont2).length, 0, "senza circonferenze non si disegnano righe");
  assert.match(cont2.querySelector('[data-blocco="circonferenze"]').textContent, /non hanno circonferenze/);

  /* Archivio vuoto: nessuna riga e nessuna tabella (come prima). */
  const vuoto = documento();
  renderMisure(vuoto.doc, vuoto.doc.querySelector("#mv-vivo"), { sessioni: [] }, {});
  assert.equal(vuoto.doc.querySelectorAll("[data-distretto]").length, 0);
  assert.equal(vuoto.doc.querySelectorAll("[data-tabella]").length, 0);
});

/* ---------- 313.3 · la figura si clicca ---------------------------------- */
test("313.3 un clic (o Tab + Invio) su una zona seleziona e mette in vista la sua riga", () => {
  const { doc, win } = documento();
  let inVista = null;
  /* jsdom non ha scrollIntoView: la prova guarda che la vista lo chieda. */
  win.Element.prototype.scrollIntoView = function (opzioni) { inVista = { riga: this.getAttribute("data-distretto"), opzioni }; };

  renderMisure(doc, doc.querySelector("#mv-vivo"), { sessioni: [PRIMA, OGGI] }, {});
  const cont = doc.querySelector("#mv-vivo");

  /* La zona delle spalle è accesa (le spalle hanno una misura) e si clicca. */
  const spalle = zona(cont, FORME.S ? "S" : "S");
  assert.ok(spalle, "manca la zona delle spalle");
  assert.ok(spalle.classList.contains("sg-m-clic"), "la zona delle spalle non è cliccabile");
  assert.equal(spalle.getAttribute("role"), "button", "la zona accesa non è un tasto");
  assert.equal(spalle.getAttribute("tabindex"), "0", "la zona accesa non si raggiunge con Tab");
  assert.match(spalle.getAttribute("aria-label"), /Spalle/, "l'etichetta della zona non dice dove porta");

  spalle.onclick({ stopPropagation() {} });
  const riga = cont.querySelector('[data-distretto="spalle"]');
  assert.ok(riga.classList.contains("mv-riga-scelta"), "la riga delle spalle non è evidenziata");
  assert.equal(riga.getAttribute("data-scelta-riga"), "1");
  assert.ok(spalle.classList.contains("sg-m-scelto"), "la zona non resta segnata dopo il clic");
  assert.deepEqual(inVista, { riga: "spalle", opzioni: { block: "center" } }, "la riga non è stata portata in vista");

  /* Da tastiera: Tab sulla zona della vita, Invio seleziona la riga della vita
   * e la selezione di prima si spegne (una riga per volta). */
  const vita = zona(cont, "A");
  assert.ok(vita && vita.getAttribute("tabindex") === "0", "la zona della vita non è raggiungibile con Tab");
  let fermato = false;
  vita.onkeydown({ key: "Enter", preventDefault() { fermato = true; } });
  assert.equal(fermato, true, "Invio sulla zona non è stato intercettato");
  assert.ok(cont.querySelector('[data-distretto="vita"]').classList.contains("mv-riga-scelta"), "Invio non ha selezionato la riga della vita");
  assert.equal(cont.querySelector('[data-distretto="spalle"]').getAttribute("data-scelta-riga"), null,
    "la riga di prima è rimasta selezionata: ne va una per volta");
  assert.equal(spalle.classList.contains("sg-m-scelto"), false, "la zona di prima è rimasta segnata");
  assert.ok(vita.classList.contains("sg-m-scelto"), "la zona della vita non è segnata");
  assert.deepEqual(inVista, { riga: "vita", opzioni: { block: "center" } });

  /* La barra spaziatrice fa lo stesso (è un tasto, come Invio). */
  const petto = zona(cont, "P");
  petto.onkeydown({ key: " ", preventDefault() {} });
  assert.ok(cont.querySelector('[data-distretto="torace"]').classList.contains("mv-riga-scelta"),
    "la barra spaziatrice non seleziona la riga del petto");

  /* Le zone SENZA una misura in questa rilevazione non sono bottoni: niente
   * tabindex, niente role. E i distretti senza pezzo nel disegno non esistono
   * come zona: la clickabilità non si inventa. */
  const dorsali = zona(cont, "D");
  assert.ok(dorsali, "la zona dei dorsali esiste nel disegno");
  assert.equal(dorsali.getAttribute("tabindex"), null, "una zona spenta non sta nel giro del Tab");
  assert.equal(dorsali.getAttribute("role"), null, "una zona spenta non è un bottone");
  assert.equal(dorsali.getAttribute("aria-hidden"), "true");
  /* La zona dei glutei invece è accesa (i fianchi hanno una misura e il pezzo
   * acceso è il più vicino): cliccarla porta alla riga dei fianchi. */
  const glutei = zona(cont, "G");
  glutei.onclick({ stopPropagation() {} });
  assert.ok(cont.querySelector('[data-distretto="fianchi"]').classList.contains("mv-riga-scelta"),
    "la zona dei glutei non porta alla riga dei fianchi");
  assert.equal(zona(cont, "B"), null, "i bicipiti non hanno un pezzo nel disegno: nessuna zona");
  assert.equal(zona(cont, "T"), null);

  /* `righeDiForma` sa quale riga porta in vista una zona, e sceglie quella che
   * una misura ce l'ha in questa data. */
  const elenco = rilevazioni([PRIMA, OGGI]);
  const presenti = distrettiPresenti(elenco);
  assert.deepEqual(righeDiForma(presenti, "G", elenco[1]).map((d) => d.chiave), ["fianchi"], "la zona dei glutei porta alla riga dei fianchi");
  assert.deepEqual(righeDiForma(presenti, "Z", elenco[1]).map((d) => d.chiave), ["polpacci"]);
  assert.deepEqual(righeDiForma(presenti, "B", elenco[1]), [], "una forma che non c'è non porta a nessuna riga");
});

/* ---------- 313.4 · il blocco è via, l'archivio resta -------------------- */
test("313.4 il blocco «registra / importa / storico» non c'è più, l'archivio sì", () => {
  const i = HTML.indexOf('<section class="voce-pag" id="pag-misure">');
  const j = HTML.indexOf('<section class="voce-pag" id="pag-reset-bulk-cut">');
  assert.ok(i > 0 && j > i, "la sezione Misure non si trova");
  const sezione = HTML.slice(i, j);
  ["ms-rows", "ms-stor", "ms-in", "ms-import", "ms-copy", "ms-reset", "p7-siti"].forEach((id) => {
    assert.equal(sezione.indexOf('id="' + id + '"'), -1, "il blocco rimosso ha ancora il nodo #" + id);
  });
  assert.equal(sezione.indexOf("Registra, importa, storico"), -1, "il titolo del blocco è ancora in pagina");
  /* La riga di stato del ponte resta, vuota e nascosta. */
  assert.match(sezione, /id="mv-stato"[^>]*hidden/);

  /* Il ponte del telefono si aggancia alla VISTA, non al blocco di prima: se
   * restasse agganciato a #ms-stor, sul PC non arriverebbe più niente. */
  assert.match(PONTE, /doc\.querySelector\("#mv-vivo"\)/, "il ponte non riconosce più la tab");
  assert.doesNotMatch(PONTE, /querySelector\("#ms-stor"\)/, "il ponte cerca ancora il blocco rimosso");
  assert.match(PONTE, /#mv-stato/, "la riga di stato del ponte non ha dove scrivere");

  /* L'archivio della pagina parte lo stesso, senza il blocco: legge quello che
   * c'è in locale e lo dà alla vista. */
  const win = paginaMisure();
  assert.equal(win.__msReady, 1, "lo script della Misure non si è montato senza il blocco");
  assert.equal(typeof win.BDM.ingest, "function");
  const r = win.BDM.ingest([{ data: "2026-12-02", fonte: "telefono", circ: { braccioRil: 31, braccioCon: 32.5 } }], { fonte: "prova 313" });
  assert.deepEqual(Array.from(r.accettate), ["2026-12-02"]);
  assert.equal(win.BDM.all().sessioni.length, 1, "l'archivio non tiene la sessione arrivata dal telefono");
  /* La vista si ridipinge dall'archivio: le due righe del braccio ci sono. */
  collegaMisure(win);
  const cont = win.document.querySelector("#mv-vivo");
  assert.deepEqual(righe(cont), ["braccioRil", "braccioCon"], "la vista non mostra quello che c'è in archivio");
  assert.equal(cont.querySelector('[data-distretto="braccioRil"] .mv-val').textContent, "31,0");
  win.close();
});
