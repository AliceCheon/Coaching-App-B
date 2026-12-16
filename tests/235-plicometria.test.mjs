/* Passo 96 — la plicometria vera: telefono e PC.
 *
 * Alice: «fai anche la plicometria così», cioè come le circonferenze del passo
 * 94. Qui si fissa:
 *   1. la schermata Pliche si legge con le chiavi della schermata, in mm, e la
 *      virgola vale; una cella vuota resta fuori (nessuno zero inventato);
 *   2. il tasto salva DAVVERO `dettagli.pliche` nello stesso documento del
 *      giorno, e completare il giorno non cancella i siti di prima;
 *   3. lo storico è in ordine di data, la vecchia va al suo posto;
 *   4. il cestino toglie solo `dettagli.pliche` di quel giorno, con merge, e se
 *      la scrittura fallisce la riga resta;
 *   5. il PC legge la sessione del telefono (nomi dei siti compresi) e calcola
 *      la somma; senza età, sesso o siti completi DICE cosa manca e non stima.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM, VirtualConsole } from "jsdom";

import {
  PLICHE,
  numeroMm,
  medianaMm,
  leggiPliche,
  plicheSalvate,
  sommaPliche,
  testoPliche,
  istantanea,
  salvaPliche,
  cancella,
  righePliche
} from "../mobile/storico-misure.js";
import { cancellaDettaglio } from "../mobile/sync.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const telefono = readFileSync(join(radice, "mobile", "telefono.js"), "utf8");
const modulo = readFileSync(join(radice, "mobile", "storico-misure.js"), "utf8");
const sync = readFileSync(join(radice, "mobile", "sync.js"), "utf8");
const HTML_PC = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const moduloPc = readFileSync(join(radice, "desktop", "misure-telefono-pc.js"), "utf8");

function memoriaFinta(iniziale) {
  const dentro = Object.assign({}, iniziale || {});
  return {
    dentro,
    getItem: (k) => (k in dentro ? dentro[k] : null),
    setItem: (k, v) => { dentro[k] = String(v); }
  };
}

/* Firestore finto: legge con where/limit/get, scrive con doc().set. */
function cloudFinto(documenti, opz) {
  const o = opz || {};
  const scritture = [];
  const db = {
    collection: (nome) => ({
      where: (campo, op, valore) => ({
        limit: (n) => ({
          get: () => {
            if (o.erroreLettura) return Promise.reject(new Error(o.erroreLettura));
            const filtrati = (documenti || []).filter((d) => d.dato[campo] === valore);
            return Promise.resolve({ docs: filtrati.slice(0, n).map((d) => ({ id: d.id, data: () => d.dato })) });
          }
        })
      }),
      doc: (id) => ({
        collection: (sotto) => ({
          doc: (giorno) => ({
            set: (dati, opzioni) => {
              if (o.erroreScrittura) return Promise.reject(new Error(o.erroreScrittura));
              scritture.push({ collezione: nome, id: giorno, percorso: nome + "/" + id + "/" + sotto + "/" + giorno, dati, opzioni });
              return Promise.resolve();
            }
          })
        }),
        set: (dati, opzioni) => {
          if (o.erroreScrittura) return Promise.reject(new Error(o.erroreScrittura));
          scritture.push({ collezione: nome, id, percorso: nome + "/" + id, dati, opzioni });
          return Promise.resolve();
        }
      })
    })
  };
  return { db, scritture };
}

function finestraFinta(opz) {
  const o = opz || {};
  const win = {
    localStorage: memoriaFinta(o.memoria),
    BD_SYNC: {
      collega: () => Promise.resolve({ db: o.db || {}, uid: "uid-1" }),
      salvaDettagli: (x) => { win.__salvato = x; return Promise.resolve({}); },
      cancellaDettaglio: (x) => { win.__cancellato = x; return o.erroreScrittura ? Promise.reject(new Error(o.erroreScrittura)) : Promise.resolve({}); }
    }
  };
  return win;
}

/* La schermata Pliche con le sette righe e le tre prese, come le disegna
 * telefono.js: `data-pl` per il sito, `data-r` per la presa. */
