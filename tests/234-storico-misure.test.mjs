/* Passo 94 — lo storico di peso e circonferenze, con il cestino per giorno.
 *
 * Alice: «vuole inserire le pesate e le circonferenze dei mesi scorsi, una per
 * una, e ritrovarle in ordine»; «un cestino su ogni riga che cancella davvero
 * quel giorno». Qui si fissa:
 *   1. le circonferenze si leggono dalla schermata e si salvano in
 *      `dettagli.circonferenze`, con le chiavi della schermata;
 *   2. lo storico è ordinato per data, dalla più recente in basso… no: dalla
 *      più recente in alto, e una pesata vecchia si mette al suo posto;
 *   3. il cestino toglie il campo giusto e lascia gli altri dettagli del giorno;
 *   4. se la cancellazione fallisce la riga resta e il motivo si dice;
 *   5. il campo data non ha più una data fissa.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";

import {
  MISURE,
  numeroCm,
  leggiCirconferenze,
  valoriSalvati,
  testoMisure,
  istantanea,
  leggiStorico,
  salvaCirconferenze,
  cancella,
  righePeso,
  righeCirconferenze,
  dataBreve
} from "../mobile/storico-misure.js";
import { cancellaDettaglio } from "../mobile/sync.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const telefono = readFileSync(join(radice, "mobile", "telefono.js"), "utf8");
const modulo = readFileSync(join(radice, "mobile", "storico-misure.js"), "utf8");
const sync = readFileSync(join(radice, "mobile", "sync.js"), "utf8");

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
      salvaDettagli: (x) => { win.__salvato = x; return Promise.resolve({ campi: Object.keys(x.dettagli).map((k) => "dettagli." + k) }); },
      cancellaDettaglio: (x) => { win.__cancellato = x; return o.erroreScrittura ? Promise.reject(new Error(o.erroreScrittura)) : Promise.resolve({}); }
    }
  };
  if (o.peso) win.BD_PESO = { leggiStoria: () => o.peso, scriviStoria: (w, s) => { win.__pesoScritto = s; } };
  return win;
}

function schermoMisure(valori, giorno) {
  const campi = MISURE.map((c) => '<input data-cm="' + c[0] + '" value="' + (valori[c[0]] == null ? "" : valori[c[0]]) + '">').join("");
  return new JSDOM('<input id="circData" value="' + (giorno || "") + '">' + campi).window.document;
}

test("234.1 le misure accettano la virgola e rifiutano quello che non è un numero", () => {
  assert.equal(numeroCm("72,5"), 72.5);
  assert.equal(numeroCm("72.5"), 72.5);
  assert.equal(numeroCm(""), null);
  assert.equal(numeroCm("abc"), null);
  assert.equal(numeroCm("0"), null, "zero centimetri non è una misura");
  assert.equal(numeroCm("301"), null, "301 cm non è una misura");
});

test("234.2 la schermata si legge con le chiavi della schermata, e nulla di inventato", () => {
  const doc = schermoMisure({ vita: "72,5", fianchi: "98", coscia: "" }, "2026-10-14");
  const letto = leggiCirconferenze(doc, () => new Date("2026-12-11T09:00:00"));
  assert.equal(letto.giorno, "2026-10-14", "la data scelta vale anche se è vecchia");
  assert.deepEqual(letto.valori, { vita: 72.5, fianchi: 98 }, "i campi vuoti non diventano 0");

  const vuoto = leggiCirconferenze(schermoMisure({}), "2026-12-11");
  assert.match(vuoto.errore, /almeno un campo/);

  const rotto = leggiCirconferenze(schermoMisure({ vita: "settantadue" }), "2026-12-11");
  assert.match(rotto.errore, /Vita/, "il messaggio dice quale misura non si legge");
});

test("234.3 le circonferenze si salvano in dettagli.circonferenze, per giorno", async () => {
  const win = finestraFinta();
  const doc = schermoMisure({ spalle: "33,5", vita: "72", fianchi: "98" }, "2026-10-14");
  const esito = await salvaCirconferenze({ documento: doc, finestra: win });
  assert.equal(esito.ok, true);
  assert.equal(esito.giorno, "2026-10-14");
  assert.deepEqual(win.__salvato.dettagli, { circonferenze: { spalle: 33.5, vita: 72, fianchi: 98 } });
  assert.equal(win.__salvato.giorno, "2026-10-14");
  /* Niente `salvaFinto`: la scrittura è passata da salvaDettagli. */
  assert.ok(win.__salvato, "la scrittura non è arrivata al cloud");
  /* La misura appena salvata si rilegge dallo storico del telefono. */
  const s = istantanea(win, null);
  assert.equal(s.circonferenze.length, 1);
  assert.deepEqual(s.circonferenze[0].valori, { spalle: 33.5, vita: 72, fianchi: 98 });
  assert.match(testoMisure(s.circonferenze[0].valori), /Spalle 33,5/);
});

