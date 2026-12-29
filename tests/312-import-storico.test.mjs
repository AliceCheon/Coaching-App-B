/* tests/312-import-storico.test.mjs — passo 126, lo storico dei mesi scorsi.
 *
 * Alice: «le circonferenze e i pesi che ho registrato nel corso dei mesi
 * arrivino dentro l'apk, così poi arrivano al pc». Il suo Excel
 * («CLICK DIET 2.5 io.xlsm», foglio Dati) ha una colonna per data; qui si fissa
 * che quel file diventa documenti del giorno veri, e che cosa non deve
 * succedere mai:
 *
 *   312.1  ogni riga diventa `{ giorno, dettagli }` con la data giusta, e una
 *          riga senza data valida si scarta e si dichiara;
 *   312.2  le intestazioni sue (Bicipite rilassato, Polpacci, «plica medio
 *          ascellare», «Coscia» contro «plica coscia») finiscono sulle chiavi
 *          dell'app (`braccio_rilassato`, `polpaccio`, `pliche.ascellare`,
 *          `circonferenze.coscia`);
 *   312.3  le unità sono quelle dell'app: peso in kg, circonferenze in cm,
 *          pliche in mm dentro una lista;
 *   312.4  niente zeri inventati: una cella vuota resta fuori e un numero
 *          fuori scala non entra, ma viene dichiarato;
 *   312.5  un giorno che esiste già non si sovrascrive (i campi che c'erano
 *          restano e il conflitto si dice), e il blocco che si scrive è
 *          sempre intero (le chiavi che non si nominano non si perdono);
 *   312.6  l'import è ripetibile: la seconda volta non scrive niente;
 *   312.7  lo storico incluso nell'app è quello dell'Excel: sei date, dal
 *          13/03 al 02/12/2026, pliche solo sulle quattro più vecchie
 *          (l'ultima plicometria del 27/10 resta fuori, come ha chiesto).
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import {
  leggiCsv,
  unisciDettagli,
  gruppiDettagli,
  dataIso,
  numero,
  colonna,
  testoEsito,
  importa,
  CIRCONFERENZE,
  PLICHE
} from "../mobile/import-storico.js";
import { STORICO_INCLUSO } from "../mobile/storico-incluso.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const esempio = readFileSync(join(radice, "tests", "dati", "import-storico-esempio.csv"), "utf8");
const modulo = readFileSync(join(radice, "mobile", "import-storico.js"), "utf8");

/* --- 312.1 le date ------------------------------------------------------- */

test("312.1 una riga per data, e le righe senza data valida si scartano", () => {
  const letto = leggiCsv(esempio);
  assert.equal(letto.ok, true, letto.errore || "");
  assert.deepEqual(letto.giorni.map((g) => g.giorno), ["2026-03-13", "2026-05-05", "2026-07-11", "2026-10-27"]);
  assert.equal(letto.dal, "2026-03-13");
  assert.equal(letto.al, "2026-10-27");
  /* 31 febbraio e la riga senza data: due righe scartate, dichiarate, mai indovinate. */
  assert.equal(letto.scartate.length, 2);
  assert.ok(letto.scartate.every((s) => s.motivo === "data non leggibile"));
  assert.deepEqual(letto.scartate.map((s) => s.riga), [4, 6]);
  assert.equal(letto.giorni.length, 4);
});

test("312.1 le date si leggono in tutte le forme che scrive un foglio", () => {
  assert.equal(dataIso("2026-03-13"), "2026-03-13");
  assert.equal(dataIso("2026-03-13T00:00:00"), "2026-03-13");
  assert.equal(dataIso("13/03/2026"), "2026-03-13");
  assert.equal(dataIso("13-03-2026"), "2026-03-13");
  assert.equal(dataIso("13.3.2026"), "2026-03-13");
  assert.equal(dataIso("31/02/2026"), null, "il 31 febbraio non esiste: non si raddrizza");
  assert.equal(dataIso(""), null);
  assert.equal(dataIso("marzo"), null);
});

/* --- 312.2 le chiavi ----------------------------------------------------- */