function schermoPliche(valori, giorno) {
  const campi = PLICHE.map((c) => ["r1", "r2", "r3"].map((r, i) => {
    const v = valori[c[0]] && valori[c[0]][i] != null ? valori[c[0]][i] : "";
    return '<input data-pl="' + c[0] + '" data-r="' + r + '" value="' + v + '">';
  }).join("")).join("");
  return new JSDOM('<input id="plicheData" value="' + (giorno || "") + '">' + campi).window.document;
}

/* Lo <script> della pagina Misure, isolato: la pagina intera ha bisogno
 * dell'SDK Firebase, questo blocco no. */
function scriptMisure() {
  const inizio = HTML_PC.indexOf('var KEY="bd.misure.v1"');
  assert.ok(inizio > 0, "lo script delle Misure non si trova");
  const apre = HTML_PC.lastIndexOf("<script>", inizio);
  const chiude = HTML_PC.indexOf("</script>", inizio);
  return HTML_PC.slice(apre + "<script>".length, chiude);
}

function paginaMisure() {
  const dom = new JSDOM(HTML_PC, { runScripts: "outside-only", url: "http://localhost/desktop/index.html", virtualConsole: new VirtualConsole() });
  dom.window.eval(scriptMisure());
  return dom.window;
}

/* I sette siti come li scrive il telefono (`dettagli.pliche`). */
const SETTE_TELEFONO = {
  tricipite: [8, 9, 8],
  sottoscapolare: [12, 13, 12],
  pettorale: [7, 7, 8],
  ascellare: [10, 10, 11],
  soprailiaca: [14, 13, 14],
  addome: [19, 20, 19],
  coscia: [18, 17, 18]
};

test("235.1 le pliche si leggono dalla schermata: mm, virgola, celle vuote fuori", () => {
  assert.equal(numeroMm("8,5"), 8.5);
  assert.equal(numeroMm("8.5"), 8.5);
  assert.equal(numeroMm(""), null);
  assert.equal(numeroMm("0"), null, "zero millimetri non è una plica");
  assert.equal(numeroMm("101"), null, "101 mm non è una plica");
  assert.equal(medianaMm([8, 9, 8]), 8, "tre prese: conta la mediana, non la somma");
  assert.equal(medianaMm([8, 9]), 8.5);

  const doc = schermoPliche({ tricipite: ["8", "9,5", ""], addome: ["19", "", ""] }, "2026-10-14");
  const letto = leggiPliche(doc, () => new Date("2026-12-11T09:00:00"));
  assert.equal(letto.giorno, "2026-10-14", "la data scelta vale anche se è vecchia");
  assert.deepEqual(letto.valori, { tricipite: [8, 9.5], addome: [19] }, "le celle vuote non diventano 0");

  const vuoto = leggiPliche(schermoPliche({}, "2026-12-11"));
  assert.match(vuoto.errore, /almeno una cella/);

  const rotto = leggiPliche(schermoPliche({ pettorale: ["8", "otto", ""] }, "2026-12-11"));
  assert.match(rotto.errore, /Pettorale/, "il messaggio dice quale plica non si legge");
  assert.match(rotto.errore, /2ª/, "e anche quale presa");
});

test("235.2 le pliche si salvano in dettagli.pliche, per giorno, senza toccare il resto", async () => {
  const win = finestraFinta();
  const doc = schermoPliche({ tricipite: ["8", "9", "8"], addome: ["19", "20", "19"] }, "2026-10-14");
  const esito = await salvaPliche({ documento: doc, finestra: win });
  assert.equal(esito.ok, true);
  assert.equal(esito.giorno, "2026-10-14");
  assert.deepEqual(win.__salvato.dettagli, { pliche: { tricipite: [8, 9, 8], addome: [19, 20, 19] } },
    "il salvataggio scrive solo le pliche");
  assert.equal(esito.somma, 27, "la somma è quella dei siti inseriti");

  /* La plica appena salvata si rilegge con i suoi tre valori. */
  const s = istantanea(win, null);
  assert.equal(s.pliche.length, 1);
  assert.deepEqual(s.pliche[0].valori.tricipite, [8, 9, 8], "i tre valori non tornano uguali");
  assert.match(testoPliche(s.pliche[0].valori), /2 siti · somma 27 mm/);

  /* Nessun `salvaFinto` su questo percorso: la scrittura è arrivata al cloud. */
  assert.ok(win.__salvato, "la scrittura non è arrivata al cloud");
});