test("234.4 lo storico è in ordine: una pesata vecchia va al suo posto, non in cima", () => {
  const memoria = {
    "bd.storico.v1": JSON.stringify({ circonferenze: [{ giorno: "2026-10-14", valori: { vita: 72 } }] })
  };
  const win = finestraFinta({ memoria, peso: [
    { giorno: "2026-12-10", kg: 63.4 },
    { giorno: "2026-08-03", kg: 66.2 },
    { giorno: "2026-11-05", kg: 64.1 }
  ] });
  const s = istantanea(win, { giorni: [{ data: "2026-12-01", kg: 64.8 }] });
  assert.deepEqual(s.peso.map((r) => r.giorno), ["2026-12-10", "2026-12-01", "2026-11-05", "2026-08-03"]);
  assert.equal(s.peso[s.peso.length - 1].kg, 66.2, "la più vecchia resta in fondo");
  const righe = righePeso(s.peso);
  assert.ok(righe.indexOf("10 dic") < righe.indexOf("3 ago"), "a schermo l'ordine è quello della lista");
});

test("234.5 il cestino toglie il campo giusto, con merge, e lascia gli altri dettagli", async () => {
  const { db, scritture } = cloudFinto([]);
  const sdk = { firestore: { FieldValue: { delete: () => "CAMPO-CANCELLATO" } } };
  await cancellaDettaglio({ sdk, db, uid: "uid-1", giorno: "2026-10-14", campo: "circonferenze" });
  assert.equal(scritture.length, 2, "transizione: toglie il campo da nuova e vecchia posizione");
  assert.equal(scritture[0].percorso, "checkins/uid-1/giorni/2026-10-14");
  assert.equal(scritture[1].percorso, "checkins/2026-10-14");
  assert.equal(scritture[0].dati["dettagli.circonferenze"], "CAMPO-CANCELLATO", "tocca un campo solo");
  assert.deepEqual(scritture[0].opzioni, { merge: true }, "merge: gli altri dettagli del giorno restano");

  await cancellaDettaglio({ sdk, db, uid: "uid-1", giorno: "2026-10-14", campo: "peso" });
  assert.equal(scritture[2].dati["dettagli.peso"], "CAMPO-CANCELLATO");

  await assert.rejects(() => cancellaDettaglio({ sdk, db, uid: "uid-1", giorno: "2026-10-14", campo: "sonno" }), /campo non cancellabile/);
  await assert.rejects(() => cancellaDettaglio({ sdk, db, uid: "uid-1", giorno: "14-10-2026", campo: "peso" }), /giorno non valido/);
});

