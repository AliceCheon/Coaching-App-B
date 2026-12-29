/* tests/332-colori-righe.test.mjs — v2.85 (Alice, 29/12/2026)
 * Il pennellino accanto alle tecniche di intensità: il colore vive sul campo
 * `colore` dell'esercizio, si toglie del tutto, l'Annulla lo rimette, e la
 * pagina ha il pulsante e la tavolozza. In piu': il trascinamento aggancia
 * il corpo quando la riga e' davvero in tabella, e il testo della Dashboard
 * e' piu' piccolo senza toccare il radar.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { COLORI_RIGA, coloreRigaValido, nomeColoreRiga } from "../comune/colori-riga.js";
import { cambiaColoreRiga, annullaModifica, versioneDi } from "../comune/modifiche-b.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const leggi = (rel) => readFileSync(join(radice, rel), "utf8");

const sett = () => Array.from({ length: 8 }, (_, i) => ({ week: i + 1, sets: 4, reps: "10", rest: { seconds: 90 } }));
const ESE = (id, nome) => ({ id: id, name: nome, muscle: "dorsali", order: null, prescription: { rest: "1'" }, progression: { weeks: sett() } });
function documento(esercizi) {
  const elenco = esercizi.map((e, i) => Object.assign({}, e, { order: i }));
  return {
    programId: "prg-332", sheetId: "sh-A", kind: "sheet", versione: 1,
    sheet: { id: "sh-A", code: "A", name: "Mobilità e gambe", exercises: elenco }
  };
}
const ORA = "2026-12-29T10:00:00.000Z";

test("332.1 la tavolozza: otto colori, id validi solo quelli", () => {
  assert.equal(COLORI_RIGA.length, 8);
  assert.equal(coloreRigaValido("rosa"), "rosa");
  assert.equal(coloreRigaValido("VIOLA"), "viola");
  assert.equal(coloreRigaValido("fucsia"), "");
  assert.equal(coloreRigaValido(""), "");
  assert.equal(nomeColoreRiga("azzurro"), "Azzurro");
  assert.equal(Object.isFrozen(COLORI_RIGA), true);
});

test("332.2 colora una riga: vive sul dato, versione su, voce in registro", () => {
  const d = documento([ESE("e1", "Mobilità anche"), ESE("e2", "Hip thrust")]);
  const r = cambiaColoreRiga(d, { idScheda: "sh-A", idEsercizio: "e1", valore: "rosa" }, { quando: ORA, uid: "u1" });
  assert.equal(r.ok, true, r.motivo);
  assert.equal(r.dati.sheet.exercises[0].colore, "rosa");
  assert.equal(r.dati.sheet.exercises[1].colore, undefined, "l'altra riga non si tocca");
  assert.equal(r.dati.sheet.exercises[0].name, "Mobilità anche");
  assert.equal(versioneDi(r.dati), 2);
  assert.equal(r.voce.tipo, "colore-riga");
  assert.equal(r.voce.campo, "colore-riga");
  assert.equal(r.voce.prima, null);
  assert.equal(r.voce.dopo, "rosa");
  assert.match(String(r.voce.dopoTesto), /Rosa/);
});

test("332.3 stessi rifiuti: colore uguale o fuori tavolozza", () => {
  const d = documento([ESE("e1", "Mobilità anche")]);
  const primo = cambiaColoreRiga(d, { idScheda: "sh-A", idEsercizio: "e1", valore: "verde" }, { quando: ORA });
  const uguale = cambiaColoreRiga(primo.dati, { idScheda: "sh-A", idEsercizio: "e1", valore: "verde" }, { quando: ORA });
  assert.equal(uguale.ok, false);
  assert.match(String(uguale.motivo), /non e' cambiato/);
  const strano = cambiaColoreRiga(primo.dati, { idScheda: "sh-A", idEsercizio: "e1", valore: "fucsia" }, { quando: ORA });
  assert.equal(strano.ok, false);
  assert.match(String(strano.motivo), /tavolozza/);
});

test("332.4 togliere il colore cancella il campo, e l'Annulla lo rimette", () => {
  const d = documento([ESE("e1", "Mobilità anche")]);
  const messo = cambiaColoreRiga(d, { idScheda: "sh-A", idEsercizio: "e1", valore: "azzurro" }, { quando: ORA, uid: "u1" });
  const tolto = cambiaColoreRiga(messo.dati, { idScheda: "sh-A", idEsercizio: "e1", valore: "" }, { quando: ORA, uid: "u1" });
  assert.equal(tolto.ok, true, tolto.motivo);
  assert.equal(Object.prototype.hasOwnProperty.call(tolto.dati.sheet.exercises[0], "colore"), false, "togliendo il colore il campo sparisce");
  assert.equal(tolto.voce.prima, "azzurro");
  assert.equal(tolto.voce.dopo, null);

  const annulla = annullaModifica(tolto.dati, tolto.voce, { quando: "2026-12-29T10:05:00.000Z", uid: "u1" });
  assert.equal(annulla.ok, true, annulla.motivo);
  assert.equal(annulla.dati.sheet.exercises[0].colore, "azzurro", "l'Annulla rimette il colore di prima");
  assert.equal(annulla.voce.tipo, "annulla-modifica");
  assert.equal(annulla.voce.annullaDi, tolto.voce.idVoce);
});

test("332.5 nella pagina: pennellino, tavolozza e tinte", () => {
  const vista = leggi("comune/vista-programma.js");
  assert.ok(vista.indexOf("apriPannelloColore") !== -1, "manca la tavolozza del colore");
  assert.ok(vista.indexOf('"chpennello"') !== -1, "manca il tastino del pennellino");
  assert.ok(vista.indexOf('tr.setAttribute("data-colore"') !== -1, "la riga non porta il colore");
  const css = leggi("desktop/index.html");
  assert.ok(css.indexOf('id="colori-righe-schede"') !== -1, "manca il foglio delle tinte");
  assert.ok(css.indexOf('.chpennello{') !== -1 || css.indexOf(".p8-r .chpennello{") !== -1, "manca lo stile del pennellino");
  assert.ok(css.indexOf('data-colore="rosa"') !== -1, "manca la tinta rosa");
  assert.ok(css.indexOf(".colore-panel") !== -1, "manca lo stile della tavolozza");
});

test("332.6 il trascinamento aggancia il corpo quando la riga e' in tabella", () => {
  const vista = leggi("comune/vista-programma.js");
  assert.ok(vista.indexOf("function agganciaCorpoTrascinamento") !== -1, "manca l'aggancio del corpo al dragstart");
  assert.ok(/agganciaCorpoTrascinamento\(doc, tr\.parentNode\)/.test(vista), "il dragstart non aggancia il corpo");
  assert.ok(vista.indexOf('"dragstart"') !== -1, "il trascinamento HTML5 non e' piu' agganciato");
});

test("332.7 la Dashboard ha testi piu' piccoli e il radar resta fuori", () => {
  const html = leggi("desktop/index.html");
  const i0 = html.indexOf('id="dashboard-testi-piu-piccoli"');
  assert.ok(i0 !== -1, "manca il foglio dei testi piu' piccoli");
  const blocco = html.slice(i0, html.indexOf("</style>", i0));
  const soloRegole = blocco.replace(/\/\*[\s\S]*?\*\//g, "");
  assert.equal(/radar|ck-radar|ck-area|ck-etichette/i.test(soloRegole), false, "la riduzione dei testi non deve toccare il radar");
  assert.match(blocco, /#pag-dashboard\{font-size:14px/);
  assert.match(blocco, /ck-testa h2\{font-size:25px\}/);
});