test("235.3 completare lo stesso giorno non cancella i siti di prima; la data vecchia va al suo posto", async () => {
  const memoria = {
    "bd.storico.v1": JSON.stringify({ circonferenze: [], pliche: [{ giorno: "2026-10-14", valori: { tricipite: [8, 9, 8] } }] })
  };
  const win = finestraFinta({ memoria });
  const doc = schermoPliche({ addome: ["19", "20", "19"] }, "2026-10-14");
  const esito = await salvaPliche({ documento: doc, finestra: win });
  assert.equal(esito.ok, true);
  assert.deepEqual(win.__salvato.dettagli, { pliche: { tricipite: [8, 9, 8], addome: [19, 20, 19] } },
    "il sito già salvato è sparito");
  assert.equal(esito.siti, 2);

  const win2 = finestraFinta({
    memoria: {
      "bd.storico.v1": JSON.stringify({
        circonferenze: [],
        pliche: [
          { giorno: "2026-12-10", valori: { coscia: [18, 17, 18] } },
          { giorno: "2026-08-03", valori: { coscia: [20, 20, 21] } },
          { giorno: "2026-11-05", valori: { coscia: [19, 18, 19] } }
        ]
      })
    }
  });
  const s = istantanea(win2, null);
  assert.deepEqual(s.pliche.map((r) => r.giorno), ["2026-12-10", "2026-11-05", "2026-08-03"],
    "lo storico non è in ordine di data, dalla più recente");
  const righe = righePliche(s.pliche);
  assert.ok(righe.indexOf("10 dic") < righe.indexOf("5 nov"), "a schermo l'ordine è quello della lista");
  assert.ok(righe.indexOf("5 nov") < righe.indexOf("3 ago"), "la più vecchia resta in fondo");
});

test("235.4 il cestino toglie solo dettagli.pliche di quel giorno, con merge", async () => {
  const { db, scritture } = cloudFinto([]);
  const sdk = { firestore: { FieldValue: { delete: () => "CAMPO-CANCELLATO" } } };
  await cancellaDettaglio({ sdk, db, uid: "uid-1", giorno: "2026-10-14", campo: "pliche" });
  assert.equal(scritture.length, 2, "transizione: nuova e vecchia posizione");
  assert.equal(scritture[0].percorso, "checkins/uid-1/giorni/2026-10-14");
  assert.equal(scritture[0].dati["dettagli.pliche"], "CAMPO-CANCELLATO",
    "la cancellazione tocca un campo solo: peso, misure e sonno restano");
  assert.deepEqual(scritture[0].opzioni, { merge: true });

  /* E dallo storico la riga sparisce davvero, solo quel giorno. */
  const memoria = {
    "bd.storico.v1": JSON.stringify({
      circonferenze: [{ giorno: "2026-10-14", valori: { vita: 72 } }],
      pliche: [
        { giorno: "2026-10-14", valori: { tricipite: [8, 9, 8] } },
        { giorno: "2026-11-05", valori: { tricipite: [9, 9, 10] } }
      ]
    })
  };
  const win = finestraFinta({ memoria });
  const esito = await cancella({ tipo: "pliche", giorno: "2026-10-14", finestra: win });
  assert.equal(esito.ok, true);
  assert.equal(win.__cancellato.campo, "pliche");
  const s = istantanea(win, null);
  assert.deepEqual(s.pliche.map((r) => r.giorno), ["2026-11-05"], "è sparito anche un altro giorno");
  assert.equal(s.circonferenze.length, 1, "il cestino delle pliche ha portato via le misure");

  /* Se la scrittura non riesce la riga resta e il motivo si dice. */
  const rotto = finestraFinta({ memoria: JSON.parse(JSON.stringify(memoria)), erroreScrittura: "rete assente" });
  const no = await cancella({ tipo: "pliche", giorno: "2026-10-14", finestra: rotto });
  assert.equal(no.ok, false);
  assert.match(no.motivo, /rete assente/);
  assert.equal(istantanea(rotto, null).pliche.length, 2, "la riga è sparita anche se la scrittura è fallita");
});