test("234.6 la cancellazione toglie la riga dallo storico; se fallisce la riga resta", async () => {
  const memoria = {
    "bd.storico.v1": JSON.stringify({ circonferenze: [{ giorno: "2026-10-14", valori: { vita: 72 } }] }),
    "bd.peso.v1": JSON.stringify([{ giorno: "2026-10-14", kg: 65 }])
  };
  const win = finestraFinta({ memoria });
  const esito = await cancella({ tipo: "peso", giorno: "2026-10-14", finestra: win });
  assert.equal(esito.ok, true);
  assert.equal(win.__cancellato.campo, "peso", "chiede al cloud di togliere dettagli.peso");
  assert.deepEqual(JSON.parse(win.localStorage.getItem("bd.peso.v1")), [], "la copia locale della pesata è stata ripulita");
  assert.equal(istantanea(win, null).peso.length, 0, "la riga cancellata non torna");

  const win2 = finestraFinta({ memoria: Object.assign({}, memoria), erroreScrittura: "rete assente" });
  const rotto = await cancella({ tipo: "peso", giorno: "2026-10-14", finestra: win2 });
  assert.equal(rotto.ok, false);
  assert.match(rotto.motivo, /rete assente/);
  assert.equal(istantanea(win2, null).peso.length, 1, "se la cancellazione fallisce la riga resta");
});

test("234.7 lo storico si legge dai documenti del giorno (solo il proprio uid)", async () => {
  const documenti = [
    { id: "2026-10-14", dato: { data: "2026-10-14", uid: "uid-1", dettagli: { peso: { data: "2026-10-14", kg: 65 }, circonferenze: { vita: 72 } } } },
    { id: "2026-09-02", dato: { data: "2026-09-02", uid: "uid-1", dettagli: { peso: { data: "2026-09-02", kg: 66.2 } } } },
    { id: "2026-10-20", dato: { data: "2026-10-20", uid: "uid-9", dettagli: { peso: { data: "2026-10-20", kg: 50 } } } },
    { id: "2026-10-21", dato: { data: "2026-10-21", uid: "uid-1", dettagli: { sonno: 4, oreSonno: 7.5 } } }
  ];
  const { db } = cloudFinto(documenti);
  const win = finestraFinta({ db, peso: [] });
  const esito = await leggiStorico({ finestra: win, peso: { giorni: [{ data: "2026-11-05", kg: 64.1 }] } });
  assert.equal(esito.ok, true);
  assert.deepEqual(esito.peso.map((r) => r.giorno), ["2026-11-05", "2026-10-14", "2026-09-02"], "il documento di un altro uid non entra");
  assert.equal(esito.peso.find((r) => r.giorno === "2026-11-05").origine, "pc", "la pesata della scheda è del PC, senza cestino");
  assert.deepEqual(esito.circonferenze.map((r) => r.giorno), ["2026-10-14"]);
  assert.equal(esito.circonferenze[0].valori.vita, 72);
  /* Il sonno da solo non diventa una pesata né una misura. */
  assert.equal(esito.peso.filter((r) => r.giorno === "2026-10-21").length, 0);
});

test("234.8 righe: cestino solo su quello che vive nel documento del giorno, vuoto onesto", () => {
  const righe = righePeso([
    { giorno: "2026-12-10", kg: 63.4, nota: "", origine: "telefono" },
    { giorno: "2026-11-05", kg: 64.1, nota: "", origine: "pc" }
  ]);
  assert.equal((righe.match(/data-peso-cancella=/g) || []).length, 1, "il cestino c'è solo sulla pesata del telefono");
  assert.match(righe, /dalla scheda del PC/, "la riga del PC si spiega, non si finge cancellabile");
  assert.match(righePeso([]), /Nessuna pesata registrata/);
  const circ = righeCirconferenze([{ giorno: "2026-10-14", valori: { vita: 72, fianchi: 98 }, origine: "telefono" }]);
  assert.match(circ, /data-circ-cancella="2026-10-14"/);
  assert.match(circ, /Vita 72 · Fianchi 98 cm/);
  assert.match(righeCirconferenze([]), /Nessuna misura registrata/);
});