test("312.2 le intestazioni di Alice diventano le chiavi dell'app", () => {
  const letto = leggiCsv(esempio);
  const primo = letto.giorni[0].dettagli;
  /* «Bicipite rilassato/contratto» sono il braccio rilassato/contratto. */
  assert.equal(primo.circonferenze.braccio_rilassato, 30);
  assert.equal(primo.circonferenze.braccio_contratto, 32);
  /* «Polpacci» (colonna singola del vecchio foglio) in v2.94 non e' piu' un
   * campo: restano solo Polpaccio DX e Polpaccio SX. */
  assert.equal(primo.circonferenze.polpaccio, undefined);
  /* «plica coscia» resta la plica; la colonna «coscia» vecchia (cm) v2.93
   * non e' piu' un campo dell'app: si salta, non diventa una plica. */
  assert.equal(primo.circonferenze.coscia, undefined);
  assert.deepEqual(primo.pliche.coscia, [17.3]);
  /* I nomi lunghi del plicometro. */
  assert.deepEqual(primo.pliche.ascellare, [6.3]);
  assert.deepEqual(primo.pliche.tricipite, [16.7]);
  assert.deepEqual(primo.pliche.sottoscapolare, [13.7]);
  assert.deepEqual(primo.pliche.soprailiaca, [5.3]);
  assert.deepEqual(primo.pliche.addome, [8.3]);
  assert.deepEqual(primo.pliche.pettorale, [10.7]);
  /* Le chiavi sono quelle della schermata Corpo › Misure (v2.93: senza
   * collo, polso, glutei, coscia; con polpaccio DX e SX). */
  assert.deepEqual(CIRCONFERENZE.map((c) => c[0]), [
    "spalle", "torace", "braccio_rilassato", "braccio_contratto",
    "avambraccio", "vita", "fianchi",
    "radice_coscia_dx", "radice_coscia_sx", "caviglia",
    "polpaccio_dx", "polpaccio_sx"
  ]);
  /* Le sette pliche sono quelle della schermata Corpo › Pliche. */
  assert.deepEqual(PLICHE.map((c) => c[0]), ["pettorale", "ascellare", "tricipite", "sottoscapolare", "soprailiaca", "addome", "coscia"]);
  /* Una colonna che non conosciamo non entra e non fa cadere l'import. */
  assert.equal(colonna("colore preferito"), null);
});

/* --- 312.3 le unità ------------------------------------------------------ */

test("312.3 peso in kg, circonferenze in cm, pliche in mm (una presa sola)", () => {
  const primo = leggiCsv(esempio).giorni[0].dettagli;
  assert.deepEqual(primo.peso, { data: "2026-03-13", kg: 68.4, nota: "importata dall'Excel" });
  assert.equal(typeof primo.circonferenze.vita, "number");
  assert.equal(primo.circonferenze.vita, 78);
  /* 10,7 millimetri resta 10,7: non si converte in centimetri e non si somma. */
  assert.ok(Array.isArray(primo.pliche.pettorale));
  assert.equal(primo.pliche.pettorale.length, 1);
  assert.equal(primo.pliche.pettorale[0], 10.7);
  /* La virgola del foglio è un decimale, non un separatore. */
  assert.equal(numero("67,4"), 67.4);
  assert.equal(numero(""), null);
  assert.ok(Number.isNaN(numero("abc")));
});

/* --- 312.4 nessun numero inventato --------------------------------------- */

test("312.4 una cella vuota resta fuori, un numero illeggibile si dichiara", () => {
  const letto = leggiCsv(esempio);
  const secondo = letto.giorni.filter((g) => g.giorno === "2026-05-05")[0].dettagli;
  assert.equal(secondo.circonferenze.collo, undefined, "il collo vuoto non diventa 0");
  assert.equal(secondo.circonferenze.torace, undefined);
  assert.equal(secondo.circonferenze.braccio_contratto, undefined);
  assert.equal(Object.prototype.hasOwnProperty.call(secondo.circonferenze, "collo"), false);
  /* Il torace «999» dell'11 luglio non è una circonferenza: fuori, e dichiarato. */
  const undici = letto.giorni.filter((g) => g.giorno === "2026-07-11")[0].dettagli;
  assert.equal(undici.circonferenze.torace, undefined);
  const dichiarato = letto.celle.filter((c) => c.colonna === "torace" && c.valore === "999");
  assert.equal(dichiarato.length, 1);
  assert.match(dichiarato[0].motivo, /circonferenza in cm/);
  /* Le pliche del 27/10 nel file d'esempio non ci sono: il giorno resta senza pliche. */
  const ottobre = letto.giorni.filter((g) => g.giorno === "2026-10-27")[0].dettagli;
  assert.equal(ottobre.pliche, undefined);
});

/* --- 312.5 il giorno che c'è già ------------------------------------------ */