test("235.5 il PC legge la sessione del telefono e ne calcola la somma", () => {
  const w = paginaMisure();
  const sess = w.BDM.normSess({ data: "2026-12-09", fonte: "telefono", pliche: SETTE_TELEFONO, peso: 63.4 });
  /* I nomi del telefono diventano quelli del PC: senza questa traduzione i
   * siti arrivavano e finivano fuori. */
  assert.deepEqual(Object.keys(sess.pl7).sort(), ["addome", "ascella", "coscia", "petto", "soprailiaca", "subscapolare", "tricipite"]);
  assert.deepEqual(sess.pl7.petto, [7, 7, 8], "«pettorale» non è diventato «petto»");

  const somma = w.BDM.somma7(sess);
  assert.equal(somma.completo, true);
  assert.equal(somma.somma, 88, "la somma dei sette siti non torna");
  assert.equal(somma.quanti, 7);

  /* Entra nella pagina come una sessione vera: storico, KPI, fonte. */
  w.BDM.daTelefono([sess]);
  const doc = w.document;
  assert.match(doc.getElementById("ms-stor").textContent, /09\/12\/2026/);
  assert.match(doc.getElementById("ms-stor").textContent, /88/);
  assert.match(doc.getElementById("ms-stor").textContent, /telefono/, "la riga non dice da dove arriva");
  assert.equal(doc.getElementById("ms-n").textContent, "1");
  assert.match(doc.getElementById("ms-chi").textContent, /1 sessione dal telefono, ultima il 09\/12\/2026/);
  w.close();
});