test("234.9 niente data fissa e niente tasto finto: la pagina è agganciata", () => {
  assert.equal(/max="2026-12-01"/.test(telefono), false, "il campo data ha ancora il massimo fisso");
  assert.equal(/2026-12-01/.test(telefono), false, "una data fissa è rimasta nella pagina");
  assert.match(telefono, /data-salva="circonferenze"/, "l'aggancio esistente del tasto è rimasto");
  assert.match(telefono, /t\.closest\('\[data-salva="circonferenze"\]'\)/, "il tasto delle circonferenze non è agganciato al salvataggio vero");
  assert.match(telefono, /salvaCircoVera/, "manca il salvataggio vero delle circonferenze");
  assert.match(telefono, /data-storico-peso/, "manca la lista dello storico del peso");
  assert.match(telefono, /data-storico-circ/, "manca la lista dello storico delle misure");
  assert.match(telefono, /data-cancella-si/, "manca la conferma del cestino");
  assert.match(sync, /cancellaDettaglio/, "manca la cancellazione del campo in sync.js");
  assert.match(sync, /import "\.\/storico-misure\.js"/, "il modulo dello storico non è caricato dalla pagina");
  /* Passo 96 — la plicometria ha il suo aggancio, e da allora salva anche lei:
   * qui si guarda solo che l'aggancio di sempre non sia stato rinominato. */
  assert.match(telefono, /data-salva="pliche"/, "l'aggancio delle pliche è stato rinominato");
  assert.equal(/salvaFinto\("circonferenze"\)/.test(telefono), false, "le circonferenze finiscono ancora in salvaFinto");
});

test("234.10 il modulo non scrive da sé: passa da sync.js", () => {
  const senzaCommenti = modulo.split("\n").filter((r) => !/^\s*(\*|\/\*|\/\/)/.test(r)).join("\n");
  assert.equal(/\.set\s*\(/.test(senzaCommenti), false, "il modulo scrive da sé sul cloud");
  assert.equal(/FieldValue\.delete\s*\(/.test(senzaCommenti), false, "la cancellazione deve stare in sync.js");
  assert.match(sync, /FieldValue/);
  assert.equal(valoriSalvati({ vita: "x" }), null, "una misura illeggibile non entra nello storico");
});

/* 234.11 — il campo data non ha più una data fissa: il massimo lo scrive la
 * pagina, a ogni disegno, con il giorno del telefono. Una data vecchia resta
 * accettata (nessun `min`). */
test("234.11 il campo data ha per massimo oggi, calcolato, e accetta il passato", () => {
  const html = readFileSync(join(radice, "mobile", "index.html"), "utf8");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "http://localhost/mobile/index.html" });
  dom.window.eval(telefono);
  const doc = dom.window.document;
  const oggi = (() => {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  })();
  ["corpo", "circonferenze", "pliche", "questionario"].forEach((schermo) => {
    dom.window.BD_TELEFONO.vai(schermo, false);
    const campo = doc.querySelector('#schermo input[type="date"]');
    assert.ok(campo, "in «" + schermo + "» manca il campo data");
    assert.equal(campo.max, oggi, "in «" + schermo + "» il massimo non è oggi");
    assert.equal(campo.min, "", "in «" + schermo + "» una data minima blocca il passato");
  });
  dom.window.close();
});

/* 234.12 — i tasti della lista: il cestino chiede conferma, «No» rimette la
 * riga com'era, e ogni riga dello storico ha il suo cestino. */