test("312.5 un giorno già suo non si sovrascrive, e il blocco scritto è intero", () => {
  const nuovo = leggiCsv(esempio).giorni[0].dettagli;
  const esistente = {
    peso: { data: "2026-03-13", kg: 69.1, nota: "" },
    circonferenze: { vita: 80, glutei: 106 },
    pliche: { tricipite: [9, 10, 9.5] }
  };
  const senza = unisciDettagli(esistente, nuovo, {});
  /* Il peso e la vita erano altri: restano i suoi, e lo si dice. */
  assert.equal(senza.daScrivere.peso, undefined);
  assert.equal(senza.conflitti.filter((c) => c.campo === "peso").length, 1);
  assert.equal(senza.conflitti.filter((c) => c.campo === "circonferenze" && c.chiave === "vita").length, 1);
  /* Le circonferenze che mancavano entrano, e il blocco porta ANCHE le sue
   * (vita 80): scrivere solo le nuove le cancellerebbe. I glutei, tolti
   * dalla schermata in v2.93, restano fuori. */
  assert.equal(senza.daScrivere.circonferenze.collo, undefined, "il collo (tolto dall'app in v2.93) non entra piu'");
  assert.equal(senza.daScrivere.circonferenze.vita, 80);
  assert.equal(senza.daScrivere.circonferenze.glutei, undefined, "glutei non e' piu' un campo (v2.93)");
  /* La plica che c'era (le sue tre prese) resta la sua; le altre entrano. */
  assert.deepEqual(senza.daScrivere.pliche.tricipite, [9, 10, 9.5]);
  assert.deepEqual(senza.daScrivere.pliche.pettorale, [10.7]);
  assert.equal(senza.conflitti.filter((c) => c.campo === "pliche" && c.chiave === "tricipite").length, 1);
  /* Con «sovrascrivi» vince il file. */
  const con = unisciDettagli(esistente, nuovo, { sovrascrivi: true });
  assert.equal(con.daScrivere.peso.kg, 68.4);
  assert.equal(con.daScrivere.circonferenze.vita, 78);
  assert.equal(con.conflitti.length, 0);
  /* Un giorno identico non produce nessuna scrittura. */
  const stesso = unisciDettagli(nuovo, nuovo, {});
  assert.deepEqual(Object.keys(stesso.daScrivere), []);
});

test("312.5 i valori del cloud si rileggono solo se sono numeri veri", () => {
  const gruppi = gruppiDettagli({
    "dettagli.peso": { data: "2026-03-13", kg: "68,4" },
    circonferenze: { vita: 78, collo: "—", torace: 0 },
    pliche: { tricipite: "10,7", pettorale: [0, 8], ascella: 200 }
  });
  assert.equal(gruppi.peso, 68.4);
  assert.deepEqual(Object.keys(gruppi.circonferenze), ["vita"]);
  /* [0, 8] → resta solo l'8; 200 mm non è una plica. */
  assert.deepEqual(gruppi.pliche.pettorale, [8]);
  assert.equal(gruppi.pliche.ascella, undefined);
  assert.deepEqual(gruppi.pliche.tricipite, [10.7]);
});

/* --- 312.6 ripetibile: si scrive una volta sola -------------------------- */

function firebaseFinto(gia) {
  const documenti = Object.assign({}, gia || {});
  const scritture = [];
  const nodo = (giorno) => ({
    get: () => Promise.resolve({ exists: !!documenti[giorno], data: () => documenti[giorno] }),
    // il finto non scrive: la scrittura passa da B.salvaDettagli, come nell'app
  });
  const db = {
    collection: () => ({
      doc: (uid) => ({
        collection: () => ({ doc: (giorno) => nodo(giorno) }),
        get: () => Promise.resolve({ exists: false, data: () => ({}) })
      })
    })
  };
  const B = {
    collega: () => Promise.resolve({ db, uid: "uid-prova" }),
    salvaDettagli: (o) => {
      scritture.push({ giorno: o.giorno, dettagli: o.dettagli });
      const prima = documenti[o.giorno] || {};
      const dopo = Object.assign({}, prima);
      Object.keys(o.dettagli).forEach((k) => { dopo["dettagli." + k] = o.dettagli[k]; });
      documenti[o.giorno] = dopo;
      return Promise.resolve({ campi: Object.keys(o.dettagli) });
    }
  };
  return { db, B, scritture, documenti };
}

test("312.6 l'import è ripetibile: la seconda volta non scrive niente", async () => {
  const finto = firebaseFinto();
  const primo = await importa({ testo: esempio, db: finto.db, uid: "uid-prova", B: finto.B });
  assert.equal(primo.ok, true, primo.motivo || "");
  assert.equal(primo.scritte, 4);
  assert.equal(finto.scritture.length, 4);
  assert.deepEqual(finto.scritture.map((s) => s.giorno), ["2026-03-13", "2026-05-05", "2026-07-11", "2026-10-27"]);
  /* Ogni giorno ha il suo documento, con la data dentro il peso. */
  const tredici = finto.scritture[0].dettagli;
  assert.equal(tredici.peso.data, "2026-03-13");
  assert.equal(tredici.peso.kg, 68.4);
  assert.equal(tredici.circonferenze.vita, 78);
  assert.deepEqual(tredici.pliche.pettorale, [10.7]);
  /* Secondo giro: stessi numeri, niente da scrivere, nessun doppione. */
  const secondo = await importa({ testo: esempio, db: finto.db, uid: "uid-prova", B: finto.B });
  assert.equal(secondo.ok, true, secondo.motivo || "");
  assert.equal(secondo.scritte, 0);
  assert.equal(secondo.invariate, 4);
  assert.equal(finto.scritture.length, 4, "il secondo import non tocca il cloud");
  assert.match(testoEsito(secondo), /già|niente da scrivere/);
});