test("235.6 senza età, sesso o siti completi il PC dice perché e non stima", () => {
  const w = paginaMisure();
  const doc = w.document;
  w.BDM.daTelefono([{ data: "2026-12-09", fonte: "telefono", pliche7: { tricipite: [8, 9, 8], addome: [19, 20, 19] }, peso: 63.4 }]);

  /* Somma parziale: si vede, ma dichiara quanti siti sono. */
  const riga = doc.getElementById("ms-stor").textContent.replace(/\s+/g, " ");
  assert.match(riga, /2 siti/, "la somma parziale non dice quanti siti sono");
  assert.doesNotMatch(riga, /\d+(?:[.,]\d+)? %/, "la pagina ha stimato la % di grasso senza i sette siti");

  /* Il perché, scritto sotto la tabella. */
  const perche = doc.getElementById("ms-perche").textContent;
  assert.match(perche, /mancano 5 siti/, "non dice quanti siti mancano: " + perche);
  assert.match(perche, /Petto/, "non dice quali siti mancano: " + perche);
  assert.match(perche, /Ascella/, "non dice quali siti mancano: " + perche);
  assert.match(perche, /manca l'età/);
  assert.match(perche, /manca il sesso/);
  assert.match(perche, /linguetta «Pliche 3»/, "non dice dove si dichiarano età e sesso");

  /* I sette siti e l'età ci sono, il sesso no: la % non si stima lo stesso
   * (il sesso mancante non diventa «uomo»). */
  const senzaSesso = paginaMisure();
  senzaSesso.BDM.daTelefono([{ data: "2026-12-09", fonte: "telefono", pliche7: SETTE_TELEFONO, peso: 63.4 }]);
  const sdoc = senzaSesso.document;
  sdoc.getElementById("p7-eta").value = "31";
  sdoc.getElementById("p7-eta").dispatchEvent(new senzaSesso.Event("input", { bubbles: true }));
  const rigaSenza = sdoc.getElementById("ms-stor").textContent.replace(/\s+/g, " ");
  assert.doesNotMatch(rigaSenza, /\d+(?:[.,]\d+)? %/, "ha stimato la % di grasso senza il sesso: " + rigaSenza);
  assert.match(sdoc.getElementById("ms-perche").textContent, /manca il sesso/);
  senzaSesso.close();

  /* Con età e sesso dichiarati la stima c'è, ed è la formula, non un numero a caso. */
  doc.getElementById("p7-eta").value = "31";
  doc.getElementById("p7-eta").dispatchEvent(new w.Event("input", { bubbles: true }));
  doc.getElementById("p7-sesso").value = "d";
  doc.getElementById("p7-sesso").dispatchEvent(new w.Event("change", { bubbles: true }));
  const completo = paginaMisure();
  completo.BDM.daTelefono([{ data: "2026-12-09", fonte: "telefono", pliche7: SETTE_TELEFONO, peso: 63.4 }]);
  const cdoc = completo.document;
  cdoc.getElementById("p7-eta").value = "31";
  cdoc.getElementById("p7-eta").dispatchEvent(new completo.Event("input", { bubbles: true }));
  cdoc.getElementById("p7-sesso").value = "d";
  cdoc.getElementById("p7-sesso").dispatchEvent(new completo.Event("change", { bubbles: true }));
  const somma = 88;
  const bd = 1.097 - 0.00046971 * somma + 0.00000056 * somma * somma - 0.00012828 * 31;
  const atteso = ((495 / bd) - 450).toFixed(1);
  const testoRiga = cdoc.getElementById("ms-stor").textContent.replace(/\s+/g, " ");
  assert.ok(testoRiga.indexOf(atteso) >= 0, "la % di grasso non è quella della formula: attesa " + atteso + " in «" + testoRiga + "»");
  assert.match(testoRiga, /kg/, "manca la massa magra");
  assert.equal(completo.BDM.all().config.sesso, "d", "il sesso dichiarato non resta nella pagina");
  assert.equal(completo.BDM.all().config.eta, 31, "l'età dichiarata non resta nella pagina");
  w.close();
  completo.close();
});

test("235.7 una plica cancellata sul telefono non resta nel PC", () => {
  const w = paginaMisure();
  w.BDM.daTelefono([
    { data: "2026-12-09", fonte: "telefono", pliche7: { tricipite: [8, 9, 8] } },
    { data: "2026-11-05", fonte: "telefono", pliche7: { tricipite: [9, 9, 10] } }
  ]);
  assert.equal(w.BDM.all().sessioni.length, 2);
  /* Il telefono non ha più il 05/11: il PC non deve tenersi la copia. */
  w.BDM.daTelefono([{ data: "2026-12-09", fonte: "telefono", pliche7: { tricipite: [8, 9, 8] } }]);
  assert.deepEqual(Array.from(w.BDM.all().sessioni, (s) => s.data), ["2026-12-09"]);
  w.close();
});

test("235.8 il telefono è agganciato: niente più pliche finte", () => {
  assert.match(telefono, /data-salva="pliche"/, "l'aggancio esistente del tasto è sparito");
  assert.match(telefono, /t\.closest\('\[data-salva="pliche"\]'\)/, "il tasto delle pliche non è agganciato al salvataggio vero");
  assert.match(telefono, /salvaPlicheVera/, "manca il salvataggio vero delle pliche");
  assert.equal(/salvaFinto\("pliche"\)/.test(telefono), false, "le pliche finiscono ancora in salvaFinto");
  assert.match(telefono, /data-storico-pliche/, "manca la lista dello storico delle pliche");
  assert.match(telefono, /data-pliche-stato/, "manca lo stato del salvataggio");
  assert.match(telefono, /data-pliche-cancella/, "manca il cestino delle pliche");
  assert.match(modulo, /salvaPliche/, "il modulo dello storico non salva le pliche");
  assert.match(sync, /campo !== "pliche"/, "sync.js non sa cancellare dettagli.pliche");
  assert.match(moduloPc, /daTelefono/, "il modulo del PC non consegna le sessioni alla pagina");
  /* Le pliche della schermata sono sette, con le chiavi che il PC riconosce. */
  const dom = new JSDOM(readFileSync(join(radice, "mobile", "index.html"), "utf8"), { runScripts: "outside-only", url: "http://localhost/mobile/index.html" });
  dom.window.eval(telefono);
  dom.window.BD_TELEFONO.vai("pliche", false);
  const chiavi = Array.from(new Set(Array.from(dom.window.document.querySelectorAll("[data-pl]")).map((n) => n.dataset.pl)));
  assert.deepEqual(chiavi, PLICHE.map((c) => c[0]));
  assert.equal(dom.window.document.querySelectorAll("[data-pl]").length, 21, "sette siti × tre prese");
  dom.window.close();
});