test("234.12 il cestino di una riga chiede conferma e «No» rimette la lista", () => {
  const dom = new JSDOM(
    readFileSync(join(radice, "mobile", "index.html"), "utf8"),
    { runScripts: "outside-only", url: "http://localhost/mobile/index.html" }
  );
  const win = dom.window;
  win.localStorage.setItem("bd.peso.v1", JSON.stringify([
    { giorno: "2026-12-10", kg: 63.4 },
    { giorno: "2026-09-02", kg: 66.2 }
  ]));
  win.localStorage.setItem("bd.storico.v1", JSON.stringify({
    circonferenze: [{ giorno: "2026-10-14", valori: { vita: 72, fianchi: 98 } }]
  }));
  /* Il modulo vero, con le sue funzioni: la pagina lo carica come modulo ES. */
  win.BD_STORICO = {
    istantanea: (w, p) => istantanea(w, p),
    righePeso: (e) => righePeso(e),
    righeCirconferenze: (e) => righeCirconferenze(e),
    dataBreve: (g) => dataBreve(g),
    cancella: () => Promise.resolve({ ok: true })
  };
  win.eval(telefono);
  const doc = win.document;
  win.BD_TELEFONO.vai("corpo", false);
  assert.equal(doc.querySelectorAll("[data-peso-cancella]").length, 2, "una riga senza cestino");
  assert.match(doc.querySelector("[data-storico-peso]").textContent, /10 dic/);

  doc.querySelector('[data-peso-cancella="2026-12-10"]').dispatchEvent(new win.Event("click", { bubbles: true }));
  const riga = doc.querySelector('[data-riga-peso="2026-12-10"]');
  assert.ok(riga.hasAttribute("data-conferma"), "la conferma non si è aperta");
  assert.match(riga.textContent, /Cancello la pesata del 10 dic/);
  assert.ok(riga.querySelector("[data-cancella-si]"), "manca il «Sì» della conferma");

  riga.querySelector("[data-cancella-no]").dispatchEvent(new win.Event("click", { bubbles: true }));
  const dopoNo = doc.querySelector('[data-riga-peso="2026-12-10"]');
  assert.equal(dopoNo.hasAttribute("data-conferma"), false, "«No» ha lasciato la conferma aperta");
  assert.match(dopoNo.textContent, /10 dic/);
  assert.ok(dopoNo.querySelector("[data-peso-cancella]"), "«No» non ha rimesso il cestino");

  win.BD_TELEFONO.vai("circonferenze", false);
  assert.equal(doc.querySelectorAll("[data-circ-cancella]").length, 1);
  win.close();
});

/* 234.13 — lo stesso giorno si può completare: le misure già salvate restano,
 * la nuova sostituisce solo la sua. (Il cestino, invece, toglie il giorno.) */
test("234.13 completare lo stesso giorno non cancella le misure di prima", async () => {
  const memoria = {
    "bd.storico.v1": JSON.stringify({ circonferenze: [{ giorno: "2026-10-14", valori: { vita: 72 } }] })
  };
  const win = finestraFinta({ memoria });
  const doc = schermoMisure({ fianchi: "98" }, "2026-10-14");
  const esito = await salvaCirconferenze({ documento: doc, finestra: win });
  assert.equal(esito.ok, true);
  assert.deepEqual(win.__salvato.dettagli, { circonferenze: { vita: 72, fianchi: 98 } });
  assert.equal(esito.quante, 2);
  assert.deepEqual(istantanea(win, null).circonferenze[0].valori, { vita: 72, fianchi: 98 });
});

/* 234.14 — le chiavi dello storico sono quelle della schermata: se una delle
 * due liste cambia, la riga mostrerebbe un'altra misura o niente. */
test("234.14 le chiavi del modulo sono quelle dei campi della schermata", () => {
  const dom = new JSDOM(
    readFileSync(join(radice, "mobile", "index.html"), "utf8"),
    { runScripts: "outside-only", url: "http://localhost/mobile/index.html" }
  );
  dom.window.eval(telefono);
  dom.window.BD_TELEFONO.vai("circonferenze", false);
  const chiavi = Array.from(dom.window.document.querySelectorAll("[data-cm]")).map((n) => n.dataset.cm);
  assert.deepEqual(chiavi, MISURE.map((c) => c[0]));
  assert.equal(new Set(chiavi).size, chiavi.length, "una chiave ripetuta nella schermata");
  dom.window.close();
});