test("312.6 un giorno che ha già valori diversi non viene toccato", async () => {
  const finto = firebaseFinto({
    "2026-03-13": { "dettagli.peso": { data: "2026-03-13", kg: 69.5, nota: "pesata Fitdays" } }
  });
  const esito = await importa({ testo: esempio, db: finto.db, uid: "uid-prova", B: finto.B });
  assert.equal(esito.ok, true, esito.motivo || "");
  const scritto = finto.scritture.filter((s) => s.giorno === "2026-03-13")[0];
  assert.equal(scritto.dettagli.peso, undefined, "il peso del giorno resta il suo");
  /* Le misure invece sono entrate: il giorno non era vuoto, ma quelle chiavi sì. */
  assert.equal(scritto.dettagli.circonferenze.vita, 78);
  assert.equal(esito.conflitti.filter((c) => c.campo === "peso").length, 1);
});

/* --- 312.7 lo storico incluso -------------------------------------------- */

test("312.7 lo storico incluso è quello dell'Excel: sei date, pliche solo sulle più vecchie", () => {
  const letto = leggiCsv(STORICO_INCLUSO);
  assert.equal(letto.ok, true, letto.errore || "");
  assert.deepEqual(letto.giorni.map((g) => g.giorno), [
    "2026-03-13", "2026-05-05", "2026-06-12", "2026-07-11", "2026-10-27", "2026-12-02"
  ]);
  assert.equal(letto.dal, "2026-03-13");
  assert.equal(letto.al, "2026-12-02");
  assert.equal(letto.scartate.length, 0);
  assert.equal(letto.celle.length, 0);
  /* Peso e circonferenze su tutte e sei; pliche su quattro. */
  assert.deepEqual(letto.conta, { giorni: 6, peso: 6, circonferenze: 6, pliche: 4 });
  const conPliche = letto.giorni.filter((g) => g.dettagli.pliche).map((g) => g.giorno);
  assert.deepEqual(conPliche, ["2026-03-13", "2026-05-05", "2026-06-12", "2026-07-11"]);
  /* L'ultima plicometria (27/10) non entra: Alice non ne era sicura. */
  const ottobre = letto.giorni.filter((g) => g.giorno === "2026-10-27")[0].dettagli;
  assert.equal(ottobre.pliche, undefined);
  assert.equal(ottobre.peso.kg, 67.7);
  const dicembre = letto.giorni.filter((g) => g.giorno === "2026-12-02")[0].dettagli;
  assert.equal(dicembre.pliche, undefined, "il 2 dicembre nel file non ha pliche");
  assert.equal(dicembre.peso.kg, 64.2);
  /* I numeri veri del 13 marzo, come sono nel foglio. */
  const primo = letto.giorni[0].dettagli;
  assert.equal(primo.peso.kg, 68);
  assert.equal(primo.circonferenze.collo, undefined, "collo tolto dalla schermata in v2.93");
  assert.equal(primo.circonferenze.spalle, 43);
  assert.equal(primo.circonferenze.torace, 87);
  assert.equal(primo.circonferenze.vita, 78);
  assert.equal(primo.circonferenze.fianchi, 105);
  assert.equal(primo.circonferenze.polpaccio, undefined, "polpaccio singolo tolto in v2.94");
  assert.deepEqual(primo.pliche.pettorale, [10.7]);
  /* Nessun campo inventato: glutei e radici coscia nel suo foglio non ci sono. */
  assert.equal(primo.circonferenze.glutei, undefined);
  assert.equal(primo.circonferenze.radice_coscia_dx, undefined);
});

test("312.7 l'importatore non scrive da solo nel cloud: passa da sync.js", () => {
  /* La guardia 02 lo verifica su tutto il sorgente; qui si fissa la ragione:
   * una sola porta di scrittura, quella dei tasti. */
  assert.ok(!/\.set\s*\(/.test(modulo));
  assert.ok(modulo.includes("salvaDettagli"), "la scrittura è quella di mobile/sync.js");
});
